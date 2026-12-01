import { daysLeft, REQUEST_STATUS_LABELS, type RequestStatus } from "@/lib/privacy/requests";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<RequestStatus, string> = {
  aberto: "bg-amber-100 text-amber-900",
  concluido: "bg-green-100 text-green-900",
  recusado: "bg-muted text-foreground",
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", STATUS_STYLES[status])}>
      {REQUEST_STATUS_LABELS[status]}
    </span>
  );
}

/** Dias que faltam para responder (só pedidos abertos). Vermelho quando venceu. */
export function DeadlineBadge({ receivedOn, today }: { receivedOn: string; today: string }) {
  const left = daysLeft(receivedOn, today);
  const text =
    left < 0
      ? `atrasado ${-left} dia${left === -1 ? "" : "s"}`
      : left === 0
        ? "vence hoje"
        : `faltam ${left} dia${left === 1 ? "" : "s"}`;
  return (
    <span
      className={cn(
        "ml-2 rounded-full px-2 py-0.5 text-xs font-semibold",
        left < 0 ? "bg-red-100 text-red-900" : left <= 3 ? "bg-amber-100 text-amber-900" : "bg-muted text-foreground",
      )}
    >
      {text}
    </span>
  );
}
