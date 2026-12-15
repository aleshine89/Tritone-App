-- Avvisi migliori (sua scelta del 15/12/2026).
-- link: dove porta l'avviso (es. /logbook?apri=12). Vuoto = come prima, decide l'app dal titolo.
alter table notifications add column if not exists link text not null default '';
-- «Pulisci letti»: l'avviso resta per gli altri (gli avvisi dello staff sono condivisi), sparisce solo per chi lo pulisce.
alter table notification_reads add column if not exists nascosto boolean not null default false;
-- Cosa arriva sul telefono: tipi spenti (separati da virgola) e ore di silenzio (ora di Roma).
create table if not exists avvisi_preferenze (
  user_id text primary key,
  spenti text not null default '',
  silenzio boolean not null default true,
  silenzio_da integer not null default 22 check (silenzio_da between 0 and 23),
  silenzio_a integer not null default 7 check (silenzio_a between 0 and 23),
  updated_at timestamptz not null default now()
);
