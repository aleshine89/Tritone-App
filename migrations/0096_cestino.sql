-- Cestino di 30 giorni (25/12/2026, suo sì «tutti i punti tranne le uscite», chat Programmo).
-- Quello che si elimina (immersioni, brevetti, documenti, attrezzatura, file, schede, diving) non sparisce subito:
-- le sue righe, con le righe collegate, vengono spostate qui in un colpo solo e si possono rimettere al loro posto
-- per 30 giorni. Dopo 30 giorni si cancellano davvero.
create table if not exists cestino (
  id serial primary key,
  user_id text not null,
  club_id integer,
  tipo text not null,
  titolo text not null default '',
  righe jsonb not null default '{}'::jsonb,
  eliminato_il timestamptz not null default now(),
  eliminato_da text not null default ''
);

create index if not exists cestino_user_idx on cestino (user_id, eliminato_il desc);
create index if not exists cestino_club_idx on cestino (club_id, eliminato_il desc);
