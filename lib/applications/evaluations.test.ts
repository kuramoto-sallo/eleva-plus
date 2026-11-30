import { describe, expect, it } from "vitest";
import { formatScore, summarizeStage, type Criterion, type Evaluation } from "./evaluations";

const c = (id: string, position: number, active = true): Criterion => ({
  id,
  stage: "painel",
  label: `Critério ${id}`,
  description: null,
  position,
  active,
});
const e = (id: string, scores: Record<string, number>, stage: Evaluation["stage"] = "painel"): Evaluation => ({
  id,
  stage,
  evaluator_id: `u-${id}`,
  scores,
  comment: null,
  updated_at: "2026-11-30T12:00:00Z",
});

describe("summarizeStage", () => {
  it("calcula médias por critério, por avaliador e geral", () => {
    const s = summarizeStage(
      "painel",
      [c("b", 2), c("a", 1)],
      [e("1", { a: 4, b: 2 }), e("2", { a: 5 }), e("3", { a: 1 }, "sallo_experience")],
    );
    expect(s.rows.map((r) => [r.criterion.id, r.average])).toEqual([
      ["a", 4.5],
      ["b", 2],
    ]);
    expect(s.byEvaluator.map((b) => b.average)).toEqual([3, 5]);
    expect(s.overall).toBe(3.7);
    expect(s.count).toBe(2);
  });

  it("esconde critério inativo que ninguém usou, mas mantém o que já foi avaliado", () => {
    const s = summarizeStage(
      "painel",
      [c("a", 1), c("velho", 2, false), c("sem-uso", 3, false)],
      [e("1", { a: 3, velho: 5 })],
    );
    expect(s.rows.map((r) => r.criterion.id)).toEqual(["a", "velho"]);
  });

  it("sem avaliações não tem média", () => {
    const s = summarizeStage("painel", [c("a", 1)], []);
    expect(s.overall).toBeNull();
    expect(formatScore(s.overall)).toBe("—");
    expect(formatScore(4.25)).toBe("4,3");
  });
});
