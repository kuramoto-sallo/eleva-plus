-- Formatura de jan/2027 a dez/2029 (decisão do Kuramoto em 16/12/2026).
--
-- O formulário continua perguntando a previsão de conclusão (mês e ano), mas a data deixa de barrar a
-- candidatura: qualquer mês de 2027, 2028 ou 2029 é aceito. Sai o piso de dez/2027 e o teto passa de
-- dez/2028 para dez/2029.
--
-- Afrouxar uma regra não reprova linha existente, então a nova regra já entra validada.

alter table public.applications drop constraint applications_check; -- piso de dez/2027 (migration inicial)
alter table public.applications drop constraint applications_graduation_window; -- dez/2027 a dez/2028

alter table public.applications
  add constraint applications_graduation_window
  check (graduation_year between 2027 and 2029) not valid;

alter table public.applications validate constraint applications_graduation_window;
