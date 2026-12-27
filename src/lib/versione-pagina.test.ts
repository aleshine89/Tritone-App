import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGINE_SENZA_RETE, chiestaSenzaRete, improntaDa, nomeCopia } from "./versione-pagina.ts";

const SITO = "https://tritoneapp.it";

test("la versione è il nome del file da cui parte l'app", () => {
  assert.equal(improntaDa("/assets/index-fXqWa5M0.js"), "index-fXqWa5M0");
  assert.equal(improntaDa("/assets/index-fXqWa5M0.css"), "");
  assert.equal(improntaDa("/assets/sotto/index-a.js"), "");
  assert.equal(improntaDa(undefined), "");
  assert.equal(nomeCopia("index-fXqWa5M0"), "tritone-v-index-fXqWa5M0");
});

test("pagina chiesta senza rete: se è una delle principali ci si va", () => {
  for (const pagina of PAGINE_SENZA_RETE) {
    assert.deepEqual(chiestaSenzaRete("#senza-rete=" + encodeURIComponent(pagina), SITO), { dove: pagina, pronta: true });
  }
  assert.deepEqual(chiestaSenzaRete("#senza-rete=" + encodeURIComponent("/personale?voce=specie"), SITO), { dove: "/personale?voce=specie", pronta: true });
  assert.deepEqual(chiestaSenzaRete("#senza-rete=" + encodeURIComponent("/logbook?nuova=1"), SITO), { dove: "/logbook?nuova=1", pronta: true });
});

test("pagina chiesta senza rete: le altre si dicono, non si aprono", () => {
  assert.deepEqual(chiestaSenzaRete("#senza-rete=%2Fcerca-diving", SITO), { dove: "/cerca-diving", pronta: false });
  assert.deepEqual(chiestaSenzaRete("#senza-rete=%2Fscheda%2F12", SITO), { dove: "/scheda/12", pronta: false });
  // una pagina che comincia come una principale ma non lo è
  assert.deepEqual(chiestaSenzaRete("#senza-rete=%2Flogbook-vecchio", SITO), { dove: "/logbook-vecchio", pronta: false });
});

test("segni sbagliati o indirizzi di altri siti: niente", () => {
  for (const hash of ["", "#", "#altro", "#senza-rete=", "#senza-rete=%2F", "#senza-rete=logbook", "#senza-rete=%2F%2Faltro.sito%2Flogbook", "#senza-rete=https%3A%2F%2Faltro.sito%2Flogbook", "#senza-rete=%2F%5Caltro.sito", "#senza-rete=%E0%A4%A", "#senza-rete=javascript%3Aalert(1)"]) {
    assert.equal(chiestaSenzaRete(hash, SITO), null, hash);
  }
});
