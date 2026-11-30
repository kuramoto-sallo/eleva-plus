import type { Metadata } from "next";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth/staff";
import { listProcesses } from "@/lib/applications/queries";
import { ScoreImport } from "@/components/admin/score-import";

export const metadata: Metadata = { title: "Importar notas" };

export default function ImportPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Importar notas da Mindsight</h1>
      <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
        Exporte os resultados da Mindsight em CSV (ou salve a planilha do Excel como CSV). Cada nota é ligada ao
        candidato pelo e-mail da inscrição, dentro da turma escolhida. A planilha não fica guardada: só a nota de cada
        candidato.
      </p>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Carregando…</p>}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await requireStaff();
  const processes = await listProcesses();
  if (processes.length === 0) return <p className="text-muted-foreground mt-6">Nenhuma turma cadastrada ainda.</p>;
  return <ScoreImport processes={processes.map((p) => ({ id: p.id, name: p.name }))} />;
}
