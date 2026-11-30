"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// Adaptado do componente "PerspectiveGallery" enviado pelo Kuramoto (29/11/2026):
// - cores da marca no lugar dos gradientes por matiz, com contraste AA para o texto branco;
// - ícone grande em cada card; textos e rótulos em português;
// - sem título próprio (a seção já tem o cabeçalho);
// - arrastar com o dedo no celular, setas do teclado e botões;
// - a animação para quando o card chega na posição (não fica rodando à toa) e é instantânea
//   com prefers-reduced-motion.

export type GalleryItem = { title: string; icon: LucideIcon };

/** Fundos dos cards, em rodízio: azul-marinho, laranja escuro (brand-strong) e índigo. */
const TONES = [
  "radial-gradient(120% 90% at 20% 10%, oklch(38% 0.1 275), transparent 60%), var(--navy)",
  "radial-gradient(120% 90% at 20% 10%, oklch(66% 0.15 50), transparent 60%), var(--brand-strong)",
  "radial-gradient(120% 90% at 20% 10%, oklch(46% 0.1 280), transparent 60%), oklch(30% 0.08 278)",
] as const;

type Props = {
  items: readonly GalleryItem[];
  /** Nome do carrossel para leitores de tela. */
  label: string;
  className?: string;
};

export function PerspectiveGallery({ items, label, className }: Props) {
  const [active, setActive] = useState(Math.floor((items.length - 1) / 2));
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const pos = useRef(active);
  const raf = useRef(0);
  const swipeStart = useRef<number | null>(null);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paint = () => {
      const w = Math.min(280, (stage.current?.clientWidth ?? 800) * 0.46);
      cards.current.forEach((el, i) => {
        if (!el) return;
        const d = i - pos.current;
        const a = Math.min(Math.abs(d), 3);
        el.style.transform = `translate3d(${d * w * 0.74}px,0,${-a * 110}px) rotateY(${Math.max(-1, Math.min(1, -d)) * Math.min(a, 1.4) * 38}deg) scale(${1 - a * 0.04})`;
        el.style.opacity = String(1 - Math.min(a / 3.4, 0.85));
        el.style.zIndex = String(100 - Math.round(a * 10));
      });
    };
    const step = () => {
      const delta = active - pos.current;
      pos.current = reduce || Math.abs(delta) < 0.001 ? active : pos.current + delta * 0.12;
      paint();
      if (pos.current !== active) raf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);

    const ro = new ResizeObserver(paint);
    if (stage.current) ro.observe(stage.current);
    return () => {
      cancelAnimationFrame(raf.current);
      ro.disconnect();
    };
  }, [active, items.length]);

  const clamp = (n: number) => Math.max(0, Math.min(items.length - 1, n));
  const go = (n: number) => setActive(clamp(n));

  const navButton =
    "bg-card text-primary hover:border-brand hover:text-brand-strong focus-visible:ring-ring grid size-12 place-items-center rounded-full border transition-[color,border-color,transform,opacity] outline-none focus-visible:ring-2 active:scale-90 disabled:pointer-events-none disabled:opacity-30";

  return (
    <div
      role="region"
      aria-roledescription="carrossel"
      aria-label={label}
      className={cn("flex w-full flex-col items-center", className)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(active + 1);
        if (e.key === "ArrowLeft") go(active - 1);
      }}
    >
      <div
        ref={stage}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          go(Math.round(((e.clientX - r.left) / r.width) * (items.length - 1)));
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") swipeStart.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (swipeStart.current === null) return;
          const dx = e.clientX - swipeStart.current;
          swipeStart.current = null;
          if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => (swipeStart.current = null)}
        className="relative h-60 w-full max-w-5xl touch-pan-y [perspective:1400px] [transform-style:preserve-3d] sm:h-80"
      >
        {items.map(({ title, icon: Icon }, i) => (
          <div
            key={title}
            ref={(el) => {
              cards.current[i] = el;
            }}
            className="absolute top-0 left-1/2 -ml-[min(7.5rem,23vw)] h-full w-[min(15rem,46vw)] will-change-transform sm:-ml-[min(7.5rem,26vw)] sm:w-[min(15rem,52vw)]"
          >
            <button
              type="button"
              aria-label={`${title} (${i + 1} de ${items.length})`}
              aria-current={i === active}
              onClick={() => go(i)}
              className="focus-visible:ring-ring focus-visible:ring-offset-background relative flex size-full flex-col justify-between overflow-hidden rounded-3xl border border-white/15 p-5 text-left text-white shadow-2xl shadow-black/25 outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              style={{ background: TONES[i % TONES.length] }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 [background-image:repeating-linear-gradient(115deg,transparent_0_14px,rgba(255,255,255,.35)_14px_15px)] opacity-25 mix-blend-overlay"
              />
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent"
              />
              <span className="relative flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm sm:size-16">
                  <Icon aria-hidden="true" className="size-6 sm:size-8" strokeWidth={1.75} />
                </span>
                <span aria-hidden="true" className="font-display text-sm text-white/70 tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </span>
              <span className="relative block text-base leading-snug font-semibold text-balance sm:text-lg">
                {title}
              </span>
            </button>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-4 sm:mt-10">
        <button
          type="button"
          aria-label="Benefício anterior"
          onClick={() => go(active - 1)}
          disabled={active === 0}
          className={navButton}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <p className="text-muted-foreground w-16 text-center text-sm tabular-nums" aria-live="polite">
          {active + 1} / {items.length}
        </p>
        <button
          type="button"
          aria-label="Próximo benefício"
          onClick={() => go(active + 1)}
          disabled={active === items.length - 1}
          className={navButton}
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </div>
  );
}
