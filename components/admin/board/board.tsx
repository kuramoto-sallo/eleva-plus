"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { moveApplications } from "@/app/actions/quadro-rh";
import {
  commonTargets,
  LEGACY_STATUSES,
  NEXT_STATUSES,
  STATUSES,
  STATUS_LABELS,
  type ApplicationStatus,
} from "@/lib/applications/status";
import { areaLabel } from "@/lib/applications/labels";
import type { BoardItem } from "@/lib/applications/queries";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CandidatePanel } from "./candidate-panel";

export type BoardCard = BoardItem & { age: number | null };
export type MoveRequest = { items: { id: string; from: ApplicationStatus }[]; to: ApplicationStatus };

const PAGE = 30;
const FOLDED_BY_DEFAULT: ApplicationStatus[] = ["nao_selecionada", "desistiu"];
const ENDS: ApplicationStatus[] = ["nao_selecionada", "desistiu"];

function setCandidateParam(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("candidato", id);
  else url.searchParams.delete("candidato");
  window.history.replaceState(null, "", url);
}

export function Board({ items, initialOpenId }: { items: BoardCard[]; initialOpenId: string | null }) {
  const byId = useMemo(() => new Map(items.map((a) => [a.id, a])), [items]);
  const columns = useMemo(() => {
    const map = new Map<ApplicationStatus, BoardCard[]>(STATUSES.map((s) => [s, []]));
    for (const a of items) map.get(a.status)?.push(a);
    return map;
  }, [items]);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<Partial<Record<ApplicationStatus, number>>>({});
  const [unfolded, setUnfolded] = useState<Set<ApplicationStatus>>(new Set());
  const [dragging, setDragging] = useState<string[] | null>(null);
  const [overColumn, setOverColumn] = useState<ApplicationStatus | null>(null);
  const [pending, setPending] = useState<MoveRequest | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(initialOpenId && byId.has(initialOpenId) ? initialOpenId : null);
  const [panelVersion, setPanelVersion] = useState(0);
  const [saving, startSaving] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Cards que sumiram do quadro (filtro, outra pessoa moveu) saem da seleção.
  const selectedIds = useMemo(() => [...selected].filter((id) => byId.has(id)), [selected, byId]);
  const selectedTargets = useMemo(
    () => commonTargets(selectedIds.map((id) => byId.get(id)!.status)),
    [selectedIds, byId],
  );
  const [bulkTo, setBulkTo] = useState<ApplicationStatus | "">("");
  const bulkValue = bulkTo && selectedTargets.includes(bulkTo) ? bulkTo : (selectedTargets[0] ?? "");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pending && !dialog.open) dialog.showModal();
    if (!pending && dialog.open) dialog.close();
  }, [pending]);

  const open = useCallback((id: string | null) => {
    setOpenId(id);
    setCandidateParam(id);
  }, []);

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const requestMove = useCallback(
    (ids: string[], to: ApplicationStatus) => {
      const valid = ids
        .map((id) => byId.get(id))
        .filter((a): a is BoardCard => !!a && NEXT_STATUSES[a.status].includes(to));
      if (valid.length === 0) {
        setNotice({ ok: false, text: `Não dá para mover para ${STATUS_LABELS[to]} a partir da etapa atual.` });
        return;
      }
      setPending({ items: valid.map((a) => ({ id: a.id, from: a.status })), to });
    },
    [byId],
  );

  const confirmMove = () => {
    if (!pending) return;
    const request = pending;
    startSaving(async () => {
      const result = await moveApplications(request);
      setNotice({ ok: result.ok, text: result.message });
      setPending(null);
      setSelected(new Set());
      setPanelVersion((v) => v + 1);
    });
  };

  const dragAllowed = (to: ApplicationStatus) =>
    !!dragging &&
    dragging.every((id) => {
      const a = byId.get(id);
      return !!a && NEXT_STATUSES[a.status].includes(to);
    });

  const openCard = openId ? byId.get(openId) : undefined;
  const peers = openCard ? (columns.get(openCard.status) ?? []).map((a) => a.id) : [];

  return (
    <div className={cn(openId && "xl:pr-[540px]")}>
      <p role="status" aria-live="polite" className="sr-only">
        {notice?.text}
      </p>
      {notice && (
        <div
          className={cn(
            "mt-6 flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm",
            notice.ok ? "border-green-300 bg-green-50 text-green-950" : "border-amber-300 bg-amber-50 text-amber-950",
          )}
        >
          <span>{notice.text}</span>
          <button type="button" className="min-h-6 font-semibold underline" onClick={() => setNotice(null)}>
            Fechar
          </button>
        </div>
      )}

      <p className="text-muted-foreground mt-6 text-sm">
        Arraste um card para outra etapa, ou marque vários e use &ldquo;Mover&rdquo; na barra de baixo. Só aparecem as
        etapas permitidas. Cada candidato recebe o e-mail da nova fase.
      </p>

      <div className="-mx-4 mt-3 flex items-start gap-3 overflow-x-auto px-4 pb-28" aria-label="Quadro de candidaturas">
        {STATUSES.filter((s) => !LEGACY_STATUSES.includes(s) || (columns.get(s)?.length ?? 0) > 0).map((status) => {
          const cards = columns.get(status) ?? [];
          const folded = FOLDED_BY_DEFAULT.includes(status) && !unfolded.has(status);
          const limit = shown[status] ?? PAGE;
          const allowed = dragAllowed(status);
          return (
            <section
              key={status}
              id={`coluna-${status}`}
              aria-label={`${STATUS_LABELS[status]}: ${cards.length}`}
              className={cn(
                "bg-muted/70 scroll-mt-24 rounded-xl border-2 border-dashed border-transparent p-2.5 transition-colors",
                folded ? "w-16 flex-none" : "w-72 flex-none",
                dragging && (allowed ? "border-green-600" : "opacity-50"),
                overColumn === status && allowed && "bg-green-50",
              )}
              onDragOver={(e) => {
                if (!allowed) return;
                e.preventDefault();
                setOverColumn(status);
              }}
              onDragLeave={() => setOverColumn((c) => (c === status ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                const ids = dragging ?? [];
                setDragging(null);
                setOverColumn(null);
                if (allowed) requestMove(ids, status);
              }}
            >
              {folded ? (
                <button
                  type="button"
                  onClick={() => setUnfolded((s) => new Set(s).add(status))}
                  className="flex min-h-56 w-full flex-col items-center gap-2 text-sm font-semibold [writing-mode:vertical-rl]"
                  aria-label={`Abrir a coluna ${STATUS_LABELS[status]} (${cards.length})`}
                >
                  {STATUS_LABELS[status]}
                  <span className="bg-card text-muted-foreground rounded-full px-1.5 py-2 text-xs">{cards.length}</span>
                </button>
              ) : (
                <>
                  <h3 className="mb-2.5 flex items-center justify-between gap-2 px-1 text-sm font-semibold">
                    {STATUS_LABELS[status]}
                    <span className="bg-card text-muted-foreground rounded-full px-2.5 py-0.5 text-xs tabular-nums">
                      {cards.length}
                    </span>
                  </h3>
                  <ul className="grid gap-2">
                    {cards.slice(0, limit).map((a) => (
                      <Card
                        key={a.id}
                        card={a}
                        selected={selected.has(a.id)}
                        active={a.id === openId}
                        onSelect={(on) => toggle(a.id, on)}
                        onOpen={() => open(a.id)}
                        onDragStart={() => setDragging(selected.has(a.id) ? selectedIds : [a.id])}
                        onDragEnd={() => {
                          setDragging(null);
                          setOverColumn(null);
                        }}
                      />
                    ))}
                  </ul>
                  {cards.length > limit && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="mt-2 min-h-11 w-full"
                      onClick={() => setShown((s) => ({ ...s, [status]: limit + PAGE }))}
                    >
                      Mostrar mais {Math.min(PAGE, cards.length - limit)} de {cards.length - limit}
                    </Button>
                  )}
                  {cards.length === 0 && <p className="text-muted-foreground px-1 py-4 text-center text-xs">Ninguém</p>}
                </>
              )}
            </section>
          );
        })}
      </div>

      {selectedIds.length > 0 && (
        <div
          role="region"
          aria-label="Ações em grupo"
          className="bg-primary text-primary-foreground fixed bottom-4 left-1/2 z-30 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl p-2.5 shadow-2xl"
        >
          <strong className="px-2 text-sm">
            {selectedIds.length} selecionado{selectedIds.length > 1 ? "s" : ""}
          </strong>
          <label htmlFor="mover-grupo" className="sr-only">
            Mover para
          </label>
          <select
            id="mover-grupo"
            value={bulkValue}
            onChange={(e) => setBulkTo(e.target.value as ApplicationStatus)}
            disabled={selectedTargets.length === 0}
            className="text-foreground min-h-11 rounded-md bg-white px-2 text-sm"
          >
            {selectedTargets.length === 0 && <option value="">Sem etapa em comum</option>}
            {selectedTargets.map((s) => (
              <option key={s} value={s}>
                Mover para {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <Button
            type="button"
            className="bg-brand text-brand-foreground hover:bg-brand-strong min-h-11"
            disabled={!bulkValue}
            onClick={() => bulkValue && requestMove(selectedIds, bulkValue)}
          >
            Mover
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-primary-foreground min-h-11 hover:bg-white/10 hover:text-white"
            onClick={() => setSelected(new Set())}
          >
            Limpar
          </Button>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="mover-titulo"
        className="bg-background m-auto w-[min(440px,calc(100vw-2rem))] rounded-2xl p-5 shadow-2xl backdrop:bg-black/50"
        onCancel={(e) => {
          if (saving) e.preventDefault();
          else setPending(null);
        }}
      >
        {pending && (
          <>
            <h2 id="mover-titulo" className="text-lg font-semibold">
              Mover{" "}
              {pending.items.length === 1
                ? byId.get(pending.items[0].id)?.full_name
                : `${pending.items.length} candidatos`}{" "}
              para {STATUS_LABELS[pending.to]}?
            </h2>
            <p className="text-muted-foreground mt-2 text-sm">
              {ENDS.includes(pending.to) && "O processo termina para quem for movido. "}
              {pending.items.length === 1 ? "O candidato recebe" : "Cada candidato recebe"} o e-mail da fase &ldquo;
              {STATUS_LABELS[pending.to]}&rdquo;. A mudança fica no histórico e na auditoria, e não dá para voltar de
              etapa.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={saving}
                onClick={() => setPending(null)}
              >
                Cancelar
              </Button>
              <Button type="button" className="min-h-11" disabled={saving} onClick={confirmMove} autoFocus>
                {saving ? "Movendo…" : "Mover e enviar e-mail"}
              </Button>
            </div>
          </>
        )}
      </dialog>

      {openId && (
        <CandidatePanel
          key={`${openId}-${panelVersion}`}
          id={openId}
          position={peers.indexOf(openId)}
          total={peers.length}
          onClose={() => open(null)}
          onNavigate={(delta) => {
            const next = peers[peers.indexOf(openId) + delta];
            if (next) open(next);
          }}
          onMove={(from, to) => setPending({ items: [{ id: openId, from }], to })}
        />
      )}
    </div>
  );
}

function Card({
  card: a,
  selected,
  active,
  onSelect,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  card: BoardCard;
  selected: boolean;
  active: boolean;
  onSelect: (on: boolean) => void;
  onOpen: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", a.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "bg-card relative cursor-grab rounded-lg border p-3 shadow-sm active:cursor-grabbing",
        (selected || active) && "ring-ring ring-2",
      )}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => onSelect(e.target.checked)}
        aria-label={`Selecionar ${a.full_name}`}
        className="accent-brand absolute top-2.5 right-2.5 z-10 size-5"
      />
      <button
        type="button"
        onClick={onOpen}
        className="block w-full pr-7 text-left after:absolute after:inset-0 after:rounded-lg after:content-['']"
      >
        <span className="block text-sm leading-snug font-semibold">{a.full_name}</span>
        <span className="text-muted-foreground block text-xs">
          {a.course} · {a.institution}
        </span>
      </button>
      <span className="mt-2 flex flex-wrap gap-1 text-[11px]">
        <span className="bg-secondary rounded-full px-2 py-0.5">{areaLabel(a.interest_area)}</span>
        {a.age !== null && <span className="bg-muted rounded-full px-2 py-0.5">{a.age} anos</span>}
        {a.age !== null && a.age < 18 && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">Menor de idade</span>
        )}
        {a.evaluation_average !== null && (
          <span className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 font-semibold">
            <span aria-hidden="true">★ </span>
            <span className="sr-only">Média das avaliações </span>
            {String(a.evaluation_average).replace(".", ",")}
          </span>
        )}
        {a.test_score !== null && (
          <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5">
            Mindsight {String(a.test_score).replace(".", ",")}
          </span>
        )}
      </span>
    </li>
  );
}
