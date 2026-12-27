import { piuGiorni } from "./abbonamento.ts";
import { euro } from "./prezzi.ts";

/**
 * Recesso online (26/12/2026): art. 54-bis del Codice del consumo e art. 17 dei Termini.
 * Qui ci sono solo le regole e i testi, senza database: i giorni sono giorni di calendario
 * in ora italiana, scritti AAAA-MM-GG.
 */
export const GIORNI_RECESSO = 14;
/** Il rimborso va fatto entro 14 giorni da quando arriva la dichiarazione. */
export const GIORNI_RIMBORSO = 14;

const GIORNO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Feste nazionali a data fissa (mese-giorno). Il 4 ottobre è festa nazionale dal 2026 (legge 151/2025). */
const FESTE_FISSE = new Set(["01-01", "01-06", "04-25", "05-01", "06-02", "08-15", "10-04", "11-01", "12-08", "12-25", "12-26"]);

/** Il giorno di Pasqua di un anno (calendario gregoriano), per trovare il lunedì dell'Angelo. */
function pasqua(anno: number): string {
  const a = anno % 19;
  const b = Math.floor(anno / 100);
  const c = anno % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mese = Math.floor((h + l - 7 * m + 114) / 31);
  const giorno = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anno}-${String(mese).padStart(2, "0")}-${String(giorno).padStart(2, "0")}`;
}

/** Sabato, domenica o festa nazionale italiana. */
export function nonLavorativo(iso: string): boolean {
  const match = GIORNO.exec(iso);
  if (!match) return false;
  const settimana = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
  if (settimana === 0 || settimana === 6) return true;
  if (FESTE_FISSE.has(`${match[2]}-${match[3]}`)) return true;
  return iso === piuGiorni(pasqua(Number(match[1])), 1);
}

/**
 * Ultimo giorno utile per recedere, compreso fino a mezzanotte.
 * Il giorno dell'acquisto non conta: i 14 giorni partono dal giorno dopo.
 * Se il quattordicesimo cade di sabato, di domenica o in un giorno di festa, vale anche il primo giorno
 * lavorativo che viene dopo (regolamento CEE 1182/71, art. 3, richiamato dal considerando 41 della direttiva 2011/83/UE).
 */
export function ultimoGiornoRecesso(giornoAcquisto: string): string {
  if (!GIORNO.test(giornoAcquisto)) return "";
  let giorno = piuGiorni(giornoAcquisto, GIORNI_RECESSO);
  while (giorno && nonLavorativo(giorno)) giorno = piuGiorni(giorno, 1);
  return giorno;
}

/** Oggi si può ancora recedere da un ordine comprato quel giorno? */
export function recessoAperto(giornoAcquisto: string, oggi: string): boolean {
  const fino = ultimoGiornoRecesso(giornoAcquisto);
  return Boolean(fino) && GIORNO.test(oggi) && oggi <= fino;
}

/** Entro quando va fatto il rimborso, dal giorno in cui è arrivata la dichiarazione. */
export function rimborsoEntro(giornoRecesso: string): string {
  return GIORNO.test(giornoRecesso) ? piuGiorni(giornoRecesso, GIORNI_RIMBORSO) : "";
}

/**
 * Rimborso dopo un recesso: si toglie l'anno che quell'ordine aveva aggiunto al Pro (il contrario di estendiAnno in prezzi.ts).
 * Se sotto c'era un Pro ancora valido (era un rinnovo), il Pro resta fino alla scadenza di prima.
 * Altrimenti il Pro si spegne: si torna alla prova gratuita se non è finita, o al piano gratuito.
 */
export function proDopoRimborso(oggi: string, proFino: string, provaFino: string): { piano: "pro" | "trial" | "free"; proFino: string | null } {
  const match = GIORNO.exec(proFino);
  const prima = match ? new Date(Date.UTC(Number(match[1]) - 1, Number(match[2]) - 1, Number(match[3]))).toISOString().slice(0, 10) : "";
  if (prima && prima > oggi) return { piano: "pro", proFino: prima };
  return { piano: GIORNO.test(provaFino) && provaFino >= oggi ? "trial" : "free", proFino: null };
}

export function giornoItaliano(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

const ORA_ROMA = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data e ora italiane di un istante, come si scrivono nella ricevuta: «26/12/2026 alle 14:05». */
export function quandoRoma(istante: string | Date): string {
  const data = typeof istante === "string" ? new Date(istante) : istante;
  if (Number.isNaN(data.getTime())) return "";
  const parti: Record<string, string> = {};
  for (const parte of ORA_ROMA.formatToParts(data)) parti[parte.type] = parte.value;
  return `${parti.day}/${parti.month}/${parti.year} alle ${parti.hour}:${parti.minute}`;
}

export function emailValida(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export type DatiRecesso = {
  nome: string;
  email: string;
  ordine: number;
  cosa: string;
  giornoAcquisto: string;
  importoCent: number;
};

/** Il contenuto della dichiarazione: quello che il consumatore manda con «Conferma recesso» e che torna nella ricevuta. */
export function testoDichiarazione(dati: DatiRecesso): string {
  return [
    "Recedo dal contratto indicato qui sotto.",
    `Nome e cognome: ${dati.nome}`,
    `Contratto: ordine n. ${dati.ordine} del ${giornoItaliano(dati.giornoAcquisto)}, ${dati.cosa}, ${euro(dati.importoCent)}`,
    `Mail per la conferma: ${dati.email}`,
  ].join("\n");
}

/** La mail di ricevimento (art. 54-bis, comma 6): contenuto della dichiarazione, data e ora di trasmissione. */
export function mailRicevuta(input: { saluto: string; dichiarazione: string; inviatoIl: string; rimborsoEntro: string; assistenza: string; piede: string }): string {
  return [
    `Ciao${input.saluto ? ` ${input.saluto}` : ""},`,
    "",
    "abbiamo ricevuto la tua dichiarazione di recesso. Questa mail è la conferma di ricevimento: conservala.",
    "",
    `Trasmessa il ${quandoRoma(input.inviatoIl)} (ora italiana).`,
    "",
    "Contenuto della dichiarazione:",
    input.dichiarazione,
    "",
    `Ti rimborsiamo entro il ${giornoItaliano(input.rimborsoEntro)}, con lo stesso mezzo di pagamento. Se avevi chiesto di far partire subito il Pro, può restare da pagare solo la parte già usata, nei casi previsti dalla legge.`,
    "",
    `Per qualsiasi domanda scrivi a ${input.assistenza}.`,
    "",
    input.piede,
  ].join("\n");
}
