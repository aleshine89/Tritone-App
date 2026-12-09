-- Il diving tessera i soci? Se sì, il subacqueo vede la scheda socio quando sceglie questo diving.
-- Club e ASD sì; un diving che non fa tesseramento la spegne nei Dati del diving.
-- Solo aggiunta: per i diving che ci sono già resta accesa, quindi non cambia niente finché il titolare non la spegne.
alter table club add column if not exists tessera_soci boolean not null default true;
