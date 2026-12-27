import { test } from "node:test";
import assert from "node:assert/strict";
import { giovediDelGiro, pianoLetture, sceltaMigliore, testoAvviso, weekendDa } from "./giornata-scelta.ts";

test("giornata perfetta: il giovedì del giro", () => {
  assert.equal(giovediDelGiro("2026-12-17"), "2026-12-17"); // giovedì
  assert.equal(giovediDelGiro("2026-12-18"), "2026-12-17"); // venerdì
  assert.equal(giovediDelGiro("2026-12-19"), "2026-12-17"); // sabato
  assert.equal(giovediDelGiro("2026-12-23"), "2026-12-17"); // mercoledì dopo
  assert.equal(giovediDelGiro("2026-12-24"), "2026-12-24"); // giovedì dopo
  assert.equal(giovediDelGiro("2027-01-01"), "2026-12-31"); // a cavallo dell'anno
});

test("giornata perfetta: un punto di più persone si legge una volta, chi non ci sta intero aspetta", () => {
  const piano = pianoLetture(
    [
      { userId: "a", punti: [1, 2, 3] },
      { userId: "b", punti: [2, 3, 4] },
      { userId: "c", punti: [5, 6, 7] }, // porterebbe a 7 punti: resta fuori
      { userId: "d", punti: [1, 4] }, // tutti già scelti: entra senza letture nuove
      { userId: "e", punti: [8] }, // un punto nuovo: ci sta ancora
    ],
    5,
  );
  assert.deepEqual(piano.daLeggere, [1, 2, 3, 4, 8]);
  assert.deepEqual(piano.dentro, ["a", "b", "d", "e"]);
  assert.deepEqual(piano.fuori, ["c"]);
  assert.deepEqual(pianoLetture([], 5), { daLeggere: [], dentro: [], fuori: [] });
  assert.deepEqual(pianoLetture([{ userId: "a", punti: [1, 1, 1] }], 1), { daLeggere: [1], dentro: ["a"], fuori: [] });
});

const giorno = (g: string, punteggio: number | null, giudizio: "entra" | "limite" | "no" | null = "entra") => ({
  giorno: g, punteggio, giudizio, onda: 0.3, periodo: 5, direzione: 90, acqua: 15.4, acqua18: null, acqua40: null,
  corrente: null, correnteVerso: null, mare: null, secchi: null, secchiDel: null, secchiNota: "previsione" as const, vista: 12, finestraDa: null, finestraA: null,
});

test("giornata perfetta: dal giovedì il weekend è +2 e +3", () => {
  assert.deepEqual(weekendDa("2026-12-17"), { sabato: "2026-12-19", domenica: "2026-12-20" });
  assert.deepEqual(weekendDa("2026-12-19"), { sabato: "2026-12-19", domenica: "2026-12-20" });
});

test("giornata perfetta: vince il voto più alto, a parità il sabato, solo sopra la soglia", () => {
  const w = weekendDa("2026-12-17");
  const punti = [
    { id: 1, nome: "Trave", lat: 43.6, lon: 13.6, giorni: [giorno("2026-12-18", 10), giorno("2026-12-19", 7), giorno("2026-12-20", 8)] },
    { id: 2, nome: "Nicole", lat: 43.5, lon: 13.6, giorni: [giorno("2026-12-19", 8), giorno("2026-12-20", 5)] },
  ];
  const { migliore, altri } = sceltaMigliore(punti, 7, w);
  assert.equal(migliore?.nome, "Nicole"); // 8 di sabato batte 8 di domenica; il 10 di venerdì non conta
  assert.equal(migliore?.sabato, true);
  assert.equal(altri, 1);
  assert.equal(sceltaMigliore(punti, 9, w).migliore, null);
  const no = [{ id: 3, nome: "X", lat: 0, lon: 0, giorni: [giorno("2026-12-19", 9, "no")] }];
  assert.equal(sceltaMigliore(no, 6, w).migliore, null);
});

test("giornata perfetta: testo dell'avviso", () => {
  const w = weekendDa("2026-12-17");
  const { migliore } = sceltaMigliore([{ id: 2, nome: "Relitto Nicole", lat: 43.5, lon: 13.6, giorni: [giorno("2026-12-19", 8)] }], 7, w);
  const a = testoAvviso(migliore!, 0);
  assert.equal(a.title, "Sabato · Relitto Nicole: mare 8 su 10");
  assert.equal(a.body, "Onda 0,3 m, acqua 15°, visibilità ~12 m. È una previsione: decidi tu sul posto. Tocca per vedere.");
  assert.ok(a.link.startsWith("/condizioni?lat=43.5&lon=13.6&nome=Relitto%20Nicole"));
});
