-- O processo seletivo tem 4 etapas (confirmado pelo Kuramoto em 01/12/2026):
-- Inscrição com vídeo · Testes Mindsight · Sallo Experience · Painel com Gestores.
-- A "Entrevista final" deixa de existir: o Painel passa a ser a última fase e leva direto a Aprovada ou Lista de espera.
--
-- O valor 'entrevista_final' continua nos enums (o Postgres não remove valor de enum sem recriar o tipo e tudo o que
-- depende dele), mas ninguém entra mais nessa etapa. Quem já estiver nela só pode sair, para os mesmos destinos do Painel.

create or replace function private.is_valid_status_transition(
  from_status public.application_status,
  to_status public.application_status
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case from_status
    when 'recebida' then to_status in ('testes_online', 'nao_selecionada', 'desistiu')
    when 'testes_online' then to_status in ('sallo_experience', 'nao_selecionada', 'desistiu')
    when 'sallo_experience' then to_status in ('painel', 'nao_selecionada', 'desistiu')
    when 'painel' then to_status in ('aprovada', 'lista_de_espera', 'nao_selecionada', 'desistiu')
    -- Legado: só saída.
    when 'entrevista_final' then to_status in ('aprovada', 'lista_de_espera', 'nao_selecionada', 'desistiu')
    when 'aprovada' then to_status in ('contratada', 'desistiu')
    when 'lista_de_espera' then to_status in ('aprovada', 'nao_selecionada', 'desistiu')
    else false
  end;
$$;

-- Etapa mais avançada: 0 Recebida · 1 Testes online · 2 Sallo Experience · 3 Painel (e lista de espera)
-- · 4 Aprovada · 5 Contratada. Não selecionada e Desistiu não contam: mantêm a etapa a que chegou.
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
    when 'entrevista_final' then 3
    when 'lista_de_espera' then 3
    when 'aprovada' then 4
    when 'contratada' then 5
  end), 0)::smallint
  from public.application_status_history h
  where h.application_id = a.id;
$$;

-- Critérios da Entrevista final saem da tela de critérios (desativados, não apagados: avaliações antigas
-- continuam fazendo sentido).
update public.evaluation_criteria set active = false where stage = 'entrevista_final';
