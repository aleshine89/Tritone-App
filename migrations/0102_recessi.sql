-- Recesso online (26/12/2026, art. 54-bis del Codice del consumo): la dichiarazione che il consumatore manda dall'app
-- con «Conferma recesso». Una riga per ordine: una seconda richiesta sullo stesso ordine non ne crea un'altra.
-- inviato_il è l'ora del server in cui è arrivata la dichiarazione; ricevuta_il dice quando è partita la mail di ricevimento
-- (vuoto se non è partita); rimborsato_il dice quando il gestore ha segnato il rimborso fatto (vuoto finché non lo segna).
-- La riga resta anche se l'account viene chiuso, come l'ordine.
create table if not exists recessi (
  id serial primary key,
  pagamento_id integer not null unique,
  user_id text not null,
  nome text not null,
  email text not null,
  dichiarazione text not null,
  inviato_il timestamptz not null default now(),
  ricevuta_il timestamptz,
  rimborsato_il timestamptz
);

-- Quando l'ordine è stato pagato: i 14 giorni del recesso partono da qui, non da quando è nato l'ordine.
-- Colonna nuova, vuota sugli ordini che ci sono già: per quelli resta il giorno in cui è nato l'ordine.
alter table pagamenti add column if not exists pagato_il timestamptz;
