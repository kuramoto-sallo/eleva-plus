// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const staff = { current: null as null | { userId: string; role: "admin" | "rh"; fullName: string } };
vi.mock("@/lib/auth/staff", () => ({
  authorize: async (roles: string[] = ["admin", "rh"]) =>
    staff.current && roles.includes(staff.current.role) ? staff.current : null,
}));
const audit = vi.fn(async (...args: unknown[]) => void args);
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => audit(...a) }));

const calls: { op: string; value?: unknown }[] = [];
const db = {
  existing: null as null | { id: string },
  writeError: null as null | { code: string },
  rpc: [] as { email: string }[],
  rpcArgs: null as null | Record<string, unknown>,
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => {
      let op = "select";
      const c = {
        select: () => c,
        eq: () => c,
        insert: (value: unknown) => {
          op = "insert";
          calls.push({ op, value });
          return c;
        },
        update: (value: unknown) => {
          op = "update";
          calls.push({ op, value });
          return c;
        },
        maybeSingle: async () => ({ data: op === "select" ? db.existing : { id: "x" }, error: null }),
        single: async () => ({ data: { id: "novo" }, error: db.writeError }),
        then: (resolve: (v: unknown) => void) => resolve({ error: db.writeError }),
      };
      return c;
    },
    rpc: async (_name: string, args: Record<string, unknown>) => {
      db.rpcArgs = args;
      return { data: db.rpc, error: null };
    },
  }),
}));

const { createCriterion, importScores, saveEvaluation } = await import("./avaliacoes-rh");

const APP = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c11";
const CRIT = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c99";
const PROC = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c00";

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  staff.current = { userId: "u-rh", role: "rh", fullName: "RH Teste" };
  db.existing = null;
  db.writeError = null;
  db.rpc = [];
  db.rpcArgs = null;
});

describe("saveEvaluation", () => {
  const valid = { id: APP, stage: "painel", scores: { [CRIT]: 4 }, comment: "  Muito bem  " };

  it("recusa quem não é da equipe e notas fora de 1 a 5", async () => {
    staff.current = null;
    expect((await saveEvaluation(valid)).ok).toBe(false);
    staff.current = { userId: "u-rh", role: "rh", fullName: "RH" };
    expect((await saveEvaluation({ ...valid, scores: { [CRIT]: 6 } })).ok).toBe(false);
    expect((await saveEvaluation({ ...valid, scores: { [CRIT]: 2.5 } })).ok).toBe(false);
    expect((await saveEvaluation({ ...valid, scores: {} })).ok).toBe(false);
    expect((await saveEvaluation({ ...valid, scores: { "nao-uuid": 3 } })).ok).toBe(false);
    expect((await saveEvaluation({ ...valid, stage: "recebida" })).ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("cria a avaliação em nome de quem está logado", async () => {
    const r = await saveEvaluation(valid);
    expect(r.ok).toBe(true);
    expect(calls).toEqual([
      {
        op: "insert",
        value: {
          application_id: APP,
          stage: "painel",
          evaluator_id: "u-rh",
          scores: { [CRIT]: 4 },
          comment: "Muito bem",
        },
      },
    ]);
    expect(audit).toHaveBeenCalledWith("u-rh", "application.evaluation", APP, {
      stage: "painel",
      action: "add",
      criteria: 1,
    });
  });

  it("atualiza só notas e comentário quando já avaliou", async () => {
    db.existing = { id: "e1" };
    await saveEvaluation({ ...valid, comment: "" });
    expect(calls).toEqual([{ op: "update", value: { scores: { [CRIT]: 4 }, comment: null } }]);
  });

  it("explica quando o banco recusa o critério", async () => {
    db.writeError = { code: "23514" };
    const r = await saveEvaluation(valid);
    expect(r).toEqual({ ok: false, message: "Algum critério mudou. Recarregue a página e avalie de novo." });
    expect(audit).not.toHaveBeenCalled();
  });
});

describe("createCriterion", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };

  it("só admin cria critério", async () => {
    const r = await createCriterion(null, form({ stage: "painel", label: "Postura", description: "", position: "5" }));
    expect(r.ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("admin cria critério", async () => {
    staff.current = { userId: "u-admin", role: "admin", fullName: "Admin" };
    const r = await createCriterion(
      null,
      form({ stage: "painel", label: " Postura ", description: "", position: "5" }),
    );
    expect(r.ok).toBe(true);
    expect(calls[0]).toEqual({
      op: "insert",
      value: { stage: "painel", label: "Postura", description: null, position: 5 },
    });
    expect(audit).toHaveBeenCalledWith("u-admin", "criteria.update", null, { criterion_id: "novo", action: "add" });
  });
});

describe("importScores", () => {
  it("valida as linhas e não aceita nota fora de 0 a 100", async () => {
    for (const rows of [[], [{ email: "x", score: 50 }], [{ email: "a@b.co", score: 101 }]]) {
      expect((await importScores({ processId: PROC, rows })).ran).toBe(false);
    }
    expect(db.rpcArgs).toBeNull();
  });

  it("envia e-mails normalizados, sem repetir, e audita só contagens", async () => {
    db.rpc = [{ email: "ana@teste.local" }];
    const r = await importScores({
      processId: PROC,
      rows: [
        { email: "Ana@Teste.local ", score: 70 },
        { email: "ana@teste.local", score: 87.456 },
        { email: "bia@teste.local", score: 50 },
      ],
    });
    expect(db.rpcArgs).toEqual({
      p_process_id: PROC,
      p_rows: [
        { email: "ana@teste.local", score: 87.46 },
        { email: "bia@teste.local", score: 50 },
      ],
    });
    expect(r).toMatchObject({ ok: true, ran: true, updated: ["ana@teste.local"], message: "1 nota importada." });
    expect(audit).toHaveBeenCalledWith("u-rh", "score.import", null, {
      process_id: PROC,
      rows: 2,
      updated: 1,
      not_found: 1,
    });
  });
});
