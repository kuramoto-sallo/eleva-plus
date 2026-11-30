// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => refresh() }));

const staff = { current: null as null | { userId: string; role: "admin" | "rh"; fullName: string } };
vi.mock("@/lib/auth/staff", () => ({
  authorize: async (roles: string[] = ["admin", "rh"]) =>
    staff.current && roles.includes(staff.current.role) ? staff.current : null,
}));
const audit = vi.fn(async (...args: unknown[]) => void args);
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => audit(...a) }));

// Resultado de cada mudança de status, por id.
const results = new Map<string, string>();
const applyStatusChange = vi.fn(async (_actor: string, id: string) => results.get(id) ?? "moved");
vi.mock("@/lib/applications/status-change", () => ({
  applyStatusChange: (...a: [string, string]) => applyStatusChange(...a),
}));

const db = {
  inserted: null as null | Record<string, unknown>,
  insertError: null as null | { code: string },
  deleted: null as null | { id: number },
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => {
      const c = {
        insert: async (v: Record<string, unknown>) => {
          db.inserted = v;
          return { error: db.insertError };
        },
        delete: () => c,
        eq: () => c,
        select: () => c,
        maybeSingle: async () => ({ data: db.deleted, error: null }),
      };
      return c;
    },
  }),
}));

const getApplication = vi.fn();
vi.mock("@/lib/applications/queries", () => ({
  getApplication: (id: string) => getApplication(id),
  listNotes: async () => [{ id: 1, author_id: "u-rh", body: "Boa comunicação.", created_at: "2026-11-30T12:00:00Z" }],
  staffNames: async () => new Map([["u-rh", "RH Teste"]]),
  listCriteria: async () => [],
  listEvaluations: async () => [
    { id: "e1", stage: "painel", evaluator_id: "u-outro", scores: {}, comment: null, updated_at: "x" },
  ],
}));

const { addNote, deleteNote, loadPanel, moveApplications } = await import("./quadro-rh");

const ID1 = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c11";
const ID2 = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c12";
const ID3 = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c13";

beforeEach(() => {
  vi.clearAllMocks();
  results.clear();
  staff.current = { userId: "u-rh", role: "rh", fullName: "RH Teste" };
  db.inserted = null;
  db.insertError = null;
  db.deleted = { id: 1 };
});

describe("moveApplications", () => {
  it("recusa quem não é da equipe", async () => {
    staff.current = null;
    const r = await moveApplications({ items: [{ id: ID1, from: "recebida" }], to: "testes_online" });
    expect(r.ok).toBe(false);
    expect(applyStatusChange).not.toHaveBeenCalled();
  });

  it("valida a entrada", async () => {
    for (const input of [
      null,
      { items: [], to: "testes_online" },
      { items: [{ id: "x", from: "recebida" }], to: "testes_online" },
      { items: [{ id: ID1, from: "recebida" }], to: "admin" },
      { items: Array.from({ length: 201 }, () => ({ id: ID1, from: "recebida" })), to: "testes_online" },
    ]) {
      expect((await moveApplications(input)).ok).toBe(false);
    }
    expect(applyStatusChange).not.toHaveBeenCalled();
  });

  it("move cada um, conta e-mails que falharam e quem mudou no meio-tempo", async () => {
    results.set(ID2, "email_failed");
    results.set(ID3, "stale");
    const r = await moveApplications({
      items: [
        { id: ID1, from: "recebida" },
        { id: ID2, from: "recebida" },
        { id: ID3, from: "recebida" },
        { id: ID1, from: "recebida" }, // repetido: move uma vez só
      ],
      to: "testes_online",
    });
    expect(applyStatusChange).toHaveBeenCalledTimes(3);
    expect(applyStatusChange).toHaveBeenCalledWith("u-rh", ID1, "recebida", "testes_online");
    expect(r).toMatchObject({ ok: true, moved: 2, emailFailed: 1, skipped: 1 });
    expect(r.message).toContain("2 candidatos movidos para Testes online");
    expect(r.message).toContain("1 e-mail não foi enviado");
    expect(refresh).toHaveBeenCalled();
  });

  it("não recarrega a tela quando nada mudou", async () => {
    results.set(ID1, "invalid");
    const r = await moveApplications({ items: [{ id: ID1, from: "recebida" }], to: "aprovada" });
    expect(r).toMatchObject({ ok: false, moved: 0, skipped: 1 });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("loadPanel", () => {
  it("só abre para a equipe e com id válido", async () => {
    expect(await loadPanel("não-é-uuid")).toBeNull();
    staff.current = null;
    expect(await loadPanel(ID1)).toBeNull();
    expect(getApplication).not.toHaveBeenCalled();
  });

  it("registra a visualização e traz os nomes da equipe", async () => {
    getApplication.mockResolvedValue({
      application: { id: ID1, resume_path: "x/cv.pdf", video_path: "x/video.mp4" },
      history: [{ id: 1, from_status: null, to_status: "recebida", changed_by: null, changed_at: "x" }],
    });
    const p = await loadPanel(ID1);
    expect(audit).toHaveBeenCalledWith("u-rh", "application.view", ID1);
    expect(p?.notes[0]).toMatchObject({ author_name: "RH Teste", mine: true });
    expect(p?.canDeleteAnyNote).toBe(false);
    expect(p?.evaluations[0]).toMatchObject({ evaluator_name: null, mine: false });
    // Caminhos do Storage não vão para o navegador.
    expect(p?.application).toEqual({ id: ID1, has_video_file: true });
  });
});

describe("notas", () => {
  it("grava em nome de quem está logado e audita sem o texto", async () => {
    const r = await addNote({ id: ID1, body: "  Ótima apresentação.  " });
    expect(r.ok).toBe(true);
    expect(db.inserted).toEqual({ application_id: ID1, author_id: "u-rh", body: "Ótima apresentação." });
    expect(audit).toHaveBeenCalledWith("u-rh", "application.note", ID1, { action: "add" });
  });

  it("recusa nota vazia, longa demais ou sem permissão", async () => {
    expect((await addNote({ id: ID1, body: "   " })).ok).toBe(false);
    expect((await addNote({ id: ID1, body: "x".repeat(2001) })).ok).toBe(false);
    staff.current = null;
    expect((await addNote({ id: ID1, body: "oi" })).ok).toBe(false);
    expect(db.inserted).toBeNull();
  });

  it("avisa quando a RLS não deixa apagar a nota de outra pessoa", async () => {
    db.deleted = null;
    const r = await deleteNote({ id: ID1, noteId: 7 });
    expect(r).toEqual({ ok: false, message: "Você só pode apagar as suas anotações." });
    expect(audit).not.toHaveBeenCalled();
  });

  it("apaga a própria nota e audita", async () => {
    const r = await deleteNote({ id: ID1, noteId: 1 });
    expect(r.ok).toBe(true);
    expect(audit).toHaveBeenCalledWith("u-rh", "application.note", ID1, { action: "delete", note_id: 1 });
  });
});
