"use client";

import { useId, useState } from "react";
import { ChevronDown, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const brandChip = "border-ink-border rounded-full border px-3 py-1.5 text-sm whitespace-nowrap";

/**
 * Marcas do Grupo Sallo. No celular, viram uma faixa que desliza sozinha, com botão de pausa
 * (WCAG 2.2.2); a partir de 640 px, e para quem pede menos movimento, ficam paradas em linhas.
 */
export function BrandsStrip({ brands }: { brands: readonly string[] }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 motion-reduce:overflow-visible motion-reduce:[mask-image:none] max-sm:overflow-hidden max-sm:[mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
        <div
          className={cn(
            "flex motion-reduce:w-auto motion-reduce:animate-none max-sm:w-max max-sm:animate-[marquee_18s_linear_infinite]",
            paused && "[animation-play-state:paused]",
          )}
        >
          <ul aria-label="Empresas do Grupo Sallo" className="flex gap-2 pr-2 motion-reduce:flex-wrap sm:flex-wrap">
            {brands.map((b) => (
              <li key={b} className={brandChip}>
                {b}
              </li>
            ))}
          </ul>
          {/* Cópia só visual, para a faixa dar a volta sem emenda. */}
          <ul aria-hidden="true" className="flex gap-2 pr-2 motion-reduce:hidden sm:hidden">
            {brands.map((b) => (
              <li key={b} className={brandChip}>
                {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <button
        type="button"
        aria-pressed={paused}
        aria-label="Pausar a faixa de marcas"
        onClick={() => setPaused((p) => !p)}
        className="border-ink-border inline-flex size-11 shrink-0 items-center justify-center rounded-full border focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:hidden sm:hidden"
      >
        {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
      </button>
    </div>
  );
}

const VISIBLE_ON_PHONE = 6;

/** Cursos aceitos. No celular mostra os 6 primeiros e um botão para ver todos. */
export function CoursesList({ courses }: { courses: readonly string[] }) {
  const [all, setAll] = useState(false);
  const id = useId();
  return (
    <>
      <ul id={id} className="flex flex-wrap gap-2">
        {courses.map((c, i) => (
          <li
            key={c}
            className={cn(
              "rounded-full border border-white/25 px-3 py-1.5 text-sm",
              i >= VISIBLE_ON_PHONE && !all && "max-sm:hidden",
            )}
          >
            {c}
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-expanded={all}
        aria-controls={id}
        onClick={() => setAll((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-white/30 px-4 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white sm:hidden"
      >
        {all ? "Mostrar menos" : `Ver todos os ${courses.length} cursos`}
        <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform", all && "rotate-180")} />
      </button>
    </>
  );
}
