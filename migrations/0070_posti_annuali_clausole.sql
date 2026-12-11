-- Condizioni Economiche 1.5 (11/12/2026): i posti staff extra valgono fino alla scadenza annuale del piano
-- della struttura. In prova sono gratis; al rinnovo si pagano insieme al piano.
-- Una riga per posto, con la sua scadenza. I posti extra già pagati valgono fino alla scadenza del piano
-- (se il piano non ha una scadenza futura, per un anno da oggi).
create table if not exists club_posti_extra (
  id serial primary key,
  club_id integer not null,
  pagamento_id integer,
  fino date not null,
  creato_il timestamptz not null default now()
);

create index if not exists club_posti_extra_club_idx on club_posti_extra (club_id, fino);

insert into club_posti_extra (club_id, fino)
select c.id,
       case when c.attivo_fino is not null and c.attivo_fino >= current_date then c.attivo_fino::date
            else (current_date + interval '1 year')::date end
from club c
cross join lateral generate_series(1, greatest(coalesce(c.posti_extra, 0), 0))
where coalesce(c.posti_extra, 0) > 0
  and not exists (select 1 from club_posti_extra x where x.club_id = c.id);

-- Quanti posti extra si rinnovano insieme al piano in questo pagamento.
alter table pagamenti add column if not exists posti_extra integer not null default 0;

-- Termini 3.12, art. 18.3: approvazione specifica delle clausole (art. 1341 c.c.) firmata dal diving.
-- Il PDF firmato si salva qui; il gestore attiva il piano solo quando c'è.
create table if not exists approvazioni_clausole (
  id serial primary key,
  club_id integer not null,
  user_id text not null,
  versione text not null,
  nome_file text not null default '',
  file_data text not null,
  impronta text not null default '',
  caricato_il timestamptz not null default now()
);

create index if not exists approvazioni_clausole_club_idx on approvazioni_clausole (club_id, caricato_il desc);
