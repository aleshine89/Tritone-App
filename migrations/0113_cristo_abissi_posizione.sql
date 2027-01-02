-- Punto «Cristo degli Abissi» (San Fruttuoso, Liguria): la posizione indicativa cadeva sulla riga della costa a ovest della baia.
-- Le fonti pubbliche lette il 2/1/2027 mettono la statua in mezzo alla baia, più a sud:
--   Wikipedia (it, en) 44.314038, 9.174979 · OpenStreetMap (opera «Cristo degli abissi») 44.313304, 9.175263 (85 m circa l'una dall'altra).
-- Si prende quella di Wikipedia, arrotondata a quattro cifre: 170 m circa dalla posizione di prima. Resta «indicativa».
-- Sua approvazione del 2/1/2027. Tocca il punto solo se ha ancora la posizione di partenza: se qualcuno l'ha già corretto, non cambia niente.
update punti_immersione set lat = 44.314, lon = 9.175, avvisi = avvisi || '["posizione corretta il 2/1/2027 (era sulla riga della costa): prima 44.3155, 9.1745"]'::jsonb, updated_at = now() where nome = 'Cristo degli Abissi' and regione = 'liguria' and lat = 44.3155 and lon = 9.1745 and posizione = 'indicativa';
