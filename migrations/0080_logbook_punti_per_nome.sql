-- Miglioramenti di «Visti qui» (suo «Si falle» del 15/12/2026): le immersioni già salvate senza punto
-- si collegano anche per nome, quando nel campo «Punto» c'è scritto esattamente il nome di un punto della mappa.
-- Prudenza: solo se quel nome appartiene a un solo punto visibile, e se l'immersione ha il GPS
-- il punto deve essere entro 20 km (così un nome uguale in un'altra regione non sbaglia).
-- Tocca solo le immersioni senza punto: quelle già collegate restano come sono.
with nomi as (
  select p.id, p.lat, p.lon,
    trim(regexp_replace(translate(lower(p.nome), 'àáèéìíòóùú', 'aaeeiioouu'), '[^a-z0-9]+', ' ', 'g')) as chiave
  from punti_immersione p
  where p.visibile
),
unici as (
  select chiave from nomi where length(chiave) >= 4 group by chiave having count(*) = 1
),
candidati as (
  select e.id as entry_id, n.id as punto_id, e.lat as elat, e.lng as elng, n.lat as plat, n.lon as plon
  from logbook_entries e
  join nomi n
    on n.chiave = trim(regexp_replace(translate(lower(e.point), 'àáèéìíòóùú', 'aaeeiioouu'), '[^a-z0-9]+', ' ', 'g'))
  join unici u on u.chiave = n.chiave
  where e.punto_id is null
)
update logbook_entries e
set punto_id = c.punto_id
from candidati c
where e.id = c.entry_id
  and e.punto_id is null
  and case
    when c.elat ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' and c.elng ~ '^-?[0-9]{1,3}(\.[0-9]+)?$'
      then 111320 * sqrt(power(c.plat - c.elat::double precision, 2) + power((c.plon - c.elng::double precision) * cos(radians(c.plat)), 2)) <= 20000
    else true
  end;
