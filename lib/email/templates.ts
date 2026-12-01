// E-mails ao candidato no modelo "cartão de embarque" (escolhido pelo Kuramoto em 01/12/2026).
// Textos aprovados no doc "ELEVE+ — modelos de e-mail por etapa": um de aprovação e um de reprovação por etapa.
// HTML em tabelas com estilos embutidos (o que Gmail, Outlook e Apple Mail entendem). As imagens ficam em
// public/email/ e são lidas do site em produção; o texto funciona sem elas (cada uma tem alt).

import type { ApplicationStatus } from "@/lib/applications/status";

const ASSETS = "https://estagio.sallo.com.br/email";
const SITE = "https://estagio.sallo.com.br";

const NAVY = "#191e3d";
const ORANGE = "#cb622d";
const ORANGE_TEXT = "#a9481a"; // laranja escurecido para texto sobre branco (contraste AA)
const INK = "#141833";
const BODY_TEXT = "#2b3050";
const MUTED = "#6a6f8e";
const DISPLAY = "Michroma,Arial,Helvetica,sans-serif";
const SANS = "Sora,Arial,Helvetica,sans-serif";

const STEPS = ["Inscrição", "Testes Mindsight", "Sallo Experience", "Painel com Gestores"] as const;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Photo = "turma" | "fabrica" | "escritorio";
const PHOTOS: Record<Photo, { file: string; alt: string }> = {
  turma: { file: "turma.jpg", alt: "Estagiários do ELEVE+ caminhando na fábrica do Grupo Sallo" },
  fabrica: { file: "fabrica.jpg", alt: "Vista aérea da fábrica do Grupo Sallo" },
  escritorio: { file: "escritorio.jpg", alt: "Escritório do Grupo Sallo" },
};

type Message = {
  subject: string;
  title: string;
  body: readonly string[];
  /** Faixa do topo do cartão (ex.: "Etapa 3 de 4"). */
  label: string;
  /** Carimbo ao lado do título. */
  stamp: string;
  /** Etapa atual na rota (0 a 3). Sem ela, o cartão não mostra a rota. */
  step?: number;
  photo?: Photo;
  /** Carimbo e destaques em laranja (avanço) ou navy (encerramento). */
  tone: "advance" | "close";
};

function route(current: number) {
  const cells = STEPS.map((name, i) => {
    const done = i < current;
    const now = i === current;
    const size = now ? 44 : 16;
    const dot = now
      ? `<img src="${ASSETS}/helicoptero.png" alt="" width="26" style="display:block;width:26px;height:auto;border:0;margin:12px auto 0">`
      : "";
    const circle = `<div style="margin:0 auto;width:${size}px;height:${size}px;border-radius:50%;background:${now ? ORANGE : done ? "#ffffff" : "transparent"};border:2px solid ${now || done ? ORANGE : "#5a6080"}">${dot}</div>`;
    const label = `<div style="font:${now ? 700 : 400} 12px/1.3 ${SANS};color:${now ? "#ffffff" : "#a3a8c7"};margin-top:6px">${done ? "✓ " : ""}${name}</div>`;
    return `<td width="25%" style="text-align:center;vertical-align:top;padding:0 2px">${circle}${label}</td>`;
  }).join("");
  return `<tr><td style="background:${NAVY};padding:12px 14px 18px;border-top:1px solid #2c3152"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table></td></tr>`;
}

function render(m: Message, firstName: string) {
  const paragraphs = [`Olá, ${firstName}!`, ...m.body];
  const stampColor = m.tone === "advance" ? ORANGE_TEXT : NAVY;
  const photo = m.photo ? PHOTOS[m.photo] : null;
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only"><title>${escapeHtml(m.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Michroma&family=Sora:wght@400;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${INK}">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(m.title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK};background-image:radial-gradient(120% 90% at 85% 10%,#2d3363 0%,${INK} 60%)">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
  <tr><td style="padding:4px 8px 18px"><img src="${ASSETS}/eleve-logo.png" alt="ELEVE+ Programa de estágio da Sallo" width="190" style="display:block;width:190px;height:auto;border:0;color:#ffffff;font:700 20px ${SANS}"></td></tr>
  <tr><td>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:22px;overflow:hidden">
      <tr><td style="background:${NAVY};padding:14px 22px;font:700 12px/1.4 ${SANS};letter-spacing:.18em;text-transform:uppercase;color:#ffffff">${escapeHtml(m.label)}</td></tr>
      ${m.step === undefined ? "" : route(m.step)}
      <tr><td style="padding:26px 24px 8px">
        <div style="float:right;margin:0 0 10px 12px;transform:rotate(-10deg);border:3px solid ${stampColor};color:${stampColor};border-radius:10px;padding:6px 10px;font:400 12px/1.3 ${DISPLAY}">${escapeHtml(m.stamp)}</div>
        <h1 style="margin:0 0 16px;font:400 22px/1.35 ${DISPLAY};color:${NAVY}">${escapeHtml(m.title)}</h1>
        ${paragraphs.map((p) => `<p style="margin:0 0 14px;font:15px/1.6 ${SANS};color:${BODY_TEXT}">${escapeHtml(p)}</p>`).join("\n        ")}
      </td></tr>
      ${photo ? `<tr><td style="padding:4px 24px 8px"><img src="${ASSETS}/${photo.file}" alt="${escapeHtml(photo.alt)}" width="552" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:14px"></td></tr>` : ""}
      ${m.tone === "advance" ? `<tr><td style="padding:16px 24px 4px"><a href="${SITE}/#etapas" style="display:inline-block;background:${ORANGE};color:#ffffff;text-decoration:none;font:700 15px ${SANS};padding:14px 24px;border-radius:10px">Ver as etapas do programa</a></td></tr>` : ""}
      <tr><td style="padding:18px 24px 22px"><div style="border-top:2px dashed #d0d3e2;padding-top:12px;font:12px ${SANS};color:${MUTED}">ELEVE+ · Programa de Estágio Grupo Sallo</div></td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 8px 8px;text-align:center">
    <img src="${ASSETS}/sallo-logo.png" alt="Grupo Sallo" width="96" style="display:block;width:96px;height:auto;border:0;margin:0 auto 10px;color:#ffffff;font:13px ${SANS}">
    <p style="margin:0;font:13px/1.5 ${SANS};color:#a3a8c7">Programa de Estágio Grupo Sallo · rh@sallo.com.br<br>Este é um e-mail automático; não é preciso responder.</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`;
  const text = `ELEVE+ | ${m.label}\n\n${m.title}\n\n${paragraphs.join("\n\n")}\n\n${m.tone === "advance" ? `Veja as etapas do programa: ${SITE}/#etapas\n\n` : ""}Programa de Estágio Grupo Sallo · rh@sallo.com.br\nEste é um e-mail automático; não é preciso responder.`;
  return { subject: m.subject, html, text };
}

const CONFIRMATION: Message = {
  subject: "ELEVE+ | Inscrição recebida",
  title: "Recebemos sua inscrição!",
  label: "Etapa 1 de 4",
  stamp: "Inscrição recebida",
  step: 0,
  photo: "turma",
  tone: "advance",
  body: [
    "Sua inscrição no ELEVE+, o Programa de Estágio do Grupo Sallo, foi recebida.",
    "A próxima fase são os testes online. Você vai receber por e-mail as instruções e as datas assim que a triagem terminar.",
    "Fique de olho na sua caixa de entrada e também na pasta de spam.",
  ],
};

export function confirmationEmail(firstName: string) {
  return render(CONFIRMATION, firstName);
}

const NEXT_STEP = "Em breve enviamos data, horário e formato.";
const ADMISSION =
  "Nos próximos dias o RH entra em contato com os próximos passos da admissão, como documentos e data de início.";
const UPDATE = "ELEVE+ | Atualização da sua inscrição";

// Aprovações (avanço de etapa), pela etapa de destino.
const ADVANCE: Partial<Record<ApplicationStatus, Message>> = {
  testes_online: {
    subject: "ELEVE+ | Você avançou para os testes online",
    title: "Próxima parada: testes online!",
    label: "Etapa 2 de 4",
    stamp: "Próxima parada",
    step: 1,
    photo: "escritorio",
    tone: "advance",
    body: [
      "Boa notícia: sua inscrição passou pela triagem e você segue no processo seletivo do ELEVE+.",
      "A próxima fase são os testes online, feitos na plataforma Mindsight. Eles avaliam aspectos comportamentais, cognitivos e de fit cultural, e não exigem nenhum conhecimento técnico.",
      "Nos próximos dias você recebe um e-mail da Mindsight com o link de acesso e o prazo. Reserve um momento tranquilo, com boa conexão, e responda com sinceridade: não existe resposta certa. Confira também a pasta de spam e de promoções.",
    ],
  },
  sallo_experience: {
    subject: "ELEVE+ | Seu convite para o Sallo Experience",
    title: "Você vai viver o Sallo Experience!",
    label: "Etapa 3 de 4",
    stamp: "Próxima parada",
    step: 2,
    photo: "fabrica",
    tone: "advance",
    body: [
      "Parabéns pelo resultado nos testes online. Você está entre as pessoas convidadas para o Sallo Experience.",
      "É uma manhã na nossa fábrica, com tour pelas operações, conversa com a liderança e um case em grupo. É a chance de você conhecer o Grupo Sallo de perto, e de a gente conhecer você também.",
      "Em breve enviamos data, horário, endereço e o que levar. Qualquer dúvida, escreva para rh@sallo.com.br.",
    ],
  },
  painel: {
    subject: "ELEVE+ | Você chegou ao Painel com Gestores",
    title: "Última etapa: Painel com Gestores!",
    label: "Etapa 4 de 4",
    stamp: "Última parada",
    step: 3,
    photo: "escritorio",
    tone: "advance",
    body: [
      "Foi muito bom receber você no Sallo Experience. Você segue no processo e chegou à última etapa: o Painel com Gestores.",
      "No painel você conversa com as lideranças do Grupo Sallo e o RH sobre sua trajetória, seus interesses e o que te motiva. Não é preciso preparar apresentação: queremos conhecer a sua história.",
      NEXT_STEP,
    ],
  },
  aprovada: {
    subject: "ELEVE+ | Você está no ELEVE+!",
    title: "Chegou a hora de decolar!",
    label: "Resultado final",
    stamp: "Decolagem autorizada",
    photo: "turma",
    tone: "advance",
    body: [
      "É com muita alegria que contamos: sua vaga no Programa de Estágio do Grupo Sallo está garantida. Parabéns pela dedicação em cada fase do processo.",
      ADMISSION,
      "Seja muito bem-vindo(a) ao ELEVE+!",
    ],
  },
  lista_de_espera: {
    subject: UPDATE,
    title: "Você está na nossa lista de espera",
    label: "Resultado final",
    stamp: "Lista de espera",
    tone: "close",
    body: [
      "Você fez um ótimo processo e chegou até a última etapa. Neste momento, todas as vagas desta turma foram preenchidas, e você está na nossa lista de espera.",
      "Se uma vaga abrir, entramos em contato por e-mail ou telefone. Obrigado por todo o seu empenho até aqui.",
    ],
  },
  contratada: {
    subject: "ELEVE+ | Boas-vindas ao Grupo Sallo",
    title: "Boas-vindas ao Grupo Sallo!",
    label: "Admissão concluída",
    stamp: "Bem-vindo(a)",
    photo: "turma",
    tone: "advance",
    body: [
      "Sua admissão foi concluída. Estamos muito felizes em ter você no ELEVE+ e ansiosos para essa jornada começar.",
    ],
  },
};

// Vaga aberta para quem estava na lista de espera.
const WAITLIST_APPROVED: Message = {
  subject: "ELEVE+ | Abriu uma vaga para você!",
  title: "Abriu uma vaga para você no ELEVE+!",
  label: "Resultado final",
  stamp: "Decolagem autorizada",
  photo: "turma",
  tone: "advance",
  body: [
    "Temos uma ótima notícia: abriu uma vaga e ela é sua. Você agora faz parte do Programa de Estágio do Grupo Sallo.",
    ADMISSION,
  ],
};

const SEE_YOU = "Esperamos ver você em uma próxima turma. Muito sucesso!";
const finalStageRejection: Message = {
  subject: UPDATE,
  title: "Obrigado por chegar até a última etapa",
  label: "Painel com Gestores",
  stamp: "Obrigado",
  tone: "close",
  body: [
    "Obrigado por compartilhar a sua história com as nossas lideranças e por chegar até a última fase do ELEVE+.",
    "A decisão foi difícil e, desta vez, não será possível seguir com a sua contratação. Você chegou longe em um processo com muitas pessoas talentosas, e o que mostrou ao longo do caminho vai abrir muitas portas.",
    "Ficamos na torcida pelos seus próximos passos e esperamos ver você em uma próxima turma.",
  ],
};

// Reprovações, pela etapa em que a pessoa estava.
const REJECTION: Partial<Record<ApplicationStatus, Message>> = {
  recebida: {
    subject: UPDATE,
    title: "Obrigado por se inscrever no ELEVE+",
    label: "Inscrição",
    stamp: "Obrigado",
    tone: "close",
    body: [
      "Agradecemos muito o seu interesse no Programa de Estágio do Grupo Sallo e o cuidado com a sua inscrição, o currículo e o vídeo.",
      "Recebemos muitas inscrições nesta turma e, depois de analisar todas com atenção, a sua não seguirá para a próxima fase desta vez.",
      "Essa decisão não mede o seu potencial: ela reflete o perfil que buscamos para as vagas desta turma. Vai ser um prazer receber a sua inscrição em uma próxima edição. Desejamos muito sucesso na sua caminhada.",
    ],
  },
  testes_online: {
    subject: UPDATE,
    title: "Obrigado por participar dos testes online",
    label: "Testes Mindsight",
    stamp: "Obrigado",
    tone: "close",
    body: [
      "Obrigado por dedicar seu tempo aos testes online do ELEVE+.",
      "Depois de analisar os resultados, você não seguirá para o Sallo Experience desta vez. Cada fase observa um conjunto de características que buscamos para esta turma, e esse resultado não define a sua capacidade.",
      SEE_YOU,
    ],
  },
  sallo_experience: {
    subject: UPDATE,
    title: "Obrigado por viver o Sallo Experience com a gente",
    label: "Sallo Experience",
    stamp: "Obrigado",
    tone: "close",
    body: [
      "Foi muito bom receber você na nossa fábrica. Obrigado pela energia no case em grupo e pelas conversas com a liderança.",
      "Depois de uma análise cuidadosa, você não seguirá para o Painel com Gestores desta vez. A disputa nesta fase foi grande, e chegar até aqui já é uma conquista.",
      "Esperamos que a experiência tenha valido a pena e que a gente se encontre de novo em uma próxima turma.",
    ],
  },
  painel: finalStageRejection,
  // Legado: quem ainda estava na antiga Entrevista final recebe o mesmo texto do Painel.
  entrevista_final: finalStageRejection,
  lista_de_espera: {
    subject: UPDATE,
    title: "Atualização sobre a lista de espera",
    label: "Lista de espera",
    stamp: "Obrigado",
    tone: "close",
    body: [
      "Obrigado pela paciência enquanto você esteve na nossa lista de espera.",
      "As vagas desta turma do ELEVE+ foram todas preenchidas e, por isso, encerramos a lista. Você fez um ótimo processo, e esperamos de verdade ver você em uma próxima turma.",
      "Muito sucesso na sua caminhada!",
    ],
  },
};

/**
 * E-mail da mudança de etapa. A aprovação depende da etapa de destino; a reprovação, da etapa em que a pessoa
 * estava. "desistiu" não gera e-mail (foi o candidato quem avisou).
 */
export function phaseEmail(from: ApplicationStatus, to: ApplicationStatus, firstName: string) {
  let message: Message | undefined;
  if (to === "nao_selecionada") message = REJECTION[from];
  else if (to === "aprovada" && from === "lista_de_espera") message = WAITLIST_APPROVED;
  else message = ADVANCE[to];
  return message ? render(message, firstName) : null;
}
