// Avaliações do RH por etapa (migration 20261130190000_avaliacoes.sql). Notas de 1 a 5 por critério.

// O processo tem 4 etapas; a Entrevista final (ainda no enum do banco) não é mais avaliada.
export const EVALUATION_STAGES = ["sallo_experience", "painel"] as const;
export type EvaluationStage = (typeof EVALUATION_STAGES)[number];

export const EVALUATION_STAGE_LABELS: Record<EvaluationStage, string> = {
  sallo_experience: "Dinâmica em grupo (Sallo Experience)",
  painel: "Painel com Gestores",
};

export const SCORE_VALUES = [1, 2, 3, 4, 5] as const;

export type Criterion = {
  id: string;
  stage: EvaluationStage;
  label: string;
  description: string | null;
  position: number;
  active: boolean;
};

export type Evaluation = {
  id: string;
  stage: EvaluationStage;
  evaluator_id: string | null;
  scores: Record<string, number>;
  comment: string | null;
  updated_at: string;
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const mean = (values: number[]) => (values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null);

/** Resumo de uma etapa: média por critério, por avaliador e geral. */
export function summarizeStage(
  stage: EvaluationStage,
  criteria: readonly Criterion[],
  evaluations: readonly Evaluation[],
) {
  const own = evaluations.filter((e) => e.stage === stage);
  // Critérios ativos, mais os inativos que ainda aparecem em alguma avaliação.
  const used = new Set(own.flatMap((e) => Object.keys(e.scores)));
  const rows = criteria
    .filter((c) => c.stage === stage && (c.active || used.has(c.id)))
    .sort((a, b) => a.position - b.position || a.label.localeCompare(b.label, "pt-BR"))
    .map((c) => ({
      criterion: c,
      average: mean(own.map((e) => e.scores[c.id]).filter((v): v is number => typeof v === "number")),
    }));
  const byEvaluator = own.map((e) => ({ evaluation: e, average: mean(Object.values(e.scores)) }));
  const overall = mean(own.flatMap((e) => Object.values(e.scores)));
  return { stage, rows, byEvaluator, overall, count: own.length };
}

export const formatScore = (v: number | null) => (v === null ? "—" : v.toFixed(1).replace(".", ","));
