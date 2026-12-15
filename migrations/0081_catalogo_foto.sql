-- Foto dei sub nel catalogo di Tritone (sua scelta del 15/12/2026).
-- Il sub candida una foto del suo logbook per una specie; il gestore la approva o la scarta.
-- Per ogni specie al massimo 5 foto approvate (una principale). Sotto la foto: «Foto di Nome C.».
-- Il sub può ritirare la sua foto quando vuole. La foto è una copia: resta anche se cancella l'immersione, finché non la ritira.
create table if not exists catalogo_foto (
  id serial primary key,
  specie_id text not null,
  user_id text not null,
  autore text not null,
  logbook_photo_id integer,
  file_data text not null,
  miniatura text not null default '',
  stato text not null default 'candidata' check (stato in ('candidata', 'approvata', 'scartata', 'sostituita', 'ritirata')),
  principale boolean not null default false,
  created_at timestamptz not null default now(),
  deciso_at timestamptz
);
create unique index if not exists catalogo_foto_una_volta on catalogo_foto (logbook_photo_id, specie_id) where logbook_photo_id is not null;
create index if not exists catalogo_foto_specie on catalogo_foto (specie_id, stato);
create index if not exists catalogo_foto_utente on catalogo_foto (user_id, stato);
