// La ricerca nel logbook (27/12/2026, logbook-cerca.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cercaNelLogbook } from "./logbook-cerca.ts";

const righe = [
  { id: 1, data: "2026-08-14", localita: "Portofino", punto: "Secca dell'Isuela", buddy: "Marco Rossi", centro: "Blu Diving", guidaNome: "Sara Neri" },
  { id: 2, data: "2026-08-15", localita: "Camogli", punto: "Città sommersa", buddy: "Giulia Bianchi", centro: "", guidaNome: "" },
  { id: 3, data: "2024-06-02", localita: "Ustica", punto: "Scoglio del Medico", buddy: "", centro: "Blu Diving", guidaNome: "Marco Verdi" },
];
const trovati = (testo: string) => cercaNelLogbook(righe, testo).map((riga) => riga.id);

test("senza niente da cercare tornano tutte, nello stesso ordine", () => {
  assert.deepEqual(trovati(""), [1, 2, 3]);
  assert.deepEqual(trovati("   "), [1, 2, 3]);
  assert.equal(cercaNelLogbook(righe, ""), righe);
});

test("si trova per punto, località, compagno, centro e guida", () => {
  assert.deepEqual(trovati("isuela"), [1]);
  assert.deepEqual(trovati("camogli"), [2]);
  assert.deepEqual(trovati("bianchi"), [2]);
  assert.deepEqual(trovati("blu diving"), [1, 3]);
  assert.deepEqual(trovati("marco"), [1, 3]);
});

test("maiuscole e accenti non contano", () => {
  assert.deepEqual(trovati("CITTA"), [2]);
  assert.deepEqual(trovati("città"), [2]);
  assert.deepEqual(trovati("PORTOFINO"), [1]);
});

test("con più parole devono esserci tutte, in qualsiasi ordine", () => {
  assert.deepEqual(trovati("marco portofino"), [1]);
  assert.deepEqual(trovati("ustica marco"), [3]);
  assert.deepEqual(trovati("marco camogli"), []);
});

test("si trova anche per anno e per giorno come si legge", () => {
  assert.deepEqual(trovati("2024"), [3]);
  assert.deepEqual(trovati("14/08"), [1]);
  assert.deepEqual(trovati("15/08/2026"), [2]);
});

test("se non c'è niente torna un elenco vuoto", () => {
  assert.deepEqual(trovati("maldive"), []);
});
