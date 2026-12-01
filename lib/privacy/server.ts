import "server-only";
import { createHmac } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";
import type { PrivacyRequest } from "./requests";

// Leituras dos pedidos LGPD. Sempre com o cliente do usuário (a RLS só libera a equipe).
// Quem chama já passou por requireStaff/authorize.

const REQUEST_COLUMNS =
  "id, number, kind, status, received_on, application_ids, details, created_by, created_at, closed_by, closed_at";

/** Hash do e-mail do titular com chave do servidor: acha pedidos da mesma pessoa sem guardar o e-mail. */
export function requesterHash(email: string): string {
  return createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY)
    .update(`titular:${email.trim().toLowerCase()}`)
    .digest("hex");
}

export async function listRequests(): Promise<PrivacyRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("privacy_requests")
    .select(REQUEST_COLUMNS)
    .order("status")
    .order("received_on", { ascending: false })
    .order("number", { ascending: false })
    .limit(200);
  if (error) throw new Error(`pedidos: ${error.code}`);
  return (data ?? []) as PrivacyRequest[];
}

export async function getRequest(id: string): Promise<PrivacyRequest | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("privacy_requests").select(REQUEST_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`pedido: ${error.code}`);
  return (data as PrivacyRequest | null) ?? null;
}

export type LinkedApplication = {
  id: string;
  process_id: string;
  created_at: string;
  full_name: string;
  status: string;
};

/** Inscrições ligadas ao pedido que ainda existem (as excluídas somem daqui, mas ficam no registro). */
export async function linkedApplications(ids: string[]): Promise<LinkedApplication[]> {
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select("id, process_id, created_at, full_name, status")
    .in("id", ids)
    .order("created_at");
  if (error) throw new Error(`pedido.inscricoes: ${error.code}`);
  return (data ?? []) as LinkedApplication[];
}
