import { test } from "node:test";
import assert from "node:assert/strict";
import { colonneDa, dataDa, matricoleDa, pezziDaFoglio } from "./attrezzatura-blocco.ts";

test("date: italiane, ISO, numero di Excel", () => {
  assert.equal(dataDa("05/03/2026"), "2026-03-05");
  assert.equal(dataDa("2026-03-05"), "2026-03-05");
  assert.equal(dataDa("46086"), "2026-03-05");
  assert.equal(dataDa("03/2027"), "2027-03-01");
  assert.equal(dataDa("domani"), "invalida");
  assert.equal(dataDa(""), "");
});

test("intestazioni: «prossima revisione» è la scadenza, non l'intervento", () => {
  const c = colonneDa(["Tipo attrezzatura", "Marca", "N. serie", "Ultima revisione", "Prossima revisione"]);
  assert.deepEqual(c, { categoria: 0, marca: 1, matricola: 2, data_intervento: 3, prossima_scadenza: 4 });
});

test("matricole senza doppioni", () => {
  assert.deepEqual(matricoleDa("A1\nA2, a1;A3\n\n"), ["A1", "A2", "A3"]);
});

test("dal foglio ai pezzi, con gli scarti spiegati", () => {
  const { pezzi, scarti } = pezziDaFoglio(
    [
      ["Categoria", "Marca", "Modello", "Matricola", "Scadenza"],
      ["Bombola 12 lt", "Faber", "12L", "F123", "01/06/2027"],
      ["Jacket", "Aqualung", "Pro", "J9", ""],
      ["GAV", "", "", "X", "01/06/2027"],
      ["Bombola", "Faber", "12L", "F123", "01/06/2027"],
    ],
    { firma: "Rossi Mario", scadenza: "", dataIntervento: "2026-12-20", tipo: "Messa in servizio", esito: "Idoneo", origine: "Caricato da prova.csv" },
  );
  assert.equal(pezzi.length, 1);
  assert.equal(pezzi[0].categoria, "Bombola");
  assert.equal(pezzi[0].prossima_scadenza, "2027-06-01");
  assert.equal(pezzi[0].tipo_intervento, "Messa in servizio");
  assert.equal(pezzi[0].note, "Caricato da prova.csv");
  assert.equal(pezzi[0].firma, "Rossi Mario");
  assert.deepEqual(scarti.map((s) => s.riga), [3, 4, 5]);
  assert.match(scarti[0].motivo, /scadenza/);
  assert.match(scarti[1].motivo, /marca/);
  assert.match(scarti[2].motivo, /ripetuto/);
});

test("scadenza comune per chi non ce l'ha", () => {
  const { pezzi } = pezziDaFoglio([["Categoria", "Marca", "Matricola"], ["Erogatore primo stadio", "Scubapro", "S1"]], { firma: "X", scadenza: "2027-12-31", dataIntervento: "2026-12-20", tipo: "Revisione", esito: "Idoneo", origine: "" });
  assert.equal(pezzi[0].categoria, "Erogatore 1° stadio");
  assert.equal(pezzi[0].prossima_scadenza, "2027-12-31");
});

test("niente esito o tipo inventati: senza scelta la riga resta fuori", () => {
  const { pezzi, scarti } = pezziDaFoglio([["Categoria", "Marca", "Matricola", "Scadenza"], ["GAV", "Mares", "M1", "2027-01-01"]], { firma: "X", scadenza: "", dataIntervento: "", tipo: "", esito: "", origine: "" });
  assert.equal(pezzi.length, 0);
  assert.match(scarti[0].motivo, /data intervento, tipo di intervento, esito/);
});

test("le pinne sono pinne, non «Altro»; quello che non conosco resta scritto nelle note", () => {
  const base = { firma: "X", scadenza: "2027-12-31", dataIntervento: "2026-12-20", tipo: "Controllo visivo", esito: "Idoneo", origine: "Caricato da prova.xlsx" };
  const { pezzi } = pezziDaFoglio(
    [
      ["Categoria", "Marca", "Matricola"],
      ["Pinne", "Mares", "P1"],
      ["pinna", "Cressi", "P2"],
      ["Mute Pinnacle", "Pinnacle", "M1"],
      ["Maschere", "Cressi", "K1"],
    ],
    base,
  );
  assert.deepEqual(pezzi.map((p) => p.categoria), ["Pinne", "Pinne", "Muta", "Altro"]);
  assert.equal(pezzi[0].note, "Caricato da prova.xlsx");
  assert.equal(pezzi[3].note, "Categoria: Maschere · Caricato da prova.xlsx");
});
