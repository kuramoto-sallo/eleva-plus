"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { authorize } from "@/lib/auth/staff";
import { audit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { getApplication, listCriteria, listEvaluations, listNotes, staffNames } from "@/lib/applications/queries";
import { applyStatusChange } from "@/lib/applications/status-change";
import { STATUS_LABELS, STATUSES } from "@/lib/applications/status";
import type { ApplicationDetail, NoteItem, StatusHistoryItem } from "@/lib/applications/queries";
import type { Criterion, Evaluation } from "@/lib/applications/evaluations";

// Ações do quadro do RH (kanban). Cada uma confere o papel no servidor antes de tudo; a RLS e o
// trigger de transição no banco são a segunda barreira. Logs só com códigos, nunca dados pessoais.

/** Limite por envio: o RH move uma coluna de cada vez, e cada candidato recebe um e-mail. */
const MAX_BULK = 200;

export type MoveResult = {
  ok: boolean;
  message: string;
  moved: number;
  emailFailed: number;
  skipped: number;
};

const moveSchema = z.object({
  items: z
    .array(z.object({ id: z.uuid(), from: z.enum(STATUSES) }))
    .min(1)
    .max(MAX_BULK),
  to: z.enum(STATUSES),
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Move uma ou várias inscrições para a mesma etapa. Cada uma traz o status que o RH viu ("from"):
 * se mudou nesse meio-tempo, fica de fora (nada de e-mail duplicado). Um por vez, em ordem, para o
 * e-mail e a auditoria de cada candidato.
 */
export async function moveApplications(input: unknown): Promise<MoveResult> {
  const staff = await authorize();
  if (!staff)
    return { ok: false, message: "Você não tem permissão para esta ação.", moved: 0, emailFailed: 0, skipped: 0 };

  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: `Escolha de 1 a ${MAX_BULK} candidatos e a etapa de destino.`,
      moved: 0,
      emailFailed: 0,
      skipped: 0,
    };
  }
  const { items, to } = parsed.data;
  const unique = [...new Map(items.map((i) => [i.id, i])).values()];

  let moved = 0;
  let emailFailed = 0;
  let skipped = 0;
  let errors = 0;
  for (const item of unique) {
    const result = await applyStatusChange(staff.userId, item.id, item.from, to);
    if (result === "moved" || result === "moved_no_email") moved++;
    else if (result === "email_failed") {
      moved++;
      emailFailed++;
    } else if (result === "error") errors++;
    else skipped++;
  }
  if (moved > 0) refresh();

  const parts = [`${plural(moved, "candidato movido", "candidatos movidos")} para ${STATUS_LABELS[to]}.`];
  if (emailFailed) parts.push(`${plural(emailFailed, "e-mail não foi enviado", "e-mails não foram enviados")}.`);
  if (skipped)
    parts.push(
      `${plural(skipped, "ficou de fora porque mudou de etapa", "ficaram de fora porque mudaram de etapa")} enquanto você editava.`,
    );
  if (errors) parts.push(`${plural(errors, "não pôde ser salvo", "não puderam ser salvos")}. Tente de novo.`);
  return { ok: moved > 0 && errors === 0, message: parts.join(" "), moved, emailFailed, skipped: skipped + errors };
}

/** Sem os caminhos do Storage: o navegador só precisa saber se há vídeo enviado. */
export type PanelApplication = Omit<ApplicationDetail, "resume_path" | "video_path"> & { has_video_file: boolean };

export type PanelData = {
  application: PanelApplication;
  history: (StatusHistoryItem & { changed_by_name: string | null })[];
  notes: (NoteItem & { author_name: string | null; mine: boolean })[];
  criteria: Criterion[];
  evaluations: (Evaluation & { evaluator_name: string | null; mine: boolean })[];
  canDeleteAnyNote: boolean;
};

/** Dados do painel lateral de um candidato. Abrir o painel conta como ver a inscrição (auditoria). */
export async function loadPanel(id: unknown): Promise<PanelData | null> {
  const staff = await authorize();
  if (!staff) return null;
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return null;

  const [result, notes, criteria, evaluations] = await Promise.all([
    getApplication(parsed.data),
    listNotes(parsed.data),
    listCriteria(),
    listEvaluations(parsed.data),
  ]);
  if (!result) return null;

  const people = [
    ...new Set(
      [
        ...result.history.map((h) => h.changed_by),
        ...notes.map((n) => n.author_id),
        ...evaluations.map((e) => e.evaluator_id),
      ].filter((v): v is string => !!v),
    ),
  ];
  const [names] = await Promise.all([staffNames(people), audit(staff.userId, "application.view", parsed.data)]);
  const { resume_path: _resume, video_path, ...application } = result.application;
  void _resume;
  return {
    application: { ...application, has_video_file: !!video_path },
    history: result.history.map((h) => ({
      ...h,
      changed_by_name: h.changed_by ? (names.get(h.changed_by) ?? null) : null,
    })),
    notes: notes.map((n) => ({
      ...n,
      author_name: n.author_id ? (names.get(n.author_id) ?? null) : null,
      mine: n.author_id === staff.userId,
    })),
    criteria,
    evaluations: evaluations.map((e) => ({
      ...e,
      evaluator_name: e.evaluator_id ? (names.get(e.evaluator_id) ?? null) : null,
      mine: e.evaluator_id === staff.userId,
    })),
    canDeleteAnyNote: staff.role === "admin",
  };
}

export type NoteResult = { ok: boolean; message: string | null };

const noteSchema = z.object({
  id: z.uuid(),
  body: z.string().trim().min(1, "Escreva a anotação.").max(2000, "A anotação pode ter até 2.000 caracteres."),
});

export async function addNote(input: unknown): Promise<NoteResult> {
  const staff = await authorize();
  if (!staff) return { ok: false, message: "Você não tem permissão para esta ação." };
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Escreva a anotação." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("application_notes")
    .insert({ application_id: parsed.data.id, author_id: staff.userId, body: parsed.data.body });
  if (error) {
    console.error("rh.nota", error.code);
    return { ok: false, message: "Não foi possível salvar a anotação. Tente de novo." };
  }
  await audit(staff.userId, "application.note", parsed.data.id, { action: "add" });
  return { ok: true, message: "Anotação salva." };
}

export async function deleteNote(input: unknown): Promise<NoteResult> {
  const staff = await authorize();
  if (!staff) return { ok: false, message: "Você não tem permissão para esta ação." };
  const parsed = z.object({ id: z.uuid(), noteId: z.number().int().positive() }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Anotação inválida." };

  // A RLS só deixa apagar a própria nota (ou qualquer uma, se for admin).
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("application_notes")
    .delete()
    .eq("id", parsed.data.noteId)
    .eq("application_id", parsed.data.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("rh.nota.exclusao", error.code);
    return { ok: false, message: "Não foi possível apagar a anotação. Tente de novo." };
  }
  if (!data) return { ok: false, message: "Você só pode apagar as suas anotações." };
  await audit(staff.userId, "application.note", parsed.data.id, { action: "delete", note_id: parsed.data.noteId });
  return { ok: true, message: "Anotação apagada." };
}
