import assert from "node:assert/strict";
import test from "node:test";
import { emailValida, mailRicevuta, nonLavorativo, proDopoRimborso, quandoRoma, recessoAperto, rimborsoEntro, testoDichiarazione, ultimoGiornoRecesso } from "./recesso.ts";

test("rimborso di un primo acquisto: il Pro si spegne e si torna alla prova, se non è finita", () => {
  // comprato il 10 gennaio 2027 (Pro fino al 10 gennaio 2028), rimborsato il 20 gennaio 2027
  assert.deepEqual(proDopoRimborso("2027-01-20", "2028-01-10", "2027-03-31"), { piano: "trial", proFino: null });
  // comprato il 10 aprile 2027, a prova finita
  assert.deepEqual(proDopoRimborso("2027-04-20", "2028-04-10", "2027-03-31"), { piano: "free", proFino: null });
  assert.deepEqual(proDopoRimborso("2027-04-20", "2028-04-10", ""), { piano: "free", proFino: null });
});

test("rimborso di un rinnovo: resta il Pro di prima, fino alla sua scadenza", () => {
  // Pro fino al 1° giugno 2028, rinnovato il 10 maggio 2028 (nuova scadenza 1° giugno 2029), rimborsato il 20 maggio 2028
  assert.deepEqual(proDopoRimborso("2028-05-20", "2029-06-01", ""), { piano: "pro", proFino: "2028-06-01" });
  // se intanto il Pro di prima è scaduto, si spegne
  assert.deepEqual(proDopoRimborso("2028-06-05", "2029-06-01", ""), { piano: "free", proFino: null });
});

test("senza una scadenza scritta il Pro si spegne e basta", () => {
  assert.deepEqual(proDopoRimborso("2027-01-20", "", "2027-03-31"), { piano: "trial", proFino: null });
});

test("il giorno dell'acquisto non conta: 14 giorni pieni dopo", () => {
  // comprato lunedì 4 gennaio 2027: l'ultimo giorno è lunedì 18
  assert.equal(ultimoGiornoRecesso("2027-01-04"), "2027-01-18");
  assert.equal(ultimoGiornoRecesso("2027-02-17"), "2027-03-03");
});

test("l'ultimo giorno vale tutto, il giorno dopo no", () => {
  assert.equal(recessoAperto("2027-01-04", "2027-01-04"), true);
  assert.equal(recessoAperto("2027-01-04", "2027-01-17"), true);
  assert.equal(recessoAperto("2027-01-04", "2027-01-18"), true);
  assert.equal(recessoAperto("2027-01-04", "2027-01-19"), false);
});

test("se il quattordicesimo giorno è sabato o domenica vale anche il lunedì", () => {
  // comprato sabato 9 gennaio 2027: il 23 è sabato, si arriva a lunedì 25
  assert.equal(ultimoGiornoRecesso("2027-01-09"), "2027-01-25");
  assert.equal(ultimoGiornoRecesso("2027-01-10"), "2027-01-25");
  assert.equal(recessoAperto("2027-01-09", "2027-01-25"), true);
  assert.equal(recessoAperto("2027-01-09", "2027-01-26"), false);
});

test("le feste nazionali spostano la scadenza al primo giorno lavorativo", () => {
  // comprato venerdì 11 dicembre 2026: il 25 è Natale, il 26 Santo Stefano (sabato), il 27 domenica
  assert.equal(ultimoGiornoRecesso("2026-12-11"), "2026-12-28");
  // comprato il 18 dicembre 2026: il 1° gennaio è venerdì, poi sabato e domenica
  assert.equal(ultimoGiornoRecesso("2026-12-18"), "2027-01-04");
  // comprato il 15 marzo 2027: il 29 è il lunedì dell'Angelo
  assert.equal(ultimoGiornoRecesso("2027-03-15"), "2027-03-30");
});

test("giorni non lavorativi", () => {
  assert.equal(nonLavorativo("2026-12-26"), true);
  assert.equal(nonLavorativo("2026-12-28"), false);
  assert.equal(nonLavorativo("2027-03-29"), true);
  assert.equal(nonLavorativo("2026-04-06"), true);
  assert.equal(nonLavorativo("2028-04-17"), true);
  assert.equal(nonLavorativo("2027-06-02"), true);
  assert.equal(nonLavorativo("2027-06-03"), false);
});

test("una data scritta male non apre il recesso", () => {
  assert.equal(ultimoGiornoRecesso(""), "");
  assert.equal(ultimoGiornoRecesso("04/01/2027"), "");
  assert.equal(recessoAperto("", "2027-01-04"), false);
  assert.equal(recessoAperto("2027-01-04", ""), false);
});

test("il rimborso va fatto entro 14 giorni dalla dichiarazione", () => {
  assert.equal(rimborsoEntro("2026-12-26"), "2027-01-09");
  assert.equal(rimborsoEntro(""), "");
});

test("data e ora in ora italiana, con l'ora legale", () => {
  assert.equal(quandoRoma("2026-12-26T13:05:09Z"), "26/12/2026 alle 14:05");
  assert.equal(quandoRoma("2027-07-01T22:30:00Z"), "02/07/2027 alle 00:30");
  assert.equal(quandoRoma("non una data"), "");
});

test("la mail per la conferma deve essere una mail", () => {
  assert.equal(emailValida("mario@example.com"), true);
  assert.equal(emailValida("mario@example"), false);
  assert.equal(emailValida("mario rossi@example.com"), false);
});

test("la dichiarazione dice chi recede, da quale contratto e dove mandare la conferma", () => {
  const testo = testoDichiarazione({ nome: "Mario Rossi", email: "mario@example.com", ordine: 12, cosa: "Tritone Pro annuale", giornoAcquisto: "2026-12-20", importoCent: 1490 });
  assert.equal(
    testo,
    ["Recedo dal contratto indicato qui sotto.", "Nome e cognome: Mario Rossi", "Contratto: ordine n. 12 del 20/12/2026, Tritone Pro annuale, 14,90 €", "Mail per la conferma: mario@example.com"].join("\n"),
  );
});

test("la mail di ricevimento riporta la dichiarazione, la data e l'ora", () => {
  const dichiarazione = testoDichiarazione({ nome: "Mario Rossi", email: "mario@example.com", ordine: 12, cosa: "Tritone Pro annuale", giornoAcquisto: "2026-12-20", importoCent: 1490 });
  const mail = mailRicevuta({ saluto: "Mario", dichiarazione, inviatoIl: "2026-12-26T13:05:09Z", rimborsoEntro: "2027-01-09", assistenza: "aiuto@example.com", piede: "Piede" });
  assert.ok(mail.startsWith("Ciao Mario,"));
  assert.ok(mail.includes(dichiarazione));
  assert.ok(mail.includes("Trasmessa il 26/12/2026 alle 14:05 (ora italiana)."));
  assert.ok(mail.includes("Ti rimborsiamo entro il 09/01/2027, con lo stesso mezzo di pagamento."));
  assert.ok(mail.endsWith("Piede"));
  assert.ok(mailRicevuta({ saluto: "", dichiarazione, inviatoIl: "2026-12-26T13:05:09Z", rimborsoEntro: "2027-01-09", assistenza: "aiuto@example.com", piede: "Piede" }).startsWith("Ciao,"));
});
