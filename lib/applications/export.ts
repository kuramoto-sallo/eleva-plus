import { toCsv } from "@/lib/security/csv";
import { formatBirthDate } from "@/lib/validation/birth-date";
import { areaLabel, formatDateTime, formatPhone, shiftLabel } from "./labels";
import { STATUS_LABELS, isStatus } from "./status";

// Colunas da planilha do RH. Sem caminhos de arquivo (só servem dentro do sistema).
// Há duas versões: completa e sem contatos (sem e-mail, telefone e LinkedIn).
// Toda célula passa por lib/security/csv.ts (CLAUDE.md, regra 6).

export type ExportRow = {
  id: string;
  created_at: string;
  full_name: string;
  birth_date: string | null;
  email: string;
  phone: string;
  city: string;
  state: string;
  institution: string;
  course: string;
  semester: number;
  graduation_month: number;
  graduation_year: number;
  interest_area: string;
  availability: string;
  linkedin_url: string | null;
  video_path: string | null;
  video_url: string | null;
  status: string;
  test_score: number | null;
};

export const EXPORT_HEADERS = [
  "ID",
  "Data da inscrição",
  "Nome",
  "Data de nascimento",
  "E-mail",
  "Telefone",
  "Cidade",
  "UF",
  "Instituição",
  "Curso",
  "Semestre",
  "Conclusão prevista",
  "Área de interesse",
  "Turno",
  "LinkedIn",
  "Vídeo",
  "Status",
  "Nota dos testes",
] as const;

export function exportRow(a: ExportRow): unknown[] {
  return [
    a.id,
    formatDateTime(a.created_at),
    a.full_name,
    formatBirthDate(a.birth_date) || null,
    a.email,
    formatPhone(a.phone),
    a.city,
    a.state,
    a.institution,
    a.course,
    a.semester,
    `${String(a.graduation_month).padStart(2, "0")}/${a.graduation_year}`,
    areaLabel(a.interest_area),
    shiftLabel(a.availability),
    a.linkedin_url,
    a.video_url ?? (a.video_path ? "Arquivo enviado (ver no sistema)" : null),
    isStatus(a.status) ? STATUS_LABELS[a.status] : a.status,
    a.test_score === null ? null : String(a.test_score).replace(".", ","),
  ];
}

/**
 * Colunas de contato. A versão "sem contatos" tira as três: serve para circular a planilha (por exemplo,
 * com gestores das áreas) sem expor como falar com o candidato fora do processo (LGPD, minimização).
 */
export const CONTACT_HEADERS = [
  "E-mail",
  "Telefone",
  "LinkedIn",
] as const satisfies readonly (typeof EXPORT_HEADERS)[number][];

export type ExportOptions = { contacts: boolean };

export function applicationsCsv(rows: readonly ExportRow[], { contacts }: ExportOptions = { contacts: true }) {
  if (contacts) return toCsv(EXPORT_HEADERS, rows.map(exportRow));
  const keep = EXPORT_HEADERS.map((h, i) => ((CONTACT_HEADERS as readonly string[]).includes(h) ? -1 : i)).filter(
    (i) => i >= 0,
  );
  return toCsv(
    keep.map((i) => EXPORT_HEADERS[i]),
    rows.map((r) => {
      const cells = exportRow(r);
      return keep.map((i) => cells[i]);
    }),
  );
}
