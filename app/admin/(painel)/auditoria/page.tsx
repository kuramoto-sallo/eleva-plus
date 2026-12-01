import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/staff";
import { createClient } from "@/lib/supabase/server";
import { staffNames } from "@/lib/applications/queries";
import { formatDateTime } from "@/lib/applications/labels";
import { buttonVariants } from "@/components/ui/button";
import { fieldBase } from "@/components/site/form-fields";

export const metadata: Metadata = { title: "Auditoria" };

const ACTIONS = {
  "application.view": "Viu inscrição",
  "application.export": "Exportou CSV",
  "application.delete": "Excluiu inscrição",
  "application.status_change": "Mudou etapa",
  "application.note": "Anotação",
  "application.evaluation": "Avaliação",
  "file.view": "Abriu arquivo",
  "score.import": "Importou notas",
  "criteria.update": "Critério de avaliação",
  "process.update": "Editou turma",
  "staff.invite": "Convidou pessoa",
  "staff.remove": "Removeu pessoa",
  "retention.purge": "Exclusão automática",
  "privacy.request": "Registrou pedido LGPD",
  "privacy.access": "Baixou dados (pedido LGPD)",
  "privacy.correction": "Corrigiu dados (pedido LGPD)",
  "privacy.deletion": "Excluiu dados (pedido LGPD)",
  "privacy.close": "Encerrou pedido LGPD",
} as const;

type Action = keyof typeof ACTIONS;
const ACTION_KEYS = Object.keys(ACTIONS) as [Action, ...Action[]];
const PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const paramsSchema = z.object({
  acao: z.preprocess((v) => (v === "" ? undefined : v), z.enum(ACTION_KEYS).optional().catch(undefined)),
  pagina: z.coerce.number().int().min(1).max(1000).catch(1),
});

type Entry = {
  id: number;
  actor_id: string | null;
  action: string;
  application_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export default function AuditPage({ searchParams }: PageProps<"/admin/auditoria">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">Auditoria</h1>
      <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
        Quem fez o quê na área do RH, do mais recente para o mais antigo. O registro guarda só identificadores, nunca
        dados pessoais dos candidatos.
      </p>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando…</p>}>
        <AuditLog searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AuditLog({ searchParams }: { searchParams: PageProps<"/admin/auditoria">["searchParams"] }) {
  await requireStaff(["admin"]);
  const raw = await searchParams;
  const { acao, pagina } = paramsSchema.parse({
    acao: Array.isArray(raw.acao) ? raw.acao[0] : raw.acao,
    pagina: Array.isArray(raw.pagina) ? raw.pagina[0] : raw.pagina,
  });

  // A RLS só libera audit_log para admin.
  const supabase = await createClient();
  const from = (pagina - 1) * PAGE_SIZE;
  let query = supabase
    .from("audit_log")
    .select("id, actor_id, action, application_id, details, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (acao) query = query.eq("action", acao);
  const { data, count, error } = await query;
  if (error && error.code !== "PGRST103") throw new Error(`auditoria: ${error.code}`);
  const entries = (data ?? []) as Entry[];
  const names = await staffNames([...new Set(entries.map((e) => e.actor_id).filter((v): v is string => !!v))]);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const link = (p: number) => {
    const qs = new URLSearchParams();
    if (acao) qs.set("acao", acao);
    if (p > 1) qs.set("pagina", String(p));
    const s = qs.toString();
    return `/admin/auditoria${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <form method="get" className="bg-card mt-6 flex flex-wrap items-end gap-3 rounded-lg border p-4">
        <div className="flex min-w-60 flex-col gap-2">
          <label htmlFor="acao" className="text-sm font-medium">
            Ação
          </label>
          <select id="acao" name="acao" defaultValue={acao ?? ""} className={fieldBase}>
            <option value="">Todas</option>
            {ACTION_KEYS.map((a) => (
              <option key={a} value={a}>
                {ACTIONS[a]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonVariants({ className: "min-h-12" })}>
          Filtrar
        </button>
        <p className="text-muted-foreground ml-auto text-sm">{count ?? 0} registros</p>
      </form>

      {entries.length > 0 ? (
        <div className="bg-card mt-4 overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Registro de auditoria</caption>
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Quando
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Quem
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Ação
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Detalhes
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-t align-top">
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(e.created_at)}</td>
                  <td className="px-4 py-2.5">
                    {e.actor_id ? (names.get(e.actor_id) ?? "Ex-membro da equipe") : "Sistema"}
                  </td>
                  <td className="px-4 py-2.5">
                    {ACTIONS[e.action as Action] ?? e.action}
                    {typeof e.details?.request === "string" && UUID.test(e.details.request) && (
                      <>
                        {" · "}
                        <Link
                          href={`/admin/lgpd/${e.details.request}`}
                          prefetch={false}
                          className="underline underline-offset-4"
                        >
                          pedido
                        </Link>
                      </>
                    )}
                    {e.application_id && (
                      <>
                        {" · "}
                        <Link
                          href={`/admin/inscricoes/${e.application_id}`}
                          prefetch={false}
                          className="underline underline-offset-4"
                        >
                          inscrição
                        </Link>
                      </>
                    )}
                  </td>
                  <td className="text-muted-foreground px-4 py-2.5 text-xs">
                    {Object.entries(e.details ?? {})
                      .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
                      .join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-muted-foreground mt-6">Nenhum registro.</p>
      )}

      {pages > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-3 text-sm">
          {pagina > 1 ? (
            <Link href={link(pagina - 1)} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
              Anterior
            </Link>
          ) : (
            <span />
          )}
          <span>
            Página {Math.min(pagina, pages)} de {pages}
          </span>
          {pagina < pages ? (
            <Link href={link(pagina + 1)} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
              Próxima
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
