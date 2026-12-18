import assert from "node:assert/strict";
import test from "node:test";
import { unisciAppello, type StatoAppelloTelefono } from "./appello.ts";

type R = { profondita: string };
type C = { profondita: string };
const vuoto = (): StatoAppelloTelefono<R, C> => ({ appello: {}, diversi: [], rientri: {}, nonImmersi: [], comune: { profondita: "" }, tempi: {}, daInviare: [] });

test("prende le spunte dell'altra guida", () => {
  const unito = unisciAppello(vuoto(), { voci: [{ rigaId: 1, su: "10:20", nonImmerso: false, diverso: false, rientro: null, quando: 100 }], comune: null }, {});
  assert.equal(unito.appello[1], "10:20");
  assert.equal(unito.tempi.r1, 100);
});

test("un mio tocco più recente non ancora arrivato vince su quello del server", () => {
  const locale = { ...vuoto(), appello: { 1: "10:25" }, tempi: { r1: 200 }, daInviare: ["r1"] };
  const unito = unisciAppello(locale, { voci: [{ rigaId: 1, su: "", nonImmerso: false, diverso: false, rientro: null, quando: 150 }], comune: null }, {});
  assert.equal(unito.appello[1], "10:25");
  assert.deepEqual(unito.daInviare, ["r1"]);
});

test("un tocco più recente dell'altra guida vince sul mio vecchio", () => {
  const locale = { ...vuoto(), appello: { 1: "10:25" }, tempi: { r1: 100 } };
  const unito = unisciAppello(locale, { voci: [{ rigaId: 1, su: "", nonImmerso: true, diverso: false, rientro: null, quando: 300 }], comune: null }, {});
  assert.equal(unito.appello[1], undefined);
  assert.deepEqual(unito.nonImmersi, [1]);
});

test("toglie dai da inviare solo i tocchi arrivati e non cambiati nel frattempo", () => {
  const locale = { ...vuoto(), tempi: { r1: 100, r2: 250 }, daInviare: ["r1", "r2"] };
  const unito = unisciAppello(locale, { voci: [], comune: null }, { r1: 100, r2: 200 });
  assert.deepEqual(unito.daInviare, ["r2"]);
});

test("«uguale per tutti»: vince il più recente", () => {
  const locale = { ...vuoto(), comune: { profondita: "18" }, tempi: { comune: 100 } };
  assert.equal(unisciAppello(locale, { voci: [], comune: { valore: { profondita: "22" }, quando: 200 } }, {}).comune.profondita, "22");
  assert.equal(unisciAppello({ ...locale, daInviare: ["comune"], tempi: { comune: 300 } }, { voci: [], comune: { valore: { profondita: "22" }, quando: 200 } }, {}).comune.profondita, "18");
});
