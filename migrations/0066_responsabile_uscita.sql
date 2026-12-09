-- Legge 70/2026, art. 12 c.3: nel registro va il nominativo della guida o dell'istruttore responsabile.
-- Per le uscite senza guida in acqua (club da riva «Senza guida», barca «Supporto Logistico») si scrive qui chi è responsabile.
-- Solo aggiunta: niente cambia nei dati che ci sono.
alter table uscite add column if not exists responsabile text not null default '';
