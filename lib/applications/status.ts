// Status do processo seletivo. Espelha o enum e a função private.is_valid_status_transition
// da migration 20261126200000_inscricoes.sql (o banco é quem decide; isto só monta a tela).

export const STATUSES = [
  "recebida",
  "testes_online",
  "sallo_experience",
  "painel",
  "entrevista_final",
  "aprovada",
  "lista_de_espera",
  "contratada",
  "nao_selecionada",
  "desistiu",
] as const;

export type ApplicationStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  recebida: "Recebida",
  testes_online: "Testes online",
  sallo_experience: "Sallo Experience",
  painel: "Painel com Gestores",
  entrevista_final: "Entrevista final",
  aprovada: "Aprovada",
  lista_de_espera: "Lista de espera",
  contratada: "Contratada",
  nao_selecionada: "Não selecionada",
  desistiu: "Desistiu",
};

/** Etapas que não existem mais no processo. Ficam no enum do banco, mas só aparecem na tela se houver alguém nelas. */
export const LEGACY_STATUSES: readonly ApplicationStatus[] = ["entrevista_final"];

/** Status mostrados em filtros e no quadro (sem as etapas de legado). */
export const ACTIVE_STATUSES = STATUSES.filter((s) => !LEGACY_STATUSES.includes(s));

const OUT = ["nao_selecionada", "desistiu"] as const;

export const NEXT_STATUSES: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  recebida: ["testes_online", ...OUT],
  testes_online: ["sallo_experience", ...OUT],
  sallo_experience: ["painel", ...OUT],
  painel: ["aprovada", "lista_de_espera", ...OUT],
  // Legado: o processo tem 4 etapas e ninguém entra mais aqui; quem já estava só sai.
  entrevista_final: ["aprovada", "lista_de_espera", ...OUT],
  aprovada: ["contratada", "desistiu"],
  lista_de_espera: ["aprovada", ...OUT],
  contratada: [],
  nao_selecionada: [],
  desistiu: [],
};

export const isStatus = (value: unknown): value is ApplicationStatus =>
  typeof value === "string" && (STATUSES as readonly string[]).includes(value);

export const canTransition = (from: ApplicationStatus, to: ApplicationStatus) => NEXT_STATUSES[from].includes(to);

/** Etapas para onde todas as inscrições podem ir de uma vez (a transição tem que valer para cada uma). */
export function commonTargets(statuses: readonly ApplicationStatus[]): ApplicationStatus[] {
  if (statuses.length === 0) return [];
  return STATUSES.filter((to) => statuses.every((from) => NEXT_STATUSES[from].includes(to)));
}
