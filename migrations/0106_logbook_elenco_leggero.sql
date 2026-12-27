-- L'elenco del logbook non deve leggere, per ogni immersione, la foto del profilo (fino a 220.000 caratteri)
-- e la firma della guida (fino a 300.000). Tre colonne leggere, tenute in pari dal database a ogni salvataggio:
--   profilo_punti     i punti del grafico, senza la foto
--   profilo_con_foto  se il profilo ha una foto
--   profilo_mini      la miniatura della foto, preparata dal telefono (vuota finché non arriva)
-- Niente viene tolto o cambiato: dive_profile e guida_firma restano come sono.
-- Senza «not null»: il cestino rimette anche righe cancellate prima di questa modifica, che queste colonne non le hanno.
alter table logbook_entries add column if not exists profilo_punti jsonb default '[]'::jsonb;
alter table logbook_entries add column if not exists profilo_con_foto boolean default false;
alter table logbook_entries add column if not exists profilo_mini text default '';

-- Stesse regole del codice (pacchettoProfilo e fotoProfilo): un elenco di punti, oppure { punti, foto }.
create or replace function logbook_profilo_parti(profilo text) returns jsonb
language plpgsql immutable as $$
declare
  j jsonb;
  foto text;
begin
  if profilo is null or profilo = '' then
    return '{"punti": [], "foto": false}'::jsonb;
  end if;
  begin
    j := profilo::jsonb;
  exception when others then
    return '{"punti": [], "foto": false}'::jsonb;
  end;
  if jsonb_typeof(j) = 'array' then
    return jsonb_build_object('punti', j, 'foto', false);
  end if;
  if jsonb_typeof(j) = 'object' then
    foto := case when jsonb_typeof(j -> 'foto') = 'string' then j ->> 'foto' else '' end;
    return jsonb_build_object(
      'punti', case when jsonb_typeof(j -> 'punti') = 'array' then j -> 'punti' else '[]'::jsonb end,
      'foto', left(foto, 23) = 'data:image/jpeg;base64,' and length(foto) < 220000
    );
  end if;
  return '{"punti": [], "foto": false}'::jsonb;
end $$;

update logbook_entries
set profilo_punti = logbook_profilo_parti(dive_profile) -> 'punti',
    profilo_con_foto = (logbook_profilo_parti(dive_profile) ->> 'foto')::boolean,
    profilo_mini = coalesce(profilo_mini, '');

create or replace function logbook_profilo_scrivi() returns trigger
language plpgsql as $$
declare
  parti jsonb;
begin
  parti := logbook_profilo_parti(new.dive_profile);
  new.profilo_punti := parti -> 'punti';
  new.profilo_con_foto := (parti ->> 'foto')::boolean;
  if not new.profilo_con_foto then
    new.profilo_mini := '';
  elsif tg_op = 'UPDATE' then
    -- Il profilo è cambiato e la miniatura no: quella vecchia non vale più, il telefono ne prepara un'altra.
    if new.dive_profile is distinct from old.dive_profile and new.profilo_mini is not distinct from old.profilo_mini then
      new.profilo_mini := '';
    end if;
  end if;
  new.profilo_mini := coalesce(new.profilo_mini, '');
  return new;
end $$;

drop trigger if exists logbook_profilo_scrivi on logbook_entries;
create trigger logbook_profilo_scrivi
  before insert or update of dive_profile, profilo_mini on logbook_entries
  for each row execute function logbook_profilo_scrivi();
