import { test } from "node:test";
import assert from "node:assert/strict";
import { colonneSoci, numeroWhatsapp, personeDaFoglio } from "./soci-trasloco.ts";

test("numero per WhatsApp", () => {
  assert.equal(numeroWhatsapp("333 123 4567"), "393331234567");
  assert.equal(numeroWhatsapp("+39 333.123.4567"), "393331234567");
  assert.equal(numeroWhatsapp("0039 3331234567"), "393331234567");
  assert.equal(numeroWhatsapp("+41 79 123 45 67"), "41791234567");
  assert.equal(numeroWhatsapp("071 123"), "");
});

test("intestazioni: nome, cognome, cellulare, mail", () => {
  assert.deepEqual(colonneSoci(["Cognome", "Nome", "Cellulare", "E-mail", "Tessera"]), { cognome: 0, nome: 1, telefono: 2, email: 3 });
  assert.deepEqual(colonneSoci(["Nominativo", "Tel."]), { completo: 0, telefono: 1 });
});

test("dal foglio alle persone, con gli scarti", () => {
  const { persone, scarti } = personeDaFoglio([
    ["Cognome", "Nome", "Cellulare", "Email"],
    ["ROSSI", "MARIO", "333 1234567", ""],
    ["Bianchi", "Anna", "", "anna@esempio.it"],
    ["Verdi", "Luca", "", ""],
    ["", "", "3331112222", ""],
    ["Neri", "Sara", "12", "sara@"],
    ["Rossi", "Mario", "3331234567", ""],
  ]);
  assert.deepEqual(persone[0], { nome: "Mario", cognome: "Rossi", email: "", telefono: "333 1234567" });
  assert.equal(persone[1].email, "anna@esempio.it");
  assert.equal(persone.length, 2);
  assert.deepEqual(scarti.map((s) => [s.riga, s.motivo]), [
    [4, "manca cellulare o mail"],
    [5, "manca il nome"],
    [6, "cellulare o mail non validi"],
    [7, "persona ripetuta nel foglio"],
  ]);
});

