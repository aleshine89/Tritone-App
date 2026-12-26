-- Punti d'immersione: quali dati sono nati da «Cerca info in rete» (la ricerca con l'IA che fa il titolare del diving).
-- Chi apre la scheda del punto lo legge sotto la nota. Qui si segna solo quale campo, mai la fonte: le fonti restano al gestore.
-- La colonna può restare vuota (null): un punto eliminato prima di oggi e rimesso dal gestore torna senza questo segno.
alter table punti_immersione add column if not exists da_ricerca jsonb default '[]'::jsonb;

-- I punti già compilati con la ricerca: si segnano i campi che oggi sono uguali all'ultima proposta trovata per quel punto.
-- Una ricerca fatta per nome, prima di creare il punto, vale per il punto con quel nome creato dallo stesso diving.
-- Contano solo i dati scritti: i vuoti e i «no» non sono un'informazione trovata.
with ricerche as (
  select coalesce(r.punto_id, p.id) as punto, r.proposta, r.created_at
  from punti_ricerche r
  left join punti_immersione p on r.punto_id is null and p.creato_da_club = r.club_id and lower(p.nome) = lower(r.nome)
  where r.proposta->>'trovato' = 'true'
), ultime as (
  select distinct on (punto) punto, proposta from ricerche where punto is not null order by punto, created_at desc
)
update punti_immersione p set da_ricerca = (
  select coalesce(jsonb_agg(c.campo order by c.ordine), '[]'::jsonb) from (
    select 1 as ordine, 'forma' as campo where u.proposta->>'forma' = p.forma
    union all select 2, 'min' where jsonb_typeof(u.proposta->'min') = 'number' and p.min_m is not null and abs((u.proposta->>'min')::numeric - p.min_m::numeric) < 0.05
    union all select 3, 'max' where jsonb_typeof(u.proposta->'max') = 'number' and p.max_m is not null and abs((u.proposta->>'max')::numeric - p.max_m::numeric) < 0.05
    union all select 4, 'entrata' where coalesce(u.proposta->>'entrata', '') <> '' and u.proposta->>'entrata' = p.entrata
    union all select 5, 'assetto' where coalesce(u.proposta->>'assetto', '') <> '' and u.proposta->>'assetto' = p.assetto
    union all select 6, 'grotta' where u.proposta->>'grotta' = 'true' and p.grotta
    union all select 7, 'gorgonie' where u.proposta->>'gorgonie' = 'true' and p.gorgonie
    union all select 8, 'posidonia' where u.proposta->>'posidonia' = 'true' and p.posidonia
    union all select 9, 'note' where coalesce(u.proposta->>'note', '') <> '' and u.proposta->>'note' = p.note
  ) c
)
from ultime u
where u.punto = p.id;
