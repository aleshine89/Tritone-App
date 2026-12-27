-- Quante mail partono ogni giorno (ora italiana). Il piano gratuito di Brevo ne dà 300 al giorno:
-- il contatore tiene liberi gli ultimi posti per i codici di accesso, gli ordini e i recessi,
-- e fa aspettare il giorno dopo i promemoria delle scadenze.
--   n          mail partite
--   rimandate  mail fermate dal tetto (promemoria e avvisi al gestore)
create table if not exists mail_uso (
  giorno date primary key,
  n integer not null default 0,
  rimandate integer not null default 0
);
