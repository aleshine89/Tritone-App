import assert from "node:assert/strict";
import test from "node:test";
import { chiaveAvviso, daAvvisare, frase } from "./avvisi-scadenze.ts";

const OGGI = "2027-03-10";
const riga = (user_id: string, tipo: string, ref_id: number, scadenza: string, titolo = "") => ({ user_id, tipo, ref_id, titolo, scadenza });

test("le frasi dicono i giorni veri", () => {
  assert.equal(frase(riga("a", "medico", 1, "2027-03-10"), 0), "Certificato medico: scade oggi.");
  assert.equal(frase(riga("a", "assicurazione", 1, "2027-03-11"), 1), "Assicurazione: scade domani, il 11/03/2027.");
  assert.equal(frase(riga("a", "brevetto", 1, "2027-03-17", "Nitrox"), 7), "Brevetto «Nitrox»: scade tra 7 giorni, il 17/03/2027.");
  assert.equal(frase(riga("a", "attrezzo", 1, "2027-04-08", "Erogatore"), 29), "Attrezzatura «Erogatore»: scade tra 29 giorni, il 08/04/2027.");
});

test("ogni documento parte alla sua soglia: 30 giorni, 7 giorni, oggi", () => {
  const righe = [riga("a", "medico", 1, "2027-04-09"), riga("b", "brevetto", 2, "2027-03-17"), riga("c", "attrezzo", 3, "2027-03-10")];
  const esito = daAvvisare(righe, new Set(), OGGI);
  // davanti chi ha la scadenza più vicina
  assert.deepEqual(esito.map(([persona, voci]) => [persona, voci[0].soglia]), [["c", 0], ["b", 7], ["a", 30]]);
});

test("un avviso già partito non riparte; quello della soglia dopo sì", () => {
  const righe = [riga("a", "medico", 1, "2027-04-01"), riga("a", "brevetto", 2, "2027-03-15")];
  const fatti = new Set([chiaveAvviso("a", "medico", 1, "2027-04-01", 30), chiaveAvviso("a", "brevetto", 2, "2027-03-15", 30)]);
  const esito = daAvvisare(righe, fatti, OGGI);
  assert.equal(esito.length, 1);
  assert.deepEqual(esito[0][1].map((voce) => [voce.tipo, voce.soglia]), [["brevetto", 7]]);
  assert.equal(esito[0][1][0].frase, "Brevetto: scade tra 5 giorni, il 15/03/2027.");
});

test("una persona con più scadenze riceve un avviso solo, e conta la più urgente", () => {
  const righe = [riga("z", "medico", 1, "2027-04-09"), riga("z", "assicurazione", 2, "2027-03-10"), riga("y", "brevetto", 3, "2027-03-16")];
  const esito = daAvvisare(righe, new Set(), OGGI);
  assert.deepEqual(esito.map(([persona]) => persona), ["z", "y"]);
  assert.equal(esito[0][1].length, 2);
});

test("un giorno saltato: parte l'avviso con i giorni veri, quelli scaduti ieri no", () => {
  const righe = [riga("a", "medico", 1, "2027-04-08"), riga("b", "medico", 2, "2027-03-09")];
  const esito = daAvvisare(righe, new Set(), OGGI);
  assert.equal(esito.length, 1);
  assert.equal(esito[0][1][0].frase, "Certificato medico: scade tra 29 giorni, il 08/04/2027.");
});
