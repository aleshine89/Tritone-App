-- La camera iperbarica più vicina al diving, scelta dal titolare nella pagina Emergenze:
-- finisce sul cartello delle emergenze da appendere (legge 70/2026, art. 12 c. 10: recapiti per le emergenze esposti).
-- L'app la propone dall'elenco della SIMSI; il titolare la conferma o la corregge, e può scriverne un'altra.
-- Due colonne nuove, vuote per tutti: niente viene tolto o cambiato.
alter table club add column if not exists iperbarica_nome text not null default '';
alter table club add column if not exists iperbarica_telefono text not null default '';
