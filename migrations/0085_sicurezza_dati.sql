-- Sicurezza dei dati (18/12/2026, suo sì «Ok», chat Programmo).
-- Viaggi: chi non è del diving che organizza deve accettare prima che l'organizzatore veda i suoi dati
-- o che il viaggio scriva nel suo logbook. Le persone già nei viaggi restano come sono ('si').
alter table viaggio_persone add column if not exists adesione text not null default 'si';

-- Tentativi contati (mail di conferma e nuova password, codici staff) per mettere un limite che regge su più server.
create table if not exists tentativi (
  id bigserial primary key,
  chiave text not null,
  creato_il timestamptz not null default now()
);
create index if not exists tentativi_chiave_idx on tentativi (chiave, creato_il);

-- Correzioni delle specie: una sola segnalazione per persona per coppia (chi = impronta dell'account, non l'account).
create table if not exists correzioni_voti (
  sbagliato text not null,
  giusto text not null,
  chi text not null,
  creato_il timestamptz not null default now(),
  primary key (sbagliato, giusto, chi)
);
