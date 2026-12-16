import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApplicationFilters } from "./filters";
import { adultCutoff, PAGE_SIZE } from "./filters";
import { todayInSaoPaulo } from "@/lib/validation/birth-date";
import type { ApplicationStatus } from "./status";
import type { Criterion, Evaluation } from "./evaluations";

// Leituras da área do RH. Sempre com o cliente do usuário: a RLS só libera quem é da equipe.
// Quem chama já passou por requireStaff/authorize.

export type Process = { id: string; name: string; opens_at: string; closes_at: string; ends_at: string | null };

export type ApplicationListItem = {
  id: string;
  created_at: string;
  full_name: string;
  email: string;
  city: string;
  state: string;
  course: string;
  institution: string;
  interest_area: string;
  availability: string;
  status: ApplicationStatus;
  test_score: number | null;
};

export type ApplicationDetail = ApplicationListItem & {
  process_id: string;
  updated_at: string;
  phone: string;
  birth_date: string | null;
  semester: number;
  graduation_month: number;
  graduation_year: number;
  linkedin_url: string | null;
  resume_path: string;
  video_path: string | null;
  video_url: string | null;
  consent_version: string;
  consent_at: string;
};

export type StatusHistoryItem = {
  id: number;
  from_status: ApplicationStatus | null;
  to_status: ApplicationStatus;
  changed_by: string | null;
  changed_at: string;
};

const LIST_COLUMNS =
  "id, created_at, full_name, email, city, state, course, institution, interest_area, availability, status, test_score";

export async function listProcesses(): Promise<Process[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("selection_processes")
    .select("id, name, opens_at, closes_at, ends_at")
    .order("opens_at", { ascending: false });
  if (error) throw new Error(`processos: ${error.code}`);
  return (data ?? []) as Process[];
}

type Filterable<Q> = {
  eq(column: string, value: string | number): Q;
  gt(column: string, value: string): Q;
  lte(column: string, value: string | number): Q;
  gte(column: string, value: string | number): Q;
  or(filters: string): Q;
};

function applyFilters<Q extends Filterable<Q>>(query: Q, f: ApplicationFilters): Q {
  let q = query;
  if (f.processId) q = q.eq("process_id", f.processId);
  if (f.status) q = q.eq("status", f.status);
  if (f.area) q = q.eq("interest_area", f.area);
  if (f.shift) q = q.eq("availability", f.shift);
  if (f.age) {
    // Sem data de nascimento (inscrições antigas) não entra em nenhum dos dois grupos.
    const cutoff = adultCutoff(todayInSaoPaulo());
    q = f.age === "menor" ? q.gt("birth_date", cutoff) : q.lte("birth_date", cutoff);
  }
  if (f.graduation === "2027") q = q.eq("graduation_year", 2027);
  if (f.graduation === "2028-1") q = q.eq("graduation_year", 2028).lte("graduation_month", 6);
  if (f.graduation === "2028-2") q = q.eq("graduation_year", 2028).gte("graduation_month", 7);
  if (f.graduation === "2029") q = q.eq("graduation_year", 2029);
  // sanitizeSearch já tirou vírgulas, parênteses e curingas: não dá para injetar filtro.
  if (f.search) q = q.or(`full_name.ilike.%${f.search}%,email.ilike.%${f.search}%,course.ilike.%${f.search}%`);
  return q;
}

export async function listApplications(f: ApplicationFilters) {
  const supabase = await createClient();
  const from = (f.page - 1) * PAGE_SIZE;
  const query = supabase.from("applications").select(LIST_COLUMNS, { count: "exact" });
  const { data, count, error } = await applyFilters(query, f)
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (error && error.code !== "PGRST103") throw new Error(`inscricoes: ${error.code}`);
  return { items: (data ?? []) as unknown as ApplicationListItem[], total: count ?? 0 };
}

/** Todas as inscrições do filtro, em lotes de 1000 (limite do PostgREST). Para a exportação. */
export async function listAllApplications(f: ApplicationFilters): Promise<ApplicationDetail[]> {
  const supabase = await createClient();
  const rows: ApplicationDetail[] = [];
  const BATCH = 1000;
  for (let from = 0; ; from += BATCH) {
    const query = supabase.from("applications").select("*");
    const { data, error } = await applyFilters(query, { ...f, page: 1 })
      .order("created_at")
      .order("id")
      .range(from, from + BATCH - 1);
    if (error) throw new Error(`exportacao: ${error.code}`);
    rows.push(...((data ?? []) as unknown as ApplicationDetail[]));
    if (!data || data.length < BATCH) return rows;
  }
}

export type BoardItem = {
  id: string;
  full_name: string;
  course: string;
  institution: string;
  interest_area: string;
  availability: string;
  birth_date: string | null;
  status: ApplicationStatus;
  test_score: number | null;
  furthest_stage: number;
  evaluation_average: number | null;
};

// furthest_stage e evaluation_average são campos calculados (funções no banco), lidos como colunas.
const BOARD_COLUMNS =
  "id, full_name, course, institution, interest_area, availability, birth_date, status, test_score, furthest_stage, evaluation_average";

/**
 * Inscrições do quadro (uma turma), em lotes de 1000. O filtro de status não vale aqui: o quadro
 * mostra todas as etapas. Só colunas leves; o resto vem ao abrir o painel do candidato.
 */
export async function listBoard(f: ApplicationFilters): Promise<BoardItem[]> {
  const supabase = await createClient();
  const rows: BoardItem[] = [];
  const BATCH = 1000;
  for (let from = 0; ; from += BATCH) {
    const query = supabase.from("applications").select(BOARD_COLUMNS);
    const { data, error } = await applyFilters(query, { ...f, status: undefined, page: 1 })
      .order("created_at")
      .order("id")
      .range(from, from + BATCH - 1);
    if (error) throw new Error(`quadro: ${error.code}`);
    rows.push(...((data ?? []) as unknown as BoardItem[]));
    if (!data || data.length < BATCH) return rows;
  }
}

export type NoteItem = { id: number; author_id: string | null; body: string; created_at: string };

export async function listNotes(applicationId: string): Promise<NoteItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("application_notes")
    .select("id, author_id, body, created_at")
    .eq("application_id", applicationId)
    .order("created_at");
  if (error) throw new Error(`notas: ${error.code}`);
  return (data ?? []) as NoteItem[];
}

export async function getApplication(id: string) {
  const supabase = await createClient();
  const [{ data, error }, { data: history }] = await Promise.all([
    supabase.from("applications").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("application_status_history")
      .select("id, from_status, to_status, changed_by, changed_at")
      .eq("application_id", id)
      .order("changed_at"),
  ]);
  if (error) throw new Error(`inscricao: ${error.code}`);
  if (!data) return null;
  return {
    application: data as unknown as ApplicationDetail,
    history: (history ?? []) as StatusHistoryItem[],
  };
}

/**
 * Nomes da equipe para o histórico e as notas. O RH não lê staff_members dos colegas (RLS), então
 * usa a chave secreta: só chame depois de authorize/requireStaff. Devolve só id → nome.
 */
export async function staffNames(ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const { data } = await createAdminClient().from("staff_members").select("user_id, full_name").in("user_id", ids);
  return new Map((data ?? []).map((m) => [m.user_id as string, m.full_name as string]));
}

export async function listCriteria(): Promise<Criterion[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("evaluation_criteria")
    .select("id, stage, label, description, position, active")
    .order("stage")
    .order("position")
    .order("label");
  if (error) throw new Error(`criterios: ${error.code}`);
  return (data ?? []) as Criterion[];
}

export async function listEvaluations(applicationId: string): Promise<Evaluation[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("application_evaluations")
    .select("id, stage, evaluator_id, scores, comment, updated_at")
    .eq("application_id", applicationId)
    .order("created_at");
  if (error) throw new Error(`avaliacoes: ${error.code}`);
  return (data ?? []) as Evaluation[];
}
