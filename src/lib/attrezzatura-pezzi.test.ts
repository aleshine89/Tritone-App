import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIE, REPARTI, categoriaScritta, chiavePezzo, nomeNelReparto, nomePezzo, repartoDi } from "./attrezzatura-pezzi.ts";

test("ogni categoria sta in un reparto, uno solo; nessun reparto nomina categorie che non ci sono", () => {
  for (const categoria of CATEGORIE) {
    assert.equal(REPARTI.filter((reparto) => reparto.categorie.includes(categoria)).length, 1, categoria);
  }
  for (const reparto of REPARTI) {
    for (const categoria of reparto.categorie) assert.ok((CATEGORIE as readonly string[]).includes(categoria), categoria);
  }
  assert.equal(new Set(REPARTI.map((reparto) => reparto.id)).size, REPARTI.length);
});

test("i cinque reparti di sempre, nel suo ordine; gli altri solo se hanno pezzi", () => {
  assert.deepEqual(REPARTI.filter((reparto) => reparto.sempre).map((reparto) => reparto.nome), ["Bombole", "GAV", "Erogatori", "Pinne", "Mute"]);
  assert.deepEqual(REPARTI.filter((reparto) => !reparto.sempre).map((reparto) => reparto.nome), ["Computer", "Ossigeno e primo soccorso", "Altro"]);
});

test("un erogatore completo sta tutto in «Erogatori»", () => {
  for (const categoria of ["Erogatore 1° stadio", "2° stadio", "Octopus", "Manometro / console"]) assert.equal(repartoDi(categoria).id, "erogatori", categoria);
});

test("le pinne hanno il loro reparto; quello che non conosco sta in «Altro»", () => {
  assert.equal(repartoDi("Pinne").id, "pinne");
  assert.equal(repartoDi(" pinne ").id, "pinne");
  assert.equal(repartoDi("Bombola").id, "bombole");
  assert.equal(repartoDi("Muta").id, "mute");
  assert.equal(repartoDi("Unità ossigeno").id, "soccorso");
  assert.equal(repartoDi("Cassetta pronto soccorso").id, "soccorso");
  assert.equal(repartoDi("Altro").id, "altro");
  assert.equal(repartoDi("Maschere").id, "altro");
  assert.equal(repartoDi("").id, "altro");
});

test("le categorie scritte a mano nei registri di prima trovano il loro reparto dalla parola", () => {
  assert.equal(repartoDi("Erogatore").id, "erogatori");
  assert.equal(repartoDi("Bombola 12 l").id, "bombole");
  assert.equal(repartoDi("Jacket").id, "gav");
  assert.equal(repartoDi("Muta stagna").id, "mute");
  assert.equal(repartoDi("Kit ossigeno").id, "soccorso");
  // una parola che somiglia non basta
  assert.equal(repartoDi("Pinnacle").id, "altro");
  assert.equal(repartoDi("Commutatore").id, "altro");
});

test("la categoria scritta nel foglio si ritrova nelle note", () => {
  assert.equal(categoriaScritta("Categoria: Maschere · Caricato da prova.xlsx il 02/01/2027"), "Maschere");
  assert.equal(categoriaScritta("taglia M · Categoria: Calzari"), "Calzari");
  assert.equal(categoriaScritta("Categoria: Piombi da 2 kg"), "Piombi da 2 kg");
  assert.equal(categoriaScritta("Caricato da prova.xlsx"), "");
  assert.equal(categoriaScritta(""), "");
});

test("il nome dentro il reparto: la categoria non si ripete dove è una sola", () => {
  assert.equal(nomeNelReparto({ categoria: "Bombola", marca: "Faber", modello: "12 L" }), "Faber 12 L");
  assert.equal(nomeNelReparto({ categoria: "Pinne", marca: "Mares", modello: "" }), "Mares");
  // senza marca resta la categoria: una riga vuota non dice niente
  assert.equal(nomeNelReparto({ categoria: "GAV", marca: "", modello: "" }), "GAV");
  // negli erogatori serve sapere quale pezzo è
  assert.equal(nomeNelReparto({ categoria: "Octopus", marca: "Scubapro", modello: "R195" }), "Octopus · Scubapro R195");
  assert.equal(nomeNelReparto({ categoria: "Unità ossigeno", marca: "DAN", modello: "" }), "Unità ossigeno · DAN");
  // in «Altro» si dice che cos'è, se il foglio lo diceva
  assert.equal(nomeNelReparto({ categoria: "Altro", marca: "Cressi", modello: "Big Eyes", note: "Categoria: Maschere · Caricato da prova.xlsx" }), "Maschere · Cressi Big Eyes");
  assert.equal(nomeNelReparto({ categoria: "Altro", marca: "Cressi", modello: "" }), "Cressi");
  assert.equal(nomeNelReparto({ categoria: "Altro", marca: "", modello: "" }), "Attrezzatura");
  // il nome intero (stampa, «Sei in regola?») non cambia
  assert.equal(nomePezzo({ categoria: "Bombola", marca: "Faber", modello: "12 L" }), "Bombola · Faber 12 L");
});

test("stesso pezzo = stessa categoria e stessa matricola: la pinna P1 non è la bombola P1", () => {
  assert.equal(chiavePezzo({ id: 1, categoria: "Pinne", matricola: "P 1" }), chiavePezzo({ id: 2, categoria: "pinne", matricola: "p-1" }));
  assert.notEqual(chiavePezzo({ id: 1, categoria: "Pinne", matricola: "P1" }), chiavePezzo({ id: 2, categoria: "Bombola", matricola: "P1" }));
});
