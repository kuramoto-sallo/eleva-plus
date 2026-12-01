import { describe, expect, it } from "vitest";
import { applicationsCsv, type ExportRow } from "./export";

const row: ExportRow = {
  id: "00000000-0000-0000-0000-000000000001",
  created_at: "2026-12-01T13:30:00Z",
  full_name: '=HIPERLINK("http://mal")',
  birth_date: "2004-05-10",
  email: "ana@teste.local",
  phone: "62999998888",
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
  video_path: "p/a/video.mp4",
  video_url: null,
  status: "painel",
  test_score: 87.5,
};

describe("applicationsCsv", () => {
  const csv = applicationsCsv([row]);
  const [header, line] = csv.replace(/^﻿/, "").split("\r\n");

  it("tem cabeçalho em português e separador ;", () => {
    expect(header.startsWith('"ID";"Data da inscrição";"Nome"')).toBe(true);
  });

  it("neutraliza fórmulas no nome", () => {
    expect(line).toContain(`"'=HIPERLINK(""http://mal"")"`);
  });

  it("formata data, telefone, rótulos e nota para o Excel em pt-BR", () => {
    expect(line).toContain('"01/12/2026, 10:30"');
    expect(line).toContain('"10/05/2004"');
    expect(line).toContain('"(62) 99999-8888"');
    expect(line).toContain('"12/2028";"Gestão";"Tarde"');
    expect(line).toContain('"Arquivo enviado (ver no sistema)";"Painel com Gestores";"87,5"');
  });

  it("deixa a data de nascimento vazia em inscrições antigas, sem ela", () => {
    const old = applicationsCsv([{ ...row, birth_date: null }])
      .replace(/^\uFEFF/, "")
      .split("\r\n")[1];
    expect(old).toContain(`"'=HIPERLINK(""http://mal"")";"";"ana@teste.local"`);
  });

  it("não exporta o caminho do arquivo", () => {
    expect(csv).not.toContain("p/a/video.mp4");
  });
});

describe("applicationsCsv sem contatos", () => {
  const csv = applicationsCsv([row], { contacts: false });
  const [header, line] = csv.replace(/^﻿/, "").split("\r\n");

  it("tira e-mail, telefone e LinkedIn do cabeçalho e das linhas", () => {
    expect(header).not.toMatch(/E-mail|Telefone|LinkedIn/);
    expect(csv).not.toContain("ana@teste.local");
    expect(csv).not.toContain("99999-8888");
  });

  it("mantém as outras colunas alinhadas", () => {
    expect(header.split(";")).toHaveLength(15);
    expect(line.split(";")).toHaveLength(15);
    expect(line).toContain(`"10/05/2004";"Goiânia";"GO"`);
  });

  it("continua neutralizando fórmulas", () => {
    expect(line).toContain(`"'=HIPERLINK(""http://mal"")"`);
  });
});
