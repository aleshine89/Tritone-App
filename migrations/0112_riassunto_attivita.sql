-- «Cosa vieni a fare?»: nel riassunto delle schede (migrazione 0104) entrano anche l'attività scelta e il nome del corso,
-- così l'elenco dei moduli e «Moduli di oggi» sanno per cosa è ogni modulo senza rileggere firme e foto.
-- Cambia solo la funzione che scrive il riassunto: le schede già salvate non hanno queste voci e restano come sono.
create or replace function scheda_riassunto(dati jsonb) returns jsonb
language sql immutable as $$
  select coalesce((
    select jsonb_object_agg(k.key, case when jsonb_typeof(k.value) = 'string' then to_jsonb(left(k.value #>> '{}', 200)) else k.value end)
    from jsonb_each(case when jsonb_typeof(dati) = 'object' then dati else '{}'::jsonb end) k
    where k.key in ('didattica', 'livello', 'livello_brevetto', 'miscela', 'tipo_intervento', 'esito', 'prossima_scadenza', 'sintesi',
                    'scadenza_medico', 'scadenza_polizza', 'ruolo', 'tipo_attivita', 'data_inizio', 'data_fine', 'data_immersione',
                    'attivita', 'corso_nome')
      and jsonb_typeof(k.value) in ('string', 'number')
  ), '{}'::jsonb)
  || case when exists (
    select 1 from jsonb_each(case when jsonb_typeof(dati) = 'object' then dati else '{}'::jsonb end) q
    where (q.key in ('q3', 'q5', 'q10') or q.key ~ '^q[a-g][0-9]') and q.value = '"si"'::jsonb
  ) then '{"allerta_medica": "si"}'::jsonb else '{}'::jsonb end
$$;
