import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITI_GEMINI, sogliaAvviso, testoCorrezioni, testoImpronta } from "./gemini-limiti.ts";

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

test("correzioni nell'impronta: vuoto senza correzioni, uguale a parità di correzioni, diverso se cambiano", () => {
  assert.equal(testoCorrezioni([], []), "");
  const mie = [
    { sbagliato: "Felimare picta", giusto: "Jorunna parva", nota: "Rinofori neri" },
    { sbagliato: "Calappa granulata", giusto: "Ilia nucleus", nota: "" },
  ];
  const comuni = [{ sbagliato: "Sabella pavonina", giusto: "Sabella spallanzanii" }];
  assert.equal(testoCorrezioni(mie, comuni), testoCorrezioni([...mie].reverse(), comuni));
  assert.equal(
    testoCorrezioni([{ sbagliato: " felimare PICTA ", giusto: "jorunna parva", nota: "rinofori neri " }], []),
    testoCorrezioni([{ sbagliato: "Felimare picta", giusto: "Jorunna parva", nota: "Rinofori neri" }], []),
  );
  assert.notEqual(testoCorrezioni(mie, comuni), testoCorrezioni(mie, []));
  assert.notEqual(testoCorrezioni(mie, comuni), testoCorrezioni(mie.slice(0, 1), comuni));
  // Una correzione personale e la stessa approvata dal gestore non sono la stessa cosa.
  assert.notEqual(testoCorrezioni([{ sbagliato: "a", giusto: "b" }], []), testoCorrezioni([], [{ sbagliato: "a", giusto: "b" }]));
});
