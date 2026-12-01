import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/auth/staff";
import { audit } from "@/lib/audit";
import { getApplication, listCriteria, listEvaluations, listNotes, listProcesses } from "@/lib/applications/queries";
import { accessReport } from "@/lib/privacy/access-report";
import { protocol } from "@/lib/privacy/requests";
import { getRequest } from "@/lib/privacy/server";

// Pedido de acesso: baixa em JSON tudo o que o sistema guarda sobre o candidato (LGPD, art. 18, II).
// Papel checado no servidor, leitura com a RLS do usuário, registro na auditoria (só IDs e contagem).

const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function GET(_request: NextRequest, ctx: RouteContext<"/admin/lgpd/[id]/dados">) {
  const staff = await authorize();
  if (!staff) return new NextResponse("Sem permissão.", { status: 403, headers: noStore });

  const parsed = z.uuid().safeParse((await ctx.params).id);
  if (!parsed.success) return new NextResponse("Não encontrado.", { status: 404, headers: noStore });

  let body: string;
  let code: string;
  let count: number;
  try {
    const request = await getRequest(parsed.data);
    if (!request || request.kind !== "acesso") {
      return new NextResponse("Não encontrado.", { status: 404, headers: noStore });
    }
    code = protocol(request);
    const [processes, criteria] = await Promise.all([listProcesses(), listCriteria()]);
    const processName = new Map(processes.map((p) => [p.id, p.name]));
    const items = [];
    for (const id of request.application_ids) {
      const found = await getApplication(id);
      if (!found) continue; // excluída depois do pedido
      const [notes, evaluations] = await Promise.all([listNotes(id), listEvaluations(id)]);
      items.push({
        application: found.application,
        processName: processName.get(found.application.process_id) ?? null,
        history: found.history,
        notes,
        evaluations,
        criteria,
      });
    }
    count = items.length;
    body = JSON.stringify(accessReport(code, new Date(), items), null, 2);
  } catch (e) {
    console.error("lgpd.acesso", e instanceof Error ? e.message : "erro");
    return new NextResponse("Não foi possível gerar o arquivo.", { status: 500, headers: noStore });
  }

  await audit(staff.userId, "privacy.access", null, { request: parsed.data, applications: count });
  return new NextResponse(body, {
    headers: {
      ...noStore,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="dados-${code}.json"`,
    },
  });
}
