import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth/staff";
import { staffNames } from "@/lib/applications/queries";
import { formatBirthDate, todayInSaoPaulo } from "@/lib/validation/birth-date";
import { listRequests } from "@/lib/privacy/server";
import { REQUEST_KIND_LABELS, dueDate, protocol } from "@/lib/privacy/requests";
import { NewRequestForm } from "@/components/admin/lgpd-forms";
import { DeadlineBadge, RequestStatusBadge } from "@/components/admin/lgpd-badges";

export const metadata: Metadata = { title: "Pedidos LGPD" };

export default function PrivacyRequestsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Pedidos LGPD</h1>
      <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
        Quando um candidato pedir para ver, corrigir ou apagar os próprios dados, registre o pedido aqui. O prazo para
        responder é de 15 dias.
      </p>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando pedidos…</p>}>
        <Requests />
      </Suspense>
    </>
  );
}

async function Requests() {
  await requireStaff();
  const today = todayInSaoPaulo();
  const requests = await listRequests();
  const names = await staffNames([...new Set(requests.map((r) => r.created_by).filter((v): v is string => !!v))]);

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
      <section aria-labelledby="pedidos-lista">
        <h2 id="pedidos-lista" className="sr-only">
          Pedidos registrados
        </h2>
        {requests.length === 0 ? (
          <p className="text-muted-foreground bg-card rounded-lg border p-4 text-sm">Nenhum pedido registrado.</p>
        ) : (
          <div className="bg-card overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Pedidos LGPD, abertos primeiro</caption>
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Protocolo
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Tipo
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Recebido
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Prazo
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Situação
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Registrado por
                  </th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link
                        href={`/admin/lgpd/${r.id}`}
                        prefetch={false}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {protocol(r)}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{REQUEST_KIND_LABELS[r.kind]}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatBirthDate(r.received_on)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatBirthDate(dueDate(r.received_on))}
                      {r.status === "aberto" && <DeadlineBadge receivedOn={r.received_on} today={today} />}
                    </td>
                    <td className="px-4 py-3">
                      <RequestStatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3">
                      {r.created_by ? (names.get(r.created_by) ?? "Ex-membro da equipe") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="bg-card rounded-lg border p-4" aria-labelledby="novo-pedido">
        <h2 id="novo-pedido" className="mb-3 font-semibold">
          Registrar pedido
        </h2>
        <NewRequestForm today={today} />
      </section>
    </div>
  );
}
