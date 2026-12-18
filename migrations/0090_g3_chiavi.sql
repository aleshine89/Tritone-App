-- Gruppo 3 · chiave dei documenti (18/12/2026)
-- Copia di sicurezza delle chiavi del telefono. Tutto è chiuso SUL TELEFONO:
--   chiave_chiusa = la chiave della copia (casuale) chiusa con una chiave ricavata dal codice di recupero
--                   (PBKDF2-SHA256, «giri» volte, con «sale»). Il codice non arriva mai al server.
--   portachiavi   = l'elenco delle chiavi (personali e del centro) chiuso con la chiave della copia.
-- Il server conserva solo testo cifrato: senza il codice nessuno (nemmeno il gestore) lo apre.
create table if not exists chiavi_copia (
  user_id text primary key,
  sale text not null,
  giri integer not null,
  chiave_chiusa text not null,
  portachiavi text not null,
  -- impronta (SHA-256) della chiave della copia: un telefono con una copia vecchia non sovrascrive quella nuova
  impronta text not null,
  creata_il timestamptz not null default now(),
  aggiornata_il timestamptz not null default now(),
  codice_cambiato_il timestamptz not null default now(),
  codice_confermato_il timestamptz
);

-- La chiave pubblica personale di ognuno: serve al telefono del titolare per passare la chiave del centro allo staff.
create table if not exists chiavi_pubbliche (
  user_id text primary key,
  pubblica text not null,
  aggiornata_il timestamptz not null default now()
);

-- La chiave privata del centro, chiusa per la chiave personale di ogni persona dello staff.
-- pubblica_centro dice per quale chiave del centro vale: se il centro cambia chiave, le vecchie non servono più.
create table if not exists chiavi_centro_staff (
  club_id bigint not null,
  user_id text not null,
  pubblica_centro text not null,
  pubblica_persona text not null,
  busta text not null,
  da_user_id text not null,
  creata_il timestamptz not null default now(),
  primary key (club_id, user_id)
);
