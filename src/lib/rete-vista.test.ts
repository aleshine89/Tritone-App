import assert from "node:assert/strict";
import { test } from "node:test";
import { reteAssente, segnaRete } from "./rete-vista.ts";

test("finché non si sa niente, la rete si considera presente", () => {
  assert.equal(reteAssente(), false);
});

test("vale l'ultima chiamata al server", () => {
  segnaRete(false);
  assert.equal(reteAssente(), true);
  segnaRete(true);
  assert.equal(reteAssente(), false);
});

test("se il telefono dice che è senza rete, è senza rete anche se l'ultima chiamata era andata", () => {
  const vero = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  try {
    segnaRete(true);
    assert.equal(reteAssente(), true);
  } finally {
    if (vero) Object.defineProperty(globalThis, "navigator", vero);
  }
});
