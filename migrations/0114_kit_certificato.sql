-- Attrezzatura personale (2/1/2027, sua richiesta): ogni pezzo può avere il certificato di revisione o collaudo
-- (foto o PDF, chiuso sul telefono come i brevetti) e l'elenco delle sue parti, per esempio quelle di un octopus
-- (primo stadio, secondi stadi, manometro). Solo colonne nuove: i pezzi che ci sono restano come sono.
alter table kit_personale add column if not exists file_name text not null default '';
alter table kit_personale add column if not exists file_type text not null default '';
alter table kit_personale add column if not exists file_data text not null default '';
alter table kit_personale add column if not exists parti jsonb not null default '[]'::jsonb;
