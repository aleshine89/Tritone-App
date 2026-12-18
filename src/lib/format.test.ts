import assert from "node:assert/strict";
import test from "node:test";
import { formatWhen, oggiRoma } from "./format.ts";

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
