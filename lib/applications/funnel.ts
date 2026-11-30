import type { ApplicationStatus } from "./status";

// Funil do processo seletivo. As etapas seguem a função public.furthest_stage do banco
// (migration 20261130180000_notas_e_funil.sql): 0 Recebida … 6 Contratada.

export const FUNNEL_STAGES = [
  "recebida",
  "testes_online",
  "sallo_experience",
  "painel",
  "entrevista_final",
  "aprovada",
  "contratada",
] as const satisfies readonly ApplicationStatus[];

/** Status que ficam ao lado do funil, e não numa faixa. */
export const OUTSIDE_FUNNEL = [
  "lista_de_espera",
  "nao_selecionada",
  "desistiu",
] as const satisfies readonly ApplicationStatus[];

export type FunnelInput = { status: ApplicationStatus; furthest_stage: number };

export type FunnelStage = {
  status: (typeof FUNNEL_STAGES)[number];
  /** Quantos estão nesta etapa agora. */
  current: number;
  /** Quantos chegaram até esta etapa (estejam nela, além dela ou já fora do processo). */
  reached: number;
  /** % dos que chegaram à etapa anterior e chegaram a esta. null na primeira etapa ou sem base. */
  conversion: number | null;
  /** % do total de inscritos que chegou até esta etapa. */
  ofTotal: number | null;
};

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

export function computeFunnel(items: readonly FunnelInput[]) {
  const total = items.length;
  const stages: FunnelStage[] = FUNNEL_STAGES.map((status, i) => {
    const reached = items.filter((a) => a.furthest_stage >= i).length;
    const previous = i === 0 ? total : items.filter((a) => a.furthest_stage >= i - 1).length;
    return {
      status,
      current: items.filter((a) => a.status === status).length,
      reached,
      conversion: i === 0 ? null : pct(reached, previous),
      ofTotal: pct(reached, total),
    };
  });
  const outside = OUTSIDE_FUNNEL.map((status) => ({
    status,
    current: items.filter((a) => a.status === status).length,
  }));
  const hired = stages[stages.length - 1].reached;
  const overall = total > 0 ? Math.round((hired / total) * 1000) / 10 : null;
  return { total, stages, outside, hired, overall };
}
