-- Codice staff con approvazione del titolare (25/12/2026): chi mette il codice resta in attesa finché il titolare accetta.
create table if not exists staff_richieste (
  club_id integer not null,
  user_id text not null,
  creata_il timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index if not exists staff_richieste_user on staff_richieste (user_id);
