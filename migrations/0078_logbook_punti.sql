-- Passo 4 della mappa (sue scelte del 14/12/2026): l'immersione del logbook si collega al punto d'immersione.
-- Serve a «Visti qui»: le specie segnate nelle immersioni contano per quel punto, senza nomi.
alter table logbook_entries add column if not exists punto_id integer;
create index if not exists logbook_punto_idx on logbook_entries (punto_id, dive_date);

-- Le immersioni già salvate con il GPS si collegano da sole al punto visibile più vicino, se è entro 300 m.
-- Tocca solo le immersioni senza punto: se un sub ne ha già scelto uno, resta il suo.
with gps as (
  select id, lat::double precision as la, lng::double precision as lo
  from logbook_entries
  where punto_id is null
    and lat ~ '^-?[0-9]{1,3}(\.[0-9]+)?$'
    and lng ~ '^-?[0-9]{1,3}(\.[0-9]+)?$'
),
vicino as (
  select distinct on (g.id) g.id as entry_id, p.id as punto_id,
    111320 * sqrt(power(p.lat - g.la, 2) + power((p.lon - g.lo) * cos(radians(g.la)), 2)) as metri
  from gps g
  join punti_immersione p
    on p.visibile
   and p.lat between g.la - 0.004 and g.la + 0.004
   and p.lon between g.lo - 0.006 and g.lo + 0.006
  order by g.id, metri
)
update logbook_entries e
set punto_id = v.punto_id
from vicino v
where e.id = v.entry_id and v.metri <= 300 and e.punto_id is null;

-- Base di «Visti qui»: specie segnalate vicino al punto da fonti aperte (GBIF, Nudi Pixel).
-- Si mostrano separate dai numeri dei logbook, con la fonte.
create table if not exists punti_specie_base (
  punto_id integer not null references punti_immersione (id) on delete cascade,
  specie_id text not null,
  fonte text not null check (fonte in ('gbif', 'nudipixel')),
  record integer not null default 1,
  primary key (punto_id, specie_id, fonte)
);
