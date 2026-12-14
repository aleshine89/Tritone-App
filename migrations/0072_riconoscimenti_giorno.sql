-- Tetto ai riconoscimenti di specie da foto (sua scelta del 14/12/2026): 10 foto al giorno per utente.
-- «foto» conta le foto nuove; «chiamate» conta anche i «non è questa» sulla stessa foto (tetto largo, solo contro gli abusi).
create table if not exists riconoscimenti_giorno (
  user_id text not null,
  giorno date not null,
  foto integer not null default 0,
  chiamate integer not null default 0,
  primary key (user_id, giorno)
);
