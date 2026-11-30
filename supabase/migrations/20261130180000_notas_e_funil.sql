-- Área do RH em kanban (Fase 1, aprovada pelo Kuramoto em 30/11/2026).
--
-- 1. Notas internas do RH por inscrição. Apagadas junto com a inscrição (retenção de 30 dias). O
--    candidato pode pedir acesso aos próprios dados (LGPD, art. 18), então as notas tratam só do
--    desempenho no processo.
-- 2. furthest_stage: a etapa mais avançada a que a inscrição chegou, lida do histórico de status. É o
--    que alimenta a conversão entre etapas do funil (quem foi reprovado no Painel passou pelos testes).
-- 3. Ação 'application.note' na auditoria.

-- ---------------------------------------------------------------------------
-- Notas do RH
-- ---------------------------------------------------------------------------
create table public.application_notes (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.applications (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

comment on table public.application_notes is
  'Notas internas do RH sobre uma inscrição. Dado pessoal: apagado junto com a inscrição.';

create index application_notes_application_idx on public.application_notes (application_id, created_at);
create index application_notes_author_idx on public.application_notes (author_id);

alter table public.application_notes enable row level security;

create policy "equipe lê notas"
  on public.application_notes for select
  to authenticated
  using ((select private.is_staff()));

-- Só em nome de si mesmo: author_id precisa ser quem está logado.
create policy "equipe escreve notas próprias"
  on public.application_notes for insert
  to authenticated
  with check ((select private.is_staff()) and author_id = (select auth.uid()));

-- Sem update. Apagar: o autor apaga a própria nota; o admin apaga qualquer uma.
create policy "autor ou admin apaga nota"
  on public.application_notes for delete
  to authenticated
  using (
    (select private.is_admin())
    or ((select private.is_staff()) and author_id = (select auth.uid()))
  );

-- Privilégios no mesmo padrão das outras tabelas: nada para anon; a RLS filtra as linhas.
revoke all on public.application_notes from anon, authenticated;
grant select, insert, delete on public.application_notes to authenticated;
grant all on public.application_notes to service_role;

-- ---------------------------------------------------------------------------
-- Etapa mais avançada (campo calculado, usado pelo PostgREST como coluna "furthest_stage")
-- 0 Recebida · 1 Testes online · 2 Sallo Experience · 3 Painel · 4 Entrevista final (e lista de espera)
-- · 5 Aprovada · 6 Contratada. Não selecionada e Desistiu não contam: mantêm a etapa a que chegou.
-- security invoker (padrão): a RLS do histórico vale, então só a equipe vê algo.
-- ---------------------------------------------------------------------------
create or replace function public.furthest_stage(a public.applications)
returns smallint
language sql
stable
set search_path = ''
as $$
  select coalesce(max(case h.to_status
    when 'recebida' then 0
    when 'testes_online' then 1
    when 'sallo_experience' then 2
    when 'painel' then 3
    when 'entrevista_final' then 4
    when 'lista_de_espera' then 4
    when 'aprovada' then 5
    when 'contratada' then 6
  end), 0)::smallint
  from public.application_status_history h
  where h.application_id = a.id;
$$;

revoke all on function public.furthest_stage(public.applications) from public, anon;
grant execute on function public.furthest_stage(public.applications) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in (
  'application.view', 'application.export', 'application.delete',
  'application.status_change', 'application.note', 'file.view', 'staff.invite', 'staff.remove',
  'retention.purge', 'process.update'
));
