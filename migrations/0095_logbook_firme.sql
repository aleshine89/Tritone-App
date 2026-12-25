-- Firma della guida sul logbook più forte (24/12/2026, suo «Ok falla», chat Stratega; legge 70, art. 12 c. 8 lett. o).
-- Registro delle firme: chi ha firmato (account), quando (ora del server), con quale browser (user-agent, niente IP)
-- e l'impronta SHA-256 dei dati firmati. Una firma tolta per correggere resta qui, segnata «superata».
create table if not exists logbook_firme (
  id serial primary key,
  entry_id integer not null,
  sub_user_id text not null,
  tipo text not null,
  guida_user_id text,
  guida_nome text not null default '',
  firmato_il timestamptz not null default now(),
  user_agent text not null default '',
  impronta text not null default '',
  firma_sha text not null default '',
  dati jsonb not null default '{}'::jsonb,
  convalida_id integer,
  viaggio_gruppo_id integer,
  stato text not null default 'valida',
  superata_il timestamptz,
  motivo text not null default ''
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'logbook_firme_tipo_check') then
    alter table logbook_firme add constraint logbook_firme_tipo_check check (tipo in ('verificata', 'sul_posto', 'precedente'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'logbook_firme_stato_check') then
    alter table logbook_firme add constraint logbook_firme_stato_check check (stato in ('valida', 'superata'));
  end if;
end $$;

create index if not exists logbook_firme_entry_idx on logbook_firme (entry_id, stato);

-- Sull'immersione: com'è stata firmata («verificata» dal suo account, «sul_posto» sul telefono del sub) e quale firma vale.
alter table logbook_entries add column if not exists firma_tipo text not null default '';
alter table logbook_entries add column if not exists firma_id integer;

-- Le firme di prima: verificata se è arrivata da una richiesta firmata dalla guida o da un viaggio, altrimenti sul posto.
update logbook_entries e
set firma_tipo = case
  when e.viaggio_gruppo_id is not null then 'verificata'
  when exists (select 1 from logbook_convalide v where v.entry_id = e.id and v.stato = 'firmata') then 'verificata'
  else 'sul_posto'
end
where coalesce(e.guida_firma, '') <> '' and e.firma_tipo = '';
