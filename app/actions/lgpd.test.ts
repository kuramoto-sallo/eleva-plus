// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// Dados fictícios (CLAUDE.md, LGPD).

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT ${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const staff = { current: null as null | { userId: string; role: "admin" | "rh"; fullName: string } };
vi.mock("@/lib/auth/staff", () => ({
  authorize: async (roles: string[] = ["admin", "rh"]) =>
    staff.current && roles.includes(staff.current.role) ? staff.current : null,
}));
const audit = vi.fn(async () => {});
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => audit(...(a as [])) }));

const REQ = "11111111-1111-4111-8111-111111111111";
const APP = "6f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c11";
const OTHER = "7f1c2a6e-4a7b-4d2e-9a51-0f4b2b9f1c12";

const request = {
  current: null as null | Record<string, unknown>,
};
vi.mock("@/lib/privacy/server", () => ({
  getRequest: async () => request.current,
  requesterHash: (email: string) => `hash(${email})`,
}));

const deleted: string[] = [];
const deleteResult = { kind: "deleted" as const, status: "recebida", files: 2, filesRemoved: true };
vi.mock("@/lib/applications/delete", () => ({
  deleteApplicationAndFiles: async (id: string) => {
    deleted.push(id);
    return deleteResult;
  },
}));

// Registro de chamadas ao banco.
const writes: { client: string; table: string; op: string; value?: unknown }[] = [];
const db = {
  found: [{ id: APP }] as { id: string }[],
  current: null as null | Record<string, unknown>,
  updateError: null as null | { code: string },
};

function chain(client: "user" | "admin", table: string) {
  let op = "select";
  const c = {
    select: () => c,
    insert: (value: unknown) => {
      op = "insert";
      writes.push({ client, table, op, value });
      return c;
    },
    update: (value: unknown) => {
      op = "update";
      writes.push({ client, table, op, value });
      return c;
    },
    eq: () => c,
    single: async () => ({ data: { id: REQ, number: 1 }, error: null }),
    maybeSingle: async () => {
      if (op === "update") return { data: { id: REQ }, error: null };
      return { data: db.current, error: null };
    },
    then: (resolve: (v: unknown) => void) => {
      if (op === "update") return resolve({ error: table === "applications" ? db.updateError : null });
      return resolve({ data: db.found, error: null });
    },
  };
  return c;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: (t: string) => chain("user", t) }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: (t: string) => chain("admin", t) }),
}));

const { createPrivacyRequest, correctApplication, fulfillDeletion, closePrivacyRequest } = await import("./lgpd");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const empty = { ok: false, message: null };

const correction = {
  requestId: REQ,
  applicationId: APP,
  fullName: "Ana Fictícia Souza",
  email: "ana@teste.local",
  birthDate: "2004-05-10",
  phone: "(62) 99999-8888",
  city: "Goiânia",
  state: "GO",
  institution: "UFG",
  course: "Economia",
  semester: "5",
  graduationMonth: "12",
  graduationYear: "2028",
  interestArea: "gestao",
  availability: "tarde",
  linkedinUrl: "",
};

beforeEach(() => {
  writes.length = 0;
  deleted.length = 0;
  audit.mockClear();
  redirect.mockClear();
  staff.current = { userId: "u-rh", role: "rh", fullName: "RH Teste" };
  request.current = {
    id: REQ,
    number: 1,
    kind: "correcao",
    status: "aberto",
    received_on: "2026-12-01",
    application_ids: [APP],
    details: { identity_checked: true },
  };
  db.found = [{ id: APP }];
  db.updateError = null;
  db.current = {
    full_name: "Ana Ficticia",
    email: "ana@teste.local",
    phone: "62999998888",
    birth_date: "2004-05-10",
    city: "Goiânia",
    state: "GO",
    institution: "UFG",
    course: "Economia",
    semester: 5,
    graduation_month: 12,
    graduation_year: 2028,
    interest_area: "gestao",
    availability: "tarde",
    linkedin_url: null,
  };
});

describe("createPrivacyRequest", () => {
  const ok = { kind: "exclusao", email: "Ana@Teste.Local", receivedOn: "2026-11-30", identityChecked: "on" };

  it("recusa quem não é da equipe", async () => {
    staff.current = null;
    const r = await createPrivacyRequest(empty, form(ok));
    expect(r.ok).toBe(false);
    expect(writes).toEqual([]);
  });

  it("exige a confirmação de identidade", async () => {
    const rest = Object.fromEntries(Object.entries(ok).filter(([k]) => k !== "identityChecked"));
    const r = await createPrivacyRequest(empty, form(rest));
    expect(r.fieldErrors?.identityChecked).toBeTruthy();
    expect(r.values?.email).toBe("Ana@Teste.Local");
    expect(writes).toEqual([]);
  });

  it("grava o hash do e-mail, nunca o e-mail, e liga as inscrições achadas", async () => {
    await expect(createPrivacyRequest(empty, form(ok))).rejects.toThrow(`REDIRECT /admin/lgpd/${REQ}`);
    expect(writes).toHaveLength(1);
    const value = writes[0].value as Record<string, unknown>;
    expect(writes[0]).toMatchObject({ client: "admin", table: "privacy_requests", op: "insert" });
    expect(value.requester_hash).toBe("hash(ana@teste.local)");
    expect(value.application_ids).toEqual([APP]);
    expect(JSON.stringify(value)).not.toContain('ana@teste.local"');
    expect(audit).toHaveBeenCalledWith("u-rh", "privacy.request", null, {
      request: REQ,
      kind: "exclusao",
      applications: 1,
    });
  });
});

describe("correctApplication", () => {
  it("só corrige inscrição que faz parte do pedido", async () => {
    const r = await correctApplication(empty, form({ ...correction, applicationId: OTHER }));
    expect(r.message).toMatch(/não faz parte/);
    expect(writes).toEqual([]);
  });

  it("não corrige pedido encerrado nem de outro tipo", async () => {
    request.current = { ...request.current, status: "concluido" };
    expect((await correctApplication(empty, form(correction))).message).toMatch(/encerrado/);
    request.current = { ...request.current, status: "aberto", kind: "acesso" };
    expect((await correctApplication(empty, form(correction))).message).toMatch(/não encontrado/);
    expect(writes).toEqual([]);
  });

  it("valida com as regras do formulário", async () => {
    const r = await correctApplication(empty, form({ ...correction, graduationYear: "2031" }));
    expect(r.ok).toBe(false);
    expect(r.values).toMatchObject({ fullName: "Ana Fictícia Souza", graduationYear: "2031" });
    expect(r.values).not.toHaveProperty("requestId");
    expect(writes).toEqual([]);
  });

  it("grava só o que mudou e registra só o nome do campo", async () => {
    const r = await correctApplication(empty, form(correction));
    expect(r.ok).toBe(true);
    expect(writes[0]).toEqual({
      client: "admin",
      table: "applications",
      op: "update",
      value: { full_name: "Ana Fictícia Souza" },
    });
    expect(writes[1]).toMatchObject({ table: "privacy_requests", value: { details: { corrected: ["full_name"] } } });
    expect(audit).toHaveBeenCalledWith("u-rh", "privacy.correction", APP, { request: REQ, fields: "full_name" });
  });

  it("avisa quando o e-mail novo já existe na turma", async () => {
    db.updateError = { code: "23505" };
    const r = await correctApplication(empty, form({ ...correction, email: "outra@teste.local" }));
    expect(r.message).toMatch(/Já existe/);
  });
});

describe("fulfillDeletion", () => {
  beforeEach(() => {
    request.current = { ...request.current, kind: "exclusao", application_ids: [APP, OTHER] };
  });

  it("só admin conclui", async () => {
    const r = await fulfillDeletion(empty, form({ requestId: REQ, confirm: "EXCLUIR" }));
    expect(r.ok).toBe(false);
    expect(deleted).toEqual([]);
  });

  it("pede a confirmação digitada", async () => {
    staff.current = { userId: "u-admin", role: "admin", fullName: "Admin" };
    const r = await fulfillDeletion(empty, form({ requestId: REQ, confirm: "sim" }));
    expect(r.message).toMatch(/EXCLUIR/);
    expect(deleted).toEqual([]);
  });

  it("apaga todas as inscrições do pedido e encerra", async () => {
    staff.current = { userId: "u-admin", role: "admin", fullName: "Admin" };
    const r = await fulfillDeletion(empty, form({ requestId: REQ, confirm: "excluir" }));
    expect(r.ok).toBe(true);
    expect(deleted).toEqual([APP, OTHER]);
    expect(writes[0]).toMatchObject({
      table: "privacy_requests",
      value: { status: "concluido", closed_by: "u-admin", details: { deleted: 2 } },
    });
    expect(audit).toHaveBeenCalledWith("u-admin", "privacy.deletion", null, {
      request: REQ,
      deleted: 2,
      already_missing: 0,
    });
  });
});

describe("closePrivacyRequest", () => {
  it("exclusão não termina como concluída sem apagar", async () => {
    request.current = { ...request.current, kind: "exclusao" };
    const r = await closePrivacyRequest(empty, form({ requestId: REQ, outcome: "concluido" }));
    expect(r.message).toMatch(/Excluir dados/);
    expect(writes).toEqual([]);
  });

  it("recusa exige motivo da lista", async () => {
    const r = await closePrivacyRequest(empty, form({ requestId: REQ, outcome: "recusado", reason: "qualquer" }));
    expect(r.ok).toBe(false);
    expect(writes).toEqual([]);
  });

  it("encerra com motivo e registra", async () => {
    const r = await closePrivacyRequest(empty, form({ requestId: REQ, outcome: "recusado", reason: "identidade" }));
    expect(r.ok).toBe(true);
    expect(writes[0]).toMatchObject({ value: { status: "recusado", details: { reason: "identidade" } } });
    expect(audit).toHaveBeenCalledWith("u-rh", "privacy.close", null, {
      request: REQ,
      outcome: "recusado",
      reason: "identidade",
    });
  });
});
