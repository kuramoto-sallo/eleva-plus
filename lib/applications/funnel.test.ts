import { describe, expect, it } from "vitest";
import { computeFunnel, type FunnelInput } from "./funnel";

const a = (status: FunnelInput["status"], furthest_stage: number): FunnelInput => ({ status, furthest_stage });

describe("computeFunnel", () => {
  it("conta quem chegou a cada etapa, inclusive quem saiu depois", () => {
    const f = computeFunnel([
      a("recebida", 0),
      a("recebida", 0),
      a("testes_online", 1),
      a("nao_selecionada", 1), // reprovado nos testes: passou por Recebida e Testes
      a("painel", 3),
      a("contratada", 5),
    ]);
    expect(f.total).toBe(6);
    expect(f.stages.map((s) => s.reached)).toEqual([6, 4, 2, 2, 1, 1]);
    expect(f.stages.map((s) => s.current)).toEqual([2, 1, 0, 1, 0, 1]);
    expect(f.stages[0].conversion).toBeNull();
    expect(f.stages[1].conversion).toBe(67); // 4 de 6
    expect(f.stages[2].conversion).toBe(50); // 2 de 4
    expect(f.stages[4].ofTotal).toBe(17); // 1 de 6
    expect(f.hired).toBe(1);
    expect(f.overall).toBe(16.7);
  });

  it("separa lista de espera, não selecionada e desistiu", () => {
    const f = computeFunnel([a("lista_de_espera", 3), a("desistiu", 2), a("desistiu", 0)]);
    expect(f.outside).toEqual([
      { status: "lista_de_espera", current: 1 },
      { status: "nao_selecionada", current: 0 },
      { status: "desistiu", current: 2 },
    ]);
    expect(f.stages[3].reached).toBe(1); // lista de espera chegou ao Painel
    expect(f.stages[4].reached).toBe(0);
  });

  it("não divide por zero sem inscrições", () => {
    const f = computeFunnel([]);
    expect(f.overall).toBeNull();
    expect(f.stages.every((s) => s.conversion === null && s.ofTotal === null)).toBe(true);
  });
});
