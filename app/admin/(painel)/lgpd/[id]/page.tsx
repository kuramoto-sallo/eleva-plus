import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/staff";
import { audit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { listProcesses, staffNames } from "@/lib/applications/queries";
import { formatDateTime } from "@/lib/applications/labels";
import { STATUS_LABELS, isStatus } from "@/lib/applications/status";
import { formatBirthDate, todayInSaoPaulo } from "@/lib/validation/birth-date";
import { getRequest, linkedApplications } from "@/lib/privacy/server";
import {
  COLUMN_LABELS,
  CORRECTABLE_COLUMNS,
  REFUSAL_REASONS,
  REQUEST_KIND_LABELS,
  dueDate,
  protocol,
  type CorrectableColumn,
  type PrivacyRequest,
} from "@/lib/privacy/requests";
import { CloseForm, CorrectionForm, DeletionForm, type CorrectionValues } from "@/components/admin/lgpd-forms";
import { DeadlineBadge, RequestStatusBadge } from "@/components/admin/lgpd-badges";
import { buttonVariants } from "@/components/ui/button";

// Título genérico: nada do candidato vai para a aba nem para o histórico do navegador.
export const metadata: Metadata = { title: "Pedido LGPD" };

export default function PrivacyRequestPage({ params }: PageProps<"/admin/lgpd/[id]">) {
  return (
    <>
      <Link href="/admin/lgpd" className="text-sm underline underline-offset-4">
        ← Voltar para os pedidos
      </Link>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando pedido…</p>}>
        <Request params={params} />
      </Suspense>
    </>
  );
}

async function Request({ params }: { params: PageProps<"/admin/lgpd/[id]">["params"] }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const request = await getRequest(id);
  if (!request) notFound();

  const [apps, processes, names] = await Promise.all([
    linkedApplications(request.application_ids),
    listProcesses(),
    staffNames([request.created_by, request.closed_by].filter((v): v is string => !!v)),
  ]);
  const processName = new Map(processes.map((p) => [p.id, p.name]));
  const removed = request.application_ids.length - apps.length;
  const open = request.status === "aberto";
  const today = todayInSaoPaulo();
  const who = (userId: string | null) => (userId ? (names.get(userId) ?? "Ex-membro da equipe") : "—");

  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-6">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{protocol(request)}</h1>
          <RequestStatusBadge status={request.status} />
          <span className="text-muted-foreground">{REQUEST_KIND_LABELS[request.kind]}</span>
        </header>

        <Box title="Registro">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item label="Pedido recebido em">{formatBirthDate(request.received_on)}</Item>
            <Item label="Prazo para responder">
              {formatBirthDate(dueDate(request.received_on))}
              {open && <DeadlineBadge receivedOn={request.received_on} today={today} />}
            </Item>
            <Item label="Registrado por">
              {who(request.created_by)} · {formatDateTime(request.created_at)}
            </Item>
            {request.closed_at && (
              <Item label="Encerrado por">
                {who(request.closed_by)} · {formatDateTime(request.closed_at)}
              </Item>
            )}
            <Outcome request={request} />
          </dl>
        </Box>

        <Box title="Inscrições do candidato">
          {request.application_ids.length === 0 ? (
            <p className="text-sm">
              Nenhuma inscrição com esse e-mail. Responda ao candidato que não temos dados dele e encerre o pedido.
            </p>
          ) : (
            <>
              {apps.length > 0 && (
                <ul className="divide-y text-sm">
                  {apps.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div>
                        <Link
                          href={`/admin/inscricoes/${a.id}`}
                          prefetch={false}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {a.full_name}
                        </Link>
                        <p className="text-muted-foreground text-xs">
                          {processName.get(a.process_id) ?? "Turma"} · recebida em {formatDateTime(a.created_at)} ·{" "}
                          {isStatus(a.status) ? STATUS_LABELS[a.status] : a.status}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {removed > 0 && (
                <p className="text-muted-foreground mt-2 text-sm">
                  {removed === 1 ? "1 inscrição já foi excluída." : `${removed} inscrições já foram excluídas.`}
                </p>
              )}
            </>
          )}
        </Box>

        {open && request.kind === "acesso" && <AccessSteps request={request} appIds={apps.map((a) => a.id)} />}
        {open && request.kind === "correcao" && (
          <CorrectionSteps request={request} appIds={apps.map((a) => a.id)} staffId={staff.userId} />
        )}
      </div>

      <aside className="flex flex-col gap-6">
        {open && request.kind === "exclusao" && (
          <div className="bg-card rounded-lg border p-4">
            <h2 className="mb-3 font-semibold">Excluir dados</h2>
            {staff.role === "admin" ? (
              <DeletionForm requestId={request.id} count={apps.length} />
            ) : (
              <p className="text-sm">Só um Admin conclui a exclusão. Avise um Admin com o número do protocolo.</p>
            )}
          </div>
        )}
        {open && (
          <div className="bg-card rounded-lg border p-4">
            <h2 className="mb-3 font-semibold">Encerrar pedido</h2>
            <CloseForm requestId={request.id} allowDone={request.kind !== "exclusao"} />
          </div>
        )}
        <div className="bg-card text-muted-foreground rounded-lg border p-4 text-sm">
          <h2 className="text-foreground mb-2 font-semibold">Resposta ao candidato</h2>
          <p>
            Responda do e-mail do RH, citando o protocolo <strong>{protocol(request)}</strong>. O registro guarda só o
            pedido e o resultado, sem o e-mail do candidato.
          </p>
        </div>
      </aside>
    </div>
  );
}

function Outcome({ request }: { request: PrivacyRequest }) {
  const d = request.details;
  const corrected = Array.isArray(d.corrected) ? (d.corrected as string[]) : [];
  const reason = typeof d.reason === "string" ? d.reason : null;
  return (
    <>
      {corrected.length > 0 && (
        <Item label="Campos corrigidos">
          {corrected.map((c) => COLUMN_LABELS[c as CorrectableColumn] ?? c).join(", ")}
        </Item>
      )}
      {typeof d.deleted === "number" && <Item label="Inscrições excluídas">{d.deleted}</Item>}
      {reason && (
        <Item label="Motivo da recusa">{REFUSAL_REASONS[reason as keyof typeof REFUSAL_REASONS] ?? reason}</Item>
      )}
    </>
  );
}

function AccessSteps({ request, appIds }: { request: PrivacyRequest; appIds: string[] }) {
  return (
    <Box title="Atender o pedido de acesso">
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
        <li>
          Baixe o arquivo com os dados do candidato (inscrição, etapas, notas, avaliações e anotações do RH). Os nomes
          da equipe não entram.
          <div className="mt-2">
            <a
              href={`/admin/lgpd/${request.id}/dados`}
              className={buttonVariants({ variant: "outline", className: "min-h-11" })}
            >
              Baixar dados (JSON)
            </a>
          </div>
        </li>
        {appIds.length > 0 && (
          <li>
            Se o candidato pedir também os arquivos, baixe o currículo e o vídeo:
            <div className="mt-2 flex flex-wrap gap-2">
              {appIds.map((id, i) => (
                <span key={id} className="flex flex-wrap gap-2">
                  <a
                    href={`/admin/inscricoes/${id}/arquivo/curriculo`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "outline", className: "min-h-11" })}
                  >
                    Currículo{appIds.length > 1 ? ` (${i + 1})` : ""}
                  </a>
                  <a
                    href={`/admin/inscricoes/${id}/arquivo/video`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "outline", className: "min-h-11" })}
                  >
                    Vídeo{appIds.length > 1 ? ` (${i + 1})` : ""}
                  </a>
                </span>
              ))}
            </div>
          </li>
        )}
        <li>Envie ao candidato pelo e-mail do RH, respondendo ao e-mail do pedido.</li>
        <li>Encerre o pedido como Concluído.</li>
      </ol>
    </Box>
  );
}

async function CorrectionSteps({
  request,
  appIds,
  staffId,
}: {
  request: PrivacyRequest;
  appIds: string[];
  staffId: string;
}) {
  if (appIds.length === 0) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(["id", ...CORRECTABLE_COLUMNS].join(", "))
    .in("id", appIds)
    .order("created_at");
  if (error) throw new Error(`pedido.correcao: ${error.code}`);
  const rows = (data ?? []) as unknown as (CorrectionValues & { id: string })[];
  await Promise.all(rows.map((r) => audit(staffId, "application.view", r.id, { request: request.id })));

  return (
    <>
      {rows.map((r, i) => (
        <Box key={r.id} title={rows.length > 1 ? `Corrigir inscrição ${i + 1}` : "Corrigir dados"}>
          <CorrectionForm requestId={request.id} applicationId={r.id} values={r} />
        </Box>
      ))}
    </>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-card rounded-lg border p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
