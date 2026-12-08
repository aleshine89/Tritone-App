-- Posti fissi del diving per il registro: porti/località di partenza e punti di immersione.
-- Li salva lo staff col «+» nella Nuova uscita; valgono per tutto il diving.
create table if not exists luoghi_diving (
  id integer primary key generated always as identity,
  club_id integer not null,
  tipo text not null check (tipo in ('partenza', 'punto')),
  nome text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists luoghi_diving_unico on luoghi_diving (club_id, tipo, lower(nome));
