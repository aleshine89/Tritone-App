-- «Giornata perfetta»: il giro del giovedì segna chi ha già guardato. Se il tempo finisce prima,
-- chi resta viene guardato il venerdì mattina invece di restare senza risposta.
-- Colonna nuova, vuota per tutti: non cambia niente di quello che c'è.
alter table giornata_perfetta add column if not exists ultimo_controllo date;
