import assert from "node:assert/strict";
import { test } from "node:test";
import { giudica, luceDiTutto, type PersonaStaff } from "./in-regola.ts";

const OGGI = "2027-01-01";
const persona = (nome: string, extra: Partial<PersonaStaff> = {}): PersonaStaff => ({
  nome,
  brevetti: [null],
  medico: ["2027-09-30"],
  polizza: ["2027-12-31"],
  scheda: { inviataIl: "2026-06-10", scadenzaSoccorso: "2028-05-01", infortuniDelCentro: true, infortuniScadenza: "" },
  ...extra,
});
const area = (esito: ReturnType<typeof giudica>, chiave: string) => esito.aree.find((voce) => voce.chiave === chiave)!;

test("tutto a posto: cinque luci verdi", () => {
  const esito = giudica(OGGI, {
    registri: [],
    staff: [persona("Anna Verdi")],
    attrezzi: [{ nome: "Bombola 15 l", esito: "Idoneo", tipo: "Collaudo", scadenza: "2028-03-01" }],
  });
  assert.deepEqual(esito.aree.map((voce) => voce.luce), ["verde", "verde", "verde", "verde", "verde"]);
  assert.equal(luceDiTutto(esito.aree), "verde");
});

test("niente staff e niente attrezzatura: luce spenta, non verde", () => {
  const esito = giudica(OGGI, { registri: [], staff: [], attrezzi: [] });
  assert.equal(area(esito, "registri").luce, "verde");
  assert.deepEqual(["staff", "polizze", "soccorso", "attrezzatura"].map((chiave) => area(esito, chiave).luce), ["vuoto", "vuoto", "vuoto", "vuoto"]);
  assert.equal(luceDiTutto(esito.aree), "verde");
});

test("registri: conta solo le uscite di giorni passati", () => {
  const esito = giudica(OGGI, {
    registri: [
      { data: "2026-12-28", dove: "Secca del Trave" },
      { data: OGGI, dove: "Scoglio del Trave" },
    ],
    staff: [],
    attrezzi: [],
  });
  assert.deepEqual(area(esito, "registri").righe, [{ luce: "rosso", motivo: "registro-aperto", chi: "Secca del Trave", data: "2026-12-28" }]);
  assert.equal(luceDiTutto(esito.aree), "rosso");
});

test("documenti: manca = giallo, scaduto = rosso, scade entro 30 giorni = giallo", () => {
  const esito = giudica(OGGI, {
    registri: [],
    staff: [
      persona("Manca Tutto", { brevetti: [], medico: [], polizza: [], scheda: null }),
      persona("Scaduto Medico", { medico: ["2026-11-30"] }),
      persona("Scade Presto", { medico: ["2027-01-20"], polizza: ["2027-01-31"] }),
    ],
    attrezzi: [],
  });
  const staff = area(esito, "staff");
  assert.equal(staff.luce, "rosso");
  assert.deepEqual(
    staff.righe.map((riga) => `${riga.luce} ${riga.motivo} ${riga.chi} ${riga.data}`),
    ["rosso medico-scaduto Scaduto Medico 2026-11-30", "giallo medico-scade Scade Presto 2027-01-20", "giallo brevetto-assente Manca Tutto ", "giallo medico-assente Manca Tutto "],
  );
  const polizze = area(esito, "polizze");
  assert.equal(polizze.luce, "giallo");
  assert.deepEqual(polizze.righe.map((riga) => `${riga.motivo} ${riga.chi}`), ["polizza-scade Scade Presto", "polizza-assente Manca Tutto"]);
  assert.deepEqual(area(esito, "soccorso").righe.map((riga) => `${riga.motivo} ${riga.chi}`), ["scheda-assente Manca Tutto"]);
});

test("documenti: basta un documento buono, e uno senza scadenza vale sempre", () => {
  const esito = giudica(OGGI, {
    registri: [],
    staff: [persona("Due Certificati", { medico: ["2025-05-01", "2027-08-01"], polizza: ["2024-01-01", null] })],
    attrezzi: [],
  });
  assert.equal(area(esito, "staff").luce, "verde");
  assert.equal(area(esito, "polizze").luce, "verde");
});

test("polizza infortuni: conta solo per chi non è coperto dal centro", () => {
  const scheda = { inviataIl: "2026-06-10", scadenzaSoccorso: "2028-05-01" };
  const esito = giudica(OGGI, {
    registri: [],
    staff: [
      persona("Coperto Dal Centro", { scheda: { ...scheda, infortuniDelCentro: true, infortuniScadenza: "2020-01-01" } }),
      persona("Sua Scaduta", { scheda: { ...scheda, infortuniDelCentro: false, infortuniScadenza: "2026-12-01" } }),
      persona("Sua Che Scade", { scheda: { ...scheda, infortuniDelCentro: false, infortuniScadenza: "2027-01-15" } }),
      persona("Sua Senza Data", { scheda: { ...scheda, infortuniDelCentro: false, infortuniScadenza: "" } }),
    ],
    attrezzi: [],
  });
  assert.deepEqual(
    area(esito, "polizze").righe.map((riga) => `${riga.luce} ${riga.motivo} ${riga.chi}`),
    ["rosso infortuni-scaduta Sua Scaduta", "giallo infortuni-scade Sua Che Scade"],
  );
});

test("primo soccorso: abilitazione scaduta = rosso, scheda più vecchia di un anno = giallo", () => {
  const esito = giudica(OGGI, {
    registri: [],
    staff: [
      persona("Abilitazione Scaduta", { scheda: { inviataIl: "2026-06-10", scadenzaSoccorso: "2026-10-01", infortuniDelCentro: true, infortuniScadenza: "" } }),
      persona("Scheda Vecchia", { scheda: { inviataIl: "2025-12-31", scadenzaSoccorso: "", infortuniDelCentro: true, infortuniScadenza: "" } }),
      persona("Scheda Di Un Anno Fa", { scheda: { inviataIl: "2026-01-01", scadenzaSoccorso: "", infortuniDelCentro: true, infortuniScadenza: "" } }),
    ],
    attrezzi: [],
  });
  assert.deepEqual(
    area(esito, "soccorso").righe.map((riga) => `${riga.luce} ${riga.motivo} ${riga.chi} ${riga.data}`),
    ["rosso soccorso-scaduto Abilitazione Scaduta 2026-10-01", "giallo scheda-vecchia Scheda Vecchia 2026-12-31"],
  );
});

test("attrezzatura: stesse regole del registro, i pezzi fuori servizio non contano", () => {
  const esito = giudica(OGGI, {
    registri: [],
    staff: [],
    attrezzi: [
      { nome: "Bombola 12 l", esito: "Idoneo", tipo: "Collaudo", scadenza: "2026-12-15" },
      { nome: "Erogatore", esito: "Da revisionare", tipo: "Controllo", scadenza: "2027-06-01" },
      { nome: "GAV", esito: "Idoneo", tipo: "Controllo", scadenza: "2027-01-25" },
      { nome: "Unità ossigeno", esito: "Idoneo", tipo: "Controllo", scadenza: "" },
      { nome: "Bombola vecchia", esito: "Fuori servizio", tipo: "Controllo", scadenza: "2020-01-01" },
    ],
  });
  const attrezzi = area(esito, "attrezzatura");
  assert.equal(attrezzi.guardati, 4);
  assert.equal(attrezzi.luce, "rosso");
  assert.deepEqual(
    attrezzi.righe.map((riga) => `${riga.luce} ${riga.motivo} ${riga.chi}`),
    ["rosso attrezzo-scaduto Bombola 12 l", "giallo attrezzo-revisione Erogatore", "giallo attrezzo-scade GAV"],
  );
});

test("la luce di tutto è la peggiore: giallo se non c'è rosso", () => {
  const esito = giudica(OGGI, { registri: [], staff: [persona("Scade Presto", { medico: ["2027-01-10"] })], attrezzi: [] });
  assert.equal(luceDiTutto(esito.aree), "giallo");
});
