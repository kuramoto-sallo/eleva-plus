"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { authorize } from "@/lib/auth/staff";
import { audit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteApplicationAndFiles } from "@/lib/applications/delete";
import { getRequest, requesterHash } from "@/lib/privacy/server";
import {
  CORRECTABLE_COLUMNS,
  COLUMN_LABELS,
  REFUSAL_REASONS,
  changedColumns,
  correctionSchema,
  correctionToRow,
  newRequestSchema,
  protocol,
  type CorrectableRow,
  type PrivacyRequest,
} from "@/lib/privacy/requests";

// Pedidos de titulares pela LGPD. Cada ação confere o papel no servidor antes de tudo. O registro
// (privacy_requests) e a correção dos dados são gravados com a chave secreta, porque a equipe não tem
// esses privilégios pela API; por isso o papel e o pedido são conferidos aqui, antes de qualquer escrita.
// Nada de dado pessoal em log, auditoria ou no registro do pedido: só IDs, enums e nomes de campos.

export type LgpdState = {
  ok: boolean;
  message: string | null;
  fieldErrors?: Record<string, string>;
  /** O que a pessoa digitou, para o formulário não voltar vazio depois de um erro. */
  values?: Record<string, string>;
};

/** Campos de texto do formulário (sem os ids ocultos), devolvidos quando há erro. */
function typed(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && !k.startsWith("$") && k !== "requestId" && k !== "applicationId") out[k] = v;
  }
  return out;
}

const NO_ACCESS: LgpdState = { ok: false, message: "Você não tem permissão para esta ação." };
const GENERIC: LgpdState = { ok: false, message: "Não foi possível salvar. Tente de novo." };
const CLOSED: LgpdState = { ok: false, message: "Este pedido já foi encerrado." };

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** Pedido aberto, do tipo esperado. null quando não existe ou não pode ser atendido. */
async function openRequest(id: unknown, kind: PrivacyRequest["kind"]) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return null;
  const request = await getRequest(parsed.data);
  if (!request || request.kind !== kind) return null;
  return request;
}

// ---------------------------------------------------------------------------
// Registrar
// ---------------------------------------------------------------------------

export async function createPrivacyRequest(_prev: LgpdState, formData: FormData): Promise<LgpdState> {
  const staff = await authorize();
  if (!staff) return NO_ACCESS;

  const parsed = newRequestSchema.safeParse({
    kind: formData.get("kind") ?? undefined,
    email: formData.get("email") ?? undefined,
    receivedOn: formData.get("receivedOn") ?? undefined,
    identityChecked: formData.get("identityChecked") ?? undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Confira os campos destacados.",
      fieldErrors: fieldErrors(parsed.error),
      values: typed(formData),
    };
  }
  const { kind, email, receivedOn } = parsed.data;

  // Busca exata pelo e-mail em todas as turmas, com a RLS de quem está logado.
  const supabase = await createClient();
  const { data: found, error: findError } = await supabase.from("applications").select("id").eq("email", email);
  if (findError) {
    console.error("lgpd.localizar", findError.code);
    return GENERIC;
  }
  const applicationIds = (found ?? []).map((a) => a.id as string);

  const { data, error } = await createAdminClient()
    .from("privacy_requests")
    .insert({
      kind,
      received_on: receivedOn,
      requester_hash: requesterHash(email),
      application_ids: applicationIds,
      details: { identity_checked: true },
      created_by: staff.userId,
    })
    .select("id, number")
    .single();
  if (error || !data) {
    console.error("lgpd.registrar", error?.code);
    return GENERIC;
  }

  await audit(staff.userId, "privacy.request", null, {
    request: data.id as string,
    kind,
    applications: applicationIds.length,
  });
  redirect(`/admin/lgpd/${data.id}`);
}

// ---------------------------------------------------------------------------
// Correção
// ---------------------------------------------------------------------------

export async function correctApplication(_prev: LgpdState, formData: FormData): Promise<LgpdState> {
  const staff = await authorize();
  if (!staff) return NO_ACCESS;

  const request = await openRequest(formData.get("requestId"), "correcao");
  if (!request) return { ok: false, message: "Pedido de correção não encontrado." };
  if (request.status !== "aberto") return CLOSED;
  const applicationId = String(formData.get("applicationId") ?? "");
  if (!request.application_ids.includes(applicationId)) {
    return { ok: false, message: "Esta inscrição não faz parte do pedido." };
  }

  const field = (name: string) => {
    const v = formData.get(name);
    return typeof v === "string" ? v : undefined;
  };
  const parsed = correctionSchema.safeParse({
    fullName: field("fullName"),
    email: field("email"),
    birthDate: field("birthDate"),
    phone: field("phone"),
    city: field("city"),
    state: field("state"),
    institution: field("institution"),
    course: field("course"),
    semester: field("semester"),
    graduationMonth: field("graduationMonth"),
    graduationYear: field("graduationYear"),
    interestArea: field("interestArea"),
    availability: field("availability"),
    linkedinUrl: field("linkedinUrl"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Confira os campos destacados.",
      fieldErrors: fieldErrors(parsed.error),
      values: typed(formData),
    };
  }
  const next = correctionToRow(parsed.data);

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("applications")
    .select(CORRECTABLE_COLUMNS.join(", "))
    .eq("id", applicationId)
    .maybeSingle();
  if (readError) {
    console.error("lgpd.correcao.ler", readError.code);
    return GENERIC;
  }
  if (!current) return { ok: false, message: "Esta inscrição já foi excluída." };

  const changed = changedColumns(current as unknown as Partial<CorrectableRow>, next);
  if (changed.length === 0) return { ok: false, message: "Nenhum dado foi alterado." };

  const admin = createAdminClient();
  const patch = Object.fromEntries(changed.map((c) => [c, next[c]]));
  const { error } = await admin.from("applications").update(patch).eq("id", applicationId);
  if (error) {
    console.error("lgpd.correcao", error.code);
    const values = typed(formData);
    if (error.code === "23505") {
      return { ok: false, message: "Já existe outra inscrição com esse e-mail na mesma turma.", values };
    }
    if (error.code === "23514")
      return { ok: false, message: "Algum valor não é aceito pelo cadastro. Confira.", values };
    return { ...GENERIC, values };
  }

  // Registro do pedido: só os nomes dos campos corrigidos (sem valores).
  const before = Array.isArray(request.details.corrected) ? (request.details.corrected as string[]) : [];
  const corrected = [...new Set([...before, ...changed])];
  const { error: logError } = await admin
    .from("privacy_requests")
    .update({ details: { ...request.details, corrected } })
    .eq("id", request.id);
  if (logError) console.error("lgpd.correcao.registro", logError.code);

  await audit(staff.userId, "privacy.correction", applicationId, {
    request: request.id,
    fields: changed.join(","),
  });
  refresh();
  return {
    ok: true,
    message: `Corrigido: ${changed.map((c) => COLUMN_LABELS[c]).join(", ")}. Encerre o pedido quando avisar o candidato.`,
  };
}

// ---------------------------------------------------------------------------
// Exclusão (só admin, como a exclusão avulsa)
// ---------------------------------------------------------------------------

export async function fulfillDeletion(_prev: LgpdState, formData: FormData): Promise<LgpdState> {
  const staff = await authorize(["admin"]);
  if (!staff) return { ok: false, message: "Só um Admin pode concluir a exclusão." };

  const confirm = String(formData.get("confirm") ?? "")
    .trim()
    .toUpperCase();
  if (confirm !== "EXCLUIR") return { ok: false, message: "Digite EXCLUIR para confirmar." };

  const request = await openRequest(formData.get("requestId"), "exclusao");
  if (!request) return { ok: false, message: "Pedido de exclusão não encontrado." };
  if (request.status !== "aberto") return CLOSED;

  let deleted = 0;
  let missing = 0;
  let failedFiles = 0;
  for (const id of request.application_ids) {
    const result = await deleteApplicationAndFiles(id);
    if (result.kind === "error") {
      return {
        ok: false,
        message: `Não foi possível excluir tudo (${deleted} de ${request.application_ids.length} excluídas). Tente de novo.`,
      };
    }
    if (result.kind === "missing") {
      missing++;
      continue;
    }
    deleted++;
    if (!result.filesRemoved) failedFiles += result.files;
    await audit(staff.userId, "application.delete", id, {
      status: result.status,
      files: result.files,
      files_removed: result.filesRemoved,
      request: request.id,
    });
  }

  const now = new Date().toISOString();
  const { error } = await createAdminClient()
    .from("privacy_requests")
    .update({
      status: "concluido",
      closed_by: staff.userId,
      closed_at: now,
      details: { ...request.details, deleted, already_missing: missing, files_pending: failedFiles },
    })
    .eq("id", request.id)
    .eq("status", "aberto");
  if (error) console.error("lgpd.exclusao.registro", error.code);

  await audit(staff.userId, "privacy.deletion", null, { request: request.id, deleted, already_missing: missing });
  refresh();
  const filesNote = failedFiles
    ? " Alguns arquivos não saíram agora; a rotina diária termina a remoção."
    : " Currículos e vídeos também foram apagados.";
  return {
    ok: true,
    message: `Pedido ${protocol(request)} concluído: ${deleted} inscrição${deleted === 1 ? "" : "ões"} excluída${deleted === 1 ? "" : "s"}.${deleted ? filesNote : ""}`,
  };
}

// ---------------------------------------------------------------------------
// Encerrar (acesso e correção atendidos, ou pedido recusado)
// ---------------------------------------------------------------------------

const closeSchema = z.discriminatedUnion("outcome", [
  z.object({ requestId: z.uuid(), outcome: z.literal("concluido") }),
  z.object({
    requestId: z.uuid(),
    outcome: z.literal("recusado"),
    reason: z.enum(Object.keys(REFUSAL_REASONS) as [keyof typeof REFUSAL_REASONS], {
      error: "Escolha o motivo da recusa.",
    }),
  }),
]);

export async function closePrivacyRequest(_prev: LgpdState, formData: FormData): Promise<LgpdState> {
  const staff = await authorize();
  if (!staff) return NO_ACCESS;

  const parsed = closeSchema.safeParse({
    requestId: formData.get("requestId"),
    outcome: formData.get("outcome"),
    reason: formData.get("reason") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Escolha como encerrar o pedido." };
  }
  const input = parsed.data;

  const request = await getRequest(input.requestId);
  if (!request) return { ok: false, message: "Pedido não encontrado." };
  if (request.status !== "aberto") return CLOSED;
  // Exclusão só termina como concluída pelo botão de excluir (que apaga de fato).
  if (request.kind === "exclusao" && input.outcome === "concluido") {
    return { ok: false, message: "Para concluir uma exclusão, use o botão Excluir dados." };
  }

  const reason = input.outcome === "recusado" ? input.reason : null;
  const { data, error } = await createAdminClient()
    .from("privacy_requests")
    .update({
      status: input.outcome,
      closed_by: staff.userId,
      closed_at: new Date().toISOString(),
      details: reason ? { ...request.details, reason } : request.details,
    })
    .eq("id", request.id)
    .eq("status", "aberto")
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("lgpd.encerrar", error.code);
    return error ? GENERIC : CLOSED;
  }

  await audit(staff.userId, "privacy.close", null, { request: request.id, outcome: input.outcome, reason });
  refresh();
  return { ok: true, message: input.outcome === "concluido" ? "Pedido concluído." : "Pedido recusado." };
}
