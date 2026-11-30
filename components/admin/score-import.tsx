"use client";

import { useId, useMemo, useState, useTransition } from "react";
import { importScores } from "@/app/actions/avaliacoes-rh";
import { buildRows, guessColumns, parseCsv, type Scale } from "@/lib/applications/score-import";
import { fieldBase } from "@/components/site/form-fields";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Process = { id: string; name: string };

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Importa as notas da Mindsight: o RH escolhe a turma e o CSV, confere as colunas e a prévia, e confirma.
 * A planilha é lida só no navegador; vão para o servidor apenas e-mail e nota de cada linha válida.
 */
export function ScoreImport({ processes }: { processes: Process[] }) {
  const id = useId();
  const [processId, setProcessId] = useState(processes[0]?.id ?? "");
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [emailCol, setEmailCol] = useState(-1);
  const [scoreCol, setScoreCol] = useState(-1);
  const [scale, setScale] = useState<Scale>("100");
  const [result, setResult] = useState<{ ok: boolean; message: string; notFound: string[] } | null>(null);
  const [pending, start] = useTransition();

  const header = table?.[0] ?? [];
  const body = useMemo(() => table?.slice(1) ?? [], [table]);
  const preview = useMemo(
    () => (emailCol >= 0 && scoreCol >= 0 ? buildRows(body, emailCol, scoreCol, scale) : null),
    [body, emailCol, scoreCol, scale],
  );

  const onFile = async (file: File | undefined) => {
    setResult(null);
    setFileError(null);
    setTable(null);
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setFileError("O arquivo passa de 5 MB. Exporte só as colunas de e-mail e nota.");
      return;
    }
    if (!/\.(csv|txt)$/i.test(file.name)) {
      setFileError("Envie o arquivo em CSV. No Excel: Arquivo → Salvar como → CSV.");
      return;
    }
    const rows = parseCsv(await file.text());
    if (rows.length < 2) {
      setFileError("A planilha precisa de um cabeçalho e pelo menos uma linha.");
      return;
    }
    const guess = guessColumns(rows[0], rows.slice(1));
    setFileName(file.name);
    setTable(rows);
    setEmailCol(guess.email);
    setScoreCol(guess.score);
  };

  const confirm = () =>
    start(async () => {
      if (!preview) return;
      const r = await importScores({ processId, rows: preview.valid });
      const updated = new Set(r.updated);
      const notFound = r.ran ? [...new Set(preview.valid.map((v) => v.email))].filter((e) => !updated.has(e)) : [];
      setResult({ ok: r.ok, message: r.message, notFound });
    });

  return (
    <div className="mt-6 grid max-w-4xl gap-6">
      <section className="bg-card grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">1. Turma e arquivo</h2>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-turma`} className="text-sm font-medium">
            Turma
          </label>
          <select
            id={`${id}-turma`}
            value={processId}
            onChange={(e) => setProcessId(e.target.value)}
            className={fieldBase}
          >
            {processes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-arquivo`} className="text-sm font-medium">
            Planilha da Mindsight (CSV)
          </label>
          <input
            id={`${id}-arquivo`}
            type="file"
            accept=".csv,text/csv,.txt"
            onChange={(e) => onFile(e.target.files?.[0])}
            aria-describedby={fileError ? `${id}-erro` : undefined}
            aria-invalid={fileError ? true : undefined}
            className="file:bg-secondary min-h-12 text-sm file:mr-3 file:min-h-11 file:rounded-md file:border-0 file:px-4 file:font-medium"
          />
        </div>
        {fileError && (
          <p id={`${id}-erro`} role="alert" className="text-destructive text-sm font-medium sm:col-span-2">
            {fileError}
          </p>
        )}
      </section>

      {table && (
        <section className="bg-card grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
          <h2 className="font-semibold sm:col-span-3">
            2. Colunas de {fileName} <span className="text-muted-foreground font-normal">({body.length} linhas)</span>
          </h2>
          <ColumnSelect
            id={`${id}-email`}
            label="Coluna do e-mail"
            header={header}
            value={emailCol}
            onChange={setEmailCol}
          />
          <ColumnSelect
            id={`${id}-nota`}
            label="Coluna da nota"
            header={header}
            value={scoreCol}
            onChange={setScoreCol}
          />
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-escala`} className="text-sm font-medium">
              Escala da nota na planilha
            </label>
            <select
              id={`${id}-escala`}
              value={scale}
              onChange={(e) => setScale(e.target.value as Scale)}
              className={fieldBase}
            >
              <option value="100">0 a 100</option>
              <option value="10">0 a 10 (vira 0 a 100)</option>
              <option value="1">0 a 1 (vira 0 a 100)</option>
            </select>
          </div>
        </section>
      )}

      {preview && (
        <section className="bg-card grid gap-3 rounded-lg border p-4">
          <h2 className="font-semibold">3. Prévia</h2>
          <p className="text-sm">
            <strong>{preview.valid.length}</strong> linha{preview.valid.length === 1 ? "" : "s"} pronta
            {preview.valid.length === 1 ? "" : "s"} para importar
            {preview.invalid.length > 0 && (
              <>
                {" "}
                e <strong>{preview.invalid.length}</strong> com problema
              </>
            )}
            . A nota de quem já tem nota será substituída.
          </p>
          {preview.valid.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full max-w-lg text-sm">
                <caption className="sr-only">Primeiras linhas da importação</caption>
                <thead>
                  <tr className="text-muted-foreground border-b text-xs">
                    <th scope="col" className="py-1 text-left font-medium">
                      E-mail
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      Nota (0 a 100)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {preview.valid.slice(0, 5).map((r) => (
                    <tr key={r.email} className="border-b last:border-0">
                      <td className="py-1 break-all">{r.email}</td>
                      <td className="py-1 text-right tabular-nums">{String(r.score).replace(".", ",")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {preview.invalid.length > 0 && (
            <details className="text-sm">
              <summary className="min-h-11 cursor-pointer content-center">Ver linhas com problema</summary>
              <ul className="text-muted-foreground mt-1 grid gap-0.5">
                {preview.invalid.slice(0, 50).map((r) => (
                  <li key={r.line}>
                    Linha {r.line}: {r.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div>
            <Button
              type="button"
              className="min-h-11"
              disabled={pending || preview.valid.length === 0 || !processId}
              onClick={confirm}
            >
              {pending
                ? "Importando…"
                : `Importar ${preview.valid.length} nota${preview.valid.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </section>
      )}

      {result && (
        <section
          role={result.ok ? "status" : "alert"}
          className={cn(
            "grid gap-2 rounded-lg border p-4 text-sm",
            result.ok ? "border-green-300 bg-green-50 text-green-950" : "border-amber-300 bg-amber-50 text-amber-950",
          )}
        >
          <p className="font-semibold">{result.message}</p>
          {result.notFound.length > 0 && (
            <>
              <p>
                {result.notFound.length} e-mail{result.notFound.length === 1 ? "" : "s"} da planilha não{" "}
                {result.notFound.length === 1 ? "foi encontrado" : "foram encontrados"} nesta turma. Confira se o
                candidato usou outro e-mail na inscrição:
              </p>
              <ul className="grid gap-0.5 break-all">
                {result.notFound.slice(0, 100).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function ColumnSelect({
  id,
  label,
  header,
  value,
  onChange,
}: {
  id: string;
  label: string;
  header: string[];
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className={fieldBase}>
        <option value={-1}>Escolha a coluna</option>
        {header.map((h, i) => (
          <option key={i} value={i}>
            {h || `Coluna ${i + 1}`}
          </option>
        ))}
      </select>
    </div>
  );
}
