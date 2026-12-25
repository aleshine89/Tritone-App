import assert from "node:assert/strict";
import test from "node:test";
import { CAMPI_FIRMATI, campiCambiati, datiFirmati, normaFirmato, testoDaImprontare } from "./firme-logbook.ts";

const base = {
  data: "2026-12-24",
  localita: "Passetto, Conero",
  ora: "10:05",
  oraFine: "10:52",
  profondita: "18",
  profonditaPrevista: "20",
  autorespiratore: "Circuito aperto",
  miscela: "Aria",
  brevetto: "Open Water",
  centro: "Diving Prova",
  guidaNome: "Rossi Mario",
};

test("lo stesso valore scritto in modo diverso non conta come modifica", () => {
  const prima = datiFirmati(base);
  const dopo = datiFirmati({ ...base, profondita: "18,0", localita: " Passetto,  Conero ", ora: "10:05:00", data: "2026-12-24T00:00:00" });
  assert.deepEqual(campiCambiati(prima, dopo), []);
});

test("cambiare profondità o miscela dopo la firma si vede", () => {
  const prima = datiFirmati(base);
  const dopo = datiFirmati({ ...base, profondita: "28", miscela: "Nitrox" });
  assert.deepEqual(campiCambiati(prima, dopo), ["profondita", "miscela"]);
});

test("i campi liberi (note, compagno, foto) non sono firmati", () => {
  for (const libero of ["note", "buddy", "temperatura", "visibilita", "muta", "pesi"]) {
    assert.equal((CAMPI_FIRMATI as readonly string[]).includes(libero), false, libero);
  }
});

test("valori mancanti diventano stringhe vuote", () => {
  assert.equal(normaFirmato("profondita", null), "");
  assert.equal(normaFirmato("centro", undefined), "");
  assert.equal(datiFirmati({}).guidaNome, "");
});

test("il testo da improntare è sempre uguale per gli stessi dati, e cambia se cambia un dato", () => {
  const parti = { entryId: 7, sub: "u1", tipo: "verificata" as const, guida: "g1", dati: datiFirmati(base), firmaSha: "abc" };
  const uno = testoDaImprontare(parti);
  const due = testoDaImprontare({ ...parti, dati: datiFirmati({ ...base }) });
  assert.equal(uno, due);
  assert.notEqual(uno, testoDaImprontare({ ...parti, dati: datiFirmati({ ...base, profondita: "19" }) }));
  assert.notEqual(uno, testoDaImprontare({ ...parti, tipo: "sul_posto" }));
  assert.notEqual(uno, testoDaImprontare({ ...parti, firmaSha: "abd" }));
});
