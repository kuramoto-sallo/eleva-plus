"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { authorize } from "@/lib/auth/staff";
import { audit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { EVALUATION_STAGES } from "@/lib/applications/evaluations";

// Avaliações por etapa, critérios (só admin) e importação das notas da Mindsight. Cada ação confere o papel
// no servidor; a RLS e o trigger de validação no banco são a segunda barreira. Logs só com códigos.

export type ActionResult = { ok: boolean; message: string };

const NO_ACCESS: ActionResult = { ok: false, message: "Você não tem permissão para esta ação." };

// ---------------------------------------------------------------------------
// Avaliações
// ---------------------------------------------------------------------------

const evaluationSchema = z.object({
  id: z.uuid(),
  stage: z.enum(EVALUATION_STAGES),
  scores: z
    .record(z.uuid(), z.number().int().min(1).max(5))
    .refine((v) => Object.keys(v).length > 0, "Dê pelo menos uma nota.")
    .refine((v) => Object.keys(v).length <= 30, "Critérios demais."),
  comment: z
    .string()
    .trim()
    .max(2000, "O comentário pode ter até 2.000 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

/** Cria ou atualiza a avaliação de quem está logado para a etapa. */
export async function saveEvaluation(input: unknown): Promise<ActionResult> {
  const staff = await authorize();
  if (!staff) return NO_ACCESS;
  const parsed = evaluationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Avaliação inválida." };
  const { id, stage, scores, comment } = parsed.data;

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("application_evaluations")
    .select("id")
    .eq("application_id", id)
    .eq("stage", stage)
    .eq("evaluator_id", staff.userId)
    .maybeSingle();
  if (readError) {
    console.error("rh.avaliacao.leitura", readError.code);
    return { ok: false, message: "Não foi possível salvar a avaliação. Tente de novo." };
  }

  const { error } = existing
    ? await supabase.from("application_evaluations").update({ scores, comment }).eq("id", existing.id)
    : await supabase
        .from("application_evaluations")
        .insert({ application_id: id, stage, evaluator_id: staff.userId, scores, comment });
  if (error) {
    console.error("rh.avaliacao", error.code);
    // 23514: critério que não é da etapa ou nota fora de 1 a 5 (trigger do banco).
    return {
      ok: false,
      message:
        error.code === "23514"
          ? "Algum critério mudou. Recarregue a página e avalie de novo."
          : "Não foi possível salvar a avaliação. Tente de novo.",
    };
  }
  await audit(staff.userId, "application.evaluation", id, {
    stage,
    action: existing ? "update" : "add",
    criteria: Object.keys(scores).length,
  });
  refresh();
  return { ok: true, message: "Avaliação salva." };
}

export async function deleteEvaluation(input: unknown): Promise<ActionResult> {
  const staff = await authorize();
  if (!staff) return NO_ACCESS;
  const parsed = z.object({ id: z.uuid(), evaluationId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Avaliação inválida." };

  // A RLS só deixa apagar a própria avaliação (ou qualquer uma, se for admin).
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("application_evaluations")
    .delete()
    .eq("id", parsed.data.evaluationId)
    .eq("application_id", parsed.data.id)
    .select("stage")
    .maybeSingle();
  if (error) {
    console.error("rh.avaliacao.exclusao", error.code);
    return { ok: false, message: "Não foi possível apagar a avaliação. Tente de novo." };
  }
  if (!data) return { ok: false, message: "Você só pode apagar as suas avaliações." };
  await audit(staff.userId, "application.evaluation", parsed.data.id, {
    stage: data.stage as string,
    action: "delete",
  });
  refresh();
  return { ok: true, message: "Avaliação apagada." };
}

// ---------------------------------------------------------------------------
// Critérios (só admin)
// ---------------------------------------------------------------------------

const criterionFields = {
  label: z.string().trim().min(2, "O nome do critério precisa de pelo menos 2 letras.").max(80, "Nome longo demais."),
  description: z
    .string()
    .trim()
    .max(300, "A descrição pode ter até 300 caracteres.")
    .transform((v) => (v === "" ? null : v)),
  position: z.coerce.number().int().min(0).max(999).catch(0),
};

export async function createCriterion(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const staff = await authorize(["admin"]);
  if (!staff) return NO_ACCESS;
  const parsed = z
    .object({ stage: z.enum(EVALUATION_STAGES), ...criterionFields })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Critério inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("evaluation_criteria").insert(parsed.data).select("id").single();
  if (error) {
    console.error("rh.criterio", error.code);
    return {
      ok: false,
      message:
        error.code === "23505"
          ? "Já existe um critério com esse nome nesta etapa."
          : "Não foi possível criar o critério. Tente de novo.",
    };
  }
  await audit(staff.userId, "criteria.update", null, { criterion_id: data.id as string, action: "add" });
  refresh();
  return { ok: true, message: "Critério criado." };
}

export async function updateCriterion(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const staff = await authorize(["admin"]);
  if (!staff) return NO_ACCESS;
  const parsed = z
    .object({ id: z.uuid(), active: z.enum(["true", "false"]).transform((v) => v === "true"), ...criterionFields })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Critério inválido." };
  const { id, ...fields } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("evaluation_criteria")
    .update(fields)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("rh.criterio", error.code);
    return {
      ok: false,
      message:
        error?.code === "23505"
          ? "Já existe um critério com esse nome nesta etapa."
          : "Não foi possível salvar o critério. Tente de novo.",
    };
  }
  await audit(staff.userId, "criteria.update", null, { criterion_id: id, action: "update", active: fields.active });
  refresh();
  return {
    ok: true,
    message: fields.active ? "Critério salvo." : "Critério desativado. As avaliações antigas continuam.",
  };
}

// ---------------------------------------------------------------------------
// Importação das notas da Mindsight
// ---------------------------------------------------------------------------

const MAX_ROWS = 5000;

const importSchema = z.object({
  processId: z.uuid(),
  rows: z
    .array(
      z.object({
        email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
        score: z.number().min(0).max(100),
      }),
    )
    .min(1, "A planilha não tem linhas válidas.")
    .max(MAX_ROWS, `Envie no máximo ${MAX_ROWS} linhas por vez.`),
});

/** ran: a importação chegou a rodar no banco (para a tela listar quem não foi encontrado). */
export type ImportResult = ActionResult & { updated: string[]; ran: boolean };

/**
 * Grava as notas de uma turma. Casa pelo e-mail dentro da turma escolhida. Devolve os e-mails atualizados
 * (a tela compara com a planilha que o próprio RH enviou para mostrar quem não foi encontrado).
 */
export async function importScores(input: unknown): Promise<ImportResult> {
  const staff = await authorize();
  if (!staff) return { ...NO_ACCESS, updated: [], ran: false };
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Planilha inválida.", updated: [], ran: false };
  }
  const { processId, rows } = parsed.data;
  // E-mail repetido na planilha: vale a última linha.
  const unique = [
    ...new Map(rows.map((r) => [r.email, { email: r.email, score: Math.round(r.score * 100) / 100 }])).values(),
  ];

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_test_scores", { p_process_id: processId, p_rows: unique });
  if (error) {
    console.error("rh.importacao", error.code);
    return { ok: false, message: "Não foi possível importar as notas. Tente de novo.", updated: [], ran: false };
  }
  const updated = ((data ?? []) as { email: string }[]).map((r) => r.email);
  await audit(staff.userId, "score.import", null, {
    process_id: processId,
    rows: unique.length,
    updated: updated.length,
    not_found: unique.length - updated.length,
  });
  if (updated.length > 0) refresh();
  return {
    ok: updated.length > 0,
    message:
      updated.length > 0
        ? `${updated.length} nota${updated.length === 1 ? "" : "s"} importada${updated.length === 1 ? "" : "s"}.`
        : "Nenhum e-mail da planilha foi encontrado nesta turma.",
    updated,
    ran: true,
  };
}
