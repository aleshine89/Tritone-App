import assert from "node:assert/strict";
import test from "node:test";
import { attesaConferma, daControllare, daRileggere, passoCalmo, passoControllo, PASSO_CALMO, PASSO_NORMALE, RILETTURA_CALMA, RILETTURA_NORMALE, SVEGLIO_DOPO_NOVITA } from "./ritmo-controlli.ts";

const T0 = 1_800_000_000_000;
const minuti = (n: number) => n * 60_000;

test("senza notifiche attive il passo resta sempre quello normale", () => {
  const ritmo = { notificheAttive: false, ultimaNovita: T0 };
  assert.equal(passoCalmo(ritmo, T0 + minuti(600)), false);
  assert.equal(passoControllo(ritmo, T0 + minuti(600)), PASSO_NORMALE);
  assert.equal(daControllare(ritmo, T0 + minuti(599), T0 + minuti(600)), true);
});

test("con le notifiche attive il passo calmo arriva solo dopo mezz'ora senza novità", () => {
  const ritmo = { notificheAttive: true, ultimaNovita: T0 };
  assert.equal(passoCalmo(ritmo, T0 + SVEGLIO_DOPO_NOVITA - 1), false);
  assert.equal(passoCalmo(ritmo, T0 + SVEGLIO_DOPO_NOVITA), true);
  assert.equal(passoControllo(ritmo, T0 + minuti(31)), PASSO_CALMO);
});

test("al passo calmo il timer di ogni minuto fa partire una domanda ogni 10", () => {
  const ritmo = { notificheAttive: true, ultimaNovita: T0 };
  const inizio = T0 + minuti(40);
  let ultimo = inizio;
  let domande = 0;
  for (let battito = 1; battito <= 60; battito += 1) {
    const adesso = inizio + minuti(battito) - 7; // il timer arriva qualche millisecondo prima
    if (daControllare(ritmo, ultimo, adesso)) {
      domande += 1;
      ultimo = adesso;
    }
  }
  assert.equal(domande, 6);
});

test("al passo normale ogni battito è una domanda", () => {
  const ritmo = { notificheAttive: true, ultimaNovita: T0 };
  let ultimo = T0;
  let domande = 0;
  for (let battito = 1; battito <= 20; battito += 1) {
    const adesso = T0 + minuti(battito) + 3;
    if (daControllare(ritmo, ultimo, adesso)) {
      domande += 1;
      ultimo = adesso;
    }
  }
  assert.equal(domande, 20);
});

test("una novità riporta subito al passo normale", () => {
  const prima = { notificheAttive: true, ultimaNovita: T0 };
  const adesso = T0 + minuti(120);
  assert.equal(passoControllo(prima, adesso), PASSO_CALMO);
  const dopo = { notificheAttive: true, ultimaNovita: adesso };
  assert.equal(passoControllo(dopo, adesso + minuti(1)), PASSO_NORMALE);
  assert.equal(passoControllo(dopo, adesso + minuti(29)), PASSO_NORMALE);
  assert.equal(passoControllo(dopo, adesso + minuti(30)), PASSO_CALMO);
});

test("la rilettura completa: ogni 10 minuti di norma, ogni 30 al passo calmo", () => {
  const sveglio = { notificheAttive: true, ultimaNovita: T0 };
  assert.equal(daRileggere(sveglio, T0, T0 + RILETTURA_NORMALE - 1), false);
  assert.equal(daRileggere(sveglio, T0, T0 + RILETTURA_NORMALE), true);
  const calmo = { notificheAttive: true, ultimaNovita: T0 - minuti(90) };
  assert.equal(daRileggere(calmo, T0, T0 + minuti(10)), false);
  assert.equal(daRileggere(calmo, T0, T0 + minuti(20)), false);
  assert.equal(daRileggere(calmo, T0, T0 + RILETTURA_CALMA), true);
});

test("chi aspetta la conferma della mail: tentativi fitti all'inizio, poi radi, mai fermi", () => {
  assert.equal(attesaConferma(0), 8_000);
  assert.equal(attesaConferma(minuti(2) - 1), 8_000);
  assert.equal(attesaConferma(minuti(2)), 15_000);
  assert.equal(attesaConferma(minuti(5)), 30_000);
  assert.equal(attesaConferma(minuti(15)), 60_000);
  assert.equal(attesaConferma(minuti(600)), 60_000);
});
