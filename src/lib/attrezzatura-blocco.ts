// Attrezzatura del diving in blocco (26/12/2026): in serie (stesse caratteristiche, tante matricole) o da un foglio
// Excel/CSV. Qui solo la lettura e la traduzione dei dati; il server controlla di nuovo ogni pezzo.

import { piega } from "./foglio.ts";
export { leggiFoglio } from "./foglio.ts";

export const CATEGORIE = [
  "Bombola",
  "Erogatore 1° stadio",
  "2° stadio",
  "Octopus",
  "Manometro / console",
  "GAV",
  "Muta",
  "Computer",
  "Unità ossigeno",
  "Cassetta pronto soccorso",
  "Altro",
] as const;
export const PROPRIETA = [
  { value: "ASD", label: "Del centro" },
  { value: "Noleggio", label: "Noleggio" },
  { value: "Personale staff", label: "Personale staff" },
] as const;
export const TIPI = ["Collaudo periodico", "Revisione", "Controllo visivo", "Messa in servizio", "Fuori servizio"] as const;
export const ESITI = ["Idoneo", "Da revisionare", "Fuori servizio"] as const;

export type Pezzo = Record<string, string>;

export function matricoleDa(testo: string): string[] {
  const viste = new Set<string>();
  const out: string[] = [];
  for (const parte of testo.split(/[\n,;\t]+/)) {
    const m = parte.trim().slice(0, 80);
    if (!m || viste.has(m.toLowerCase())) continue;
    viste.add(m.toLowerCase());
    out.push(m);
  }
  return out;
}

/* ---------- dalle righe ai pezzi ---------- */

const INTESTAZIONI: [string, string[]][] = [
  ["prossima_scadenza", ["prossima scadenza", "prossima revisione", "prossimo collaudo", "scadenza"]],
  ["data_intervento", ["data intervento", "ultima revisione", "data revisione", "ultimo collaudo", "data collaudo", "ultimo controllo", "revisione", "collaudo"]],
  ["data_acquisto", ["data acquisto", "messa in servizio", "data messa in servizio", "acquisto", "in servizio dal"]],
  ["tipo_intervento", ["tipo intervento", "intervento"]],
  ["categoria", ["categoria", "tipo attrezzatura", "tipologia", "attrezzatura", "articolo", "tipo"]],
  ["marca", ["marca", "produttore", "brand"]],
  ["modello", ["modello"]],
  ["matricola", ["matricola", "numero di serie", "numero serie", "n serie", "seriale", "serial", "sn", "s n", "codice"]],
  ["proprieta", ["proprieta", "proprietario"]],
  ["officina", ["officina", "tecnico", "centro assistenza"]],
  ["esito", ["esito", "stato"]],
  ["note", ["note", "annotazioni"]],
];

export function colonneDa(intestazione: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  const usate = new Set<number>();
  const testi = intestazione.map(piega);
  // prima le corrispondenze esatte, poi quelle che contengono la parola
  for (const modo of ["esatto", "contiene"] as const) {
    for (const [campo, nomi] of INTESTAZIONI) {
      if (campo in out) continue;
      const i = testi.findIndex((t, k) => !usate.has(k) && nomi.some((n) => (modo === "esatto" ? t === n : t.includes(n))));
      if (i >= 0) {
        out[campo] = i;
        usate.add(i);
      }
    }
  }
  return out;
}

export function dataDa(valore: string): string {
  const v = valore.trim();
  if (!v) return "";
  if (/^\d{4,5}(\.\d+)?$/.test(v)) {
    const n = Math.floor(Number(v));
    if (n > 20000 && n < 80000) return new Date(Date.UTC(1899, 11, 30) + n * 86_400_000).toISOString().slice(0, 10);
    if (n >= 1950 && n <= 2100) return `${n}-01-01`;
  }
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(v);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(v);
  if (m) {
    const anno = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${anno}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = /^(\d{1,2})[-/.](\d{4})$/.exec(v);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}-01`;
  return "invalida";
}

function categoriaDa(valore: string): string {
  const t = piega(valore);
  if (!t) return "";
  const esatta = CATEGORIE.find((c) => piega(c) === t);
  if (esatta) return esatta;
  if (t.includes("bombol") || t.includes("cilindr")) return "Bombola";
  if (t.includes("octopus") || t.includes("polpo")) return "Octopus";
  if (t.includes("2°") || t.includes("secondo") || t.includes("2 stadio")) return "2° stadio";
  if (t.includes("1°") || t.includes("primo") || t.includes("1 stadio") || t.includes("erogator")) return "Erogatore 1° stadio";
  if (t.includes("manometr") || t.includes("console")) return "Manometro / console";
  if (t.includes("gav") || t.includes("jacket") || t.includes("bcd")) return "GAV";
  if (t.includes("muta") || t.includes("stagna")) return "Muta";
  if (t.includes("computer")) return "Computer";
  if (t.includes("ossigen")) return "Unità ossigeno";
  if (t.includes("soccorso") || t.includes("medic")) return "Cassetta pronto soccorso";
  return "Altro";
}

function scegli<T extends string>(valore: string, opzioni: readonly T[], parole: [string, T][], base: T): T {
  const t = piega(valore);
  if (!t) return base;
  const esatta = opzioni.find((o) => piega(o) === t);
  if (esatta) return esatta;
  return parole.find(([p]) => t.includes(p))?.[1] ?? base;
}

export type Scarto = { riga: number; motivo: string };

/** Quello che si sceglie una volta per le righe che non ce l'hanno. Vuoto = non si inventa niente: la riga resta da sistemare. */
export type Comuni = { firma: string; scadenza: string; dataIntervento: string; tipo: string; esito: string; origine: string };

/**
 * Dal foglio ai pezzi del registro (secondo l'art. 11 L. 70/2026, gli stessi campi del modulo a mano).
 * Niente dati inventati: data, tipo ed esito dell'intervento e prossima scadenza vengono dal foglio
 * o da una scelta esplicita per le righe che non li hanno. Le righe incomplete restano fuori, con il motivo.
 */
export function pezziDaFoglio(righe: string[][], base: Comuni): { pezzi: Pezzo[]; scarti: Scarto[]; colonne: Record<string, number> } {
  const [intestazione = [], ...corpo] = righe;
  const colonne = colonneDa(intestazione);
  const pezzi: Pezzo[] = [];
  const scarti: Scarto[] = [];
  const viste = new Set<string>();
  corpo.forEach((riga, i) => {
    const numero = i + 2;
    const cella = (campo: string) => (colonne[campo] == null ? "" : String(riga[colonne[campo]] ?? "").trim());
    const categoriaOriginale = cella("categoria");
    const categoria = categoriaDa(categoriaOriginale);
    const marca = cella("marca").slice(0, 80);
    const matricola = cella("matricola").slice(0, 80);
    const mancano = [!categoria && "categoria", !marca && "marca", !matricola && "matricola"].filter(Boolean);
    if (mancano.length) {
      scarti.push({ riga: numero, motivo: `manca ${mancano.join(", ")}` });
      return;
    }
    const doppio = `${categoria}|${marca}|${matricola}`.toLowerCase();
    if (viste.has(doppio)) {
      scarti.push({ riga: numero, motivo: "pezzo ripetuto nel foglio" });
      return;
    }
    const acquisto = dataDa(cella("data_acquisto"));
    const intervento = dataDa(cella("data_intervento")) || base.dataIntervento;
    const scadenza = dataDa(cella("prossima_scadenza")) || base.scadenza;
    if ([acquisto, intervento, scadenza].includes("invalida")) {
      scarti.push({ riga: numero, motivo: "data che non capisco" });
      return;
    }
    const tipo = scegli<string>(cella("tipo_intervento"), TIPI, [["collaud", "Collaudo periodico"], ["revision", "Revisione"], ["visiv", "Controllo visivo"], ["fuori", "Fuori servizio"], ["servizio", "Messa in servizio"]], base.tipo);
    const esito = scegli<string>(cella("esito"), ESITI, [["idone", "Idoneo"], ["ok", "Idoneo"], ["revision", "Da revisionare"], ["fuori", "Fuori servizio"]], base.esito);
    const vuoti = [!intervento && "data intervento", !tipo && "tipo di intervento", !esito && "esito", !scadenza && "prossima scadenza"].filter(Boolean);
    if (vuoti.length) {
      scarti.push({ riga: numero, motivo: `manca ${vuoti.join(", ")}` });
      return;
    }
    viste.add(doppio);
    const nota = [cella("note"), categoria === "Altro" && categoriaOriginale ? `Categoria: ${categoriaOriginale}` : "", base.origine].filter(Boolean).join(" · ");
    pezzi.push({
      categoria,
      marca,
      modello: cella("modello").slice(0, 80),
      matricola,
      proprieta: scegli(cella("proprieta"), PROPRIETA.map((p) => p.value), [["noleggi", "Noleggio"], ["staff", "Personale staff"], ["personal", "Personale staff"]], "ASD"),
      data_acquisto: acquisto,
      data_intervento: intervento,
      tipo_intervento: tipo,
      officina: cella("officina").slice(0, 120),
      esito,
      prossima_scadenza: scadenza,
      note: nota.slice(0, 500),
      firma: base.firma,
    });
  });
  return { pezzi, scarti, colonne };
}
