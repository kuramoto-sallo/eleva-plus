-- Fase 3 da área do RH (aprovada pelo Kuramoto em 01/12/2026): pedidos dos candidatos pela LGPD.
--
-- O candidato (titular) pode pedir acesso, correção ou exclusão dos próprios dados (LGPD, art. 18). O RH
-- registra cada pedido, localiza as inscrições pelo e-mail, atende e encerra. O registro serve de prova
-- de que o pedido foi atendido no prazo (art. 19: até 15 dias para a resposta completa).
--
-- O registro sobrevive à exclusão das inscrições (sem chave estrangeira, como audit_log) e não guarda
-- dado pessoal: o e-mail do titular entra só como hash HMAC (chave do servidor), o suficiente para achar
-- pedidos anteriores da mesma pessoa. O e-mail em si fica na caixa de entrada de quem recebeu o pedido.
--
-- Escrita só pelo servidor (chave secreta), depois de checar o papel, como audit_log. A equipe só lê.

create type public.privacy_request_kind as enum ('acesso', 'correcao', 'exclusao');
create type public.privacy_request_status as enum ('aberto', 'concluido', 'recusado');

create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  -- Número sequencial para o protocolo mostrado ao candidato (LGPD-2026-0001).
  number bigint generated always as identity unique,
  kind public.privacy_request_kind not null,
  status public.privacy_request_status not null default 'aberto',
  -- Dia em que o candidato fez o pedido (o prazo de 15 dias conta daqui).
  received_on date not null,
  requester_hash text not null check (requester_hash ~ '^[0-9a-f]{64}$'),
  -- Inscrições encontradas pelo e-mail no momento do registro. Sem chave estrangeira: continuam aqui
  -- depois da exclusão, como prova do que foi apagado.
  application_ids uuid[] not null default '{}',
  -- Só nomes de campos, contagens e enums (ex.: campos corrigidos). Nunca valores pessoais.
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  closed_by uuid references auth.users (id) on delete set null,
  closed_at timestamptz,
  check ((status = 'aberto') = (closed_at is null)),
  check (received_on >= date '2026-11-01')
);

comment on table public.privacy_requests is
  'Pedidos de titulares pela LGPD (acesso, correção, exclusão). Sem dado pessoal: e-mail só como hash.';

create index privacy_requests_status_idx on public.privacy_requests (status, received_on);
create index privacy_requests_requester_idx on public.privacy_requests (requester_hash);
create index privacy_requests_created_by_idx on public.privacy_requests (created_by);
create index privacy_requests_closed_by_idx on public.privacy_requests (closed_by);

alter table public.privacy_requests enable row level security;

create policy "equipe lê pedidos LGPD"
  on public.privacy_requests for select
  to authenticated
  using ((select private.is_staff()));

revoke all on public.privacy_requests from anon, authenticated;
grant select on public.privacy_requests to authenticated;
grant all on public.privacy_requests to service_role;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in (
  'application.view', 'application.export', 'application.delete',
  'application.status_change', 'application.note', 'application.evaluation', 'file.view',
  'staff.invite', 'staff.remove', 'retention.purge', 'process.update', 'score.import', 'criteria.update',
  'privacy.request', 'privacy.access', 'privacy.correction', 'privacy.deletion', 'privacy.close'
));
