import { test } from "node:test";
import assert from "node:assert/strict";
import { annoMinimoSocio } from "./soci-regola.ts";

test("a gennaio vale ancora la tessera dell'anno prima", () => {
  assert.equal(annoMinimoSocio("2027-01-01"), 2026);
  assert.equal(annoMinimoSocio("2027-01-31"), 2026);
});

test("da febbraio vale solo l'anno in corso", () => {
  assert.equal(annoMinimoSocio("2027-02-01"), 2027);
  assert.equal(annoMinimoSocio("2026-12-31"), 2026);
});
