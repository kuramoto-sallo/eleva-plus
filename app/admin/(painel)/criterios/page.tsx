import type { Metadata } from "next";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth/staff";
import { listCriteria } from "@/lib/applications/queries";
import { EVALUATION_STAGES, EVALUATION_STAGE_LABELS } from "@/lib/applications/evaluations";
import { CriterionForm, NewCriterionForm } from "@/components/admin/criteria-forms";

export const metadata: Metadata = { title: "Critérios de avaliação" };

export default function CriteriaPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Critérios de avaliação</h1>
      <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
        O RH dá de 1 a 5 em cada critério ativo. Desativar um critério tira ele das novas avaliações, mas as notas
        antigas continuam aparecendo. A ordem define a sequência no painel do candidato.
      </p>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando…</p>}>
        <Criteria />
      </Suspense>
    </>
  );
}

async function Criteria() {
  await requireStaff(["admin"]);
  const criteria = await listCriteria();
  return (
    <div className="mt-6 grid gap-8">
      {EVALUATION_STAGES.map((stage) => (
        <section key={stage} aria-labelledby={`etapa-${stage}`} className="bg-card rounded-lg border p-4">
          <h2 id={`etapa-${stage}`} className="mb-3 font-semibold">
            {EVALUATION_STAGE_LABELS[stage]}
          </h2>
          <div className="grid gap-3">
            {criteria
              .filter((c) => c.stage === stage)
              .map((c) => (
                <CriterionForm key={`${c.id}-${c.label}-${c.position}-${c.active}`} criterion={c} />
              ))}
            <NewCriterionForm stage={stage} />
          </div>
        </section>
      ))}
    </div>
  );
}
