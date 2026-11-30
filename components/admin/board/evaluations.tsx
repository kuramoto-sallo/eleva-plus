"use client";

import { useId, useState, useTransition } from "react";
import { deleteEvaluation, saveEvaluation } from "@/app/actions/avaliacoes-rh";
import type { PanelData } from "@/app/actions/quadro-rh";
import {
  EVALUATION_STAGES,
  EVALUATION_STAGE_LABELS,
  formatScore,
  SCORE_VALUES,
  summarizeStage,
  type EvaluationStage,
} from "@/lib/applications/evaluations";
import { formatDateTime } from "@/lib/applications/labels";
import { STATUSES } from "@/lib/applications/status";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const rank = (s: string) => STATUSES.indexOf(s as (typeof STATUSES)[number]);

/** Avaliações da dinâmica, do Painel e da Entrevista final, com o formulário de quem está logado. */
export function Evaluations({ data, onChange }: { data: PanelData; onChange: () => void }) {
  const status = data.application.status;
  return (
    <section className="bg-card rounded-xl border p-4">
      <h3 className="mb-1 font-semibold">Avaliações</h3>
      <p className="text-muted-foreground mb-3 text-xs">
        De 1 (fraco) a 5 (excelente) por critério. Cada pessoa do RH tem a sua avaliação por etapa.
      </p>
      <div className="grid gap-2">
        {EVALUATION_STAGES.map((stage) => (
          <StageBlock
            key={stage}
            stage={stage}
            data={data}
            onChange={onChange}
            defaultOpen={
              stage === status || (rank(status) > rank(stage) && data.evaluations.some((e) => e.stage === stage))
            }
          />
        ))}
      </div>
    </section>
  );
}

function StageBlock({
  stage,
  data,
  onChange,
  defaultOpen,
}: {
  stage: EvaluationStage;
  data: PanelData;
  onChange: () => void;
  defaultOpen: boolean;
}) {
  const summary = summarizeStage(stage, data.criteria, data.evaluations);
  const evaluations = data.evaluations.filter((e) => e.stage === stage);
  return (
    <details open={defaultOpen} className="group rounded-lg border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
        <span>{EVALUATION_STAGE_LABELS[stage]}</span>
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {summary.count === 0
            ? "sem avaliações"
            : `★ ${formatScore(summary.overall)} · ${summary.count} ${summary.count === 1 ? "avaliação" : "avaliações"}`}
        </span>
      </summary>
      <div className="grid gap-4 border-t p-3">
        {summary.count > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Notas de {EVALUATION_STAGE_LABELS[stage]} por critério e avaliador</caption>
              <thead>
                <tr className="text-muted-foreground border-b text-xs">
                  <th scope="col" className="py-1.5 pr-2 text-left font-medium">
                    Critério
                  </th>
                  {summary.byEvaluator.map(({ evaluation }) => (
                    <th key={evaluation.id} scope="col" className="px-2 py-1.5 text-right font-medium">
                      {data.evaluations.find((e) => e.id === evaluation.id)?.evaluator_name ?? "Ex-membro"}
                    </th>
                  ))}
                  <th scope="col" className="py-1.5 pl-2 text-right font-semibold">
                    Média
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((r) => (
                  <tr key={r.criterion.id} className="border-b last:border-0">
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                      {r.criterion.label}
                      {!r.criterion.active && <span className="text-muted-foreground text-xs"> (desativado)</span>}
                    </th>
                    {summary.byEvaluator.map(({ evaluation }) => (
                      <td key={evaluation.id} className="px-2 py-1.5 text-right tabular-nums">
                        {evaluation.scores[r.criterion.id] ?? "—"}
                      </td>
                    ))}
                    <td className="py-1.5 pl-2 text-right font-semibold tabular-nums">{formatScore(r.average)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {evaluations.some((e) => e.comment) && (
          <ul className="grid gap-2">
            {evaluations
              .filter((e) => e.comment)
              .map((e) => (
                <li key={e.id} className="border-l-4 border-[var(--lilac)] py-1 pl-3 text-sm">
                  <p className="whitespace-pre-wrap">{e.comment}</p>
                  <p className="text-muted-foreground text-xs">
                    {e.evaluator_name ?? "Ex-membro da equipe"} · {formatDateTime(e.updated_at)}
                  </p>
                </li>
              ))}
          </ul>
        )}
        <MyEvaluation
          key={evaluations.find((e) => e.mine)?.updated_at ?? "nova"}
          stage={stage}
          data={data}
          onChange={onChange}
        />
        {data.canDeleteAnyNote &&
          evaluations
            .filter((e) => !e.mine)
            .map((e) => (
              <AdminDelete
                key={e.id}
                id={data.application.id}
                evaluationId={e.id}
                name={e.evaluator_name}
                onChange={onChange}
              />
            ))}
      </div>
    </details>
  );
}

function MyEvaluation({ stage, data, onChange }: { stage: EvaluationStage; data: PanelData; onChange: () => void }) {
  const mine = data.evaluations.find((e) => e.stage === stage && e.mine);
  const criteria = data.criteria
    .filter((c) => c.stage === stage && c.active)
    .sort((a, b) => a.position - b.position || a.label.localeCompare(b.label, "pt-BR"));
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(Object.entries(mine?.scores ?? {}).filter(([id]) => criteria.some((c) => c.id === id))),
  );
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const baseId = useId();

  if (criteria.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Nenhum critério ativo nesta etapa. Um admin cadastra em Critérios.
      </p>
    );
  }

  const filled = criteria.filter((c) => scores[c.id]).length;
  const save = () =>
    start(async () => {
      const r = await saveEvaluation({ id: data.application.id, stage, scores, comment });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) onChange();
    });
  const remove = () =>
    start(async () => {
      if (!mine) return;
      const r = await deleteEvaluation({ id: data.application.id, evaluationId: mine.id });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) onChange();
    });

  return (
    <div className="bg-muted/40 grid gap-3 rounded-lg p-3">
      <h4 className="text-sm font-semibold">{mine ? "Sua avaliação" : "Avaliar"}</h4>
      {criteria.map((c) => (
        <fieldset key={c.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <legend className="sr-only">{c.label}: nota de 1 a 5</legend>
          <span className="text-sm" aria-hidden="true" title={c.description ?? undefined}>
            {c.label}
          </span>
          <span className="flex">
            {SCORE_VALUES.map((v) => (
              <label key={v} className="cursor-pointer">
                <input
                  type="radio"
                  name={`${baseId}-${c.id}`}
                  value={v}
                  checked={scores[c.id] === v}
                  onChange={() => setScores((s) => ({ ...s, [c.id]: v }))}
                  className="peer sr-only"
                  aria-label={`${v} de 5`}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "peer-focus-visible:ring-ring grid size-9 place-items-center rounded-md text-xl peer-focus-visible:ring-2",
                    (scores[c.id] ?? 0) >= v ? "text-brand" : "text-muted-foreground/40",
                  )}
                >
                  ★
                </span>
              </label>
            ))}
          </span>
        </fieldset>
      ))}
      <label htmlFor={`${baseId}-comentario`} className="text-sm font-medium">
        Comentário (opcional)
      </label>
      <textarea
        id={`${baseId}-comentario`}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={2000}
        rows={2}
        className="border-input bg-card -mt-2 w-full rounded-md border px-3 py-2 text-base"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" className="min-h-11" disabled={pending || filled === 0} onClick={save}>
          {pending ? "Salvando…" : "Salvar avaliação"}
        </Button>
        {mine && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive min-h-11"
            disabled={pending}
            onClick={remove}
          >
            Apagar a minha
          </Button>
        )}
        <span className="text-muted-foreground text-xs">
          {filled} de {criteria.length} critérios
        </span>
      </div>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn("text-sm font-medium", message.ok ? "text-green-700" : "text-destructive")}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

function AdminDelete({
  id,
  evaluationId,
  name,
  onChange,
}: {
  id: string;
  evaluationId: string;
  name: string | null;
  onChange: () => void;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await deleteEvaluation({ id, evaluationId });
          if (r.ok) onChange();
        })
      }
      className="text-destructive justify-self-start text-xs underline underline-offset-2"
    >
      Apagar a avaliação de {name ?? "ex-membro da equipe"} (admin)
    </button>
  );
}
