import "server-only";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email/send";
import { phaseEmail } from "@/lib/email/templates";
import { createClient } from "@/lib/supabase/server";
import { canTransition, type ApplicationStatus } from "./status";

export type StatusChangeResult = "moved" | "moved_no_email" | "email_failed" | "invalid" | "stale" | "error";

/**
 * Muda o status de uma inscrição, manda o e-mail da fase e registra na auditoria.
 * Quem chama já conferiu o papel (authorize). A RLS e o trigger de transição no banco são a
 * segunda barreira. Não é Server Action: fica fora de "use server" para não virar endpoint.
 */
export async function applyStatusChange(
  actorId: string,
  id: string,
  from: ApplicationStatus,
  to: ApplicationStatus,
): Promise<StatusChangeResult> {
  if (!canTransition(from, to)) return "invalid";

  const supabase = await createClient();
  // .eq("status", from): se outra pessoa mudou antes, nada é atualizado (e nenhum e-mail sai duas vezes).
  const { data, error } = await supabase
    .from("applications")
    .update({ status: to })
    .eq("id", id)
    .eq("status", from)
    .select("full_name, email")
    .maybeSingle();
  if (error) {
    if (error.code === "23514") return "invalid";
    console.error("rh.status", error.code);
    return "error";
  }
  if (!data) return "stale";

  const email = phaseEmail(from, to, String(data.full_name).split(" ")[0]);
  const emailSent = email ? await sendEmail({ to: data.email as string, ...email }) : false;
  await audit(actorId, "application.status_change", id, { from, to, email_sent: emailSent });
  if (!email) return "moved_no_email";
  return emailSent ? "moved" : "email_failed";
}
