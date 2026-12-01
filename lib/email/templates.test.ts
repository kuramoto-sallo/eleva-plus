import { describe, expect, it } from "vitest";
import { NEXT_STATUSES, STATUSES } from "@/lib/applications/status";
import { confirmationEmail, phaseEmail } from "./templates";

describe("confirmationEmail", () => {
  it("escapa HTML do nome", () => {
    const e = confirmationEmail("<b>Maria</b>");
    expect(e.html).toContain("&lt;b&gt;Maria&lt;/b&gt;");
    expect(e.html).not.toContain("<b>Maria</b>");
    expect(e.text).toContain("<b>Maria</b>");
  });
});

describe("phaseEmail", () => {
  it("toda transição tem e-mail, menos a desistência", () => {
    for (const from of STATUSES) {
      for (const to of NEXT_STATUSES[from]) {
        const e = phaseEmail(from, to, "Ana");
        if (to === "desistiu") expect(e).toBeNull();
        else expect(e?.subject, `${from} -> ${to}`).toMatch(/^ELEVE\+ \|/);
      }
    }
  });

  it("a reprovação muda conforme a etapa em que a pessoa estava", () => {
    const titles = (["recebida", "testes_online", "sallo_experience", "painel", "lista_de_espera"] as const).map(
      (from) => phaseEmail(from, "nao_selecionada", "Ana")?.html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1],
    );
    expect(new Set(titles).size).toBe(5);
    expect(phaseEmail("testes_online", "nao_selecionada", "Ana")?.text).toContain(
      "não seguirá para o Sallo Experience",
    );
  });

  it("reprovação não expõe o resultado no assunto", () => {
    expect(phaseEmail("painel", "nao_selecionada", "Ana")?.subject).toBe("ELEVE+ | Atualização da sua inscrição");
  });

  it("quem sai da lista de espera aprovado recebe o aviso de vaga aberta", () => {
    expect(phaseEmail("lista_de_espera", "aprovada", "Ana")?.subject).toBe("ELEVE+ | Abriu uma vaga para você!");
    expect(phaseEmail("painel", "aprovada", "Ana")?.subject).toBe("ELEVE+ | Você está no ELEVE+!");
  });

  it("usa o helicóptero da Sallo na rota das etapas", () => {
    const html = phaseEmail("testes_online", "sallo_experience", "Ana")!.html;
    expect(html).toContain("/email/helicoptero.png");
    expect(html).toContain("Etapa 3 de 4");
    expect(html).not.toContain("✈");
  });

  it("toda imagem tem texto alternativo", () => {
    const html = phaseEmail("recebida", "testes_online", "Ana")!.html;
    for (const tag of html.match(/<img [^>]*>/g) ?? []) expect(tag).toMatch(/alt="/);
  });

  it("não envia e-mail para recebida nem para desistência", () => {
    expect(phaseEmail("aprovada", "desistiu", "Ana")).toBeNull();
    expect(phaseEmail("recebida", "recebida", "Ana")).toBeNull();
  });

  it("escapa HTML do nome", () => {
    expect(phaseEmail("sallo_experience", "painel", "<i>x</i>")?.html).not.toContain("<i>x</i>");
  });
});
