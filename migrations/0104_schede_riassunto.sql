-- Elenco delle schede: i pochi dati che servono alla lista (didattica, esito, scadenza, periodo...) stanno in una colonna
-- piccola, «riassunto». Così la home, i moduli e l'archivio non rileggono più firme, foto e buste cifrate di ogni scheda.
-- La colonna la tiene aggiornata il database da solo, a ogni salvataggio della scheda: nessun punto del codice può dimenticarla.
alter table submissions add column if not exists riassunto jsonb not null default '{}'::jsonb;

-- Dal contenuto della scheda al riassunto: solo le voci che la lista mostra, tagliate a 200 caratteri.
-- Dei questionari medici vecchi, con le risposte ancora in chiaro, resta un solo segno («allerta_medica»), non le risposte.
create or replace function scheda_riassunto(dati jsonb) returns jsonb
language sql immutable as $$
  select coalesce((
    select jsonb_object_agg(k.key, case when jsonb_typeof(k.value) = 'string' then to_jsonb(left(k.value #>> '{}', 200)) else k.value end)
    from jsonb_each(case when jsonb_typeof(dati) = 'object' then dati else '{}'::jsonb end) k
    where k.key in ('didattica', 'livello', 'livello_brevetto', 'miscela', 'tipo_intervento', 'esito', 'prossima_scadenza', 'sintesi',
                    'scadenza_medico', 'scadenza_polizza', 'ruolo', 'tipo_attivita', 'data_inizio', 'data_fine', 'data_immersione')
      and jsonb_typeof(k.value) in ('string', 'number')
  ), '{}'::jsonb)
  || case when exists (
    select 1 from jsonb_each(case when jsonb_typeof(dati) = 'object' then dati else '{}'::jsonb end) q
    where (q.key in ('q3', 'q5', 'q10') or q.key ~ '^q[a-g][0-9]') and q.value = '"si"'::jsonb
  ) then '{"allerta_medica": "si"}'::jsonb else '{}'::jsonb end
$$;

create or replace function scheda_riassunto_scrivi() returns trigger
language plpgsql as $$
begin
  new.riassunto := scheda_riassunto(new.payload);
  return new;
end
$$;

drop trigger if exists scheda_riassunto_scrivi on submissions;
create trigger scheda_riassunto_scrivi before insert or update of payload on submissions
  for each row execute function scheda_riassunto_scrivi();

-- Le schede che ci sono già.
update submissions set riassunto = scheda_riassunto(payload);
