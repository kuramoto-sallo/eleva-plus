import { describe, expect, it } from "vitest";
import { ACTIVE_STATUSES, canTransition, commonTargets, isStatus, NEXT_STATUSES, STATUSES } from "./status";

describe("status do processo", () => {
  it("segue a tabela de transições do banco", () => {
    expect(canTransition("recebida", "testes_online")).toBe(true);
    expect(canTransition("recebida", "aprovada")).toBe(false);
    expect(canTransition("painel", "aprovada")).toBe(true);
    expect(canTransition("painel", "lista_de_espera")).toBe(true);
    expect(canTransition("painel", "entrevista_final")).toBe(false);
    expect(canTransition("entrevista_final", "lista_de_espera")).toBe(true);
    expect(canTransition("lista_de_espera", "aprovada")).toBe(true);
    expect(canTransition("aprovada", "nao_selecionada")).toBe(false);
  });

  it("status finais não têm próximo passo", () => {
    for (const s of ["contratada", "nao_selecionada", "desistiu"] as const) expect(NEXT_STATUSES[s]).toEqual([]);
  });

  it("nenhuma etapa leva à Entrevista final (processo de 4 etapas)", () => {
    for (const s of STATUSES) expect(NEXT_STATUSES[s]).not.toContain("entrevista_final");
    expect(ACTIVE_STATUSES).not.toContain("entrevista_final");
  });

  it("só aceita valores do enum", () => {
    expect(STATUSES.every(isStatus)).toBe(true);
    expect(isStatus("admin")).toBe(false);
    expect(isStatus(undefined)).toBe(false);
  });
});

describe("commonTargets", () => {
  it("só oferece etapas válidas para todos os selecionados", () => {
    expect(commonTargets(["recebida", "recebida"])).toEqual(["testes_online", "nao_selecionada", "desistiu"]);
    expect(commonTargets(["recebida", "painel"])).toEqual(["nao_selecionada", "desistiu"]);
    expect(commonTargets(["aprovada", "painel"])).toEqual(["desistiu"]);
    expect(commonTargets(["contratada", "recebida"])).toEqual([]);
    expect(commonTargets([])).toEqual([]);
  });
});
