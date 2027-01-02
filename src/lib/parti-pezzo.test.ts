// Le parti di un pezzo dell'attrezzatura personale (2/1/2027).
import assert from "node:assert/strict";
import { test } from "node:test";
import { leggiParti, parteInRiga, PARTI_MASSIMO } from "./parti-pezzo.ts";

test("restano solo le parti con un nome, ripulite", () => {
  assert.deepEqual(
    leggiParti([
      { nome: "  Primo   stadio ", marca: " Scubapro ", matricola: " 123 " },
      { nome: "", marca: "Senza nome", matricola: "9" },
      { nome: "Manometro" },
      null,
      "testo",
      { nome: 7, marca: 8, matricola: 9 },
    ]),
    [
      { nome: "Primo stadio", marca: "Scubapro", matricola: "123" },
      { nome: "Manometro", marca: "", matricola: "" },
      { nome: "7", marca: "8", matricola: "9" },
    ],
  );
});

test("dal database arrivano come elenco o come testo: vanno bene tutti e due", () => {
  const parti = [{ nome: "Secondo stadio", marca: "Apeks", matricola: "A1" }];
  assert.deepEqual(leggiParti(JSON.stringify(parti)), parti);
  assert.deepEqual(leggiParti(parti), parti);
  assert.deepEqual(leggiParti("non è un elenco"), []);
  assert.deepEqual(leggiParti(null), []);
  assert.deepEqual(leggiParti({ nome: "uno solo" }), []);
});

test("al massimo dodici parti, con testi corti", () => {
  const tante = Array.from({ length: 30 }, (_, i) => ({ nome: `Parte ${i + 1}`, marca: "x".repeat(200), matricola: "" }));
  const lette = leggiParti(tante);
  assert.equal(lette.length, PARTI_MASSIMO);
  assert.equal(lette[0].marca.length, 80);
  assert.equal(lette[11].nome, "Parte 12");
});

test("una parte in una riga, per la copia dei dati", () => {
  assert.equal(parteInRiga({ nome: "Primo stadio", marca: "Scubapro", matricola: "123" }), "Primo stadio (Scubapro, 123)");
  assert.equal(parteInRiga({ nome: "Manometro", marca: "", matricola: "" }), "Manometro");
  assert.equal(parteInRiga({ nome: "Frusta", marca: "", matricola: "F9" }), "Frusta (F9)");
});
