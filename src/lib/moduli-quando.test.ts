import assert from "node:assert/strict";
import { test } from "node:test";
import { copreQuando, giorniTra, giornoVero, quandoAncoraBuono, quandoValido, spostaGiorno, tipoQuando, toccoSulGiorno } from "./moduli-quando.ts";

test("un giorno è buono solo se esiste", () => {
  assert.equal(giornoVero("2027-01-02"), true);
  assert.equal(giornoVero("2028-02-29"), true);
  assert.equal(giornoVero("2027-02-29"), false);
  assert.equal(giornoVero("2027-13-01"), false);
  assert.equal(giornoVero("2027-1-2"), false);
  assert.equal(giornoVero("domani"), false);
  assert.equal(giornoVero(20270102), false);
  assert.equal(giornoVero(undefined), false);
});

test("il giorno dopo passa bene da mesi, anni e ora legale", () => {
  assert.equal(spostaGiorno("2026-12-31", 1), "2027-01-01");
  assert.equal(spostaGiorno("2027-02-28", 1), "2027-03-01");
  assert.equal(spostaGiorno("2028-02-28", 1), "2028-02-29");
  assert.equal(spostaGiorno("2027-03-27", 1), "2027-03-28");
  assert.equal(spostaGiorno("2027-03-28", 1), "2027-03-29");
  assert.equal(spostaGiorno("2027-10-31", 1), "2027-11-01");
  assert.equal(spostaGiorno("2027-01-01", -1), "2026-12-31");
  assert.equal(giorniTra("2026-12-30", "2027-01-02"), 3);
  assert.equal(giorniTra("2027-03-27", "2027-03-29"), 2);
  assert.equal(giorniTra("2027-01-02", "2027-01-02"), 0);
});

test("una scelta arrivata da fuori si accetta solo se è a posto", () => {
  assert.deepEqual(quandoValido("2027-01-02", "2027-01-04"), { dal: "2027-01-02", al: "2027-01-04" });
  assert.deepEqual(quandoValido("2027-01-02"), { dal: "2027-01-02", al: "2027-01-02" });
  assert.deepEqual(quandoValido("2027-01-02", ""), { dal: "2027-01-02", al: "2027-01-02" });
  assert.equal(quandoValido("2027-01-04", "2027-01-02"), null);
  assert.equal(quandoValido("2027-02-30", "2027-03-01"), null);
  assert.equal(quandoValido("2027-01-02", "non so"), null);
  assert.equal(quandoValido(null, "2027-01-02"), null);
  assert.equal(quandoValido("2027-01-01", "2027-12-31"), null);
  assert.deepEqual(quandoValido("2027-01-01", "2027-03-04"), { dal: "2027-01-01", al: "2027-03-04" });
});

test("la scelta ricordata non vale più quando è tutta passata", () => {
  assert.deepEqual(quandoAncoraBuono({ dal: "2027-01-02", al: "2027-01-02" }, "2027-01-02"), { dal: "2027-01-02", al: "2027-01-02" });
  assert.deepEqual(quandoAncoraBuono({ dal: "2027-01-01", al: "2027-01-03" }, "2027-01-02"), { dal: "2027-01-01", al: "2027-01-03" });
  assert.equal(quandoAncoraBuono({ dal: "2027-01-01", al: "2027-01-01" }, "2027-01-02"), null);
  assert.equal(quandoAncoraBuono(null, "2027-01-02"), null);
});

test("oggi, domani, un altro giorno, più giorni", () => {
  const oggi = "2026-12-31";
  assert.equal(tipoQuando({ dal: oggi, al: oggi }, oggi), "oggi");
  assert.equal(tipoQuando({ dal: "2027-01-01", al: "2027-01-01" }, oggi), "domani");
  assert.equal(tipoQuando({ dal: "2027-01-02", al: "2027-01-02" }, oggi), "giorno");
  assert.equal(tipoQuando({ dal: "2026-12-30", al: "2026-12-30" }, oggi), "giorno");
  assert.equal(tipoQuando({ dal: oggi, al: "2027-01-01" }, oggi), "periodo");
});

test("un modulo vale per la scelta se copre tutti i suoi giorni", () => {
  const domani = { dal: "2027-01-02", al: "2027-01-02" };
  assert.equal(copreQuando({ periodoDal: "2027-01-02", periodoAl: "2027-01-02", giornoInvio: "2027-01-01" }, domani), true);
  assert.equal(copreQuando({ periodoDal: "2027-01-01", periodoAl: "2027-01-03", giornoInvio: "2027-01-01" }, domani), true);
  assert.equal(copreQuando({ periodoDal: "2027-01-01", periodoAl: "2027-01-01", giornoInvio: "2027-01-01" }, domani), false);
  // mandato per oggi soltanto: per «oggi e domani» non basta
  assert.equal(copreQuando({ periodoDal: "2027-01-01", periodoAl: "2027-01-01", giornoInvio: "2027-01-01" }, { dal: "2027-01-01", al: "2027-01-02" }), false);
  assert.equal(copreQuando({ periodoDal: "2027-01-01", periodoAl: "2027-01-04", giornoInvio: "2027-01-01" }, { dal: "2027-01-02", al: "2027-01-03" }), true);
  // moduli vecchi senza i giorni dell'uscita: vale il giorno in cui sono partiti
  assert.equal(copreQuando({ periodoDal: "", periodoAl: "", giornoInvio: "2027-01-02" }, domani), true);
  assert.equal(copreQuando({ giornoInvio: "2027-01-01" }, domani), false);
  assert.equal(copreQuando({ giornoInvio: "2027-01-02" }, { dal: "2027-01-02", al: "2027-01-03" }), false);
});

test("il primo tocco sul calendario sceglie un giorno solo, il secondo fa il periodo", () => {
  const oggi = { dal: "2027-01-01", al: "2027-01-01" };
  // prima: con oggi acceso, il tocco su domani faceva «da oggi a domani»
  assert.deepEqual(toccoSulGiorno(oggi, "2027-01-02", true), { dal: "2027-01-02", al: "2027-01-02" });
  assert.deepEqual(toccoSulGiorno({ dal: "2027-01-02", al: "2027-01-02" }, "2027-01-04", false), { dal: "2027-01-02", al: "2027-01-04" });
  assert.deepEqual(toccoSulGiorno({ dal: "2027-01-04", al: "2027-01-04" }, "2027-01-02", false), { dal: "2027-01-02", al: "2027-01-04" });
  // con un periodo già fatto si riparte da un giorno
  assert.deepEqual(toccoSulGiorno({ dal: "2027-01-02", al: "2027-01-04" }, "2027-01-03", false), { dal: "2027-01-03", al: "2027-01-03" });
  // ritoccare lo stesso giorno lo lascia com'è
  assert.deepEqual(toccoSulGiorno({ dal: "2027-01-02", al: "2027-01-02" }, "2027-01-02", false), { dal: "2027-01-02", al: "2027-01-02" });
  assert.deepEqual(toccoSulGiorno(null, "2027-01-02", false), { dal: "2027-01-02", al: "2027-01-02" });
});
