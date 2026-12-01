import { describe, expect, it } from "vitest";
import { accessReport } from "./access-report";
import type { ApplicationDetail } from "@/lib/applications/queries";

// Dados fictícios (CLAUDE.md, LGPD).

const application: ApplicationDetail = {
  id: "00000000-0000-0000-0000-000000000001",
  process_id: "00000000-0000-0000-0000-0000000000f1",
  created_at: "2026-12-01T13:30:00Z",
  updated_at: "2026-12-01T13:30:00Z",
  full_name: "Ana Fictícia",
  email: "ana@teste.local",
  phone: "62999998888",
  birth_date: "2004-05-10",
  city: "Goiânia",
  state: "GO",
  institution: "UFG",
  course: "Economia",
  semester: 5,
  graduation_month: 12,
  graduation_year: 2028,
  interest_area: "gestao",
  availability: "tarde",
  linkedin_url: null,
  resume_path: "p/a/curriculo.pdf",
  video_path: "p/a/video.mp4",
  video_url: null,
  consent_version: "2026-11-30",
  consent_at: "2026-12-01T13:29:00Z",
  status: "sallo_experience",
  test_score: 82,
};

const report = accessReport("LGPD-2026-0001", new Date("2026-12-02T12:00:00Z"), [
  {
    application,
    processName: "ELEVE+ Turma 2027",
    history: [
      { id: 1, from_status: null, to_status: "recebida", changed_by: null, changed_at: "2026-12-01T13:30:00Z" },
      {
        id: 2,
        from_status: "recebida",
        to_status: "testes_online",
        changed_by: "staff-1",
        changed_at: "2026-12-01T15:00:00Z",
      },
    ],
    notes: [{ id: 1, author_id: "staff-1", body: "Boa comunicação no teste.", created_at: "2026-12-01T16:00:00Z" }],
    evaluations: [
      {
        id: "e1",
        stage: "sallo_experience",
        evaluator_id: "staff-1",
        scores: { c1: 4 },
        comment: null,
        updated_at: "2026-12-01T17:00:00Z",
      },
      {
        id: "e2",
        stage: "sallo_experience",
        evaluator_id: "staff-2",
        scores: { c1: 5 },
        comment: "Liderou o grupo.",
        updated_at: "2026-12-01T17:00:00Z",
      },
    ],
    criteria: [
      { id: "c1", stage: "sallo_experience", label: "Comunicação", description: null, position: 1, active: true },
    ],
  },
]);
const json = JSON.stringify(report);

describe("accessReport", () => {
  it("traz os dados da inscrição, o processo e o protocolo", () => {
    expect(report.protocolo).toBe("LGPD-2026-0001");
    const [i] = report.inscricoes;
    expect(i.dados_pessoais.email).toBe("ana@teste.local");
    expect(i.dados_pessoais.data_de_nascimento).toBe("10/05/2004");
    expect(i.processo_seletivo.etapa_atual).toBe("Sallo Experience");
    expect(i.processo_seletivo.anotacoes_do_rh[0].texto).toBe("Boa comunicação no teste.");
  });

  it("troca critérios pelo nome e avaliadores por número", () => {
    const evals = report.inscricoes[0].processo_seletivo.avaliacoes;
    expect(evals.map((e) => e.avaliador)).toEqual(["Avaliador 1", "Avaliador 2"]);
    expect(evals[0].notas).toEqual({ Comunicação: 4 });
  });

  it("não expõe ids da equipe nem caminhos de arquivo", () => {
    expect(json).not.toContain("staff-1");
    expect(json).not.toContain("p/a/");
    expect(report.inscricoes[0].processo_seletivo.historico[1].por).toBe("Equipe de RH");
  });
});
