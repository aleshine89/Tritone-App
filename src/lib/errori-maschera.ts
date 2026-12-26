/**
 * Toglie i dati delle persone da un messaggio d'errore prima di mandarlo fuori dall'app (avviso su Telegram, 26/12/2026).
 * Un errore tecnico può portarsi dietro quello che l'utente ha scritto: qui diventa «…».
 * Il testo intero resta solo nella tabella errori_server.
 */
const MASCHERA = "…";

/** Tra virgolette: resta il segno, sparisce il contenuto. Se la frase è tagliata prima della chiusura, si copre fino in fondo. */
const VIRGOLETTE: [RegExp, string, string][] = [
  [/"[^"]*(?:"|$)/g, '"', '"'],
  [/«[^»]*(?:»|$)/g, "«", "»"],
  [/“[^”]*(?:”|$)/g, "“", "”"],
  [/`[^`]*(?:`|$)/g, "`", "`"],
  // l'apostrofo dentro una parola («l'errore», «can't», «Dell'Orto») non apre e non chiude
  [/(?<![\p{L}\p{N}])'(?:[^']|'(?=[\p{L}\p{N}]))*(?:'|$)/gu, "'", "'"],
];

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
/** Codice fiscale italiano, anche con le lettere al posto delle cifre (omocodia). */
const CODICE_FISCALE = /(?<![\p{L}\p{N}])[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPR-T][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z](?![\p{L}\p{N}])/giu;
/** Sei o più cifre, anche staccate da spazi, punti, trattini, barre o parentesi: telefoni, date, partite IVA, numeri di documento. */
const CIFRE = /\+?\d(?:[\s.\-/()]{0,2}\d){5,}/g;
/** Il valore che Postgres scrive nei dettagli: Key (email)=(valore). */
const VALORE_CHIAVE = /=\s*\([^)]*(?:\)|$)/g;

export function mascheraDati(testo: string): string {
  let pulito = testo;
  for (const [segno, apre, chiude] of VIRGOLETTE) {
    pulito = pulito.replace(segno, (trovato) => `${apre}${MASCHERA}${trovato.length > 1 && trovato.endsWith(chiude) ? chiude : ""}`);
  }
  return pulito
    .replace(VALORE_CHIAVE, `=(${MASCHERA})`)
    .replace(EMAIL, MASCHERA)
    .replace(CODICE_FISCALE, MASCHERA)
    .replace(CIFRE, MASCHERA);
}
