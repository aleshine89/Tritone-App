import assert from "node:assert/strict";
import test from "node:test";
import { campiDaRicerca, listaCampiRicerca, valoriDaProposta, vociRicerca, type ValoriPunto } from "./punti-ricerca.ts";

const vuoto: ValoriPunto = { forma: "secca", min: null, max: null, entrata: "", assetto: "", grotta: false, gorgonie: false, posidonia: false, note: "" };
const proposta = { trovato: true, forma: "relitto", min: 18, max: 34.5, entrata: "barca", assetto: "dritto", grotta: null, gorgonie: true, posidonia: false, note: "Piroscafo affondato nel 1917, in assetto di navigazione." };

test("i campi salvati uguali alla proposta sono segnati", () => {
  const nuovo: ValoriPunto = { forma: "relitto", min: 18, max: 34.5, entrata: "barca", assetto: "dritto", grotta: false, gorgonie: true, posidonia: false, note: "Piroscafo affondato nel 1917, in assetto di navigazione." };
  assert.deepEqual(campiDaRicerca({ proposta, nuovo }), ["forma", "min", "max", "entrata", "assetto", "gorgonie", "note"]);
});

test("i «no» e i vuoti non sono un'informazione trovata", () => {
  // la ricerca dice posidonia: false e grotta: non si sa; il punto le ha a «no»: niente segno
  const nuovo: ValoriPunto = { ...vuoto, forma: "relitto" };
  assert.deepEqual(campiDaRicerca({ proposta, nuovo }), ["forma"]);
});

test("un campo riscritto a mano perde il segno, gli altri lo tengono", () => {
  const vecchio: ValoriPunto = { forma: "relitto", min: 18, max: 34.5, entrata: "barca", assetto: "dritto", grotta: false, gorgonie: true, posidonia: false, note: "Piroscafo affondato nel 1917, in assetto di navigazione." };
  const prima = ["forma", "min", "max", "entrata", "assetto", "gorgonie", "note"];
  const nuovo: ValoriPunto = { ...vecchio, max: 36, note: "Relitto in ottimo stato, corrente frequente." };
  // nessuna proposta da rileggere: valgono i segni di prima sui campi non toccati
  assert.deepEqual(campiDaRicerca({ proposta: null, nuovo, vecchio, prima }), ["forma", "min", "entrata", "assetto", "gorgonie"]);
});

test("un dato scritto a mano non prende il segno da solo", () => {
  const vecchio: ValoriPunto = { ...vuoto, min: 12, max: 30 };
  assert.deepEqual(campiDaRicerca({ proposta: null, nuovo: vecchio, vecchio, prima: [] }), []);
  // la ricerca non aveva trovato pagine sul punto: nessun segno, anche se i valori coincidono
  assert.deepEqual(campiDaRicerca({ proposta: { ...proposta, trovato: false }, nuovo: { ...vuoto, forma: "relitto", min: 18 } }), []);
});

test("la profondità regge l'arrotondamento del database", () => {
  const nuovo: ValoriPunto = { ...vuoto, forma: "parete", min: 18.000000762939453, max: 34.5 };
  assert.deepEqual(campiDaRicerca({ proposta: { ...proposta, forma: "parete" }, nuovo }), ["forma", "min", "max"]);
});

test("la nota è la stessa anche se cambiano solo gli spazi", () => {
  const nuovo: ValoriPunto = { ...vuoto, forma: "relitto", note: "Piroscafo affondato nel 1917,  in assetto di navigazione. " };
  assert.deepEqual(campiDaRicerca({ proposta, nuovo }), ["forma", "note"]);
});

test("la proposta si legge anche se è scritta come testo", () => {
  assert.equal(valoriDaProposta({ trovato: "true", forma: "secca", min: "12" })?.min, null);
  assert.equal(valoriDaProposta({ trovato: "true", forma: "secca" })?.forma, "secca");
  assert.equal(valoriDaProposta(null), null);
  assert.equal(valoriDaProposta({ trovato: false, forma: "secca" }), null);
});

test("dal database arriva una lista pulita", () => {
  assert.deepEqual(listaCampiRicerca('["note","min","altro"]'), ["min", "note"]);
  assert.deepEqual(listaCampiRicerca(["max", 3, "forma"]), ["forma", "max"]);
  assert.deepEqual(listaCampiRicerca(null), []);
  assert.deepEqual(listaCampiRicerca("non è json"), []);
});

test("minima e massima si leggono come una voce sola", () => {
  assert.deepEqual(vociRicerca(["min", "max", "note"]), ["profondita", "note"]);
  assert.deepEqual(vociRicerca(["forma", "max", "gorgonie"]), ["forma", "profondita", "gorgonie"]);
  assert.deepEqual(vociRicerca([]), []);
});
