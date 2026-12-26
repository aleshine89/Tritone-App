import { test } from "node:test";
import assert from "node:assert/strict";
import { mascheraDati } from "./errori-maschera.ts";

test("un errore senza dati resta com'è", () => {
  const testo = 'app: TypeError: Cannot read properties of undefined (reading "length")';
  assert.equal(mascheraDati("app: error: relation does not exist (42P01)"), "app: error: relation does not exist (42P01)");
  assert.equal(mascheraDati("fetch failed: ETIMEDOUT dopo 8000 ms"), "fetch failed: ETIMEDOUT dopo 8000 ms");
  assert.equal(mascheraDati(testo), 'app: TypeError: Cannot read properties of undefined (reading "…")');
});

test("gli indirizzi e-mail spariscono", () => {
  assert.equal(mascheraDati("Brevo non ha accettato la mail per mario.rossi+sub@example.co.uk."), "Brevo non ha accettato la mail per ….");
  assert.doesNotMatch(mascheraDati("utente giulia_b@posta.it non trovato, scrivere a info@diving.example"), /@/);
});

test("telefoni e sequenze lunghe di cifre spariscono, i numeri corti restano", () => {
  assert.equal(mascheraDati("telefono +39 333 123 4567 non valido"), "telefono … non valido");
  assert.equal(mascheraDati("valore 0712345678 troppo lungo per varchar(10)"), "valore … troppo lungo per varchar(10)");
  assert.equal(mascheraDati("nato il 12/03/1985, riga 42"), "nato il …, riga 42");
  assert.equal(mascheraDati("P.IVA 01234567890 doppia"), "P.IVA … doppia");
  assert.equal(mascheraDati("errore 22008 alla riga 1234"), "errore 22008 alla riga 1234");
});

test("i codici fiscali spariscono, anche in minuscolo e con l'omocodia", () => {
  assert.equal(mascheraDati("codice RSSMRA85C12H501Z già presente"), "codice … già presente");
  assert.equal(mascheraDati("codice rssmra85c12h501z già presente"), "codice … già presente");
  assert.equal(mascheraDati("codice RSSMRA85C12H5LMZ già presente"), "codice … già presente");
});

test("il contenuto tra virgolette sparisce, il segno resta", () => {
  assert.equal(mascheraDati('invalid input syntax for type integer: "Mario Rossi"'), 'invalid input syntax for type integer: "…"');
  assert.equal(mascheraDati("valore «Anna Bianchi» non valido"), "valore «…» non valido");
  assert.equal(mascheraDati("valore “Anna Bianchi” non valido"), "valore “…” non valido");
  assert.equal(mascheraDati("campo `nome di Anna` mancante"), "campo `…` mancante");
  assert.equal(mascheraDati("Unexpected token 'M', \"Mario è\"... is not valid JSON"), "Unexpected token '…', \"…\"... is not valid JSON");
});

test("l'apostrofo dentro una parola non conta come virgoletta", () => {
  assert.equal(mascheraDati("Non riesco ad aprire l'archivio: manca l'indice"), "Non riesco ad aprire l'archivio: manca l'indice");
  assert.equal(mascheraDati("can't read 'Luca Dell'Orto' here"), "can't read '…' here");
});

test("una virgoletta rimasta aperta copre tutto fino in fondo", () => {
  assert.equal(mascheraDati('SyntaxError: Unexpected token in "Mario Rossi, via Roma 3, tel'), 'SyntaxError: Unexpected token in "…');
  assert.equal(mascheraDati("valore «Anna Bianchi, nata a"), "valore «…");
});

test("il valore scritto da Postgres nei dettagli sparisce", () => {
  assert.equal(mascheraDati("Key (nome, cognome)=(Mario, Rossi) already exists."), "Key (nome, cognome)=(…) already exists.");
});

test("più dati nella stessa frase, e il risultato non contiene più niente di personale", () => {
  const sporco = 'duplicate key value violates unique constraint "profiles_cf_key": Key (cf)=(RSSMRA85C12H501Z), mail mario@example.com, tel 333-1234567';
  const pulito = mascheraDati(sporco);
  assert.equal(pulito, 'duplicate key value violates unique constraint "…": Key (cf)=(…), mail …, tel …');
  for (const dato of ["RSSMRA85C12H501Z", "mario@example.com", "1234567", "profiles_cf_key"]) assert.ok(!pulito.includes(dato), dato);
});

test("testo vuoto", () => {
  assert.equal(mascheraDati(""), "");
});
