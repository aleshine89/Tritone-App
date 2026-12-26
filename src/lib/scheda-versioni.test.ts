import assert from "node:assert/strict";
import { test } from "node:test";
import { formByKey } from "./forms.ts";
import { testoDaImprontare, testoDelModulo, versioneDaIndirizzo } from "./scheda-versioni.ts";

test("l'impronta del contenuto non dipende dall'ordine in cui arrivano i campi", () => {
  const uno = testoDaImprontare({ nome: "Giulia", cognome: "Moretti", firma: "data:image/png;base64,AAA" });
  const due = testoDaImprontare({ firma: "data:image/png;base64,AAA", cognome: "Moretti", nome: "Giulia" });
  assert.equal(uno, due);
  assert.equal(uno, '"cognome":"Moretti"\n"firma":"data:image/png;base64,AAA"\n"nome":"Giulia"');
});

test("basta un carattere diverso, o un campo in più, per cambiare il testo da improntare", () => {
  const base = testoDaImprontare({ nome: "Giulia", profondita: "18" });
  assert.notEqual(base, testoDaImprontare({ nome: "Giulia", profondita: "18,5" }));
  assert.notEqual(base, testoDaImprontare({ nome: "Giulia", profondita: "18", note: "" }));
});

test("virgolette e a capo dentro un valore non confondono due campi", () => {
  const furbo = testoDaImprontare({ a: 'x"\n"b":"y' });
  const onesto = testoDaImprontare({ a: "x", b: "y" });
  assert.notEqual(furbo, onesto);
});

test("il testo del modulo comprende titolo, domande, scelte e spunte, anche quelle ritirate", () => {
  const scheda = formByKey("registro-immersione");
  assert.ok(scheda);
  const testo = testoDelModulo(scheda);
  assert.ok(testo.startsWith("registro-immersione\n"));
  for (const campo of scheda.fields) {
    if (campo.type === "check") assert.ok(testo.includes(campo.label), campo.key);
  }
  assert.ok(testo.includes("\tritirato"));
  const altro = formByKey("questionario-medico");
  assert.ok(altro);
  assert.notEqual(testo, testoDelModulo(altro));
});

test("dall'indirizzo si legge quale versione aprire", () => {
  assert.deepEqual(versioneDaIndirizzo("versione-2"), { numero: 2, lettura: false });
  assert.deepEqual(versioneDaIndirizzo("#versione-12-lettura"), { numero: 12, lettura: true });
  assert.equal(versioneDaIndirizzo("lettura"), null);
  assert.equal(versioneDaIndirizzo("versione-0"), null);
  assert.equal(versioneDaIndirizzo("versione-2x"), null);
  assert.equal(versioneDaIndirizzo(""), null);
});
