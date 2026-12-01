-- Notas do RH e etapa mais avançada do funil (migration 20261130180000_notas_e_funil.sql).
-- Rode com: npx supabase test db
begin;
select plan(21);

-- ---------------------------------------------------------------------------
-- Dados fictícios (como postgres, que ignora a RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'rh@teste.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'rh2@teste.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'intruso@teste.local');

insert into public.staff_members (user_id, role, full_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin', 'Admin Teste'),
  ('00000000-0000-0000-0000-0000000000b1', 'rh', 'RH Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'rh', 'RH Dois');

insert into public.selection_processes (id, name, opens_at, closes_at) values
  ('00000000-0000-0000-0000-0000000000f1', 'Turma teste', now() - interval '1 day', now() + interval '30 days');

insert into public.applications (
  id, process_id, full_name, email, phone, city, state, institution, course, semester,
  graduation_month, graduation_year, interest_area, availability, resume_path, video_url,
  consent_version, consent_at, birth_date
)
select
  ('00000000-0000-0000-0000-00000000aa0' || n)::uuid, '00000000-0000-0000-0000-0000000000f1',
  'Pessoa Fictícia ' || n, 'p' || n || '@teste.local', '62999999999', 'Goiânia', 'GO', 'UFG', 'Administração', 5,
  12, 2028, 'gestao', 'manha', 'aa0' || n || '/curriculo.pdf', 'https://youtu.be/abc',
  'v1', now(), date '2004-05-10'
from generate_series(1, 3) n;

-- Inscrição 2 chega ao Painel e é reprovada; inscrição 3 vai para a lista de espera.
update public.applications set status = 'testes_online' where id in (
  '00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-00000000aa03');
update public.applications set status = 'sallo_experience' where id in (
  '00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-00000000aa03');
update public.applications set status = 'painel' where id in (
  '00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-00000000aa03');
update public.applications set status = 'nao_selecionada' where id = '00000000-0000-0000-0000-00000000aa02';
update public.applications set status = 'lista_de_espera' where id = '00000000-0000-0000-0000-00000000aa03';

insert into public.application_notes (application_id, author_id, body) values
  ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000b2', 'Nota da outra pessoa do RH');

select has_table('public', 'application_notes', 'tabela de notas existe');

-- ---------------------------------------------------------------------------
-- Etapa mais avançada
-- ---------------------------------------------------------------------------
select is(
  (select public.furthest_stage(a) from public.applications a where id = '00000000-0000-0000-0000-00000000aa01'),
  0::smallint, 'inscrição recebida está na etapa 0');
select is(
  (select public.furthest_stage(a) from public.applications a where id = '00000000-0000-0000-0000-00000000aa02'),
  3::smallint, 'reprovado no Painel continua contando até o Painel');
select is(
  (select public.furthest_stage(a) from public.applications a where id = '00000000-0000-0000-0000-00000000aa03'),
  3::smallint, 'lista de espera conta como Painel');

-- ---------------------------------------------------------------------------
-- Processo de 4 etapas: o Painel é a última fase e ninguém entra na Entrevista final
-- ---------------------------------------------------------------------------
select ok(private.is_valid_status_transition('painel', 'aprovada'), 'Painel leva direto a Aprovada');
select ok(private.is_valid_status_transition('painel', 'lista_de_espera'), 'Painel leva à lista de espera');
select ok(
  not exists (
    select 1 from unnest(enum_range(null::public.application_status)) f
    where private.is_valid_status_transition(f, 'entrevista_final')
  ),
  'nenhuma etapa leva à Entrevista final');
select is(
  (select count(*) from public.evaluation_criteria where stage = 'entrevista_final' and active),
  0::bigint, 'critérios da Entrevista final ficam desativados');

-- ---------------------------------------------------------------------------
-- Candidato (anon): nada
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok($$ select count(*) from public.application_notes $$, '42501', null, 'anon não lê notas');
select throws_ok(
  $$ insert into public.application_notes (application_id, body)
     values ('00000000-0000-0000-0000-00000000aa01', 'x') $$,
  '42501', null, 'anon não escreve notas');

-- ---------------------------------------------------------------------------
-- Logado, mas fora da equipe
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

select is((select count(*)::int from public.application_notes), 0, 'quem não é da equipe não vê notas');
select throws_ok(
  $$ insert into public.application_notes (application_id, author_id, body)
     values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000c1', 'x') $$,
  '42501', null, 'quem não é da equipe não escreve notas');
select is(
  (select public.furthest_stage(a) from public.applications a limit 1), null,
  'quem não é da equipe não vê inscrições nem etapas');

-- ---------------------------------------------------------------------------
-- RH
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select is((select count(*)::int from public.application_notes), 1, 'RH lê as notas da equipe');
select lives_ok(
  $$ insert into public.application_notes (application_id, body)
     values ('00000000-0000-0000-0000-00000000aa01', 'Boa comunicação') $$,
  'RH escreve nota (autor preenchido com quem está logado)');
select is(
  (select author_id from public.application_notes where body = 'Boa comunicação'),
  '00000000-0000-0000-0000-0000000000b1'::uuid, 'autor da nota é quem escreveu');
select throws_ok(
  $$ insert into public.application_notes (application_id, author_id, body)
     values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000b2', 'Em nome de outro') $$,
  '42501', null, 'RH não escreve nota em nome de outra pessoa');
select throws_ok(
  $$ update public.application_notes set body = 'editada' $$,
  '42501', null, 'ninguém edita nota');

delete from public.application_notes where author_id = '00000000-0000-0000-0000-0000000000b2';
select is((select count(*)::int from public.application_notes), 2, 'RH não apaga a nota de outra pessoa');

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

delete from public.application_notes where author_id = '00000000-0000-0000-0000-0000000000b2';
select is((select count(*)::int from public.application_notes), 1, 'admin apaga a nota de qualquer pessoa');

-- ---------------------------------------------------------------------------
-- Retenção: nota some com a inscrição
-- ---------------------------------------------------------------------------
reset role;
delete from public.applications where id = '00000000-0000-0000-0000-00000000aa01';
select is((select count(*)::int from public.application_notes), 0, 'notas são apagadas junto com a inscrição');

select * from finish();
rollback;
