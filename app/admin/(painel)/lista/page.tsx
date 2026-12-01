import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireStaff } from "@/lib/auth/staff";
import {
  filtersToQuery,
  PAGE_SIZE,
  parseFilters,
  SEARCH_COOKIE,
  type ApplicationFilters,
} from "@/lib/applications/filters";
import { listApplications, listProcesses } from "@/lib/applications/queries";
import { areaLabel, formatDateTime } from "@/lib/applications/labels";
import { StatusBadge } from "@/components/admin/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { FiltersForm, ViewSwitch } from "@/components/admin/filters-form";

export const metadata: Metadata = { title: "Lista de inscrições" };

type SearchParams = PageProps<"/admin/lista">["searchParams"];

export default function ApplicationsPage({ searchParams }: PageProps<"/admin/lista">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">Candidaturas</h1>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando inscrições…</p>}>
        <Applications searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Applications({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff();
  const params = await searchParams;
  const filters = parseFilters(params, (await cookies()).get(SEARCH_COOKIE)?.value);
  const [processes, { items, total }] = await Promise.all([listProcesses(), listApplications(filters)]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const exportHref = `/admin/exportar${filtersToQuery({ ...filters, page: 1 })}`;
  const exportNoContactsHref = `/admin/exportar${filtersToQuery({ ...filters, page: 1 }, { contatos: "0" })}`;

  return (
    <>
      {params.excluida === "1" && (
        <p role="status" className="mt-4 rounded-md border border-green-300 bg-green-50 px-4 py-3 text-sm">
          Inscrição excluída, com currículo e vídeo.
        </p>
      )}
      <div className="mt-4">
        <ViewSwitch current="/admin/lista" filters={filters} />
      </div>
      <FiltersForm filters={filters} processes={processes} page="/admin/lista" />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {total === 0 ? "Nenhuma inscrição encontrada." : `${total} inscrição${total === 1 ? "" : "ões"}`}
        </p>
        {total > 0 && (
          <div className="flex flex-wrap gap-2">
            <a
              href={exportNoContactsHref}
              title="Sem e-mail, telefone e LinkedIn. Use para compartilhar a planilha."
              className={buttonVariants({ variant: "outline", className: "min-h-11" })}
            >
              Exportar CSV sem contatos ({total})
            </a>
            <a href={exportHref} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
              Exportar CSV completo
            </a>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="bg-card mt-3 overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Inscrições, da mais recente para a mais antiga</caption>
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Nome
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Curso
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Área
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Nota
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Recebida em
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/inscricoes/${a.id}`}
                      prefetch={false}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {a.full_name}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {a.city}/{a.state}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {a.course}
                    <div className="text-muted-foreground text-xs">{a.institution}</div>
                  </td>
                  <td className="px-4 py-3">{areaLabel(a.interest_area)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {a.test_score === null ? "—" : String(a.test_score).replace(".", ",")}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(a.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && <Pagination filters={filters} pages={pages} />}
    </>
  );
}

function Pagination({ filters, pages }: { filters: ApplicationFilters; pages: number }) {
  const page = Math.min(filters.page, pages);
  const link = (p: number) => `/admin/lista${filtersToQuery({ ...filters, page: p })}`;
  return (
    <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-3 text-sm">
      {page > 1 ? (
        <Link href={link(page - 1)} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span>
        Página {page} de {pages}
      </span>
      {page < pages ? (
        <Link href={link(page + 1)} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
          Próxima
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
