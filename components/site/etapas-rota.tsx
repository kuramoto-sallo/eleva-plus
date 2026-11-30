"use client";

import { useEffect, useRef, useState } from "react";
import { Factory, MessagesSquare, MonitorCheck, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { CtaButton } from "./cta-button";
import { SectionHeading } from "./section";

// Seção 05 "Rota de embarque" (proposta 1 + 2, escolhida em 29/11/2026): os cartões de embarque correm para o
// lado com a rolagem; acima deles a rota tracejada é desenhada e o helicóptero da Sallo voa por ela. A "câmera"
// acompanha o voo e cada cartão recebe o carimbo "Embarcado" quando o helicóptero passa.
//
// - A seção ocupa 3 telas de rolagem e o palco fica preso (sticky) enquanto isso.
// - Com prefers-reduced-motion: sem palco preso, cartões em grade e todos carimbados.
// - Teclado: ao focar o botão do último cartão, a página rola até o fim da seção para ele ficar visível.
//
// No celular (abaixo de 768 px), opção B de 30/11/2026: os cartões deslizam para o lado com o dedo, o helicóptero
// anda numa barra acima deles e carimba o cartão da vez. Sem palco preso nem 3 telas de rolagem.

const STEPS = [
  { icon: Send, title: "Inscrição", text: "Formulário neste site, com currículo e um vídeo de até 1 minuto." },
  { icon: MonitorCheck, title: "Testes Mindsight", text: "Avaliação comportamental, cognitiva e de fit cultural." },
  {
    icon: Factory,
    title: "Sallo Experience",
    text: "Uma manhã na fábrica, com tour, conversa com a liderança e um case em grupo.",
  },
  { icon: MessagesSquare, title: "Painel com Gestores", text: "Entrevista final com as lideranças do Grupo e o RH." },
] as const;

const ROUTE_H = 130;

function Helicopter({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block bg-current", className)}
      style={{
        maskImage: "url(/brand/helicoptero-sallo.png)",
        WebkitMaskImage: "url(/brand/helicoptero-sallo.png)",
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

export function EtapasRota() {
  const outer = useRef<HTMLElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const cam = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const base = useRef<SVGPathElement>(null);
  const draw = useRef<SVGPathElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const heli = useRef<HTMLSpanElement>(null);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  const cards = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let len = 1;
    let stops: number[] = [];
    let raf = 0;

    const layout = () => {
      const w = world.current,
        c = cam.current,
        h = head.current;
      if (!w || !c || !h || !draw.current || !base.current || !svg.current) return;
      if (reduce.matches) {
        w.style.paddingLeft = "";
        w.style.transform = "";
        cards.current.forEach((el) => el?.setAttribute("data-on", "true"));
        return;
      }
      // Alinha o primeiro cartão com o título da seção.
      w.style.paddingLeft = `${h.getBoundingClientRect().left - c.getBoundingClientRect().left}px`;
      const items = [...w.querySelectorAll<HTMLElement>("[data-card]")];
      const pts = items.map((el, i) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: i % 2 ? 36 : 96 }));
      const start = { x: Math.max(8, items[0].offsetLeft - 48), y: 66 };
      const all = [start, ...pts];
      let d = `M${start.x},${start.y}`;
      for (let i = 1; i < all.length; i++) {
        const a = all[i - 1],
          b = all[i],
          m = a.x + (b.x - a.x) / 2;
        d += ` C${m},${a.y} ${m},${b.y} ${b.x},${b.y}`;
      }
      svg.current.setAttribute("width", String(w.scrollWidth));
      base.current.setAttribute("d", d);
      draw.current.setAttribute("d", d);
      len = draw.current.getTotalLength();
      draw.current.style.strokeDasharray = String(len);
      stops = pts.map((p) => {
        let best = 0,
          bd = Infinity;
        for (let t = 0; t <= len; t += len / 500) {
          const q = draw.current!.getPointAtLength(t);
          const dd = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
          if (dd < bd) {
            bd = dd;
            best = t;
          }
        }
        return best / len;
      });
      pts.slice(0, STEPS.length).forEach((p, i) => {
        const el = dots.current[i];
        if (el) el.style.transform = `translate(${p.x}px,${p.y}px)`;
      });
      paint();
    };

    const paint = () => {
      raf = 0;
      const o = outer.current,
        w = world.current,
        c = cam.current,
        path = draw.current;
      if (!o || !w || !c || !path || reduce.matches) return;
      const r = o.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 1;
      const at = p * len;
      path.style.strokeDashoffset = String(len - at);
      const a = path.getPointAtLength(at),
        b = path.getPointAtLength(Math.min(len, at + 2));
      const ang = Math.max(-16, Math.min(16, (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI));
      if (heli.current) {
        heli.current.style.transform = `translate(${a.x}px,${a.y}px)`;
        (heli.current.firstElementChild as HTMLElement).style.transform = `rotate(${ang}deg)`;
      }
      // A câmera segue o helicóptero e, no fim, para com o último card inteiro na tela.
      const end = Math.max(0, w.scrollWidth - c.clientWidth);
      const follow = (x: number) => x - c.clientWidth * 0.45;
      const shift = follow(a.x) + p * (end - follow(path.getPointAtLength(len).x));
      w.style.transform = `translateX(${-Math.max(0, Math.min(end, shift))}px)`;
      const f = at / len;
      STEPS.forEach((_, i) => {
        const on = f >= stops[i] - 0.005;
        cards.current[i]?.setAttribute("data-on", String(on));
        dots.current[i]?.setAttribute("data-on", String(on));
      });
    };

    const request = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };

    const ro = new ResizeObserver(layout);
    if (cam.current) ro.observe(cam.current);
    window.addEventListener("scroll", request, { passive: true });
    reduce.addEventListener("change", layout);
    layout();
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", request);
      reduce.removeEventListener("change", layout);
      cancelAnimationFrame(raf);
    };
  }, []);

  /** Leva a rolagem ao fim da seção, para o último cartão (com o botão) ficar visível. */
  const revealEnd = () => {
    const o = outer.current;
    if (!o || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = o.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + r.height - window.innerHeight - 1 });
  };

  return (
    <section
      ref={outer}
      aria-labelledby="etapas-titulo"
      className="bg-ink text-ink-foreground relative h-[300svh] overflow-x-clip [background-image:var(--gradient-ink)] motion-reduce:h-auto max-md:hidden"
    >
      <div className="sticky top-0 flex h-svh flex-col justify-center overflow-hidden pt-20 pb-8 motion-reduce:static motion-reduce:h-auto motion-reduce:py-24">
        <div ref={head} className="mx-auto w-full max-w-7xl px-5 lg:px-8">
          <SectionHeading
            id="etapas"
            number="05"
            eyebrow="Processo Seletivo"
            title="Seu caminho até o ELEVE+."
            lead="As datas de cada fase são enviadas por e-mail aos inscritos."
            dark
          />
        </div>

        <div
          ref={cam}
          className="relative mt-6 w-full motion-reduce:mx-auto motion-reduce:max-w-7xl motion-reduce:px-5 lg:motion-reduce:px-8"
        >
          <div ref={world} className="relative w-max will-change-transform motion-reduce:w-full">
            <svg
              ref={svg}
              aria-hidden="true"
              height={ROUTE_H}
              className="absolute top-0 left-0 overflow-visible motion-reduce:hidden"
            >
              <path
                ref={base}
                fill="none"
                stroke="rgb(255 255 255 / 0.3)"
                strokeWidth={3}
                strokeDasharray="2 10"
                strokeLinecap="round"
              />
              <path ref={draw} fill="none" stroke="var(--orange)" strokeWidth={3} strokeLinecap="round" />
            </svg>
            {STEPS.map((s, i) => (
              <span
                key={s.title}
                ref={(el) => {
                  dots.current[i] = el;
                }}
                aria-hidden="true"
                className="bg-ink data-[on=true]:bg-brand data-[on=true]:border-brand absolute top-0 left-0 -mt-[9px] -ml-[9px] size-[18px] rounded-full border-[3px] border-white/35 transition-colors motion-reduce:hidden"
              />
            ))}
            <span
              ref={heli}
              aria-hidden="true"
              className="bg-brand shadow-glow absolute top-0 left-0 z-10 -mt-[22px] -ml-[22px] grid size-11 place-items-center rounded-full text-white motion-reduce:hidden"
            >
              <Helicopter className="h-3.5 w-[30px]" />
            </span>

            <ol className="flex gap-5 px-5 pt-[150px] motion-reduce:grid motion-reduce:px-0 motion-reduce:pt-0 sm:motion-reduce:grid-cols-2 lg:px-8 lg:motion-reduce:grid-cols-4 lg:motion-reduce:px-0">
              {STEPS.map(({ icon: Icon, title, text }, i) => {
                const last = i === STEPS.length - 1;
                return (
                  <li
                    key={title}
                    data-card
                    ref={(el) => {
                      cards.current[i] = el;
                    }}
                    className="group bg-card text-primary relative flex w-[min(20rem,78vw)] shrink-0 flex-col overflow-hidden rounded-3xl motion-reduce:w-auto"
                  >
                    <div
                      className={cn(
                        "flex items-center justify-between px-5 py-4 text-xs font-semibold tracking-[0.2em] uppercase",
                        last ? "bg-brand-strong text-brand-foreground" : "bg-primary text-primary-foreground",
                      )}
                    >
                      <span>Etapa</span>
                      <span className={cn("font-display text-2xl tracking-normal", !last && "text-brand")}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="flex min-h-44 flex-1 flex-col gap-3 p-5">
                      <span className="bg-accent text-brand-strong inline-flex size-11 items-center justify-center rounded-xl">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <h3 className="font-display text-base leading-snug">{title}</h3>
                      <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
                    </div>
                    <div
                      aria-hidden="true"
                      className="text-muted-foreground flex justify-between border-t-2 border-dashed px-5 py-3 text-xs"
                    >
                      <span>ELEVE+</span>
                      <span>{last ? "Portão: decolagem" : `Próxima: ${String(i + 2).padStart(2, "0")}`}</span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="font-display border-brand-strong text-brand-strong absolute top-[5.25rem] right-5 scale-150 -rotate-12 rounded-lg border-[3px] px-2.5 py-1.5 text-xs opacity-0 transition-[opacity,transform] duration-300 group-data-[on=true]:scale-100 group-data-[on=true]:opacity-100"
                    >
                      EMBARCADO
                    </span>
                  </li>
                );
              })}
              <li
                data-card
                className="bg-brand-strong text-brand-foreground flex w-[min(20rem,78vw)] shrink-0 flex-col items-center justify-center gap-5 rounded-3xl p-7 text-center motion-reduce:w-auto sm:motion-reduce:col-span-2 lg:motion-reduce:col-span-4"
              >
                <p className="font-display text-2xl leading-tight">Chegou a hora de decolar!</p>
                <CtaButton variant="navy" size="compact" onFocus={revealEnd}>
                  Inscreva-se agora
                </CtaButton>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Seção 05: cartões que deslizam no celular e rota com o helicóptero a partir de 768 px. */
export function EtapasSection() {
  return (
    <div id="etapas">
      <EtapasCelular />
      <EtapasRota />
    </div>
  );
}

function EtapasCelular() {
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState(0);
  const rail = useRef<HTMLOListElement>(null);

  const onScroll = () => {
    const el = rail.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setProgress(max > 0 ? Math.min(1, el.scrollLeft / max) : 0);
    const left = el.getBoundingClientRect().left;
    let best = 0;
    let dist = Infinity;
    [...el.children].forEach((item, i) => {
      const d = Math.abs(item.getBoundingClientRect().left - left - 20);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    setCurrent(best);
  };

  return (
    <section
      aria-labelledby="etapas-celular-titulo"
      className="bg-ink text-ink-foreground [background-image:var(--gradient-ink)] px-5 py-20 md:hidden"
    >
      <SectionHeading
        id="etapas-celular"
        number="05"
        eyebrow="Processo Seletivo"
        title="Seu caminho até o ELEVE+."
        lead="As datas de cada fase são enviadas por e-mail aos inscritos. Deslize para ver cada etapa."
        dark
      />

      {/* Barra do voo: o helicóptero acompanha o carrossel. */}
      <div aria-hidden="true" className="relative mt-8 h-11">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 [background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.3)_0_6px,transparent_6px_12px)]" />
        <span
          className="bg-brand absolute top-1/2 left-0 h-0.5 -translate-y-1/2"
          style={{ width: `calc(${progress} * (100% - 2.75rem) + 1.375rem)` }}
        />
        <span
          className="bg-brand text-brand-foreground absolute top-0 grid size-11 place-items-center rounded-full shadow-[0_0_0_6px_rgba(203,98,45,.2)]"
          style={{ left: `calc(${progress} * (100% - 2.75rem))` }}
        >
          <Helicopter className="h-3.5 w-[30px]" />
        </span>
      </div>

      <ol
        ref={rail}
        onScroll={onScroll}
        tabIndex={0}
        aria-label="Etapas do processo seletivo (deslize para o lado)"
        className="-mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-3 overflow-x-auto px-5 pb-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-scrollbar]:hidden"
      >
        {STEPS.map(({ icon: Icon, title, text }, i) => {
          const last = i === STEPS.length - 1;
          return (
            <li
              key={title}
              data-on={i <= current}
              className="group bg-card text-primary relative flex w-[84%] shrink-0 snap-start flex-col overflow-hidden rounded-3xl"
            >
              <div
                className={cn(
                  "flex items-center justify-between px-5 py-3 text-xs font-semibold tracking-[0.2em] uppercase",
                  last ? "bg-brand-strong text-brand-foreground" : "bg-primary text-primary-foreground",
                )}
              >
                <span>Etapa</span>
                <span className={cn("font-display text-2xl tracking-normal", !last && "text-brand")}>
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <div className="flex min-h-40 flex-1 flex-col gap-2 p-5">
                <span className="bg-accent text-brand-strong inline-flex size-11 items-center justify-center rounded-xl">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="font-display text-base leading-snug">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
              </div>
              <div
                aria-hidden="true"
                className="text-muted-foreground flex justify-between border-t-2 border-dashed px-5 py-3 text-xs"
              >
                <span>ELEVE+</span>
                <span>{last ? "Portão: decolagem" : `Próxima: ${String(i + 2).padStart(2, "0")}`}</span>
              </div>
              <span
                aria-hidden="true"
                className="font-display border-brand-strong text-brand-strong absolute top-[4.75rem] right-5 scale-150 -rotate-12 rounded-lg border-[3px] px-2.5 py-1.5 text-xs opacity-0 transition-[opacity,transform] duration-300 group-data-[on=true]:scale-100 group-data-[on=true]:opacity-100 motion-reduce:transition-none"
              >
                EMBARCADO
              </span>
            </li>
          );
        })}
      </ol>

      <div aria-hidden="true" className="mt-4 flex justify-center gap-1.5">
        {STEPS.map(({ title }, i) => (
          <span
            key={title}
            className={cn(
              "h-2 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none",
              i === current ? "bg-brand w-6" : "w-2 bg-white/25",
            )}
          />
        ))}
      </div>

      <div className="bg-brand-strong text-brand-foreground mt-8 flex flex-col items-center gap-4 rounded-3xl p-6 text-center">
        <p className="font-display text-xl leading-tight">Chegou a hora de decolar!</p>
        <CtaButton variant="navy" size="compact">
          Inscreva-se agora
        </CtaButton>
      </div>
    </section>
  );
}
