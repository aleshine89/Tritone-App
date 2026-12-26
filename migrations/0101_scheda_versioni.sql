-- Moduli firmati (26/12/2026, suo «Ok modifica tutto», chat Programmo; CAD art. 20 c. 1-bis).
-- Prima, quando un modulo già inviato veniva corretto, il testo di prima si perdeva: restava solo chi e quando.
-- Qui resta una riga per ogni versione di un modulo inviato: chi l'ha salvata, quando (ora del server),
-- con quale browser (niente IP, come per la firma della guida), l'impronta SHA-256 del contenuto
-- e l'impronta del testo del modulo. Quando arriva una correzione, il contenuto di prima viene copiato qui.
-- Tabella nuova e vuota: non tocca nessun dato che c'è già.
create table if not exists scheda_versioni (
  id serial primary key,
  submission_id integer not null,
  numero integer not null,
  motivo text not null,
  user_id text not null default '',
  nome text not null default '',
  user_agent text not null default '',
  salvata_il timestamptz not null default now(),
  form_key text not null default '',
  modulo_impronta text not null default '',
  impronta text not null default '',
  payload jsonb
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'scheda_versioni_motivo_check') then
    alter table scheda_versioni add constraint scheda_versioni_motivo_check check (motivo in ('invio', 'correzione', 'trovata'));
  end if;
end $$;

create unique index if not exists scheda_versioni_numero_idx on scheda_versioni (submission_id, numero);
