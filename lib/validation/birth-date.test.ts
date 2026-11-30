import { describe, expect, it } from "vitest";
import { ageOn, formatBirthDate, parseIsoDate, todayInSaoPaulo } from "./birth-date";

describe("parseIsoDate", () => {
  it("aceita datas que existem", () => {
    expect(parseIsoDate("2004-02-29")).toEqual([2004, 2, 29]);
  });
  it("recusa datas impossíveis ou fora do formato", () => {
    expect(parseIsoDate("2005-02-29")).toBeNull();
    expect(parseIsoDate("2004-13-01")).toBeNull();
    expect(parseIsoDate("10/05/2004")).toBeNull();
    expect(parseIsoDate("")).toBeNull();
  });
});

describe("ageOn", () => {
  it("conta a idade completa, virando no dia do aniversário", () => {
    expect(ageOn("2010-11-30", "2026-11-29")).toBe(15);
    expect(ageOn("2010-11-30", "2026-11-30")).toBe(16);
    expect(ageOn("2004-05-10", "2026-11-30")).toBe(22);
  });
  it("devolve null para data inválida", () => {
    expect(ageOn("2004-02-30", "2026-11-30")).toBeNull();
  });
});

describe("todayInSaoPaulo", () => {
  it("usa o dia de São Paulo, não o de UTC", () => {
    // 01/12 às 01h UTC ainda é 30/11 às 22h em São Paulo.
    expect(todayInSaoPaulo(new Date("2026-12-01T01:00:00Z"))).toBe("2026-11-30");
  });
});

describe("formatBirthDate", () => {
  it("mostra no formato brasileiro", () => {
    expect(formatBirthDate("2004-05-10")).toBe("10/05/2004");
    expect(formatBirthDate(null)).toBe("");
  });
});
