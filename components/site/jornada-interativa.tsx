"use client";

import { useRef, useState } from "react";
import { Compass, Repeat, Rocket, RotateCcw } from "lucide-react";
import { MACRO_AREAS } from "@/lib/validation/application";
import { cn } from "@/lib/utils";
import { Section, SectionHeading } from "./section";

// Seção "A Jornada" (continuação da 02), opção híbrida 1 + 2 escolhida em 29/11/2026:
// - passar o mouse num card faz ele girar e mostrar os detalhes; os meses da fase sobem no calendário e o resto apaga;
// - passar o mouse num mês faz o card da fase dele girar;
// - no toque e no teclado (Enter/Espaço), o card ou o mês alterna a fase; o foco também destaca.
// Sem efeito ligado à rolagem. Com prefers-reduced-motion o card troca de face sem girar.
//
// No celular (abaixo de 768 px), opção A de 30/11/2026: as 3 fases num carrossel que desliza com o dedo,
// com o conteúdo à vista, e uma barra dos 12 meses que acende a fase da vez.

const PHASES = [
  {
    icon: Compass,
    when: "Mês 1",
    months: [1],
    length: "1 mês",
    month: "bg-white text-primary",
    border: "border-t-white",
    bar: "bg-white",
    title: "Imersão",
    text: "Quatro semanas percorrendo a cadeia inteira, do estilo à expedição, acompanhando uma peça real do croqui até a prateleira.",
  },
  {
    icon: Repeat,
    when: "Meses 2 a 7",
    months: [2, 3, 4, 5, 6, 7],
    length: "6 meses",
    month: "bg-brand-strong text-brand-foreground",
    border: "border-t-brand",
    bar: "bg-brand",
    title: "Job rotation",
    text: "Três rotações de dois meses, com tarefas reais e um mini-projeto em cada uma:",
    areas: true,
  },
  {
    icon: Rocket,
    when: "Meses 8 a 12",
    months: [8, 9, 10, 11, 12],
    length: "5 meses",
    month: "bg-lilac text-primary",
    border: "border-t-lilac",
    bar: "bg-lilac",
    title: "Área de destino e Projeto Legado",
    text: "Você se fixa numa área e lidera um projeto com meta, patrocinador e apresentação final para a diretoria.",
  },
] as const;

const face =
  "bg-ink-card border-ink-border flex flex-col gap-3 rounded-3xl border border-t-8 p-6 text-left [grid-area:1/1] [backface-visibility:hidden]";

export function JornadaSection() {
  const [active, setActive] = useState<number | null>(null);
  const pointer = useRef<string>("");

  /** Mouse destaca ao passar; toque e teclado alternam no clique. */
  const handlers = (i: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      pointer.current = e.pointerType;
    },
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setActive(i);
    },
    // Foco vindo do teclado abre; foco vindo de toque fica para o clique decidir.
    onFocus: () => {
      if (!pointer.current) setActive(i);
    },
    onClick: () => {
      const type = pointer.current;
      pointer.current = "";
      if (type === "mouse") return;
      setActive((a) => (a === i ? null : i));
    },
  });

  return (
    <Section id="jornada" tone="ink">
      <SectionHeading
        id="jornada"
        number="02"
        eyebrow="A Jornada"
        title="Sua trilha de desenvolvimento começa aqui."
        lead="Um caminho pensado para você evoluir a cada etapa."
        dark
      />

      <JornadaCelular />

      <div
        className="max-md:hidden"
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setActive(null);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setActive(null);
        }}
      >
        <ul aria-label="Calendário dos 12 meses" className="mt-12 grid grid-cols-6 gap-1.5 md:grid-cols-12">
          {PHASES.flatMap((phase, i) =>
            phase.months.map((m) => (
              <li key={m}>
                <button
                  type="button"
                  aria-label={`Mês ${m}: ${phase.title}`}
                  {...handlers(i)}
                  className={cn(
                    "min-h-11 w-full rounded-xl py-2.5 text-center text-sm font-semibold transition-[opacity,transform,box-shadow] duration-300 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white",
                    phase.month,
                    active !== null && active !== i && "scale-95 opacity-25",
                    active === i && "-translate-y-1 shadow-lg shadow-black/40",
                  )}
                >
                  {m}
                </button>
              </li>
            )),
          )}
        </ul>

        <ol className="mt-4 grid gap-4 [perspective:1200px] md:grid-cols-3 md:*:min-w-0">
          {PHASES.map((phase, i) => {
            const Icon = phase.icon;
            const on = active === i;
            return (
              <li
                key={phase.title}
                className={cn(
                  "transition-[opacity,transform] duration-300",
                  active !== null && !on && "opacity-45",
                  on && "-translate-y-1.5",
                )}
              >
                <button
                  type="button"
                  aria-expanded={on}
                  {...handlers(i)}
                  className="block h-full w-full rounded-3xl focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <span
                    className={cn(
                      "grid h-full transition-transform duration-[600ms] ease-[cubic-bezier(.2,.7,.2,1)] [transform-style:preserve-3d] motion-reduce:transition-none",
                      on && "[transform:rotateY(180deg)] motion-reduce:[transform:none]",
                    )}
                  >
                    {/* Frente: período e duração */}
                    <span
                      aria-hidden={on}
                      className={cn(face, phase.border, "justify-between", on && "motion-reduce:invisible")}
                    >
                      <span className="text-ink-muted flex items-center justify-between text-sm">
                        {phase.when}
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="font-display text-4xl leading-none md:text-3xl lg:text-5xl">{phase.length}</span>
                      <span className="font-display text-lg leading-snug">{phase.title}</span>
                      <span className="text-ink-muted flex items-center gap-2 text-xs">
                        <RotateCcw aria-hidden="true" className="size-4" />
                        Passe o mouse ou toque para ver os detalhes
                      </span>
                    </span>
                    {/* Verso: detalhes */}
                    <span
                      aria-hidden={!on}
                      className={cn(
                        face,
                        phase.border,
                        "[transform:rotateY(180deg)] motion-reduce:[transform:none]",
                        !on && "motion-reduce:invisible",
                      )}
                    >
                      <span className="text-ink-muted flex items-center justify-between text-sm">
                        {phase.when}
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="font-display text-lg leading-snug">{phase.title}</span>
                      <span className="text-ink-muted text-sm leading-relaxed">{phase.text}</span>
                      {"areas" in phase && <PhaseAreas />}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}

function PhaseAreas() {
  return (
    <span className="grid gap-1.5 text-sm">
      {MACRO_AREAS.map((a) => (
        <span key={a.value} className="text-ink-muted">
          <strong className="text-ink-foreground font-semibold">{a.label}:</strong> {a.areas}
        </span>
      ))}
    </span>
  );
}

/** Versão do celular: carrossel das fases com a barra dos meses. */
function JornadaCelular() {
  const [current, setCurrent] = useState(0);
  const rail = useRef<HTMLOListElement>(null);

  const onScroll = () => {
    const el = rail.current;
    if (!el) return;
    const items = [...el.children] as HTMLElement[];
    const left = el.getBoundingClientRect().left;
    let best = 0;
    let dist = Infinity;
    items.forEach((item, i) => {
      const d = Math.abs(item.getBoundingClientRect().left - left - 20);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    setCurrent(best);
  };

  return (
    <div className="mt-10 md:hidden">
      <div aria-hidden="true">
        <div className="grid grid-cols-12 gap-1">
          {PHASES.flatMap((phase, i) =>
            phase.months.map((m) => (
              <span
                key={m}
                className={cn(
                  "h-2.5 rounded-sm transition-[background-color,transform] duration-300 motion-reduce:transition-none",
                  i === current ? cn(phase.bar, "scale-y-150") : "bg-white/15",
                )}
              />
            )),
          )}
        </div>
        <div className="text-ink-muted mt-2 flex justify-between text-xs">
          <span>Mês 1</span>
          <span>Mês 12</span>
        </div>
      </div>

      <ol
        ref={rail}
        onScroll={onScroll}
        tabIndex={0}
        aria-label="Fases da jornada (deslize para o lado)"
        className="-mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-3 overflow-x-auto px-5 pb-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-scrollbar]:hidden"
      >
        {PHASES.map((phase, i) => {
          const Icon = phase.icon;
          return (
            <li
              key={phase.title}
              aria-label={`Fase ${i + 1} de ${PHASES.length}`}
              className={cn(
                "bg-ink-card border-ink-border flex w-[86%] shrink-0 snap-start flex-col gap-3 rounded-3xl border border-t-8 p-5",
                phase.border,
              )}
            >
              <span className="text-ink-muted flex items-center justify-between text-sm">
                {phase.when} · {phase.length}
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <h3 className="font-display text-lg leading-snug">{phase.title}</h3>
              <p className="text-ink-muted text-sm leading-relaxed">{phase.text}</p>
              {"areas" in phase && <PhaseAreas />}
            </li>
          );
        })}
      </ol>

      <div aria-hidden="true" className="mt-4 flex justify-center gap-1.5">
        {PHASES.map((phase, i) => (
          <span
            key={phase.title}
            className={cn(
              "h-2 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none",
              i === current ? "bg-brand w-6" : "w-2 bg-white/25",
            )}
          />
        ))}
      </div>
    </div>
  );
}
