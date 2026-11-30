"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { addNote, deleteNote, loadPanel, type PanelData } from "@/app/actions/quadro-rh";
import { NEXT_STATUSES, STATUS_LABELS, type ApplicationStatus } from "@/lib/applications/status";
import { areaLabel, formatDateTime, formatPhone, shiftLabel } from "@/lib/applications/labels";
import { MONTHS } from "@/lib/validation/application";
import { ageOn, formatBirthDate, todayInSaoPaulo } from "@/lib/validation/birth-date";
import { StatusBadge } from "@/components/admin/status-badge";
import { ScoreForm } from "@/components/admin/application-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Evaluations } from "./evaluations";

const OUT: ApplicationStatus[] = ["nao_selecionada", "desistiu", "lista_de_espera"];

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/**
 * Painel lateral com os detalhes do candidato. O quadro continua visível ao lado (em telas largas).
 * Setas ← → passam para o candidato anterior ou seguinte da mesma etapa.
 */
export function CandidatePanel({
  id,
  position,
  total,
  onClose,
  onNavigate,
  onMove,
}: {
  id: string;
  position: number;
  total: number;
  onClose: () => void;
  onNavigate: (delta: -1 | 1) => void;
  onMove: (from: ApplicationStatus, to: ApplicationStatus) => void;
}) {
  const [data, setData] = useState<PanelData | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    let alive = true;
    loadPanel(id).then(
      (d) => alive && setData(d),
      () => alive && setData(null),
    );
    return () => {
      alive = false;
    };
  }, [id, version]);

  useEffect(() => {
    closeRef.current?.focus();
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return; // confirmação aberta
      if (e.key === "Escape") onClose();
      if (isTyping(e.target)) return;
      if (e.key === "ArrowLeft") onNavigate(-1);
      if (e.key === "ArrowRight") onNavigate(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNavigate]);

  const a = data?.application;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="bg-background fixed inset-y-0 right-0 z-40 flex w-full max-w-[520px] flex-col border-l shadow-2xl"
    >
      <header className="bg-primary text-primary-foreground flex flex-wrap items-center gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-xl font-semibold">
            {a ? a.full_name : "Candidato"}
          </h2>
          <p className="text-sm opacity-80">
            {a ? STATUS_LABELS[a.status] : "Carregando…"}
            {position >= 0 && total > 0 && ` · ${position + 1} de ${total} nesta etapa`}
          </p>
        </div>
        <div className="flex gap-1.5">
          <PanelButton label="Candidato anterior" disabled={position <= 0} onClick={() => onNavigate(-1)}>
            ←
          </PanelButton>
          <PanelButton
            label="Próximo candidato"
            disabled={position < 0 || position >= total - 1}
            onClick={() => onNavigate(1)}
          >
            →
          </PanelButton>
          <PanelButton label="Fechar" onClick={onClose} buttonRef={closeRef}>
            ×
          </PanelButton>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        {data === undefined && <p className="text-muted-foreground text-sm">Carregando inscrição…</p>}
        {data === null && (
          <p role="alert" className="text-destructive text-sm">
            Não foi possível abrir esta inscrição. Ela pode ter sido excluída.
          </p>
        )}
        {data && a && (
          <>
            <QuickActions status={a.status} onMove={(to) => onMove(a.status, to)} />
            <Personal data={data} />
            <Box title="Formação e interesse">
              <dl className="grid grid-cols-2 gap-3">
                <Item label="Curso">{a.course}</Item>
                <Item label="Instituição">{a.institution}</Item>
                <Item label="Semestre">{a.semester}º</Item>
                <Item label="Formatura prevista">
                  {MONTHS[a.graduation_month - 1] ?? a.graduation_month}/{a.graduation_year}
                </Item>
                <Item label="Área de interesse">{areaLabel(a.interest_area)}</Item>
                <Item label="Turno">{shiftLabel(a.availability)}</Item>
              </dl>
            </Box>
            <Box title="Testes online (Mindsight)">
              <ScoreForm key={`${a.id}-${a.test_score}`} id={a.id} score={a.test_score} />
            </Box>
            <Evaluations data={data} onChange={() => setVersion((v) => v + 1)} />
            <Box title="Currículo e vídeo">
              <div className="flex flex-wrap gap-2">
                <FileLink href={`/admin/inscricoes/${a.id}/arquivo/curriculo`}>Abrir currículo (PDF)</FileLink>
                {a.has_video_file && <FileLink href={`/admin/inscricoes/${a.id}/arquivo/video`}>Abrir vídeo</FileLink>}
                {a.video_url && <FileLink href={a.video_url}>Abrir vídeo no YouTube</FileLink>}
              </div>
              <p className="text-muted-foreground mt-2 text-xs">
                Os arquivos abrem por um link temporário de 2 minutos. Cada acesso fica registrado.
              </p>
            </Box>
            <Notes data={data} onChange={() => setVersion((v) => v + 1)} />
            <Box title="Histórico">
              <ol className="grid gap-1.5 text-sm">
                {data.history.map((h) => (
                  <li key={h.id}>
                    <span className="font-medium">{STATUS_LABELS[h.to_status]}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {formatDateTime(h.changed_at)}
                      {h.from_status === null ? " · pelo site" : ` · por ${h.changed_by_name ?? "ex-membro da equipe"}`}
                    </span>
                  </li>
                ))}
              </ol>
            </Box>
            <Box title="Consentimento">
              <dl className="grid grid-cols-2 gap-3">
                <Item label="Aceite da política">{formatDateTime(a.consent_at)}</Item>
                <Item label="Versão do texto">{a.consent_version}</Item>
              </dl>
            </Box>
            <Link href={`/admin/inscricoes/${a.id}`} prefetch={false} className="text-sm underline underline-offset-4">
              Abrir a página completa da inscrição
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}

function PanelButton({
  label,
  disabled,
  onClick,
  buttonRef,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
  children: React.ReactNode;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-lg border border-white/30 text-lg hover:bg-white/10 disabled:opacity-40"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

function QuickActions({ status, onMove }: { status: ApplicationStatus; onMove: (to: ApplicationStatus) => void }) {
  const next = NEXT_STATUSES[status];
  if (next.length === 0) return <p className="text-muted-foreground text-sm">Etapa final. Não há próxima fase.</p>;
  const advance = next.find((s) => !OUT.includes(s));
  return (
    <div className="flex flex-wrap items-center gap-2">
      {advance && (
        <Button
          type="button"
          className="bg-brand text-brand-foreground hover:bg-brand-strong min-h-11"
          onClick={() => onMove(advance)}
        >
          Avançar para {STATUS_LABELS[advance]}
        </Button>
      )}
      {next.includes("nao_selecionada") && (
        <Button
          type="button"
          variant="outline"
          className="text-destructive min-h-11"
          onClick={() => onMove("nao_selecionada")}
        >
          Não selecionar
        </Button>
      )}
      <label className="sr-only" htmlFor="painel-mover">
        Mover para outra etapa
      </label>
      <select
        id="painel-mover"
        value=""
        onChange={(e) => e.target.value && onMove(e.target.value as ApplicationStatus)}
        className="border-input bg-card min-h-11 rounded-md border px-2 text-sm"
      >
        <option value="">Mover para…</option>
        {next.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
    </div>
  );
}

function Personal({ data }: { data: PanelData }) {
  const a = data.application;
  const age = a.birth_date ? ageOn(a.birth_date, todayInSaoPaulo()) : null;
  return (
    <Box title="Dados pessoais" aside={<StatusBadge status={a.status} />}>
      {age !== null && age < 18 && (
        <p className="mb-3 rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-950">
          Menor de 18 anos: o termo de compromisso do estágio precisa da assinatura do responsável legal.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3">
        <Item label="Nascimento">
          {age === null ? "Não informado" : `${formatBirthDate(a.birth_date)} (${age} anos)`}
        </Item>
        <Item label="Cidade">
          {a.city}/{a.state}
        </Item>
        <Item label="E-mail">
          <a href={`mailto:${a.email}`} className="break-all underline underline-offset-4">
            {a.email}
          </a>
        </Item>
        <Item label="Telefone/WhatsApp">{formatPhone(a.phone)}</Item>
        <Item label="LinkedIn">
          {a.linkedin_url ? (
            <a href={a.linkedin_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
              Abrir perfil
            </a>
          ) : (
            "Não informado"
          )}
        </Item>
        <Item label="Inscrição">{formatDateTime(a.created_at)}</Item>
      </dl>
    </Box>
  );
}

function Notes({ data, onChange }: { data: PanelData; onChange: () => void }) {
  const [body, setBody] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const fieldId = useId();
  const hintId = useId();
  const msgId = useId();
  const id = data.application.id;

  const save = () =>
    start(async () => {
      const r = await addNote({ id, body });
      setMessage(r.message ? { ok: r.ok, text: r.message } : null);
      if (r.ok) {
        setBody("");
        onChange();
      }
    });

  const remove = (noteId: number) =>
    start(async () => {
      const r = await deleteNote({ id, noteId });
      setMessage(r.message ? { ok: r.ok, text: r.message } : null);
      if (r.ok) onChange();
    });

  return (
    <Box title="Anotações do RH">
      {data.notes.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nenhuma anotação ainda.</p>
      ) : (
        <ul className="mb-3 grid gap-2">
          {data.notes.map((n) => (
            <li key={n.id} className="border-l-4 border-[var(--lilac)] py-1 pl-3 text-sm">
              <p className="whitespace-pre-wrap">{n.body}</p>
              <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 text-xs">
                {n.author_name ?? "ex-membro da equipe"} · {formatDateTime(n.created_at)}
                {(n.mine || data.canDeleteAnyNote) && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => remove(n.id)}
                    className="text-destructive min-h-6 underline underline-offset-2"
                  >
                    Apagar
                  </button>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={fieldId} className="text-sm font-medium">
        Nova anotação
      </label>
      <p id={hintId} className="text-muted-foreground text-xs">
        Escreva só sobre o desempenho no processo: o candidato pode pedir para ver os próprios dados (LGPD).
      </p>
      <textarea
        id={fieldId}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={2000}
        rows={3}
        aria-describedby={message ? `${hintId} ${msgId}` : hintId}
        aria-invalid={message && !message.ok ? true : undefined}
        className="border-input bg-card mt-1.5 w-full rounded-md border px-3 py-2 text-base"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="min-h-11" disabled={pending || !body.trim()} onClick={save}>
          {pending ? "Salvando…" : "Salvar anotação"}
        </Button>
        {message && (
          <p
            id={msgId}
            role={message.ok ? "status" : "alert"}
            className={cn("text-sm font-medium", message.ok ? "text-green-700" : "text-destructive")}
          >
            {message.text}
          </p>
        )}
      </div>
    </Box>
  );
}

function Box({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-card rounded-xl border p-4">
      <h3 className="mb-3 flex items-center justify-between gap-2 font-semibold">
        {title}
        {aside}
      </h3>
      {children}
    </section>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

function FileLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonVariants({ variant: "outline", className: "min-h-11" })}
    >
      {children}
    </a>
  );
}
