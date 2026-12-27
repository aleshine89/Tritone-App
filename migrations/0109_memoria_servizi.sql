-- Memoria condivisa delle risposte dei servizi gratuiti: ricerca dei luoghi (Nominatim), mare (Copernicus),
-- specie (iNaturalist, WoRMS). Una riga per domanda, con la scadenza: finché vale, il servizio non si richiama.
-- Prima ogni server teneva una memoria sua, che spariva quando il server si spegneva.
-- Qui non ci sono dati delle persone: solo risposte pubbliche dei servizi. La riga «freno:luoghi» tiene
-- l'ora dell'ultima ricerca di un luogo, per non superare una richiesta al secondo.
create table if not exists memoria_servizi (
  chiave text primary key,
  valore jsonb not null,
  creato_il timestamptz not null default now(),
  scade_il timestamptz not null
);
create index if not exists memoria_servizi_scade_idx on memoria_servizi (scade_il);
