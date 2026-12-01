import Link from "next/link";
import { applyListFilters } from "@/app/actions/inscricoes-rh";
import {
  AGE_GROUPS,
  filtersToQuery,
  GRADUATION_GROUPS,
  type ApplicationFilters,
  type FilterPage,
} from "@/lib/applications/filters";
import type { Process } from "@/lib/applications/queries";
import { ACTIVE_STATUSES, STATUS_LABELS } from "@/lib/applications/status";
import { MACRO_AREAS, SHIFTS } from "@/lib/validation/application";
import { fieldBase } from "@/components/site/form-fields";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Filtros do quadro e da lista. O quadro mostra uma turma de cada vez e todas as etapas. */
export function FiltersForm({
  filters,
  processes,
  page,
}: {
  filters: ApplicationFilters;
  processes: Process[];
  page: FilterPage;
}) {
  const board = page === "/admin";
  return (
    <form
      action={applyListFilters}
      className="bg-card mt-4 grid gap-4 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
    >
      <input type="hidden" name="destino" value={page} />
      <Field id="q" label="Buscar por nome, e-mail ou curso" className="sm:col-span-2">
        <input id="q" name="q" type="search" defaultValue={filters.search ?? ""} maxLength={80} className={fieldBase} />
      </Field>
      <Field id="processo" label="Turma">
        <select id="processo" name="processo" defaultValue={filters.processId ?? ""} className={fieldBase}>
          {!board && <option value="">Todas</option>}
          {processes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      {!board && (
        <Field id="status" label="Etapa">
          <select id="status" name="status" defaultValue={filters.status ?? ""} className={fieldBase}>
            <option value="">Todas</option>
            {ACTIVE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field id="area" label="Área de interesse">
        <select id="area" name="area" defaultValue={filters.area ?? ""} className={fieldBase}>
          <option value="">Todas</option>
          {MACRO_AREAS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="turno" label="Turno">
        <select id="turno" name="turno" defaultValue={filters.shift ?? ""} className={fieldBase}>
          <option value="">Manhã e tarde</option>
          {SHIFTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="idade" label="Idade">
        <select id="idade" name="idade" defaultValue={filters.age ?? ""} className={fieldBase}>
          <option value="">Todas</option>
          {AGE_GROUPS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="formatura" label="Formatura">
        <select id="formatura" name="formatura" defaultValue={filters.graduation ?? ""} className={fieldBase}>
          <option value="">Dez/2027 a dez/2028</option>
          {GRADUATION_GROUPS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4 xl:col-span-7">
        <Button type="submit" className="min-h-11">
          Filtrar
        </Button>
        <Button type="submit" name="limpar" value="1" variant="ghost" className="min-h-11">
          Limpar filtros
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  className,
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Alterna entre o quadro e a lista, levando os filtros junto. */
export function ViewSwitch({ current, filters }: { current: FilterPage; filters: ApplicationFilters }) {
  const qs = filtersToQuery({ ...filters, status: undefined, page: 1 });
  const item = (href: FilterPage, label: string) => (
    <Link
      href={`${href}${qs}`}
      aria-current={current === href ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center rounded-md px-4 text-sm font-medium",
        current === href ? "bg-primary text-primary-foreground" : "hover:bg-accent",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Visualização" className="bg-card inline-flex gap-1 rounded-lg border p-1">
      {item("/admin", "Quadro")}
      {item("/admin/lista", "Lista")}
    </nav>
  );
}
