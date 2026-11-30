import { describe, expect, it } from "vitest";
import { buildRows, guessColumns, parseCsv, parseScore } from "./score-import";

describe("parseCsv", () => {
  it("lê ponto e vírgula, aspas e BOM (Excel em português)", () => {
    const rows = parseCsv('﻿Nome;E-mail;Nota\r\n"Silva; Ana";ana@teste.local;"87,5"\r\n\r\nBia;bia@teste.local;70\r\n');
    expect(rows).toEqual([
      ["Nome", "E-mail", "Nota"],
      ["Silva; Ana", "ana@teste.local", "87,5"],
      ["Bia", "bia@teste.local", "70"],
    ]);
  });

  it("lê vírgula e aspas escapadas", () => {
    expect(parseCsv('a,b\n"x ""y""",2')).toEqual([
      ["a", "b"],
      ['x "y"', "2"],
    ]);
  });
});

describe("guessColumns", () => {
  it("acha e-mail e nota pelo cabeçalho", () => {
    expect(guessColumns(["Candidato", "Email", "Resultado Final"], [])).toEqual({ email: 1, score: 2 });
  });

  it("acha o e-mail pelo conteúdo quando o cabeçalho não ajuda", () => {
    expect(guessColumns(["A", "B"], [["x", "ana@teste.local"]])).toEqual({ email: 1, score: -1 });
  });
});

describe("parseScore", () => {
  it("aceita vírgula, % e escalas", () => {
    expect(parseScore("87,5", "100")).toBe(87.5);
    expect(parseScore("92%", "100")).toBe(92);
    expect(parseScore("8,7", "10")).toBe(87);
    expect(parseScore("0.875", "1")).toBe(87.5);
  });

  it("recusa texto e fora da faixa", () => {
    expect(parseScore("", "100")).toBeNull();
    expect(parseScore("abc", "100")).toBeNull();
    expect(parseScore("101", "100")).toBeNull();
    expect(parseScore("-1", "100")).toBeNull();
    expect(parseScore("=1+1", "100")).toBeNull();
  });
});

describe("buildRows", () => {
  it("separa linhas válidas e inválidas com o número da linha", () => {
    const r = buildRows(
      [
        ["Ana@Teste.local", "80"],
        ["sem-email", "70"],
        ["bia@teste.local", ""],
      ],
      0,
      1,
      "100",
    );
    expect(r.valid).toEqual([{ email: "ana@teste.local", score: 80 }]);
    expect(r.invalid).toEqual([
      { line: 3, reason: "e-mail inválido" },
      { line: 4, reason: "nota vazia ou fora de 0 a 100" },
    ]);
  });
});
