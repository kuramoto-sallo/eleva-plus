import { z } from "zod";
import { MACRO_AREAS, SHIFTS } from "@/lib/validation/application";
import { STATUSES } from "./status";

// Filtros do quadro e da lista do RH. Só IDs e valores de enum vão para a URL. A busca (nome, e-mail)
// é dado pessoal: fica num cookie httpOnly de /admin, nunca na URL nem em log (CLAUDE.md, LGPD).

export const SEARCH_COOKIE = "rh_busca";

export const PAGE_SIZE = 25;

/** Páginas que podem receber os filtros (destino do formulário). */
export const FILTER_PAGES = ["/admin", "/admin/lista"] as const;
export type FilterPage = (typeof FILTER_PAGES)[number];

export const AGE_GROUPS = [
  { value: "menor", label: "Menores de 18" },
  { value: "maior", label: "18 anos ou mais" },
] as const;

/** Formatura de jan/2027 a dez/2029 (regra do formulário). */
export const GRADUATION_GROUPS = [
  { value: "2027", label: "2027" },
  { value: "2028-1", label: "Jan a jun/2028" },
  { value: "2028-2", label: "Jul a dez/2028" },
  { value: "2029", label: "2029" },
] as const;

const areaValues = MACRO_AREAS.map((a) => a.value) as [string, ...string[]];
const shiftValues = SHIFTS.map((s) => s.value) as [string, ...string[]];

const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => {
    const value = first(v);
    return value === "" || value === undefined ? undefined : value;
  }, schema.optional().catch(undefined));

const filtersSchema = z.object({
  processo: optional(z.uuid()),
  status: optional(z.enum(STATUSES)),
  area: optional(z.enum(areaValues)),
  turno: optional(z.enum(shiftValues)),
  idade: optional(z.enum(["menor", "maior"])),
  formatura: optional(z.enum(["2027", "2028-1", "2028-2", "2029"])),
  pagina: z.preprocess(first, z.coerce.number().int().min(1).max(10_000).catch(1)),
});

export type ApplicationFilters = {
  processId?: string;
  status?: (typeof STATUSES)[number];
  area?: (typeof MACRO_AREAS)[number]["value"];
  shift?: (typeof SHIFTS)[number]["value"];
  age?: (typeof AGE_GROUPS)[number]["value"];
  graduation?: (typeof GRADUATION_GROUPS)[number]["value"];
  search?: string;
  page: number;
};

/**
 * Remove da busca tudo que tem significado na sintaxe de filtros do PostgREST
 * (vírgula, parênteses, aspas, curingas, dois-pontos e barra invertida).
 */
export function sanitizeSearch(raw: string): string | undefined {
  const cleaned = raw
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}@.\-_ ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned.length >= 2 ? cleaned : undefined;
}

export function parseFilters(
  params: Record<string, string | string[] | undefined>,
  rawSearch?: string | null,
): ApplicationFilters {
  const f = filtersSchema.parse(params);
  return {
    processId: f.processo,
    status: f.status,
    area: f.area as ApplicationFilters["area"],
    shift: f.turno as ApplicationFilters["shift"],
    age: f.idade,
    graduation: f.formatura,
    search: rawSearch ? sanitizeSearch(rawSearch) : undefined,
    page: f.pagina,
  };
}

/** Monta a query string (links de página, exportação e quadro). A busca nunca entra. */
export function filtersToQuery(f: Partial<ApplicationFilters>, extra: Record<string, string> = {}): string {
  const qs = new URLSearchParams();
  if (f.processId) qs.set("processo", f.processId);
  if (f.status) qs.set("status", f.status);
  if (f.area) qs.set("area", f.area);
  if (f.shift) qs.set("turno", f.shift);
  if (f.age) qs.set("idade", f.age);
  if (f.graduation) qs.set("formatura", f.graduation);
  if (f.page && f.page > 1) qs.set("pagina", String(f.page));
  for (const [k, v] of Object.entries(extra)) qs.set(k, v);
  const s = qs.toString();
  return s ? `?${s}` : "";
}

/**
 * Data de corte para "menor de 18": quem nasceu depois de hoje − 18 anos ainda não fez 18.
 * `today` em "AAAA-MM-DD" (fuso de São Paulo). 29/02 vira 28/02 em ano não bissexto.
 */
export function adultCutoff(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const year = y - 18;
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${year}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
