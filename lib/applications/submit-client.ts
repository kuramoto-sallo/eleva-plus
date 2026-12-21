"use client";

import { finishApplication, startApplication } from "@/app/actions/inscricao";
import { createClient } from "@/lib/supabase/client";
import { CANDIDATE_BUCKET } from "./storage";
import type { ApplicationInput } from "@/lib/validation/application";

export type SubmitResult = { ok: true } | { ok: false; message: string };
type Progress = (stage: "preparando" | "curriculo" | "finalizando") => void;

const meta = (f: File) => ({ name: f.name, type: f.type, size: f.size });

/** Fluxo do navegador: pede a URL assinada, sobe o currículo direto no Storage e confirma a inscrição. */
export async function submitApplication(
  data: ApplicationInput,
  resume: File,
  turnstileToken: string,
  onProgress: Progress,
): Promise<SubmitResult> {
  onProgress("preparando");
  const start = await startApplication({ data, resume: meta(resume), turnstileToken });
  if (!start.ok) return start;

  onProgress("curriculo");
  const { error } = await createClient()
    .storage.from(CANDIDATE_BUCKET)
    .uploadToSignedUrl(start.upload.path, start.upload.token, resume, { contentType: "application/pdf" });
  if (error) {
    return { ok: false, message: "Não foi possível enviar o currículo. Verifique sua conexão e tente de novo." };
  }

  onProgress("finalizando");
  return finishApplication({ applicationId: start.applicationId, data });
}
