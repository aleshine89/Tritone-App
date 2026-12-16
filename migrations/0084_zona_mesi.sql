-- Mesi delle specie «Segnalate in zona» (sua richiesta del 16/12/2026): si leggono da GBIF la prima volta
-- che qualcuno apre il punto e restano qui. Solo aggiunte: niente si cancella.
alter table punti_specie_base add column if not exists mesi integer[];

create table if not exists punti_zona_mesi (
  punto_id integer primary key references punti_immersione (id) on delete cascade,
  letto_il timestamptz not null default now()
);
