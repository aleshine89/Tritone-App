// Le lingue in più (tedesco, francese, spagnolo): i tre dizionari devono restare interi e coerenti.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DE } from "./de.ts";
import { FR } from "./fr.ts";
import { ES } from "./es.ts";
import { EN_ERRORI } from "../en/errori.ts";
import { EN_MODULI } from "../en/moduli.ts";
import { EN_SCUOLA } from "../en/scuola.ts";
import { EN_SHELL } from "../en/shell.ts";
import { EN_SUB } from "../en/sub.ts";
import { EN_TESTI } from "../en/testi.ts";
import { EN_VARI } from "../en/vari.ts";
import { FORMS } from "../../forms.ts";

const EN: Record<string, string> = { ...EN_ERRORI, ...EN_SHELL, ...EN_SCUOLA, ...EN_SUB, ...EN_MODULI, ...EN_TESTI, ...EN_VARI };
const LINGUE: [string, Record<string, string>][] = [
  ["tedesco", DE],
  ["francese", FR],
  ["spagnolo", ES],
];
const segnaposto = (testo: string) => (testo.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(" ");

test("le tre lingue traducono le stesse frasi", () => {
  assert.ok(Object.keys(DE).length > 600, `poche frasi: ${Object.keys(DE).length}`);
  const senzaBox = (voci: Record<string, string>) => Object.keys(voci).filter((it) => !SENZA_INGLESE.test(it)).sort();
  for (const [nome, voci] of LINGUE) assert.deepEqual(senzaBox(voci), senzaBox(DE), `il ${nome} non ha le stesse frasi del tedesco`);
});

// I titoli «Box A…G» del questionario medico in inglese restano uguali (niente voce nel dizionario inglese): qui si possono tradurre.
const SENZA_INGLESE = /^Box [A-G]$/;

test("sotto ogni frase tradotta c'è l'inglese, e nessuna traduzione è vuota", () => {
  for (const [nome, voci] of LINGUE) {
    for (const [it, tradotta] of Object.entries(voci)) {
      assert.ok(EN[it] || SENZA_INGLESE.test(it), `${nome}: «${it}» non è più nel dizionario inglese (la frase italiana è cambiata?)`);
      assert.ok(tradotta.trim(), `${nome}: traduzione vuota per «${it}»`);
    }
  }
});

test("i segnaposto tra graffe sono quelli della frase italiana", () => {
  for (const [nome, voci] of LINGUE) {
    for (const [it, tradotta] of Object.entries(voci)) {
      assert.equal(segnaposto(tradotta), segnaposto(it), `${nome}: segnaposto diversi in «${it}»`);
    }
  }
});

test("i moduli che compila un subacqueo sono tradotti per intero", () => {
  const testi = new Set<string>();
  const metti = (valore: unknown) => {
    if (typeof valore === "string" && EN[valore]) testi.add(valore);
  };
  for (const form of FORMS) {
    if (!form.audience.includes("subacqueo")) continue;
    for (const valore of [form.title, form.kicker, form.summary, form.legal]) metti(valore);
    for (const campo of form.fields as Record<string, unknown>[]) {
      for (const chiave of ["title", "hint", "text", "label", "placeholder"]) metti(campo[chiave]);
      for (const scelta of (campo.options as { label: string; group?: string }[] | undefined) ?? []) {
        metti(scelta.label);
        metti(scelta.group);
      }
    }
  }
  assert.ok(testi.size > 200, `pochi testi nei moduli: ${testi.size}`);
  for (const [nome, voci] of LINGUE) {
    const mancanti = [...testi].filter((testo) => !voci[testo]);
    assert.deepEqual(mancanti, [], `${nome}: nei moduli mancano ${mancanti.length} traduzioni`);
  }
});
