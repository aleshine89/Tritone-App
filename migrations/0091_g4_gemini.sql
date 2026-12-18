-- Gruppo 4 (costi): ogni richiesta a Gemini si conta prima di farla, giorno per giorno (ora italiana).
-- chiave: 'tutto' (tetto dell'app), 'ricerche-web' (ricerche in rete dei punti, tetto dell'app),
-- 'specie-foto:<utente>', 'specie-riprova:<utente>:<impronta>', 'punti:<utente>', 'viaggi:<diving>'.
create table if not exists gemini_uso (
  giorno date not null,
  chiave text not null,
  n integer not null default 0,
  primary key (giorno, chiave)
);

-- Una ricerca alla volta per lo stesso punto.
create table if not exists gemini_in_corso (
  chiave text primary key,
  dal timestamptz not null default now()
);

-- Stessa foto, stesse note, stessi «non è questa»: si riusa la risposta invece di richiederla.
create table if not exists riconoscimenti_cache (
  impronta text primary key,
  risultato jsonb not null,
  creato_il timestamptz not null default now()
);
create index if not exists riconoscimenti_cache_creato_idx on riconoscimenti_cache (creato_il);
