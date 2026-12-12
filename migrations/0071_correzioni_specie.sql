-- Memoria comune del riconoscimento specie: le correzioni dei sub («X era sbagliata, il giusto è Y»), in forma anonima.
-- Nessun utente, nessuna foto, nessun luogo: solo la coppia di nomi, quante volte è arrivata e cosa ha deciso il gestore.
-- Alla terza segnalazione una correzione entra da sola nelle istruzioni di Gemini; il gestore può scartarla.
create table if not exists correzioni_specie (
  sbagliato text not null,
  giusto text not null,
  segnalazioni integer not null default 0,
  stato text not null default 'attesa' check (stato in ('attesa', 'approvata', 'scartata')),
  primo date not null default ((now() at time zone 'Europe/Rome')::date),
  ultimo date not null default ((now() at time zone 'Europe/Rome')::date),
  primary key (sbagliato, giusto)
);
create index if not exists correzioni_specie_stato on correzioni_specie (stato, segnalazioni desc);
