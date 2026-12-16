-- «Giornata perfetta» (sua scelta del 13-14/12/2026, fatta il 16/12): il giovedì Tritone guarda il weekend
-- nei punti preferiti e avvisa chi ha Pro se un giorno arriva al voto scelto (6, 7 o 8). Al massimo un avviso a settimana.
create table if not exists giornata_perfetta (
  user_id text primary key,
  acceso boolean not null default false,
  voto_min integer not null default 7 check (voto_min between 6 and 8),
  ultimo_invio date,
  updated_at timestamptz not null default now()
);
