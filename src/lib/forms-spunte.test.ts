import assert from "node:assert/strict";
import { test } from "node:test";
import { FORMS, campiMancanti, campoInBusta, formByKey, spunteMaiViste } from "./forms.ts";

const LETTA = "Ho letto l'informativa sui dati personali del diving a cui invio questo modulo.";

/** Tutti i campi obbligatori compilati, tranne le spunte indicate. */
function compilato(chiave: string, senza: string[] = []): Record<string, string> {
  const form = formByKey(chiave)!;
  const dati: Record<string, string> = {};
  for (const field of form.fields) {
    if (!("key" in field) || senza.includes(field.key)) continue;
    if (field.type === "check") dati[field.key] = field.ritirato ? "" : "si";
    else if (field.type === "yesno") dati[field.key] = "no";
    else if (field.type === "tel") dati[field.key] = "3331234567";
    else if (field.type === "email") dati[field.key] = "prova@example.com";
    else if (field.type === "date") dati[field.key] = "2026-12-27";
    else if (field.type === "select") dati[field.key] = field.options.find((o) => o.value)?.value ?? "";
    else if (field.key === "codice_fiscale") dati[field.key] = "BNCLCU85D12A271X";
    else dati[field.key] = "Prova";
  }
  return dati;
}

test("spunte: le tre «Acconsento» obbligatorie sono ritirate e sostituite da «Ho letto l'informativa»", () => {
  for (const [chiave, vecchia] of [
    ["scheda-socio", "consenso_privacy"],
    ["registro-immersione", "consenso_privacy"],
    ["informativa-consenso", "consenso_dati"],
  ] as const) {
    const form = formByKey(chiave)!;
    const ritirata = form.fields.find((f) => "key" in f && f.key === vecchia);
    assert.ok(ritirata && ritirata.type === "check" && ritirata.ritirato && !ritirata.required, `${chiave}: ${vecchia} ritirata`);
    assert.match(ritirata.label, /^Acconsento/);
    const nuova = form.fields.find((f) => "key" in f && f.key === "letta_informativa");
    assert.ok(nuova && nuova.type === "check" && nuova.required && nuova.informativa, `${chiave}: letta_informativa`);
  }
});

test("spunte: nessuna spunta obbligatoria comincia più con «Acconsento», tranne il consenso ai dati sulla salute", () => {
  const obbligatorie = FORMS.flatMap((form) => form.fields.filter((f) => f.type === "check" && f.required && /^Acconsento/.test(f.label)).map((f) => ("key" in f ? f.key : "")));
  assert.deepEqual(obbligatorie, ["consenso_salute"]);
});

test("spunte: un modulo nuovo non parte senza la spunta nuova", () => {
  assert.ok(campiMancanti(formByKey("informativa-consenso")!, compilato("informativa-consenso", ["letta_informativa"])).includes(LETTA));
  assert.ok(!campiMancanti(formByKey("informativa-consenso")!, compilato("informativa-consenso")).includes(LETTA));
  const medico = campiMancanti(formByKey("questionario-medico")!, compilato("questionario-medico", ["consenso_salute"]));
  assert.ok(medico.some((voce) => voce.startsWith("Acconsento che il diving")));
});

test("spunte: a un modulo firmato prima non si chiede la spunta arrivata dopo", () => {
  const form = formByKey("informativa-consenso")!;
  const vecchio = { ...compilato("informativa-consenso", ["letta_informativa"]), consenso_dati: "si" };
  const esenti = spunteMaiViste(form, vecchio);
  assert.deepEqual([...esenti], ["letta_informativa"]);
  assert.deepEqual(campiMancanti(form, { ...vecchio, note: "corretta dallo staff" }, undefined, esenti), []);
  // un modulo che la spunta ce l'ha non è esente da niente
  assert.equal(spunteMaiViste(form, compilato("informativa-consenso")).size, 0);
});

test("nella busta chiusa di una scheda stanno i campi chiusi e la firma, non la data di nascita", () => {
  for (const modulo of ["registro-immersione", "scheda-cliente", "scheda-socio", "scheda-istruttore"]) {
    assert.equal(campoInBusta(modulo, "codice_fiscale"), true, modulo);
    assert.equal(campoInBusta(modulo, "firma"), true, modulo);
    assert.equal(campoInBusta(modulo, "data_nascita"), false, modulo);
    assert.equal(campoInBusta(modulo, "nome"), false, modulo);
  }
});

test("nella busta del questionario medico stanno tutti i dati sanitari, data di nascita compresa", () => {
  for (const chiave of ["q1", "qa3", "med_esito", "firma", "data_nascita", "dichiarazione_veritiera", "foto_certificato"]) {
    assert.equal(campoInBusta("questionario-medico", chiave), true, chiave);
  }
  assert.equal(campoInBusta("questionario-medico", "nome"), false);
  assert.equal(campoInBusta("questionario-medico", "consenso_salute"), false);
});
