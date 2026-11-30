"use client";

import { useActionState, useId } from "react";
import { createCriterion, updateCriterion, type ActionResult } from "@/app/actions/avaliacoes-rh";
import type { Criterion, EvaluationStage } from "@/lib/applications/evaluations";
import { fieldBase } from "@/components/site/form-fields";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function Message({ state, id }: { state: ActionResult | null; id: string }) {
  if (!state) return null;
  return (
    <p
      id={id}
      role={state.ok ? "status" : "alert"}
      className={cn("text-sm font-medium", state.ok ? "text-green-700" : "text-destructive")}
    >
      {state.message}
    </p>
  );
}

/** Edita um critério: nome, descrição, ordem e se está ativo. */
export function CriterionForm({ criterion: c }: { criterion: Criterion }) {
  const [state, action, pending] = useActionState(updateCriterion, null);
  const id = useId();
  return (
    <form
      action={action}
      className={cn("grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_2fr_90px_auto]", !c.active && "opacity-70")}
    >
      <input type="hidden" name="id" value={c.id} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-label`} className="text-xs font-medium">
          Critério
        </label>
        <input id={`${id}-label`} name="label" defaultValue={c.label} required maxLength={80} className={fieldBase} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-desc`} className="text-xs font-medium">
          O que observar (opcional)
        </label>
        <input
          id={`${id}-desc`}
          name="description"
          defaultValue={c.description ?? ""}
          maxLength={300}
          className={fieldBase}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-pos`} className="text-xs font-medium">
          Ordem
        </label>
        <input
          id={`${id}-pos`}
          name="position"
          type="number"
          min={0}
          max={999}
          defaultValue={c.position}
          className={fieldBase}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-active`} className="text-xs font-medium">
          Situação
        </label>
        <select id={`${id}-active`} name="active" defaultValue={String(c.active)} className={fieldBase}>
          <option value="true">Ativo</option>
          <option value="false">Desativado</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
        <Button type="submit" variant="outline" className="min-h-11" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
        <Message state={state} id={`${id}-msg`} />
      </div>
    </form>
  );
}

export function NewCriterionForm({ stage }: { stage: EvaluationStage }) {
  const [state, action, pending] = useActionState(createCriterion, null);
  const id = useId();
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-dashed p-3 sm:grid-cols-[1fr_2fr_auto]">
      <input type="hidden" name="stage" value={stage} />
      <input type="hidden" name="position" value="100" />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-label`} className="text-xs font-medium">
          Novo critério
        </label>
        <input id={`${id}-label`} name="label" required minLength={2} maxLength={80} className={fieldBase} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-desc`} className="text-xs font-medium">
          O que observar (opcional)
        </label>
        <input id={`${id}-desc`} name="description" maxLength={300} className={fieldBase} />
      </div>
      <div className="flex items-end">
        <Button type="submit" className="min-h-12" disabled={pending}>
          {pending ? "Criando…" : "Adicionar"}
        </Button>
      </div>
      <div className="sm:col-span-3">
        <Message state={state} id={`${id}-msg`} />
      </div>
    </form>
  );
}
