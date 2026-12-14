-- Punti d'immersione, passo 2: i diving scelgono, spostano, creano e correggono i punti.
-- Ogni cambiamento resta nello storico con chi l'ha fatto: lo vede solo il gestore, che può annullarlo.
create table if not exists punti_modifiche (
  id serial primary key,
  punto_id integer not null,
  user_id text not null,
  club_id integer,
  azione text not null check (azione in ('crea', 'modifica', 'sposta', 'elimina', 'conferma', 'nascondi', 'mostra', 'unisci', 'annulla')),
  prima jsonb,
  dopo jsonb,
  annullata boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists punti_modifiche_punto on punti_modifiche (punto_id, created_at desc);
create index if not exists punti_modifiche_data on punti_modifiche (created_at desc);

-- Se un diving sposta un punto che usa anche un altro diving, la nuova posizione è una proposta: decide il gestore.
create table if not exists punti_proposte (
  id serial primary key,
  punto_id integer not null references punti_immersione (id) on delete cascade,
  club_id integer not null,
  user_id text not null,
  lat double precision not null,
  lon double precision not null,
  gps boolean not null default false,
  stato text not null default 'aperta' check (stato in ('aperta', 'accettata', 'rifiutata')),
  created_at timestamptz not null default now()
);
create unique index if not exists punti_proposte_una on punti_proposte (punto_id, club_id) where stato = 'aperta';

-- «Cerca info in rete» (solo il titolare): quante ricerche al giorno e cosa ha trovato, con le fonti (le vede il gestore).
create table if not exists punti_ricerche (
  id serial primary key,
  club_id integer not null,
  user_id text not null,
  punto_id integer,
  nome text not null,
  giorno date not null,
  proposta jsonb,
  fonti jsonb,
  created_at timestamptz not null default now()
);
create index if not exists punti_ricerche_giorno on punti_ricerche (club_id, giorno);

-- Coppie di punti vicini (meno di 150 m) che il gestore ha detto essere due punti diversi: non le propone più come doppioni.
create table if not exists punti_diversi (
  a integer not null,
  b integer not null,
  primary key (a, b)
);
