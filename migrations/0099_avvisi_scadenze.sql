-- Promemoria delle scadenze personali dal server (26/12/2026): uno solo per documento, per scadenza e per soglia (30, 7 giorni, oggi).
create table if not exists avvisi_scadenze (
  user_id text not null,
  tipo text not null,
  ref_id integer not null,
  scadenza date not null,
  soglia integer not null,
  inviato_il timestamptz not null default now(),
  primary key (user_id, tipo, ref_id, scadenza, soglia)
);

-- Errori del server (26/12/2026): il gestore riceve un avviso per ogni errore nuovo, non più di uno ogni 6 ore per lo stesso errore.
create table if not exists errori_server (
  firma text primary key,
  messaggio text not null,
  dove text not null default '',
  conta integer not null default 1,
  primo timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  avvisato_il timestamptz
);
