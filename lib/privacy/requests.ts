import { z } from "zod";
import { educationSchema, interestsSchema, personalSchema } from "@/lib/validation/application";
import { parseIsoDate, todayInSaoPaulo } from "@/lib/validation/birth-date";

// Pedidos de titulares pela LGPD (art. 18): acesso, correção e exclusão dos dados do candidato.
// Migration: supabase/migrations/20261201120000_pedidos_lgpd.sql. Guia do RH: docs/operacao/pedidos-lgpd.md.

export const REQUEST_KINDS = ["acesso", "correcao", "exclusao"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export const REQUEST_KIND_LABELS: Record<RequestKind, string> = {
  acesso: "Acesso aos dados",
  correcao: "Correção de dados",
  exclusao: "Exclusão dos dados",
};

export const REQUEST_STATUSES = ["aberto", "concluido", "recusado"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  aberto: "Aberto",
  concluido: "Concluído",
  recusado: "Recusado",
};

/** Motivos para recusar. Ficam no registro (details.reason), por isso são enums e não texto livre. */
export const REFUSAL_REASONS = {
  identidade: "Não deu para confirmar que o pedido veio do titular",
  sem_dados: "Não há inscrição com esse e-mail",
  duplicado: "Pedido repetido (já atendido em outro protocolo)",
} as const;
export type RefusalReason = keyof typeof REFUSAL_REASONS;

/** Prazo da resposta completa (LGPD, art. 19, II): 15 dias a partir do pedido. */
export const DEADLINE_DAYS = 15;

export type PrivacyRequest = {
  id: string;
  number: number;
  kind: RequestKind;
  status: RequestStatus;
  received_on: string;
  application_ids: string[];
  details: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  closed_by: string | null;
  closed_at: string | null;
};

/** Protocolo mostrado ao candidato: LGPD-2026-0007 (ano do pedido + número sequencial). */
export function protocol(r: Pick<PrivacyRequest, "number" | "received_on">): string {
  return `LGPD-${r.received_on.slice(0, 4)}-${String(r.number).padStart(4, "0")}`;
}

/** Último dia do prazo, em "AAAA-MM-DD". */
export function dueDate(receivedOn: string): string {
  const p = parseIsoDate(receivedOn);
  if (!p) return receivedOn;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + DEADLINE_DAYS));
  return d.toISOString().slice(0, 10);
}

/** Dias que faltam para o prazo (negativo = atrasado). `today` em "AAAA-MM-DD", fuso de São Paulo. */
export function daysLeft(receivedOn: string, today: string = todayInSaoPaulo()): number {
  const due = parseIsoDate(dueDate(receivedOn));
  const t = parseIsoDate(today);
  if (!due || !t) return 0;
  return Math.round((Date.UTC(due[0], due[1] - 1, due[2]) - Date.UTC(t[0], t[1] - 1, t[2])) / 86_400_000);
}

// ---------------------------------------------------------------------------
// Registro do pedido
// ---------------------------------------------------------------------------

export const newRequestSchema = z.object({
  kind: z.enum(REQUEST_KINDS, { error: "Escolha o tipo de pedido." }),
  email: personalSchema.shape.email,
  receivedOn: z
    .string({ error: "Informe a data do pedido." })
    .trim()
    .refine((v) => parseIsoDate(v) !== null, "Informe uma data válida.")
    .refine((v) => v >= "2026-11-01", "A data do pedido não pode ser antes das inscrições.")
    .refine((v) => v <= todayInSaoPaulo(), "A data do pedido não pode ser no futuro."),
  identityChecked: z.literal("on", { error: "Confirme que o pedido veio do e-mail da inscrição." }),
});

// ---------------------------------------------------------------------------
// Correção: os mesmos schemas do formulário de inscrição (CLAUDE.md, regra 7)
// ---------------------------------------------------------------------------

export const correctionSchema = personalSchema.extend(interestsSchema.shape).and(educationSchema);
export type CorrectionInput = z.input<typeof correctionSchema>;

/** Colunas que a correção pode mudar. Arquivos, consentimento, status e notas ficam como estão. */
export const CORRECTABLE_COLUMNS = [
  "full_name",
  "email",
  "phone",
  "birth_date",
  "city",
  "state",
  "institution",
  "course",
  "semester",
  "graduation_month",
  "graduation_year",
  "interest_area",
  "availability",
  "linkedin_url",
] as const;
export type CorrectableColumn = (typeof CORRECTABLE_COLUMNS)[number];
export type CorrectableRow = Record<CorrectableColumn, string | number | null>;

export const COLUMN_LABELS: Record<CorrectableColumn, string> = {
  full_name: "Nome",
  email: "E-mail",
  phone: "Telefone",
  birth_date: "Data de nascimento",
  city: "Cidade",
  state: "UF",
  institution: "Instituição",
  course: "Curso",
  semester: "Semestre",
  graduation_month: "Mês de conclusão",
  graduation_year: "Ano de conclusão",
  interest_area: "Área de interesse",
  availability: "Turno",
  linkedin_url: "LinkedIn",
};

/** Saída validada do formulário de correção → colunas de applications. */
export function correctionToRow(v: z.output<typeof correctionSchema>): CorrectableRow {
  return {
    full_name: v.fullName,
    email: v.email,
    phone: v.phone,
    birth_date: v.birthDate,
    city: v.city,
    state: v.state,
    institution: v.institution,
    course: v.course,
    semester: v.semester,
    graduation_month: v.graduationMonth,
    graduation_year: v.graduationYear,
    interest_area: v.interestArea,
    availability: v.availability,
    linkedin_url: v.linkedinUrl ?? null,
  };
}

/** Só as colunas que mudaram. A auditoria e o registro do pedido guardam os nomes, nunca os valores. */
export function changedColumns(current: Partial<CorrectableRow>, next: CorrectableRow): CorrectableColumn[] {
  return CORRECTABLE_COLUMNS.filter((c) => String(current[c] ?? "") !== String(next[c] ?? ""));
}
