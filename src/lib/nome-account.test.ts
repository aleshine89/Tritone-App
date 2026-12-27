// Il nome dell'account al primo avvio (27/12/2026, nome-account.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { nomeDaAccount } from "./nome-account.ts";

test("nome e cognome di Google si dividono alla prima parola", () => {
  assert.deepEqual(nomeDaAccount("Marco Rossi"), { nome: "Marco", cognome: "Rossi" });
  assert.deepEqual(nomeDaAccount("  Giulia   De Luca "), { nome: "Giulia", cognome: "De Luca" });
});

test("una mail, un nome con numeri o una parola sola non si usano", () => {
  const vuoto = { nome: "", cognome: "" };
  assert.deepEqual(nomeDaAccount("marco.rossi@example.com"), vuoto);
  assert.deepEqual(nomeDaAccount("sub 1989"), vuoto);
  assert.deepEqual(nomeDaAccount("Marco"), vuoto);
  assert.deepEqual(nomeDaAccount(""), vuoto);
  assert.deepEqual(nomeDaAccount(null), vuoto);
  assert.deepEqual(nomeDaAccount(undefined), vuoto);
});
