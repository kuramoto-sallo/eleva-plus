-- Inscrição sem vídeo (decisão de 21/12/2026): o formulário passa a pedir só o currículo.
-- As colunas video_path e video_url ficam para as inscrições antigas, que o RH ainda vê, e são
-- apagadas pela retenção junto com o resto da inscrição.

-- 1. O vídeo deixa de ser obrigatório. A regra antiga exigia exatamente um de video_path ou video_url;
--    a nova só impede que os dois existam ao mesmo tempo. A constraint foi criada sem nome, então é
--    localizada pela definição.
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.applications'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) = 'CHECK (((video_path IS NULL) <> (video_url IS NULL)))'
  loop
    execute format('alter table public.applications drop constraint %I', c.conname);
  end loop;
end;
$$;

alter table public.applications
  add constraint applications_video_at_most_one check (video_path is null or video_url is null);

-- 2. O bucket aceita só currículo em PDF de até 10 MB. Vídeos antigos continuam lá até a retenção.
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf']
where id = 'candidate-files';
