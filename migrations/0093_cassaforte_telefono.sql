-- Cassaforte del telefono (18/12/2026): chi esce e rientra sullo stesso telefono non riscrive il codice di recupero.
-- Uscendo, il telefono chiude le sue chiavi con una chiave casuale di quel telefono e tiene solo il testo chiuso.
-- La chiave casuale sta SOLO qui, legata alla persona e al telefono: senza essere entrati con quell'account
-- il testo chiuso sul telefono non si apre. «Togli le mie chiavi da questo telefono» cancella la riga.
create table if not exists chiavi_telefono (
  user_id text not null,
  telefono_id text not null,
  chiave text not null,
  creato_il timestamptz not null default now(),
  usato_il timestamptz not null default now(),
  primary key (user_id, telefono_id)
);
