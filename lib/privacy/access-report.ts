import type { ApplicationDetail, NoteItem, StatusHistoryItem } from "@/lib/applications/queries";
import { EVALUATION_STAGE_LABELS, type Criterion, type Evaluation } from "@/lib/applications/evaluations";
import { areaLabel, formatDateTime, formatPhone, shiftLabel } from "@/lib/applications/labels";
import { STATUS_LABELS } from "@/lib/applications/status";
import { formatBirthDate } from "@/lib/validation/birth-date";

// Relatório do pedido de acesso (LGPD, art. 18, II, e art. 19): tudo o que o sistema guarda sobre o
// candidato, em JSON legível (serve também para portabilidade). Os arquivos (currículo e vídeo) são os
// que o próprio candidato enviou e vão à parte, se ele pedir.
//
// Não entram dados de outras pessoas: o nome de quem anotou, avaliou ou mudou a etapa vira
// "Equipe de RH", e cada avaliador vira "Avaliador 1", "Avaliador 2"…

export type AccessInput = {
  application: ApplicationDetail;
  processName: string | null;
  history: StatusHistoryItem[];
  notes: NoteItem[];
  evaluations: Evaluation[];
  criteria: Criterion[];
};

export function accessReport(protocolCode: string, generatedAt: Date, items: AccessInput[]) {
  return {
    protocolo: protocolCode,
    gerado_em: formatDateTime(generatedAt.toISOString()),
    controlador: "Grupo Sallo — Programa de Estágio ELEVE+",
    finalidade:
      "Processo seletivo do Programa de Estágio ELEVE+. Base legal: procedimentos preliminares a um contrato, " +
      "a pedido do titular (LGPD, art. 7º, V).",
    retencao: "Os dados são apagados 30 dias após o encerramento do processo seletivo.",
    inscricoes: items.map(applicationSection),
  };
}

function applicationSection({ application: a, processName, history, notes, evaluations, criteria }: AccessInput) {
  const criterionLabel = new Map(criteria.map((c) => [c.id, c.label]));
  const evaluators = new Map<string, string>();
  const evaluatorLabel = (id: string | null) => {
    const key = id ?? "desconhecido";
    if (!evaluators.has(key)) evaluators.set(key, `Avaliador ${evaluators.size + 1}`);
    return evaluators.get(key)!;
  };

  return {
    processo: processName,
    inscricao_recebida_em: formatDateTime(a.created_at),
    dados_pessoais: {
      nome: a.full_name,
      data_de_nascimento: formatBirthDate(a.birth_date) || null,
      email: a.email,
      telefone: formatPhone(a.phone),
      cidade: a.city,
      uf: a.state,
    },
    formacao: {
      instituicao: a.institution,
      curso: a.course,
      semestre: a.semester,
      conclusao_prevista: `${String(a.graduation_month).padStart(2, "0")}/${a.graduation_year}`,
    },
    interesses: {
      area: areaLabel(a.interest_area),
      turno: shiftLabel(a.availability),
      linkedin: a.linkedin_url,
    },
    arquivos: {
      curriculo: "Currículo em PDF enviado pelo candidato",
      video: a.video_url ?? (a.video_path ? "Vídeo enviado pelo candidato" : null),
    },
    consentimento: {
      versao_da_politica: a.consent_version,
      aceito_em: formatDateTime(a.consent_at),
    },
    processo_seletivo: {
      etapa_atual: STATUS_LABELS[a.status] ?? a.status,
      nota_dos_testes_online: a.test_score,
      historico: history.map((h) => ({
        etapa: STATUS_LABELS[h.to_status] ?? h.to_status,
        em: formatDateTime(h.changed_at),
        por: h.from_status === null ? "Site (envio da inscrição)" : "Equipe de RH",
      })),
      avaliacoes: evaluations.map((e) => ({
        etapa: EVALUATION_STAGE_LABELS[e.stage] ?? e.stage,
        avaliador: evaluatorLabel(e.evaluator_id),
        notas: Object.fromEntries(
          Object.entries(e.scores).map(([id, score]) => [criterionLabel.get(id) ?? "Critério removido", score]),
        ),
        comentario: e.comment,
        atualizada_em: formatDateTime(e.updated_at),
      })),
      anotacoes_do_rh: notes.map((n) => ({ texto: n.body, em: formatDateTime(n.created_at) })),
    },
  };
}
