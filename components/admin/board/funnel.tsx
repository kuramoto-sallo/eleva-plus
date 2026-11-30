import type { computeFunnel } from "@/lib/applications/funnel";
import { STATUS_LABELS } from "@/lib/applications/status";

type FunnelData = ReturnType<typeof computeFunnel>;

const HEIGHT = 150;
// Cada faixa afina da esquerda para a direita; a última (Contratada) fica com 30% da altura.
const width = (i: number, n: number) => 1 - (0.7 * i) / n;
// Do lilás ao navy da marca; Contratada em laranja.
const color = (i: number, n: number) =>
  i === n - 1
    ? "var(--orange)"
    : `color-mix(in oklch, var(--navy) ${Math.round(40 + (60 * i) / (n - 2))}%, var(--lilac))`;

const formatPct = (v: number) => `${String(v).replace(".", ",")}%`;

/** Funil horizontal com a conversão entre as etapas. Cada faixa leva à coluna do quadro. */
export function Funnel({ funnel, filtered }: { funnel: FunnelData; filtered: boolean }) {
  const n = funnel.stages.length;
  return (
    <section aria-labelledby="funil-titulo" className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-5">
      <h2 id="funil-titulo" className="sr-only">
        Funil do processo
      </h2>
      <ol className="flex min-w-0 flex-[1_1_720px] gap-2 overflow-x-auto pt-7 pb-1">
        {funnel.stages.map((s, i) => {
          const a = (1 - width(i, n)) * 50;
          const b = (1 - width(i + 1, n)) * 50;
          const label = STATUS_LABELS[s.status];
          return (
            <li key={s.status} className="relative min-w-24 flex-1">
              {s.conversion !== null && (
                <span
                  className="text-muted-foreground bg-background absolute -left-1 -translate-x-1/2 px-0.5 text-sm whitespace-nowrap tabular-nums"
                  style={{ top: `calc(${HEIGHT * (a / 100)}px - 26px)` }}
                  title={`${s.reached} de quem chegou à etapa anterior chegaram aqui`}
                >
                  <span aria-hidden="true">→ </span>
                  {s.conversion}%<span className="sr-only"> passaram da etapa anterior para {label}</span>
                </span>
              )}
              <a
                href={`#coluna-${s.status}`}
                className="group block rounded-sm outline-none"
                title={`${s.reached} chegaram até ${label}${s.ofTotal === null ? "" : ` (${s.ofTotal}% dos inscritos)`}`}
              >
                <span
                  className="grid place-content-center px-1 text-center leading-tight text-white transition-[filter] group-hover:brightness-125 group-focus-visible:brightness-150"
                  style={{
                    height: HEIGHT,
                    background: color(i, n),
                    clipPath: `polygon(0 ${a}%, 100% ${b}%, 100% ${100 - b}%, 0 ${100 - a}%)`,
                  }}
                >
                  <span className="text-[13px] opacity-90">{label}</span>
                  <span className="text-2xl font-bold tabular-nums">
                    {s.current}
                    <span className="sr-only"> agora</span>
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <div className="grid flex-[0_1_260px] gap-2">
        <h3 className="text-sm font-semibold">Conversão geral</h3>
        <p className="text-3xl leading-none font-bold tabular-nums">
          {funnel.overall === null ? "—" : formatPct(funnel.overall)}
        </p>
        <p className="text-muted-foreground mb-2 text-xs">
          de inscritos contratados ({funnel.hired} de {funnel.total}){filtered ? ", com os filtros aplicados" : ""}
        </p>
        <h3 className="text-sm font-semibold">Fora do funil</h3>
        <ul className="grid gap-2">
          {funnel.outside.map((s) => (
            <li key={s.status}>
              <a
                href={`#coluna-${s.status}`}
                className="bg-card hover:border-ring flex min-h-11 items-center justify-between gap-4 rounded-lg border px-3 text-sm"
              >
                {STATUS_LABELS[s.status]} <strong className="tabular-nums">{s.current}</strong>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
