-- «Cosa c'è» più completo nei punti d'immersione (sua scelta del 14/12/2026).
-- cose: arco, coralligeno, anfore, ancore, statua (finiscono nel disegno) e principianti, corrente, foto, notturna, amp, boa.
-- specie_tipiche: fino a 5 specie del catalogo Scubadex scelte dal diving, finché i logbook non bastano per «Visti qui».
-- Solo colonne nuove: grotta, gorgonie e posidonia restano dove sono.
alter table punti_immersione add column if not exists cose jsonb not null default '[]'::jsonb;
alter table punti_immersione add column if not exists specie_tipiche jsonb not null default '[]'::jsonb;

-- Le cose già scritte nelle quote del catalogo (archi, anfore, ancore, statua) diventano anche voci di «Cosa c'è».
update punti_immersione set cose = (
  select coalesce(jsonb_agg(v), '[]'::jsonb) from (
    select 'arco' as v where quote -> 'archi' is not null
    union all select 'anfore' where quote -> 'anfore' is not null
    union all select 'ancore' where quote -> 'ancore' is not null
    union all select 'statua' where quote -> 'statua' is not null
  ) x
)
where quote is not null and cose = '[]'::jsonb and (quote -> 'archi' is not null or quote -> 'anfore' is not null or quote -> 'ancore' is not null or quote -> 'statua' is not null);
