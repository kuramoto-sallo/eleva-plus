import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireStaff } from "@/lib/auth/staff";
import { filtersToQuery, parseFilters, SEARCH_COOKIE } from "@/lib/applications/filters";
import { listBoard, listProcesses } from "@/lib/applications/queries";
import { computeFunnel } from "@/lib/applications/funnel";
import { ageOn, todayInSaoPaulo } from "@/lib/validation/birth-date";
import { FiltersForm, ViewSwitch } from "@/components/admin/filters-form";
import { Funnel } from "@/components/admin/board/funnel";
import { Board } from "@/components/admin/board/board";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Candidaturas" };

type SearchParams = PageProps<"/admin">["searchParams"];

export default function BoardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">Candidaturas</h1>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando o quadro…</p>}>
        <BoardContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function BoardContent({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff();
  const params = await searchParams;
  const parsed = parseFilters(params, (await cookies()).get(SEARCH_COOKIE)?.value);
  const processes = await listProcesses();
  // O quadro mostra uma turma de cada vez: a escolhida ou a mais recente.
  const processId = processes.some((p) => p.id === parsed.processId) ? parsed.processId : processes[0]?.id;
  const filters = { ...parsed, processId, status: undefined, page: 1 };

  if (!processId) {
    return <p className="text-muted-foreground mt-6">Nenhuma turma cadastrada ainda.</p>;
  }

  const today = todayInSaoPaulo();
  const items = (await listBoard(filters)).map((a) => ({
    ...a,
    age: a.birth_date ? ageOn(a.birth_date, today) : null,
  }));
  const funnel = computeFunnel(items);
  const candidate = typeof params.candidato === "string" ? params.candidato : null;
  const filtered = Boolean(filters.search || filters.area || filters.shift || filters.age || filters.graduation);

  return (
    <>
      {params.excluida === "1" && (
        <p role="status" className="mt-4 rounded-md border border-green-300 bg-green-50 px-4 py-3 text-sm">
          Inscrição excluída, com currículo e vídeo.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ViewSwitch current="/admin" filters={filters} />
        {items.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <a
              href={`/admin/exportar${filtersToQuery(filters, { contatos: "0" })}`}
              title="Sem e-mail, telefone e LinkedIn. Use para compartilhar a planilha."
              className={buttonVariants({ variant: "outline", className: "min-h-11" })}
            >
              Exportar CSV sem contatos ({items.length})
            </a>
            <a
              href={`/admin/exportar${filtersToQuery(filters)}`}
              className={buttonVariants({ variant: "outline", className: "min-h-11" })}
            >
              Exportar CSV completo
            </a>
          </div>
        )}
      </div>
      <FiltersForm filters={filters} processes={processes} page="/admin" />
      <Funnel funnel={funnel} filtered={filtered} />
      <Board items={items} initialOpenId={candidate} />
    </>
  );
}
