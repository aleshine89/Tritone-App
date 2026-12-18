import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITI_GEMINI, sogliaAvviso, testoImpronta } from "./gemini-limiti.ts";

test("tetti di Gemini: i numeri scelti da lui", () => {
  assert.equal(LIMITI_GEMINI.totaleGiorno, 200);
  assert.equal(LIMITI_GEMINI.ricercheWebGiorno, 50);
  assert.equal(LIMITI_GEMINI.specieFotoPersona, 10);
  assert.equal(LIMITI_GEMINI.puntiPersona, 5);
  assert.equal(LIMITI_GEMINI.viaggiFotoDiving, 30);
});

test("avviso al gestore all'80% del tetto", () => {
  assert.equal(sogliaAvviso(), 160);
  assert.equal(sogliaAvviso(1000, 80), 800);
  assert.equal(sogliaAvviso(1, 80), 1);
});

test("impronta: l'ordine dei «non è questa» e maiuscole non contano", () => {
  assert.equal(testoImpronta("F", " Conero ", ["Ilia nucleus", "calappa granulata"]), testoImpronta("F", "conero", ["Calappa granulata", "ilia nucleus"]));
  assert.notEqual(testoImpronta("F", "", []), testoImpronta("G", "", []));
  assert.notEqual(testoImpronta("F", "", []), testoImpronta("F", "", ["Ilia nucleus"]));
});
