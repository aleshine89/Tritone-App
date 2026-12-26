-- Trasloco dalla carta (26/12/2026): l'elenco dei soci caricato dal centro, per invitarli a iscriversi.
-- Chi si iscrive manda la sua scheda socio come sempre; qui resta solo nome, contatti e quando è stato invitato.
create table if not exists soci_invitati (
  id serial primary key,
  club_id integer not null references club(id) on delete cascade,
  nome text not null default '',
  cognome text not null default '',
  email text not null default '',
  telefono text not null default '',
  creato_il timestamptz not null default now(),
  invitato_il timestamptz
);

create index if not exists soci_invitati_club_idx on soci_invitati (club_id);
create unique index if not exists soci_invitati_persona_idx on soci_invitati (club_id, lower(cognome), lower(nome), lower(email));
