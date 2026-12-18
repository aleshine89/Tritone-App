import assert from "node:assert/strict";
import test from "node:test";
import { aggiungiTratto, firmaBasta, misuraVuota } from "./firma.ts";

test("un tocco solo non è una firma", () => {
  const m = misuraVuota();
  aggiungiTratto(m, { x: 10, y: 10 }, { x: 10, y: 10 });
  assert.equal(firmaBasta(m), false);
});

test("un puntino tremolante non è una firma", () => {
  const m = misuraVuota();
  for (let i = 0; i < 40; i += 1) aggiungiTratto(m, { x: 10 + (i % 2) * 3, y: 10 }, { x: 10 + ((i + 1) % 2) * 3, y: 10 });
  assert.ok(m.lunghezza > 80);
  assert.equal(firmaBasta(m), false);
});

test("una firma vera basta", () => {
  const m = misuraVuota();
  let da = { x: 20, y: 60 };
  for (let i = 1; i <= 20; i += 1) {
    const a = { x: 20 + i * 8, y: 60 + (i % 2 ? -15 : 15) };
    aggiungiTratto(m, da, a);
    da = a;
  }
  assert.equal(firmaBasta(m), true);
});
