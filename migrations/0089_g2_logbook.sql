-- Gruppo 2 · logbook (18/12/2026)
-- Codice unico scelto dal telefono per ogni immersione nuova: se l'invio si ripete
-- (rete che cade, secondo «Salva», coda offline) il server riconosce la stessa immersione e non la raddoppia.
alter table logbook_entries add column if not exists codice_client text;
create unique index if not exists logbook_entries_codice_client on logbook_entries (user_id, codice_client) where codice_client is not null;
