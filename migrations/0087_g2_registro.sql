-- Registro condiviso (gruppo 2, 18/12/2026, suo sì «Ok», chat Programmo).
-- Appello e rientro scritti sul server persona per persona: con due guide sulla stessa uscita
-- ognuno vede le spunte dell'altro, e alla chiusura nessuno sovrascrive l'altro.
-- quando = ora del telefono (millisecondi) in cui la guida ha toccato quella persona: vince la più recente.
create table if not exists uscita_appello (
  riga_id integer primary key references uscita_righe (id) on delete cascade,
  uscita_id integer not null references uscite (id) on delete cascade,
  ora_su text not null default '',
  non_immerso boolean not null default false,
  diverso boolean not null default false,
  rientro jsonb,
  quando bigint not null default 0,
  scritto_da text not null default '',
  scritto_il timestamptz not null default now()
);
create index if not exists uscita_appello_uscita_idx on uscita_appello (uscita_id);

-- «Rientro uguale per tutti»: uno per uscita, condiviso tra le guide.
alter table uscite add column if not exists rientro_comune jsonb;
alter table uscite add column if not exists rientro_comune_quando bigint not null default 0;

-- Chi non si è immerso resta nel registro (era a bordo) ma senza dati di rientro.
alter table uscita_righe add column if not exists non_immerso boolean not null default false;

-- Riaprire un registro chiuso: resta l'ora della prima chiusura e chi l'ha riaperto.
alter table uscite add column if not exists prima_chiusura timestamptz;
alter table uscite add column if not exists riaperto_da text not null default '';
alter table uscite add column if not exists riaperto_il timestamptz;
