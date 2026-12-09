-- Checklist: se la pagina chiedeva la lista due volte di fila, la lista base veniva creata due volte (ogni voce doppia).
-- 1) Tolgo i doppioni: per ogni subacqueo resta una sola voce con lo stesso nome (quella spuntata, se c'è; altrimenti la prima).
delete from checklist_voci a
using checklist_voci b
where a.user_id = b.user_id
  and lower(a.label) = lower(b.label)
  and a.id <> b.id
  and ((b.done and not a.done) or (b.done = a.done and b.id < a.id));

-- 2) Da qui in poi due voci con lo stesso nome non possono esserci: la lista base non si duplica più.
create unique index if not exists checklist_voci_user_label_idx on checklist_voci (user_id, lower(label));
