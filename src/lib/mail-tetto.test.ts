import assert from "node:assert/strict";
import { test } from "node:test";
import { LIMITI_MAIL, postiLiberi, sogliaAvvisoMail, testoAvvisoMail, tettoRimandabili } from "./mail-tetto.ts";

test("la riserva resta sotto il tetto del piano gratuito", () => {
  assert.equal(LIMITI_MAIL.giorno, 300);
  assert.equal(tettoRimandabili(), 250);
  assert.ok(tettoRimandabili() < LIMITI_MAIL.giorno);
  assert.equal(tettoRimandabili(40, 50), 0);
});

test("l'avviso al gestore arriva prima che i promemoria si fermino", () => {
  assert.equal(sogliaAvvisoMail(), 240);
  assert.ok(sogliaAvvisoMail() < tettoRimandabili());
  assert.equal(sogliaAvvisoMail(1, 80), 1);
});

test("posti liberi: mai sotto zero, e i numeri strani valgono zero mail partite", () => {
  assert.equal(postiLiberi(0), 250);
  assert.equal(postiLiberi(249), 1);
  assert.equal(postiLiberi(250), 0);
  assert.equal(postiLiberi(999), 0);
  assert.equal(postiLiberi(-5), 250);
  assert.equal(postiLiberi(Number.NaN), 250);
});

test("il testo dell'avviso dice i numeri veri", () => {
  assert.equal(testoAvvisoMail("2026-12-27", 240), "Oggi (2026-12-27) sono partite 240 mail su 300. Da 250 partono solo codici di accesso, ordini e recessi: i promemoria delle scadenze aspettano domani.");
});
