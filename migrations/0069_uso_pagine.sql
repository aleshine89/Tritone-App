-- Statistiche d'uso anonime: quante volte al giorno si apre ogni pagina, divise tra subacquei e diving.
-- Nessun utente, nessun account, nessun orario: solo il conto del giorno.
create table if not exists uso_pagine (
  giorno date not null,
  pagina text not null,
  tipo text not null check (tipo in ('subacqueo', 'diving')),
  aperture integer not null default 0,
  primary key (giorno, pagina, tipo)
);
