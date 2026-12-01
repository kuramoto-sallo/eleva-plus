"use client";

import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice, ChoiceGroup, Field, fieldBase } from "@/components/site/form-fields";
import {
  closePrivacyRequest,
  correctApplication,
  createPrivacyRequest,
  fulfillDeletion,
  type LgpdState,
} from "@/app/actions/lgpd";
import { REFUSAL_REASONS, REQUEST_KIND_LABELS, REQUEST_KINDS, type RequestKind } from "@/lib/privacy/requests";
import { GRADUATION_YEARS, MACRO_AREAS, MONTHS, SHIFTS, UFS } from "@/lib/validation/application";
import { formatPhone } from "@/lib/applications/labels";

type FormState = LgpdState & { attempt: number };
const initial: FormState = { ok: false, message: null, attempt: 0 };

/**
 * Conta os envios. Depois de um erro o formulário é remontado (key) com o que a pessoa digitou:
 * sem isso, o reset automático do React devolveria as listas (select) ao valor original.
 */
const counted =
  (fn: (prev: LgpdState, formData: FormData) => Promise<LgpdState>) =>
  async (prev: FormState, formData: FormData): Promise<FormState> => ({
    ...(await fn(prev, formData)),
    attempt: prev.attempt + 1,
  });
const createCounted = counted(createPrivacyRequest);
const correctCounted = counted(correctApplication);

function Message({ state, id }: { state: LgpdState; id?: string }) {
  if (!state.message) return null;
  return (
    <p
      id={id}
      role={state.ok ? "status" : "alert"}
      className={state.ok ? "text-sm font-medium text-green-700" : "text-destructive text-sm font-medium"}
    >
      {state.message}
    </p>
  );
}

const KIND_HINTS: Record<RequestKind, string> = {
  acesso: "O candidato quer saber quais dados temos dele. Você baixa um arquivo e envia a ele.",
  correcao: "O candidato quer corrigir um dado errado (nome, e-mail, telefone, formação…).",
  exclusao: "O candidato quer que apaguemos a inscrição. Só um Admin conclui.",
};

export function NewRequestForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(createCounted, initial);
  const errors = state.fieldErrors ?? {};
  const typed = state.values ?? {};
  return (
    <form key={state.attempt} action={action} className="flex flex-col gap-4" noValidate>
      <ChoiceGroup name="kind" legend="Tipo de pedido" required error={errors.kind}>
        {REQUEST_KINDS.map((k) => (
          <Choice
            key={k}
            name="kind"
            value={k}
            label={REQUEST_KIND_LABELS[k]}
            description={KIND_HINTS[k]}
            defaultChecked={typed.kind === k}
          />
        ))}
      </ChoiceGroup>
      <Field
        id="lgpd-email"
        label="E-mail do candidato"
        required
        hint="O e-mail de onde veio o pedido. Buscamos as inscrições com ele em todas as turmas. O e-mail não fica guardado no pedido."
        error={errors.email}
      >
        {(a11y) => (
          <input
            {...a11y}
            name="email"
            type="email"
            autoComplete="off"
            maxLength={254}
            defaultValue={typed.email ?? ""}
            className={fieldBase}
          />
        )}
      </Field>
      <Field
        id="lgpd-received"
        label="Data do pedido"
        required
        hint="O prazo de 15 dias conta a partir daqui."
        error={errors.receivedOn}
      >
        {(a11y) => (
          <input
            {...a11y}
            name="receivedOn"
            type="date"
            defaultValue={typed.receivedOn ?? today}
            max={today}
            className={fieldBase}
          />
        )}
      </Field>
      <ChoiceGroup name="identityChecked" legend="Identidade" required error={errors.identityChecked}>
        <Choice
          type="checkbox"
          name="identityChecked"
          label="Confirmei que o pedido veio do mesmo e-mail da inscrição"
          description="Se veio de outro endereço, peça que o candidato escreva do e-mail que usou na inscrição."
        />
      </ChoiceGroup>
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? "Registrando…" : "Registrar pedido"}
      </Button>
      <Message state={state} />
    </form>
  );
}

export type CorrectionValues = {
  full_name: string;
  email: string;
  phone: string;
  birth_date: string | null;
  city: string;
  state: string;
  institution: string;
  course: string;
  semester: number;
  graduation_month: number;
  graduation_year: number;
  interest_area: string;
  availability: string;
  linkedin_url: string | null;
};

export function CorrectionForm({
  requestId,
  applicationId,
  values: v,
}: {
  requestId: string;
  applicationId: string;
  values: CorrectionValues;
}) {
  const [state, action, pending] = useActionState(correctCounted, initial);
  const e = state.fieldErrors ?? {};
  const typed = state.values ?? {};
  const p = applicationId.slice(0, 8);
  const select = (
    name: string,
    label: string,
    defaultValue: string | number,
    options: readonly { value: string | number; label: string }[],
  ) => (
    <Field id={`${p}-${name}`} label={label} required error={e[name]}>
      {(a11y) => (
        <select {...a11y} name={name} defaultValue={typed[name] ?? String(defaultValue)} className={fieldBase}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
  const text = (name: string, label: string, defaultValue: string, props: React.ComponentProps<"input"> = {}) => (
    <Field id={`${p}-${name}`} label={label} required={name !== "linkedinUrl"} error={e[name]}>
      {(a11y) => (
        <input {...a11y} {...props} name={name} defaultValue={typed[name] ?? defaultValue} className={fieldBase} />
      )}
    </Field>
  );

  return (
    <form key={state.attempt} action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <p className="text-muted-foreground text-sm">
        Mude só o que o candidato pediu. Os mesmos limites do formulário de inscrição valem aqui.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("fullName", "Nome completo", v.full_name, { autoComplete: "off", maxLength: 120 })}
        {text("email", "E-mail", v.email, { type: "email", autoComplete: "off", maxLength: 254 })}
        {text("phone", "Telefone/WhatsApp", formatPhone(v.phone), { inputMode: "tel", autoComplete: "off" })}
        {text("birthDate", "Data de nascimento", v.birth_date ?? "", { type: "date" })}
        {text("city", "Cidade", v.city, { maxLength: 80 })}
        {select(
          "state",
          "UF",
          v.state,
          UFS.map((u) => ({ value: u, label: u })),
        )}
        {text("institution", "Instituição", v.institution, { maxLength: 120 })}
        {text("course", "Curso", v.course, { maxLength: 120 })}
        {select(
          "semester",
          "Semestre atual",
          v.semester,
          Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: `${i + 1}º` })),
        )}
        {select(
          "graduationMonth",
          "Mês de conclusão",
          v.graduation_month,
          MONTHS.map((m, i) => ({ value: i + 1, label: m })),
        )}
        {select(
          "graduationYear",
          "Ano de conclusão",
          v.graduation_year,
          GRADUATION_YEARS.map((y) => ({ value: y, label: String(y) })),
        )}
        {select("interestArea", "Área de interesse", v.interest_area, MACRO_AREAS)}
        {select("availability", "Turno", v.availability, SHIFTS)}
        {text("linkedinUrl", "LinkedIn", v.linkedin_url ?? "", { type: "url", autoComplete: "off" })}
      </div>
      <Button type="submit" disabled={pending} className="min-h-11 self-start">
        {pending ? "Salvando…" : "Salvar correção"}
      </Button>
      <Message state={state} />
    </form>
  );
}

export function DeletionForm({ requestId, count }: { requestId: string; count: number }) {
  const [state, action, pending] = useActionState(fulfillDeletion, initial);
  const msgId = useId();
  const inputId = useId();
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="requestId" value={requestId} />
      <p className="text-sm">
        Apaga {count === 1 ? "a inscrição abaixo" : `as ${count} inscrições abaixo`}, com currículo, vídeo, notas,
        avaliações e histórico, de forma definitiva. O pedido fica registrado como concluído.
      </p>
      <label htmlFor={inputId} className="text-sm font-medium">
        Digite EXCLUIR para confirmar
      </label>
      <input
        id={inputId}
        name="confirm"
        autoComplete="off"
        required
        className={fieldBase}
        aria-describedby={state.message ? msgId : undefined}
      />
      <Button type="submit" variant="destructive" disabled={pending} className="min-h-11">
        {pending ? "Excluindo…" : "Excluir dados"}
      </Button>
      <Message state={state} id={msgId} />
    </form>
  );
}

export function CloseForm({ requestId, allowDone }: { requestId: string; allowDone: boolean }) {
  const [state, action, pending] = useActionState(closePrivacyRequest, initial);
  const [outcome, setOutcome] = useState<"concluido" | "recusado">(allowDone ? "concluido" : "recusado");
  const reasonId = useId();
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="requestId" value={requestId} />
      <ChoiceGroup name="outcome" legend="Como encerrar" required>
        {allowDone && (
          <Choice
            name="outcome"
            value="concluido"
            label="Concluído"
            description="O candidato já recebeu a resposta."
            checked={outcome === "concluido"}
            onChange={() => setOutcome("concluido")}
          />
        )}
        <Choice
          name="outcome"
          value="recusado"
          label="Recusado"
          description="Não dá para atender. Explique o motivo ao candidato."
          checked={outcome === "recusado"}
          onChange={() => setOutcome("recusado")}
        />
      </ChoiceGroup>
      {outcome === "recusado" && (
        <div className="flex flex-col gap-2">
          <label htmlFor={reasonId} className="text-sm font-medium">
            Motivo
          </label>
          <select id={reasonId} name="reason" required defaultValue="" className={fieldBase}>
            <option value="" disabled>
              Escolha o motivo
            </option>
            {Object.entries(REFUSAL_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}
      <Button type="submit" variant="outline" disabled={pending} className="min-h-11">
        {pending ? "Salvando…" : "Encerrar pedido"}
      </Button>
      <Message state={state} />
    </form>
  );
}
