-- Pedidos LGPD (migration 20261201120000_pedidos_lgpd.sql).
-- Rode com: npx supabase test db
begin;
select plan(14);

-- ---------------------------------------------------------------------------
-- Dados fictícios (como postgres, que ignora a RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'rh@teste.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'intruso@teste.local');

insert into public.staff_members (user_id, role, full_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin', 'Admin Teste'),
  ('00000000-0000-0000-0000-0000000000b1', 'rh', 'RH Teste');

insert into public.privacy_requests (id, kind, received_on, requester_hash, application_ids, created_by) values
  ('00000000-0000-0000-0000-0000000000d1', 'acesso', '2026-12-01', repeat('a', 64),
   array['00000000-0000-0000-0000-00000000aa01'::uuid], '00000000-0000-0000-0000-0000000000b1');

select has_table('public', 'privacy_requests', 'tabela de pedidos existe');
select ok(
  (select number from public.privacy_requests where id = '00000000-0000-0000-0000-0000000000d1') >= 1,
  'pedido recebe número sequencial');

-- ---------------------------------------------------------------------------
-- Regras da tabela
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.privacy_requests (kind, received_on, requester_hash)
     values ('acesso', '2026-12-01', 'ana@teste.local') $$,
  '23514', null, 'e-mail em claro não passa no campo do hash');
select throws_ok(
  $$ update public.privacy_requests set status = 'concluido'
     where id = '00000000-0000-0000-0000-0000000000d1' $$,
  '23514', null, 'pedido encerrado precisa de data de encerramento');
select throws_ok(
  $$ insert into public.privacy_requests (kind, received_on, requester_hash, details)
     values ('acesso', '2026-12-01', repeat('b', 64), '[]'::jsonb) $$,
  '23514', null, 'details é sempre um objeto');
select lives_ok(
  $$ insert into public.audit_log (action, details) values ('privacy.deletion', '{}'::jsonb) $$,
  'auditoria aceita as ações novas');

-- ---------------------------------------------------------------------------
-- Candidato (anon): nada
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok($$ select count(*) from public.privacy_requests $$, '42501', null, 'anon não lê pedidos');
select throws_ok(
  $$ insert into public.privacy_requests (kind, received_on, requester_hash)
     values ('exclusao', '2026-12-01', repeat('c', 64)) $$,
  '42501', null, 'anon não registra pedidos');

-- ---------------------------------------------------------------------------
-- Logado, mas fora da equipe
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

select is((select count(*)::int from public.privacy_requests), 0, 'quem não é da equipe não vê pedidos');

-- ---------------------------------------------------------------------------
-- RH e admin: só leem. Registro e encerramento passam pelo servidor.
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select is((select count(*)::int from public.privacy_requests), 1, 'RH lê os pedidos');
select throws_ok(
  $$ insert into public.privacy_requests (kind, received_on, requester_hash)
     values ('acesso', '2026-12-01', repeat('d', 64)) $$,
  '42501', null, 'RH não grava pedido direto pela API');
select throws_ok(
  $$ update public.privacy_requests set status = 'recusado', closed_at = now() $$,
  '42501', null, 'RH não altera pedido direto pela API');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select throws_ok(
  $$ delete from public.privacy_requests $$,
  '42501', null, 'nem admin apaga o registro de pedidos');
select is((select count(*)::int from public.privacy_requests), 1, 'admin lê os pedidos');

select * from finish();
rollback;
