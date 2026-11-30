-- Critérios, avaliações e importação de notas (migration 20261130190000_avaliacoes.sql).
-- Rode com: npx supabase test db
begin;
select plan(24);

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
  ('00000000-0000-0000-0000-0000000000f1', 'Turma teste', now() - interval '1 day', now() + interval '30 days'),
  ('00000000-0000-0000-0000-0000000000f2', 'Outra turma', now() - interval '1 day', now() + interval '30 days');

insert into public.applications (
  id, process_id, full_name, email, phone, city, state, institution, course, semester,
  graduation_month, graduation_year, interest_area, availability, resume_path, video_url,
  consent_version, consent_at, birth_date
) values
  ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000f1', 'Ana Fictícia',
   'ana@teste.local', '62999999999', 'Goiânia', 'GO', 'UFG', 'Administração', 5, 12, 2028, 'gestao', 'manha',
   'aa01/cv.pdf', 'https://youtu.be/abc', 'v1', now(), date '2004-05-10'),
  ('00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-0000000000f2', 'Bia Fictícia',
   'bia@teste.local', '62999999999', 'Goiânia', 'GO', 'UFG', 'Administração', 5, 12, 2028, 'gestao', 'manha',
   'aa02/cv.pdf', 'https://youtu.be/abc', 'v1', now(), date '2004-05-10');

-- Critérios de exemplo usados nos testes
create temp table crit as
  select
    (select id from public.evaluation_criteria where stage = 'sallo_experience' and label = 'Comunicação') as dyn1,
    (select id from public.evaluation_criteria where stage = 'sallo_experience' and label = 'Liderança') as dyn2,
    (select id from public.evaluation_criteria where stage = 'painel' and label = 'Motivação') as pan1;
grant select on crit to authenticated, anon;

select is((select count(*)::int from public.evaluation_criteria), 12, 'migration cria as 12 sugestões de critério');

-- ---------------------------------------------------------------------------
-- Candidato (anon): nada
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok($$ select count(*) from public.evaluation_criteria $$, '42501', null, 'anon não lê critérios');
select throws_ok($$ select count(*) from public.application_evaluations $$, '42501', null, 'anon não lê avaliações');
select throws_ok(
  $$ select * from public.import_test_scores('00000000-0000-0000-0000-0000000000f1', '[]'::jsonb) $$,
  '42501', null, 'anon não importa notas');

-- ---------------------------------------------------------------------------
-- Logado, mas fora da equipe
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

select is((select count(*)::int from public.evaluation_criteria), 0, 'quem não é da equipe não vê critérios');
select throws_ok(
  format($$ insert into public.application_evaluations (application_id, stage, evaluator_id, scores)
     values ('00000000-0000-0000-0000-00000000aa01', 'sallo_experience', '00000000-0000-0000-0000-0000000000c1',
     '{"%s": 5}') $$, (select dyn1 from crit)),
  '42501', null, 'quem não é da equipe não avalia');
select is(
  (select count(*)::int from public.import_test_scores('00000000-0000-0000-0000-0000000000f1',
    '[{"email":"ana@teste.local","score":90}]'::jsonb)),
  0, 'quem não é da equipe não muda nota pela importação');

-- ---------------------------------------------------------------------------
-- RH
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select is((select count(*)::int from public.evaluation_criteria), 12, 'RH lê os critérios');
select throws_ok(
  $$ insert into public.evaluation_criteria (stage, label) values ('painel', 'Novo critério') $$,
  '42501', null, 'RH não cria critério');
select is_empty(
  $$ update public.evaluation_criteria set active = false returning id $$,
  'RH não desativa critério');

select lives_ok(
  format($$ insert into public.application_evaluations (application_id, stage, scores, comment)
     values ('00000000-0000-0000-0000-00000000aa01', 'sallo_experience', '{"%s": 4, "%s": 2}', 'Boa dinâmica') $$,
     (select dyn1 from crit), (select dyn2 from crit)),
  'RH avalia em nome próprio');
select is(
  (select evaluator_id from public.application_evaluations limit 1),
  '00000000-0000-0000-0000-0000000000b1'::uuid, 'avaliador é quem está logado');
select throws_ok(
  format($$ insert into public.application_evaluations (application_id, stage, scores)
     values ('00000000-0000-0000-0000-00000000aa01', 'sallo_experience', '{"%s": 4}') $$, (select dyn1 from crit)),
  '23505', null, 'uma avaliação por pessoa, etapa e inscrição');
select throws_ok(
  format($$ insert into public.application_evaluations (application_id, stage, evaluator_id, scores)
     values ('00000000-0000-0000-0000-00000000aa01', 'painel', '00000000-0000-0000-0000-0000000000b2', '{"%s": 4}') $$,
     (select pan1 from crit)),
  '42501', null, 'RH não avalia em nome de outra pessoa');
select throws_ok(
  format($$ insert into public.application_evaluations (application_id, stage, scores)
     values ('00000000-0000-0000-0000-00000000aa01', 'painel', '{"%s": 4}') $$, (select dyn1 from crit)),
  '23514', null, 'critério de outra etapa é recusado');
select throws_ok(
  format($$ insert into public.application_evaluations (application_id, stage, scores)
     values ('00000000-0000-0000-0000-00000000aa01', 'painel', '{"%s": 6}') $$, (select pan1 from crit)),
  '23514', null, 'nota fora de 1 a 5 é recusada');
select throws_ok(
  $$ insert into public.application_evaluations (application_id, stage, scores)
     values ('00000000-0000-0000-0000-00000000aa01', 'painel', '{}') $$,
  '23514', null, 'avaliação sem notas é recusada');
select throws_ok(
  $$ update public.application_evaluations set stage = 'painel' $$,
  '42501', null, 'etapa da avaliação não muda');

select is(
  (select public.evaluation_average(a) from public.applications a where id = '00000000-0000-0000-0000-00000000aa01'),
  3.0, 'média geral das avaliações');

select is(
  (select array_agg(email) from public.import_test_scores('00000000-0000-0000-0000-0000000000f1',
    '[{"email":" ANA@teste.local ","score":87.5},{"email":"bia@teste.local","score":70},{"email":"x@teste.local","score":50}]'::jsonb)),
  array['ana@teste.local'], 'importação casa o e-mail só dentro da turma escolhida');
select is(
  (select test_score from public.applications where id = '00000000-0000-0000-0000-00000000aa01'),
  87.50, 'nota importada gravada');

-- ---------------------------------------------------------------------------
-- Outra pessoa do RH e admin
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is_empty(
  $$ update public.application_evaluations set comment = 'mudei' returning id $$,
  'RH não altera a avaliação de outra pessoa');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok(
  $$ update public.evaluation_criteria set active = false where label = 'Liderança' $$,
  'admin desativa critério');

-- ---------------------------------------------------------------------------
-- Retenção: avaliação some com a inscrição
-- ---------------------------------------------------------------------------
reset role;
delete from public.applications where id = '00000000-0000-0000-0000-00000000aa01';
select is((select count(*)::int from public.application_evaluations), 0, 'avaliações são apagadas junto com a inscrição');

select * from finish();
rollback;
