// Leitura da planilha de notas exportada da Mindsight (CSV). Roda no navegador, para o RH ver a prévia antes
// de enviar. O servidor valida tudo de novo (app/actions/avaliacoes-rh.ts, importScores).

/** Lê um CSV com vírgula, ponto e vírgula ou tab, com aspas e BOM. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [";", "\t", ","].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  row.push(field.trim());
  if (row.some((v) => v !== "")) rows.push(row);
  return rows;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Sugere as colunas de e-mail e de nota pelo cabeçalho e pelo conteúdo. */
export function guessColumns(header: string[], body: string[][]) {
  const sample = body.slice(0, 20);
  const emailByContent = header.findIndex((_, i) => sample.some((r) => EMAIL.test(r[i] ?? "")));
  const emailByName = header.findIndex((h) => /e-?mail/.test(norm(h)));
  const score = header.findIndex((h) => /(nota|score|resultado|pontua|percent|fit)/.test(norm(h)));
  return {
    email: emailByName >= 0 ? emailByName : emailByContent,
    score,
  };
}

export type Scale = "100" | "10" | "1";

/** "87,5" → 87.5, ajustado para 0 a 100. null se não for número ou ficar fora da faixa. */
export function parseScore(raw: string, scale: Scale): number | null {
  const cleaned = raw.replace("%", "").trim();
  if (!/^-?\d+([.,]\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned.replace(",", ".")) * (scale === "10" ? 10 : scale === "1" ? 100 : 1);
  const rounded = Math.round(value * 100) / 100;
  return rounded >= 0 && rounded <= 100 ? rounded : null;
}

export type ImportPreview = {
  valid: { email: string; score: number }[];
  invalid: { line: number; reason: string }[];
};

/** Monta as linhas para enviar. Linha = número da linha na planilha (cabeçalho é a 1). */
export function buildRows(body: string[][], emailCol: number, scoreCol: number, scale: Scale): ImportPreview {
  const valid: ImportPreview["valid"] = [];
  const invalid: ImportPreview["invalid"] = [];
  body.forEach((r, i) => {
    const line = i + 2;
    const email = (r[emailCol] ?? "").trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) {
      invalid.push({ line, reason: "e-mail inválido" });
      return;
    }
    const score = parseScore(r[scoreCol] ?? "", scale);
    if (score === null) {
      invalid.push({ line, reason: "nota vazia ou fora de 0 a 100" });
      return;
    }
    valid.push({ email, score });
  });
  return { valid, invalid };
}
