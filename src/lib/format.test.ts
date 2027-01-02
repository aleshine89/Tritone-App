import assert from "node:assert/strict";
import test from "node:test";
import { anniDiritti, formatWhen, impostaLocaleFormato, numero, oggiRoma, virgola } from "./format.ts";

test("la riga dei diritti: l'anno di partenza da solo, poi fino all'anno in corso", () => {
  assert.equal(anniDiritti(2026, "2026-12-31"), "2026");
  assert.equal(anniDiritti(2026, "2027-01-01"), "2026-2027");
  assert.equal(anniDiritti(2026, "2029-06-15"), "2026-2029");
  // un orologio sbagliato o una data illeggibile non fanno tornare indietro né rompono la riga
  assert.equal(anniDiritti(2026, "2025-03-01"), "2026");
  assert.equal(anniDiritti(2026, ""), "2026");
  // a cavallo della mezzanotte di Capodanno vale l'anno di Roma: 31/12 23:30 UTC è già il 1° gennaio
  assert.equal(anniDiritti(2026, oggiRoma(new Date("2026-12-31T23:30:00Z"))), "2026-2027");
});

test("un modulo inviato alle 00:30 d'estate resta su quel giorno", () => {
  // 1 luglio 22:30 UTC = 2 luglio 00:30 a Roma (ora legale)
  const testo = formatWhen("2026-07-01T22:30:00Z");
  assert.match(testo, /2 lug 2026/);
  assert.match(testo, /00:30/);
  assert.equal(oggiRoma(new Date("2026-07-01T22:30:00Z")), "2026-07-02");
});

test("d'inverno un'ora sola di differenza", () => {
  const testo = formatWhen("2026-12-17T23:30:00Z");
  assert.match(testo, /18 dic 2026/);
  assert.match(testo, /00:30/);
});

test("senza fuso è già l'ora italiana", () => {
  const testo = formatWhen("2026-12-18T00:30:00");
  assert.match(testo, /18 dic 2026/);
  assert.match(testo, /00:30/);
});

test("i numeri si scrivono con la virgola in italiano e col punto in inglese", () => {
  impostaLocaleFormato("it");
  assert.equal(numero(12.5), "12,5");
  assert.equal(numero(1.4, 2), "1,40");
  assert.equal(numero(0.08), "0,08");
  assert.equal(numero(21), "21");
  assert.equal(numero(21, 1), "21,0");
  assert.equal(virgola("37.5"), "37,5");
  assert.equal(virgola("40"), "40");
  impostaLocaleFormato("en");
  assert.equal(numero(12.5), "12.5");
  assert.equal(numero(1.4, 2), "1.40");
  assert.equal(virgola("37.5"), "37.5");
  impostaLocaleFormato("it");
});
