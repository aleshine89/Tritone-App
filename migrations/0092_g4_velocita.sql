-- Gruppo 4 (velocità): miniatura delle immagini delle attività dei soci.
-- Gli elenchi mandano solo la miniatura (circa 40 KB); l'immagine intera si scarica solo quando la si apre.
-- Le immagini già caricate ricevono la miniatura la prima volta che lo staff del diving apre le attività.
alter table soci_attivita add column if not exists miniatura text not null default '';
