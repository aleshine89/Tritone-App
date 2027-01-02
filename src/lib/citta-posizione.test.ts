import assert from "node:assert/strict";
import test from "node:test";
import { chiaveCitta, chiaveLuogo, componiLuoghi, domandaCitta, pulisciLuogo, raccogliPerLuogo, raggruppaVicini, scegliCitta, type PuntoCitta } from "./citta-posizione.ts";

test("la domanda: città e provincia, senza ripetere la provincia che è già nella città", () => {
  assert.equal(domandaCitta("Numana", "Marche"), "Numana, Marche");
  assert.equal(domandaCitta("  Porto   Santo Stefano ", "GR"), "Porto Santo Stefano, GR");
  assert.equal(domandaCitta("Ancona", "ancona"), "Ancona");
  assert.equal(domandaCitta("Ustica", ""), "Ustica");
});

test("la chiave della memoria: la stessa per la camera iperbarica e per la mappa, minuscola", () => {
  assert.equal(chiaveCitta("Numana, Marche"), "citta:2:numana, marche");
  assert.equal(chiaveCitta(domandaCitta("Ancona", "AN")), "citta:2:ancona");
});

test("tra il confine del comune e il centro abitato si prende il centro abitato (Numana: il paese, non la campagna)", () => {
  const punto = scegliCitta([
    { category: "boundary", display_name: "Numana, Ancona, Marche, 60026, Italia", lat: "43.4924218", lon: "13.6140230", place_rank: 16 },
    { category: "place", display_name: "Numana, Ancona, Marche, 60026, Italia", lat: "43.5103436", lon: "13.6226368", place_rank: 19 },
  ]);
  assert.deepEqual(punto, { lat: 43.5103436, lon: 13.6226368, nome: "Numana, Ancona" });
});

test("se c'è solo il confine del comune va bene quello; una regione non batte mai un paese", () => {
  assert.equal(scegliCitta([{ category: "boundary", display_name: "Camogli, Genova, Liguria, Italia", lat: "44.3511373", lon: "9.1524917", place_rank: 16 }])?.lat, 44.3511373);
  const punto = scegliCitta([
    { category: "place", display_name: "Marche, Italia", lat: "43.3", lon: "13.0", place_rank: 8 },
    { category: "boundary", display_name: "Sirolo, Ancona, Marche, Italia", lat: "43.52", lon: "13.61", place_rank: 16 },
  ]);
  assert.equal(punto?.nome, "Sirolo, Ancona");
});

test("pulisciLuogo: spazi doppi via, al massimo 80 caratteri, niente errori con valori vuoti", () => {
  assert.equal(pulisciLuogo("  San   Domino  "), "San Domino");
  assert.equal(pulisciLuogo(null), "");
  assert.equal(pulisciLuogo("x".repeat(200)).length, 80);
});

test("tra le risposte si prende la città, non la provincia che arriva prima", () => {
  const punto = scegliCitta([
    { display_name: "Ancona, Marche, Italia", lat: "43.55", lon: "13.20", place_rank: 12 },
    { display_name: "Ancona, Ancona, Marche, Italia", lat: "43.6170", lon: "13.5170", place_rank: 16 },
  ]);
  assert.deepEqual(punto, { lat: 43.617, lon: 13.517, nome: "Ancona, Ancona" });
});

test("senza una città tra le risposte vale la prima buona; risposte vuote o rotte non fanno un punto", () => {
  assert.equal(scegliCitta([{ display_name: "Marche, Italia", lat: "43.3", lon: "13.0", place_rank: 8 }])?.lat, 43.3);
  assert.equal(scegliCitta([]), null);
  assert.equal(scegliCitta(null), null);
  assert.equal(scegliCitta([{ display_name: "Senza numeri", lat: "", lon: "" }]), null);
  assert.equal(scegliCitta([{ display_name: "Rotta", lat: "abc", lon: "13" }]), null);
});

test("i diving si raccolgono per paese; chi non ha scritto né città né sede resta fuori", () => {
  const { gruppi, senza } = raccogliPerLuogo([
    { id: 1, citta: "Numana", provincia: "Marche", sede: "" },
    { id: 2, citta: "numana", provincia: "Marche", sede: "" },
    { id: 3, citta: "", provincia: "", sede: "Camogli" },
    { id: 4, citta: "", provincia: "GE", sede: "" },
    { id: 5, citta: " ", provincia: "", sede: "x" },
  ]);
  assert.deepEqual(gruppi.map((gruppo) => [gruppo.nome, gruppo.domanda, gruppo.ids]), [
    ["Numana", "Numana, Marche", [1, 2]],
    ["Camogli", "Camogli", [3]],
  ]);
  assert.deepEqual(senza, [4, 5]);
});

test("la risposta per la mappa: paesi trovati, paesi da cercare, diving fuori", () => {
  const { gruppi, senza } = raccogliPerLuogo([
    { id: 1, citta: "Numana", provincia: "Marche", sede: "" },
    { id: 2, citta: "Sirolo", provincia: "Marche", sede: "" },
    { id: 3, citta: "Paese che non c'è", provincia: "", sede: "" },
    { id: 4, citta: "Ustica", provincia: "", sede: "" },
    { id: 5, citta: "", provincia: "", sede: "" },
  ]);
  const trovati = new Map<string, PuntoCitta | null>([
    [chiaveCitta("Numana, Marche"), { lat: 43.5136, lon: 13.6211, nome: "Numana" }],
    [chiaveCitta("Paese che non c'è"), null],
    [chiaveCitta("Ustica"), { lat: 38.7094, lon: 13.1927, nome: "Ustica" }],
  ]);
  const esito = componiLuoghi(gruppi, trovati, senza.length);
  assert.deepEqual(esito.luoghi, [
    { nome: "Numana", lat: 43.5136, lon: 13.6211, ids: [1] },
    { nome: "Ustica", lat: 38.7094, lon: 13.1927, ids: [4] },
  ]);
  assert.equal(esito.mancano, 1, "Sirolo non è ancora stato cercato");
  assert.equal(esito.fuori, 2, "il paese che non c'è e il diving senza paese");
});

test("due scritture dello stesso paese fanno un pallino solo, con tutti i loro diving", () => {
  const { gruppi } = raccogliPerLuogo([
    { id: 1, citta: "Numana", provincia: "Marche", sede: "" },
    { id: 2, citta: "Numana", provincia: "Ancona", sede: "" },
    { id: 3, citta: "Numana", provincia: "", sede: "" },
  ]);
  assert.equal(gruppi.length, 3);
  const trovati = new Map<string, PuntoCitta | null>([
    [gruppi[0].chiave, { lat: 43.51361, lon: 13.62114, nome: "Numana" }],
    [gruppi[1].chiave, { lat: 43.51364, lon: 13.62109, nome: "Numana" }],
    [gruppi[2].chiave, { lat: 43.5136, lon: 13.6211, nome: "Numana" }],
  ]);
  const esito = componiLuoghi(gruppi, trovati, 0);
  assert.equal(esito.luoghi.length, 1);
  assert.deepEqual(esito.luoghi[0].ids, [1, 2, 3]);
  assert.equal(chiaveLuogo(esito.luoghi[0]), "43.514,13.621");
});

test("un punto tenuto in memoria ma rotto non finisce sulla mappa", () => {
  const { gruppi } = raccogliPerLuogo([{ id: 7, citta: "Alghero", provincia: "", sede: "" }]);
  const rotto = { lat: Number.NaN, lon: 8.3, nome: "Alghero" };
  const esito = componiLuoghi(gruppi, new Map([[gruppi[0].chiave, rotto]]), 0);
  assert.deepEqual(esito, { luoghi: [], mancano: 0, fuori: 1 });
});

test("pallini lontani restano ognuno per conto suo", () => {
  const grappoli = raggruppaVicini(
    [
      { chiave: "a", nome: "Alghero", x: 10, y: 10, quanti: 1 },
      { chiave: "b", nome: "Camogli", x: 60, y: 10, quanti: 1 },
      { chiave: "c", nome: "Ustica", x: 10, y: 33, quanti: 1 },
    ],
    22,
  );
  assert.deepEqual(grappoli, [
    { chiavi: ["a"], quanti: 1 },
    { chiavi: ["b"], quanti: 1 },
    { chiavi: ["c"], quanti: 1 },
  ]);
});

test("pallini che si coprirebbero diventano uno, col totale dei diving; il nome lo dà il paese con più diving", () => {
  const grappoli = raggruppaVicini(
    [
      { chiave: "s", nome: "Sirolo", x: 101, y: 50, quanti: 1 },
      { chiave: "n", nome: "Numana", x: 100, y: 51, quanti: 1 },
      { chiave: "an", nome: "Ancona", x: 96, y: 44, quanti: 3 },
      { chiave: "u", nome: "Ustica", x: 300, y: 300, quanti: 2 },
    ],
    22,
  );
  assert.deepEqual(grappoli, [
    { chiavi: ["an", "n", "s"], quanti: 5 },
    { chiavi: ["u"], quanti: 2 },
  ]);
});

test("a parità di diving il nome del grappolo è il primo in ordine alfabetico, sempre lo stesso", () => {
  const uno = raggruppaVicini([{ chiave: "s", nome: "Sirolo", x: 0, y: 0, quanti: 1 }, { chiave: "n", nome: "Numana", x: 3, y: 0, quanti: 1 }], 22);
  const due = raggruppaVicini([{ chiave: "n", nome: "Numana", x: 3, y: 0, quanti: 1 }, { chiave: "s", nome: "Sirolo", x: 0, y: 0, quanti: 1 }], 22);
  assert.deepEqual(uno, [{ chiavi: ["n", "s"], quanti: 2 }]);
  assert.deepEqual(due, uno);
});

test("proprio sul raggio non si uniscono; nessun pallino, nessun grappolo", () => {
  assert.equal(raggruppaVicini([{ chiave: "a", nome: "A", x: 0, y: 0, quanti: 1 }, { chiave: "b", nome: "B", x: 22, y: 0, quanti: 1 }], 22).length, 2);
  assert.equal(raggruppaVicini([{ chiave: "a", nome: "A", x: 0, y: 0, quanti: 1 }, { chiave: "b", nome: "B", x: 21.9, y: 0, quanti: 1 }], 22).length, 1);
  assert.deepEqual(raggruppaVicini([], 22), []);
});
