-- Avvisi di scadenza del piano dei diving (25/12/2026): uno solo per diving, per scadenza e per soglia (30, 7, 1 giorni, scaduto).
create table if not exists avvisi_piano (
  club_id integer not null,
  scadenza date not null,
  soglia integer not null,
  inviato_il timestamptz not null default now(),
  primary key (club_id, scadenza, soglia)
);
