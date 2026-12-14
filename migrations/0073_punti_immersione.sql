-- Mappa dei punti d'immersione (passo 1, sua richiesta del 14/12/2026).
-- I punti vengono dal catalogo raccolto dalla fabbrica (siti dei diving, aree marine protette, parchi): ogni punto ha un voto della fonte.
-- I punti «rosso» (una sola fonte debole) restano nascosti ai sub (visibile = false) finché un diving o il gestore non li conferma.
-- Fonti, voto e avvisi li vede solo il gestore.
create table if not exists punti_immersione (
  id serial primary key,
  nome text not null,
  zona text not null default '',
  regione text not null default '',
  lat double precision not null,
  lon double precision not null,
  forma text not null default 'secca' check (forma in ('secca', 'relitto', 'parete', 'scogli', 'faraglioni')),
  min_m real,
  max_m real,
  assetto text not null default '',
  grotta boolean not null default false,
  gorgonie boolean not null default false,
  posidonia boolean not null default false,
  entrata text not null default '',
  note text not null default '',
  quote jsonb,
  posizione text not null default 'indicativa',
  fonte_voto text not null default 'giallo',
  fonti jsonb not null default '[]'::jsonb,
  avvisi jsonb not null default '[]'::jsonb,
  visibile boolean not null default true,
  creato_da_club integer,
  creato_da_user text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists punti_immersione_visibili on punti_immersione (visibile);

-- La stella del sub: i suoi punti preferiti.
create table if not exists punti_preferiti (
  user_id text not null,
  punto_id integer not null references punti_immersione (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, punto_id)
);

-- «Chi ci va?»: i diving che portano i sub in quel punto (li sceglieranno loro, passo 2).
create table if not exists punti_diving (
  club_id integer not null,
  punto_id integer not null references punti_immersione (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, punto_id)
);

-- «Segnala un errore» dei sub. Una segnalazione aperta per sub, punto e tipo.
create table if not exists punti_segnalazioni (
  id serial primary key,
  punto_id integer not null references punti_immersione (id) on delete cascade,
  user_id text not null,
  tipo text not null check (tipo in ('posizione', 'non_esiste', 'profondita')),
  nota text not null default '',
  lat double precision,
  lon double precision,
  stato text not null default 'aperta' check (stato in ('aperta', 'chiusa')),
  created_at timestamptz not null default now()
);
create unique index if not exists punti_segnalazioni_una on punti_segnalazioni (punto_id, user_id, tipo) where stato = 'aperta';
