-- Ruolo nello staff (20/12/2026, sua richiesta): chi non è guida né istruttore entra come «staff a terra»
-- (segreteria, skipper, aiuto in banchina). Non compare tra le guide del registro e dei viaggi, non ha
-- gli avvisi su medico, polizza e brevetto, ma usa registro, appello, moduli e soci come gli altri.
-- Chi è già nello staff resta guida. Il titolare e il secondo titolare possono sempre fare da guida.
alter table staff_membri add column if not exists ruolo text not null default 'guida';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'staff_membri_ruolo_check') then
    alter table staff_membri add constraint staff_membri_ruolo_check check (ruolo in ('guida', 'terra'));
  end if;
end $$;
