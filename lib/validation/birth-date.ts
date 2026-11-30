// Data de nascimento (decisão de 30/11/2026): confirma a idade mínima do estágio e indica ao RH quem é
// menor de idade. Os limites espelham o check applications_birth_date_range do banco.

export const MIN_AGE = 16;
export const BIRTH_DATE_MIN = "1930-01-01";
export const BIRTH_DATE_MAX = "2012-12-31";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Lê "AAAA-MM-DD" e devolve [ano, mês, dia] se for uma data que existe no calendário. */
export function parseIsoDate(value: string): [number, number, number] | null {
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return [y, mo, d];
}

/** Hoje no fuso de São Paulo, em "AAAA-MM-DD" (o servidor roda em UTC). */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

/** Idade completa em `today` ("AAAA-MM-DD") de quem nasceu em `birth` ("AAAA-MM-DD"). */
export function ageOn(birth: string, today: string): number | null {
  const b = parseIsoDate(birth);
  const t = parseIsoDate(today);
  if (!b || !t) return null;
  let age = t[0] - b[0];
  if (t[1] < b[1] || (t[1] === b[1] && t[2] < b[2])) age -= 1;
  return age;
}

/** "AAAA-MM-DD" → "DD/MM/AAAA", para o painel e a exportação. */
export function formatBirthDate(value: string | null | undefined): string {
  const p = value ? parseIsoDate(value) : null;
  if (!p) return "";
  return `${String(p[2]).padStart(2, "0")}/${String(p[1]).padStart(2, "0")}/${p[0]}`;
}
