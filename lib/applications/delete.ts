import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { CANDIDATE_BUCKET } from "./storage";
import { isStatus, type ApplicationStatus } from "./status";

export type DeleteResult =
  | { kind: "deleted"; status: ApplicationStatus | null; files: number; filesRemoved: boolean }
  | { kind: "missing" }
  | { kind: "error" };

/**
 * Apaga uma inscrição e, só depois, o currículo e o vídeo (CLAUDE.md, regra 5). Usa a chave secreta:
 * quem chama já conferiu o papel de admin. Notas, avaliações e histórico saem junto (on delete cascade).
 * Se a remoção dos arquivos falhar, a rotina de órfãos tenta de novo no dia seguinte.
 */
export async function deleteApplicationAndFiles(id: string): Promise<DeleteResult> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("applications")
    .delete()
    .eq("id", id)
    .select("resume_path, video_path, status")
    .maybeSingle();
  if (error) {
    console.error("rh.exclusao", error.code);
    return { kind: "error" };
  }
  if (!data) return { kind: "missing" };

  const paths = [data.resume_path, data.video_path].filter((p): p is string => typeof p === "string" && p !== "");
  let filesRemoved = true;
  if (paths.length) {
    const { error: removeError } = await admin.storage.from(CANDIDATE_BUCKET).remove(paths);
    if (removeError) {
      filesRemoved = false;
      console.error("rh.exclusao.arquivos", removeError.name);
    }
  }
  return {
    kind: "deleted",
    status: isStatus(data.status) ? data.status : null,
    files: paths.length,
    filesRemoved,
  };
}
