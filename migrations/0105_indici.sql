-- Tre indici che mancavano (pacchetto B): servono solo a far trovare prima le righe, non cambiano nessun dato.
-- Avvisi per tipo di destinatario: li conta il controllo periodico di ogni telefono e li legge il gestore.
create index if not exists notifications_audience_idx on notifications (audience, id desc);
-- Telefoni di una persona: si cercano a ogni notifica da mandare.
create index if not exists push_devices_user_idx on push_devices (user_id);
-- Chi si è fatto vivo da poco: il «collegati ora» del gestore.
create index if not exists presenze_visto_idx on presenze (visto);
