-- Data de nascimento e formatura até dez/2028 (decisões do Kuramoto em 30/11/2026).
--
-- Data de nascimento: confirma a idade mínima de 16 anos (Lei 11.788/2008) e indica ao RH quem é menor de
-- idade, caso em que o termo de compromisso do estágio precisa da assinatura do responsável. Substitui a
-- caixa "Tenho 16 anos ou mais" do formulário.
--
-- As inscrições abertas em 30/11/2026 podem já ter linhas sem data de nascimento ou com formatura depois
-- de dez/2028. Por isso as duas regras entram como NOT VALID: valem para toda linha nova ou alterada, sem
-- reprovar as que já existem. O RH vê essas inscrições como "não informada" no painel.

alter table public.applications add column birth_date date;

comment on column public.applications.birth_date is
  'Data de nascimento do candidato. Dado pessoal: apagado junto com a inscrição (retenção do processo).';

alter table public.applications
  add constraint applications_birth_date_required check (birth_date is not null) not valid;

-- Limite de sanidade: mínimo de 16 anos é checado no servidor na data do envio (depende do dia de hoje).
alter table public.applications
  add constraint applications_birth_date_range
  check (birth_date is null or (birth_date >= date '1930-01-01' and birth_date <= date '2012-12-31')) not valid;

-- Formatura de dez/2027 a dez/2028 (antes: a partir de dez/2027, até 2040).
alter table public.applications
  add constraint applications_graduation_window
  check ((graduation_year = 2027 and graduation_month = 12) or graduation_year = 2028) not valid;
