-- Gruppo 2 · moduli (18/12/2026)
-- Codice unico di ogni invio: se il telefono ripete lo stesso invio, il server riconosce il modulo già salvato.
alter table submissions add column if not exists codice_invio text;
create unique index if not exists submissions_codice_invio on submissions (user_id, codice_invio) where codice_invio is not null;

-- Verbale dell'uscita: quando è stato cambiato l'ultima volta, e le versioni vecchie.
alter table verbali_uscita add column if not exists aggiornato_il timestamptz not null default now();
create table if not exists verbali_uscita_versioni (
  id bigserial primary key,
  uscita_id integer not null references uscite (id) on delete cascade,
  club_id integer not null,
  creato_da text not null,
  cosa text not null,
  racconto text not null default '',
  chi text not null default '',
  fatto text not null default '',
  ora text not null default '',
  firma text not null default '',
  valido_fino timestamptz not null default now(),
  sostituito_da text not null
);
create index if not exists verbali_uscita_versioni_uscita on verbali_uscita_versioni (uscita_id, valido_fino);
