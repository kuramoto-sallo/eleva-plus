import { describe, expect, it } from "vitest";
import {
  changedColumns,
  correctionSchema,
  correctionToRow,
  daysLeft,
  dueDate,
  newRequestSchema,
  protocol,
  type CorrectableRow,
} from "./requests";

// Dados fictícios (CLAUDE.md, LGPD).

describe("protocolo e prazo", () => {
  it("monta o protocolo com ano e número", () => {
    expect(protocol({ number: 7, received_on: "2026-12-01" })).toBe("LGPD-2026-0007");
  });

  it("prazo é 15 dias depois do pedido, virando o mês e o ano", () => {
    expect(dueDate("2026-12-01")).toBe("2026-12-16");
    expect(dueDate("2026-12-20")).toBe("2027-01-04");
  });

  it("conta os dias que faltam e os de atraso", () => {
    expect(daysLeft("2026-12-01", "2026-12-01")).toBe(15);
    expect(daysLeft("2026-12-01", "2026-12-16")).toBe(0);
    expect(daysLeft("2026-12-01", "2026-12-18")).toBe(-2);
  });
});

describe("registro do pedido", () => {
  const ok = { kind: "acesso", email: " Ana@Teste.Local ", receivedOn: "2026-11-30", identityChecked: "on" };

  it("normaliza o e-mail", () => {
    const r = newRequestSchema.safeParse(ok);
    expect(r.success && r.data.email).toBe("ana@teste.local");
  });

  it("exige a confirmação de identidade", () => {
    expect(newRequestSchema.safeParse({ ...ok, identityChecked: undefined }).success).toBe(false);
  });

  it("recusa data no futuro e tipo desconhecido", () => {
    expect(newRequestSchema.safeParse({ ...ok, receivedOn: "2099-01-01" }).success).toBe(false);
    expect(newRequestSchema.safeParse({ ...ok, kind: "portabilidade" }).success).toBe(false);
  });
});

describe("correção", () => {
  const input = {
    fullName: "Ana Fictícia Souza",
    email: "ANA@teste.local",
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
  const current: CorrectableRow = {
    full_name: "Ana Ficticia Souza",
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

  it("usa as regras do formulário de inscrição", () => {
    expect(correctionSchema.safeParse({ ...input, graduationYear: "2030" }).success).toBe(false);
    expect(correctionSchema.safeParse({ ...input, phone: "123" }).success).toBe(false);
    expect(correctionSchema.safeParse({ ...input, linkedinUrl: "https://mal.example" }).success).toBe(false);
  });

  it("devolve só as colunas que mudaram", () => {
    const parsed = correctionSchema.parse(input);
    expect(changedColumns(current, correctionToRow(parsed))).toEqual(["full_name"]);
  });

  it("LinkedIn vazio vira null e não conta como mudança", () => {
    const row = correctionToRow(correctionSchema.parse(input));
    expect(row.linkedin_url).toBeNull();
    expect(row.phone).toBe("62999998888");
    expect(row.email).toBe("ana@teste.local");
  });
});
