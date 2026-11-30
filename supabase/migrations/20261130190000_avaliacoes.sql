-- Fase 2 da área do RH (aprovada pelo Kuramoto em 30/11/2026).
--
-- 1. Critérios de avaliação por etapa, editáveis pelo admin. Começam com sugestões; o RH troca quando quiser.
--    Critério não é apagado, só desativado, para não perder o sentido das avaliações antigas.
-- 2. Avaliações da dinâmica (Sallo Experience), do Painel e da Entrevista final: cada pessoa do RH dá de 1 a 5
--    por critério, com comentário opcional. Uma avaliação por pessoa, etapa e inscrição. Apagadas junto com a
--    inscrição (retenção de 30 dias).
-- 3. evaluation_average: média geral das avaliações (campo calculado do quadro).
-- 4. import_test_scores: grava as notas da Mindsight de uma vez, casando pelo e-mail dentro da turma.
-- 5. Ações novas na auditoria.

create type public.evaluation_stage as enum ('sallo_experience', 'painel', 'entrevista_final');

-- ---------------------------------------------------------------------------
-- Critérios
-- ---------------------------------------------------------------------------
create table public.evaluation_criteria (
  id uuid primary key default gen_random_uuid(),
  stage public.evaluation_stage not null,
  label text not null check (char_length(btrim(label)) between 2 and 80),
  description text check (description is null or char_length(description) <= 300),
  position smallint not null default 0 check (position between 0 and 999),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (stage, label)
);

alter table public.evaluation_criteria enable row level security;

create policy "equipe lê critérios"
  on public.evaluation_criteria for select
  to authenticated
  using ((select private.is_staff()));

create policy "admin cria critérios"
  on public.evaluation_criteria for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "admin altera critérios"
  on public.evaluation_criteria for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

revoke all on public.evaluation_criteria from anon, authenticated;
grant select, insert on public.evaluation_criteria to authenticated;
grant update (label, description, position, active) on public.evaluation_criteria to authenticated;
grant all on public.evaluation_criteria to service_role;

-- Sugestões iniciais (escala de 1 a 5).
insert into public.evaluation_criteria (stage, label, description, position) values
  ('sallo_experience', 'Comunicação', 'Expõe ideias com clareza e escuta o grupo.', 1),
  ('sallo_experience', 'Trabalho em equipe', 'Colabora, divide tarefas e apoia os colegas.', 2),
  ('sallo_experience', 'Liderança', 'Organiza o grupo e assume responsabilidade.', 3),
  ('sallo_experience', 'Resolução de problemas', 'Analisa o desafio e propõe soluções viáveis.', 4),
  ('painel', 'Alinhamento aos valores', 'Atitudes coerentes com os valores do Grupo Sallo.', 1),
  ('painel', 'Motivação', 'Interesse genuíno pelo programa e pela área.', 2),
  ('painel', 'Potencial de crescimento', 'Vontade de aprender e evoluir.', 3),
  ('painel', 'Conhecimento da área', 'Base técnica para a área de interesse.', 4),
  ('entrevista_final', 'Alinhamento aos valores', 'Atitudes coerentes com os valores do Grupo Sallo.', 1),
  ('entrevista_final', 'Motivação', 'Interesse genuíno pelo programa e pela área.', 2),
  ('entrevista_final', 'Potencial de crescimento', 'Vontade de aprender e evoluir.', 3),
  ('entrevista_final', 'Conhecimento da área', 'Base técnica para a área de interesse.', 4);

-- ---------------------------------------------------------------------------
-- Avaliações
-- ---------------------------------------------------------------------------
create table public.application_evaluations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  stage public.evaluation_stage not null,
  evaluator_id uuid references auth.users (id) on delete set null default auth.uid(),
  -- { "<id do critério>": 1..5 }
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  comment text check (comment is null or char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (application_id, stage, evaluator_id)
);

comment on table public.application_evaluations is
  'Avaliações do RH por etapa. Dado pessoal: apagado junto com a inscrição.';

create index application_evaluations_evaluator_idx on public.application_evaluations (evaluator_id);

alter table public.application_evaluations enable row level security;

create policy "equipe lê avaliações"
  on public.application_evaluations for select
  to authenticated
  using ((select private.is_staff()));

create policy "equipe avalia em nome próprio"
  on public.application_evaluations for insert
  to authenticated
  with check ((select private.is_staff()) and evaluator_id = (select auth.uid()));

create policy "avaliador altera a própria avaliação"
  on public.application_evaluations for update
  to authenticated
  using ((select private.is_staff()) and evaluator_id = (select auth.uid()))
  with check ((select private.is_staff()) and evaluator_id = (select auth.uid()));

create policy "avaliador ou admin apaga avaliação"
  on public.application_evaluations for delete
  to authenticated
  using (
    (select private.is_admin())
    or ((select private.is_staff()) and evaluator_id = (select auth.uid()))
  );

revoke all on public.application_evaluations from anon, authenticated;
grant select, insert, delete on public.application_evaluations to authenticated;
-- Só notas e comentário mudam: inscrição, etapa e avaliador ficam como nasceram.
grant update (scores, comment) on public.application_evaluations to authenticated;
grant all on public.application_evaluations to service_role;

-- Cada chave de scores é um critério da mesma etapa e cada nota é um inteiro de 1 a 5.
create or replace function private.validate_evaluation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item record;
begin
  if (select count(*) from jsonb_object_keys(new.scores)) = 0 then
    raise exception 'Avaliação sem notas' using errcode = 'check_violation';
  end if;

  for item in select key, value from jsonb_each(new.scores) loop
    if item.key !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or not exists (
        select 1 from public.evaluation_criteria c
        where c.id = item.key::uuid and c.stage = new.stage
      ) then
      raise exception 'Critério inválido para a etapa' using errcode = 'check_violation';
    end if;
    if jsonb_typeof(item.value) <> 'number'
      or (item.value)::numeric not in (1, 2, 3, 4, 5) then
      raise exception 'Nota deve ser de 1 a 5' using errcode = 'check_violation';
    end if;
  end loop;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.validate_evaluation() from public, anon, authenticated;

create trigger application_evaluations_validate
  before insert or update on public.application_evaluations
  for each row execute function private.validate_evaluation();

-- ---------------------------------------------------------------------------
-- Média geral das avaliações (campo calculado "evaluation_average" no PostgREST).
-- security invoker (padrão): a RLS das avaliações vale, então só a equipe vê algo.
-- ---------------------------------------------------------------------------
create or replace function public.evaluation_average(a public.applications)
returns numeric
language sql
stable
set search_path = ''
as $$
  select round(avg(s.value::numeric), 1)
  from public.application_evaluations e
  cross join lateral jsonb_each_text(e.scores) s
  where e.application_id = a.id;
$$;

revoke all on function public.evaluation_average(public.applications) from public, anon;
grant execute on function public.evaluation_average(public.applications) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Importação das notas da Mindsight. security invoker: a RLS e o privilégio de coluna de applications
-- valem (a equipe só muda test_score e status). Devolve os e-mails que foram atualizados.
-- ---------------------------------------------------------------------------
create or replace function public.import_test_scores(p_process_id uuid, p_rows jsonb)
returns table (email text)
language sql
volatile
set search_path = ''
as $$
  update public.applications a
  set test_score = r.score
  from jsonb_to_recordset(p_rows) as r (email text, score numeric)
  where a.process_id = p_process_id
    and a.email = lower(btrim(r.email))
    and r.score between 0 and 100
  returning a.email;
$$;

revoke all on function public.import_test_scores(uuid, jsonb) from public, anon;
grant execute on function public.import_test_scores(uuid, jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in (
  'application.view', 'application.export', 'application.delete',
  'application.status_change', 'application.note', 'application.evaluation', 'file.view',
  'staff.invite', 'staff.remove', 'retention.purge', 'process.update', 'score.import', 'criteria.update'
));
