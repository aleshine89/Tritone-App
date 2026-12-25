// Termini 3.14 e Privacy 2.0 (25/12/2026: firma della guida sul logbook; 1.9 del 16/12: notifiche, Giornata perfetta, Ritocca una foto; senza riaccettazione), Condizioni Economiche 1.6 (22/12/2026: Scuola 99, Diving 239, posto staff 10; prezzi accettati all'acquisto, quindi niente riaccettazione): dichiarazioni separate, non preselezionate.
// Se cambia un documento, cambia LEGALI_PACCHETTO e tutti riaccettano.
export const LEGALI_PACCHETTO = "2026-12-16";

export const VERSIONE_TERMINI = "3.14";
export const VERSIONE_PRIVACY = "2.0";
export const VERSIONE_CONDIZIONI = "1.6";
export const VERSIONE_ACCORDO = "1.6";

/** Impronta SHA-256 dei PDF pubblicati in public/legali: dice quale testo è stato accettato (Termini 18.2). */
export const IMPRONTE: Record<string, string> = {
  "/legali/termini-condizioni.pdf": "e5c09746a02ea730e25afdc4c9bea783d253294345f57202c34f82dee3f60eb9",
  "/legali/informativa-privacy.pdf": "691f2ae4eaa84dc988fd20d55502b52299c33ca4270669aa5c217dd526c94f48",
  "/legali/condizioni-economiche.pdf": "0cc545b3e2487da7a8df8714ec3f5d7bd603b73c5978b33f05e5a370fb5f78dc",
  "/legali/accordo-trattamento.pdf": "32fca714377b4233de6d19e8192a66ba869ea3a7b8d8ad5d9406a4bcf57425b5",
};

export type TipoLegale = "subacqueo" | "diving" | "gestore";

export type ChiaveDichiarazione = "termini" | "privacy" | "condizioni" | "accordo";

export type Dichiarazione = { chiave: ChiaveDichiarazione; titolo: string; testo: string; href: string };

const TERMINI: Dichiarazione = {
  chiave: "termini",
  titolo: "Termini d'uso",
  testo: `Dichiaro di aver letto e di accettare i Termini e condizioni d'uso Tritone, versione ${VERSIONE_TERMINI}.`,
  href: "/legali/termini-condizioni.pdf",
};
const PRIVACY: Dichiarazione = {
  chiave: "privacy",
  titolo: "Presa visione Privacy",
  testo: `Dichiaro di aver ricevuto e potuto consultare l'Informativa Privacy v${VERSIONE_PRIVACY} del 25 dicembre 2026. Questa dichiarazione non costituisce consenso al trattamento.`,
  href: "/legali/informativa-privacy.pdf",
};
const CONDIZIONI: Dichiarazione = {
  chiave: "condizioni",
  titolo: "Condizioni Economiche",
  testo: `Dichiaro di aver letto e di accettare le Condizioni Economiche v${VERSIONE_CONDIZIONI} del 22 dicembre 2026.`,
  href: "/legali/condizioni-economiche.pdf",
};
const ACCORDO: Dichiarazione = {
  chiave: "accordo",
  titolo: "Accordo sul trattamento dei dati",
  testo: `Come soggetto legittimato per il Diving Center, dichiaro di accettare l'Accordo sul trattamento dei dati v${VERSIONE_ACCORDO} con Allegato tecnico v1.3, prima dell'inizio dei trattamenti effettuati dal Provider per conto del centro.`,
  href: "/legali/accordo-trattamento.pdf",
};

export function dichiarazioniDi(tipo: TipoLegale): Dichiarazione[] {
  return tipo === "diving" ? [TERMINI, PRIVACY, CONDIZIONI, ACCORDO] : [TERMINI, PRIVACY, CONDIZIONI];
}

export const DOCUMENTI_SUB = [
  { titolo: "Termini e Condizioni d'Uso", versione: VERSIONE_TERMINI, href: "/legali/termini-condizioni.pdf" },
  { titolo: "Informativa Privacy", versione: VERSIONE_PRIVACY, href: "/legali/informativa-privacy.pdf" },
  { titolo: "Condizioni Economiche", versione: VERSIONE_CONDIZIONI, href: "/legali/condizioni-economiche.pdf" },
] as const;

export const DOCUMENTO_ACCORDO = {
  titolo: "Accordo sul Trattamento dei Dati",
  versione: VERSIONE_ACCORDO,
  href: "/legali/accordo-trattamento.pdf",
} as const;

export function documentiDi(tipo: TipoLegale) {
  return tipo === "diving" ? [...DOCUMENTI_SUB, DOCUMENTO_ACCORDO] : [...DOCUMENTI_SUB];
}

/** Il testo che finisce nel registro: una riga per casella spuntata, più le impronte dei PDF. */
export function testoDi(tipo: TipoLegale): string {
  const voci = dichiarazioniDi(tipo);
  const righe = voci.map((voce) => `☑ ${voce.titolo}: ${voce.testo}`);
  const impronte = voci.map((voce) => `${voce.href.replace("/legali/", "")} sha256 ${IMPRONTE[voce.href] ?? "?"}`);
  return [...righe, `Impronte: ${impronte.join("; ")}`].join("\n");
}

export function versioneDi(tipo: TipoLegale): string {
  const base = `Termini ${VERSIONE_TERMINI}, Privacy ${VERSIONE_PRIVACY}, Condizioni economiche ${VERSIONE_CONDIZIONI}`;
  return tipo === "diving" ? `${base}, Accordo ${VERSIONE_ACCORDO}` : base;
}

export function copreLegali(accettati: string[], richiesto: TipoLegale): boolean {
  if (richiesto === "diving") return accettati.includes("diving");
  return accettati.some((tipo) => tipo === "subacqueo" || tipo === "gestore" || tipo === "diving");
}

// Al momento dell'acquisto (Termini 4.3, 4.5, 17.4).
export const ACQUISTO_CONDIZIONI = `Dichiaro di aver letto e di accettare le Condizioni Economiche v${VERSIONE_CONDIZIONI} del 22 dicembre 2026 relative al Piano selezionato, comprese le informazioni sul prezzo totale e sulla durata presentate prima dell'ordine.`;
export const ACQUISTO_AVVIO = "Chiedo espressamente l'inizio del Servizio durante il periodo di recesso e prendo atto delle conseguenze comunicate secondo la legge, incluso l'eventuale importo proporzionale per il Servizio già prestato. Questa richiesta non comporta automaticamente la perdita del diritto di recesso.";

// Approvazione specifica delle clausole per i diving (Termini 18.3, art. 1341 c.c.): va firmata, la spunta non basta.
export const CLAUSOLE_VERSIONE = `Termini ${VERSIONE_TERMINI}`;
export const CLAUSOLE_TESTO = `Ai sensi dell'articolo 1341, comma 2, del Codice civile, il contraente professionale approva specificamente le seguenti clausole dei Termini e condizioni d'uso Tritone, versione ${VERSIONE_TERMINI}:`;
export const CLAUSOLE_ELENCO = [
  "1.6, facoltà di modificare i Termini nei limiti indicati",
  "3.6, sospensione dell'account",
  "4.6, sospensione per mancato pagamento",
  "11.1–11.2, disponibilità e sospensioni del Servizio",
  "12.2–12.3, limitazioni di responsabilità e manleva",
  "14.1–14.2, sospensione e risoluzione",
] as const;
