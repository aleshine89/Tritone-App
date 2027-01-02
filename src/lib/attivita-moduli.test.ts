// «Cosa vieni a fare?»: per ogni scelta i moduli sono quelli approvati da lui (1/1/2027), e i moduli cambiano con la scelta.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTIVITA, PARTECIPANTE, SENZA_BREVETTO, attivitaValida, leggiAttivita, moduliPer, moduliRichiesti, nomeAttivita, notaPerBanco, ricordaAttivita } from "./attivita-moduli.ts";
import { FORMS, campiMancanti, condizioneVera, fonteModulo, formByKey, spunteMaiViste } from "./forms.ts";

const SUBACQUEO = "registro-immersione";
const MEDICO = "questionario-medico";
const BREVETTO = "brevetto-esperienza";
const INFORMATIVA = "informativa-consenso";

/** Tutti i campi compilati per quell'attività, tranne quelli indicati. */
function compilato(chiave: string, attivita: string, senza: string[] = []): Record<string, string> {
  const form = formByKey(chiave)!;
  const dati: Record<string, string> = {};
  for (const field of form.fields) {
    if (!("key" in field) || senza.includes(field.key)) continue;
    if (field.key === "attivita") dati[field.key] = attivita;
    else if (field.type === "check") dati[field.key] = field.ritirato ? "" : "si";
    else if (field.type === "yesno") dati[field.key] = "no";
    else if (field.type === "tel") dati[field.key] = "3331234567";
    else if (field.type === "email") dati[field.key] = "prova@example.com";
    else if (field.type === "date") dati[field.key] = "2027-01-02";
    else if (field.type === "select") dati[field.key] = field.options.find((o) => o.value)?.value ?? "";
    else if (field.key === "codice_fiscale") dati[field.key] = "BNCLCU85D12A271X";
    else dati[field.key] = "Prova";
  }
  return dati;
}

test("le quattro scelte, nell'ordine dei tasti", () => {
  assert.deepEqual(
    ATTIVITA.map((voce) => [voce.id, voce.nome]),
    [
      ["immersione", "Immersione"],
      ["refresh", "Refresh"],
      ["prova", "Prova subacquea"],
      ["corso", "Corso"],
    ],
  );
  assert.equal(attivitaValida("prova"), "prova");
  assert.equal(attivitaValida("snorkeling"), null);
  assert.equal(attivitaValida(undefined), null);
  assert.equal(nomeAttivita("corso"), "Corso");
  assert.equal(nomeAttivita(""), "");
});

test("per ogni scelta i moduli sono quelli approvati", () => {
  assert.deepEqual(moduliPer("immersione"), { servono: [SUBACQUEO, MEDICO, BREVETTO, INFORMATIVA], seServe: [] });
  assert.deepEqual(moduliPer("refresh"), { servono: [MEDICO, BREVETTO, INFORMATIVA], seServe: [{ key: SUBACQUEO, quando: "Solo se il refresh è in mare" }] });
  assert.deepEqual(moduliPer("prova"), { servono: [PARTECIPANTE, MEDICO, INFORMATIVA], seServe: [] });
  assert.deepEqual(moduliPer("corso"), { servono: [PARTECIPANTE, MEDICO, INFORMATIVA], seServe: [{ key: BREVETTO, quando: "Solo se hai già un brevetto" }] });
});

test("ogni modulo dell'elenco esiste, lo compila un subacqueo e porta la domanda «Cosa vieni a fare?»", () => {
  for (const { id } of ATTIVITA) {
    const scelta = moduliPer(id);
    for (const key of [...scelta.servono, ...scelta.seServe.map((voce) => voce.key)]) {
      const form = formByKey(key);
      assert.ok(form, `${id}: ${key} non esiste`);
      assert.ok(form.audience.includes("subacqueo"), `${id}: ${key} non è per il subacqueo`);
      const campo = form.fields.find((field) => "key" in field && field.key === "attivita");
      assert.ok(campo && campo.type === "select", `${key}: manca «Cosa vieni a fare?»`);
      assert.ok(campo.options.some((option) => option.value === id), `${key}: non prevede ${id}`);
    }
  }
});

test("chi non ha scritto l'attività vale come un'immersione; il refresh in mare vuole anche la Scheda subacqueo", () => {
  assert.deepEqual(moduliRichiesti(undefined), [SUBACQUEO, MEDICO, BREVETTO, INFORMATIVA]);
  assert.deepEqual(moduliRichiesti(""), moduliRichiesti("immersione"));
  assert.deepEqual(moduliRichiesti("qualcosa"), moduliRichiesti("immersione"));
  assert.deepEqual(moduliRichiesti("refresh"), [MEDICO, BREVETTO, INFORMATIVA]);
  assert.deepEqual(moduliRichiesti("refresh", true), [SUBACQUEO, MEDICO, BREVETTO, INFORMATIVA]);
  assert.deepEqual(moduliRichiesti("prova", true), [PARTECIPANTE, MEDICO, INFORMATIVA]);
  assert.deepEqual(moduliRichiesti("corso", true), [PARTECIPANTE, MEDICO, INFORMATIVA]);
});

test("le condizioni: un valore, uno tra più valori, nessuno di quelli", () => {
  assert.equal(condizioneVera(undefined, {}), true);
  assert.equal(condizioneVera({ key: "a", equals: "x" }, { a: "x" }), true);
  assert.equal(condizioneVera({ key: "a", equals: "x" }, {}), false);
  assert.equal(condizioneVera({ key: "a", oneOf: ["x", "y"] }, { a: "y" }), true);
  assert.equal(condizioneVera({ key: "a", oneOf: ["x", "y"] }, {}), false);
  assert.equal(condizioneVera({ key: "a", noneOf: ["x", "y"] }, { a: "z" }), true);
  assert.equal(condizioneVera({ key: "a", noneOf: ["x", "y"] }, {}), true);
  assert.equal(condizioneVera({ key: "a", noneOf: ["x", "y"] }, { a: "x" }), false);
});

test("Scheda partecipante: solo prova o corso, senza documento né brevetto, con il contatto di emergenza", () => {
  const form = formByKey(PARTECIPANTE)!;
  assert.equal(form.title, "Scheda partecipante");
  assert.equal(form.group, "immersioni");
  const campo = form.fields.find((field) => "key" in field && field.key === "attivita");
  assert.ok(campo && campo.type === "select" && campo.required);
  assert.deepEqual(campo.options.map((option) => option.value).filter(Boolean), SENZA_BREVETTO);
  const chiavi = form.fields.flatMap((field) => ("key" in field ? [field.key] : []));
  for (const vietata of ["numero_documento", "tipo_documento", "didattica", "livello", "numero_brevetto"]) assert.ok(!chiavi.includes(vietata), `c'è ${vietata}`);
  for (const attesa of ["cognome", "nome", "data_nascita", "data_immersione", "ha_brevetto", "emergenza_nome", "emergenza_telefono", "letta_informativa", "firma"]) assert.ok(chiavi.includes(attesa), `manca ${attesa}`);
  assert.deepEqual(fonteModulo(PARTECIPANTE), { testo: "ISO 11121 · ISO 24801", legge: false });
  // compilata per una prova è completa, anche senza il nome del corso
  assert.deepEqual(campiMancanti(form, compilato(PARTECIPANTE, "prova", ["corso_nome"])), []);
  // senza la scelta, senza il contatto di emergenza o senza la firma non parte
  assert.ok(campiMancanti(form, compilato(PARTECIPANTE, "")).includes("Cosa vieni a fare?"));
  assert.ok(campiMancanti(form, compilato(PARTECIPANTE, "prova", ["emergenza_telefono"])).length === 1);
  assert.ok(campiMancanti(form, compilato(PARTECIPANTE, "corso", ["firma"])).includes("Firma"));
});

test("Informativa e consenso: per un'immersione la frase sul brevetto, per prova e corso quella sull'istruttore", () => {
  const form = formByKey(INFORMATIVA)!;
  const limiti = "Mi immergerò nei limiti del mio brevetto, mai da solo/a, e seguirò briefing e guida.";
  const istruttore = "Starò sempre con l'istruttore, mai da solo/a, e seguirò le sue indicazioni.";
  for (const attivita of ["immersione", "refresh", ""]) {
    assert.ok(campiMancanti(form, compilato(INFORMATIVA, attivita, ["rispetto_limiti"])).includes(limiti), `${attivita}: chiede il brevetto`);
    assert.deepEqual(campiMancanti(form, compilato(INFORMATIVA, attivita, ["con_istruttore"])), [], `${attivita}: non chiede l'istruttore`);
  }
  for (const attivita of SENZA_BREVETTO) {
    assert.ok(campiMancanti(form, compilato(INFORMATIVA, attivita, ["con_istruttore"])).includes(istruttore), `${attivita}: chiede l'istruttore`);
    assert.deepEqual(campiMancanti(form, compilato(INFORMATIVA, attivita, ["rispetto_limiti"])), [], `${attivita}: non chiede il brevetto`);
  }
  // le due note: se ne vede sempre una sola
  const note = form.fields.filter((field) => field.type === "note" && field.text.startsWith("L'immersione con autorespiratore"));
  assert.equal(note.length, 2);
  for (const attivita of ["", "immersione", "refresh", "prova", "corso"]) {
    assert.equal(note.filter((field) => field.type === "note" && condizioneVera(field.showWhen, { attivita })).length, 1, attivita);
  }
});

test("un'informativa firmata prima di questa domanda resta a posto e non le si chiede la spunta dell'istruttore", () => {
  const form = formByKey(INFORMATIVA)!;
  const vecchia = compilato(INFORMATIVA, "", ["attivita", "con_istruttore"]);
  assert.deepEqual(campiMancanti(form, vecchia), []);
  assert.equal(spunteMaiViste(form, vecchia).size, 0);
});

test("la domanda è in tutti i moduli del giorno con le quattro scelte, e non è obbligatoria", () => {
  for (const key of [SUBACQUEO, MEDICO, BREVETTO, INFORMATIVA]) {
    const campo = formByKey(key)!.fields.find((field) => "key" in field && field.key === "attivita");
    assert.ok(campo && campo.type === "select", key);
    assert.deepEqual(campo.options.map((option) => option.value).filter(Boolean), ATTIVITA.map((voce) => voce.id), key);
    assert.ok(!campo.required, `${key}: la domanda non blocca chi non risponde`);
  }
  // nessun altro modulo la porta
  const con = FORMS.filter((form) => form.fields.some((field) => "key" in field && field.key === "attivita")).map((form) => form.key).sort();
  assert.deepEqual(con, [BREVETTO, INFORMATIVA, MEDICO, SUBACQUEO, PARTECIPANTE].sort());
});

test("al banco del diving la scelta si ricorda a parte: quella personale non cambia", () => {
  const finta = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) };
  };
  const mondo = globalThis as unknown as { localStorage?: unknown; sessionStorage?: unknown };
  const prima = { l: mondo.localStorage, s: mondo.sessionStorage };
  mondo.localStorage = finta();
  mondo.sessionStorage = finta();
  try {
    assert.equal(leggiAttivita(), "immersione");
    assert.equal(leggiAttivita(true), "immersione");
    ricordaAttivita("corso");
    ricordaAttivita("prova", true);
    assert.equal(leggiAttivita(), "corso", "la scelta personale resta la sua");
    assert.equal(leggiAttivita(true), "prova", "quella del banco è del cliente");
    ricordaAttivita("refresh", true);
    assert.equal(leggiAttivita(), "corso");
    assert.equal(leggiAttivita(true), "refresh");
  } finally {
    mondo.localStorage = prima.l;
    mondo.sessionStorage = prima.s;
  }
});

test("al banco le note parlano del cliente: «Solo se ha già un brevetto»; le altre restano uguali", () => {
  const note = ATTIVITA.flatMap((voce) => moduliPer(voce.id).seServe.map((x) => x.quando));
  assert.ok(note.includes("Solo se hai già un brevetto"));
  assert.equal(notaPerBanco("Solo se hai già un brevetto"), "Solo se ha già un brevetto");
  assert.equal(notaPerBanco("Solo se il refresh è in mare"), "Solo se il refresh è in mare");
  // nessuna nota del banco dà ancora del tu
  for (const nota of note) assert.ok(!/\b(hai|sei|vieni|tuo|tua)\b/.test(notaPerBanco(nota)), nota);
});
