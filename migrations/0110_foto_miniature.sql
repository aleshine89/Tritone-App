-- Miniature delle foto del logbook e delle specie aggiunte dal subacqueo.
-- Aprendo un'immersione o lo Scubadex l'app scaricava tutte le foto intere (fino a 12 per immersione,
-- tutte quelle delle specie proprie): con le miniature l'elenco è leggero e la foto intera arriva solo quando serve.
-- La miniatura la prepara il telefono; finché non c'è, l'app riceve la foto intera come prima.
-- Niente viene tolto o cambiato: le foto intere restano dove sono.
-- Senza «not null»: il cestino rimette anche righe cancellate prima di questa modifica, che queste colonne non le hanno.
alter table logbook_photos add column if not exists mini text default '';
alter table scubadex_proprie add column if not exists foto_mini text default '';
