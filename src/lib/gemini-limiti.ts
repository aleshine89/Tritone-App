/**
 * Tetti di Gemini (gruppo 4, sua scelta del 18/12/2026: tetti al giorno, niente blocco mensile).
 * Tutti in un posto solo: per cambiarli basta toccare questi numeri.
 * Si contano i tentativi, prima di chiamare Gemini, non i risultati riusciti.
 */
export const LIMITI_GEMINI = {
  /** richieste a Gemini al giorno per tutta l'app (sua scelta del 18/12: 200; avviso all'80%) */
  totaleGiorno: 200,
  /** ricerche in rete (google_search, pagate a ricerca oltre le 5000 gratis al mese) al giorno per tutta l'app */
  ricercheWebGiorno: 50,
  /** foto nuove di specie per persona al giorno */
  specieFotoPersona: 10,
  /** «non è questa» / riprova sulla stessa foto */
  specieRiprovePerFoto: 3,
  /** ricerche delle info di un punto per persona al giorno */
  puntiPersona: 5,
  /** foto di moduli di viaggio lette per diving al giorno */
  viaggiFotoDiving: 30,
  /** a questa percentuale del totale arriva un avviso al gestore */
  avvisoPercento: 80,
} as const;

export const MSG_GEMINI_FERMO = "Oggi le letture automatiche sono finite per tutta l'app: ripartono dopo mezzanotte. Il resto funziona come sempre.";
export const MSG_RICERCHE_FERME = "Oggi le ricerche in rete sono finite per tutta l'app: ripartono dopo mezzanotte. Puoi scrivere le info a mano.";
export const MSG_SPECIE_FINITE = `Hai usato i ${LIMITI_GEMINI.specieFotoPersona} riconoscimenti di oggi: domani ripartono. Intanto puoi cercare la specie per nome.`;
export const MSG_SPECIE_RIPROVE = "Su questa foto ho già fatto tutti i tentativi. Aggiungi un dettaglio nel campo o cerca la specie per nome.";
export const MSG_PUNTI_FINITE = `Hai fatto le ${LIMITI_GEMINI.puntiPersona} ricerche di oggi: domani ripartono.`;
export const MSG_PUNTO_IN_CORSO = "Sto già cercando questo punto: aspetta un momento.";
export const MSG_VIAGGI_FINITE = `Il diving ha letto le ${LIMITI_GEMINI.viaggiFotoDiving} foto di moduli di oggi: domani ripartono. Intanto compila guardando il foglio.`;
export const TITOLO_AVVISO_GEMINI = "Gemini quasi al tetto di oggi";

/** Soglia dell'avviso al gestore (richieste). */
export function sogliaAvviso(totale: number = LIMITI_GEMINI.totaleGiorno, percento: number = LIMITI_GEMINI.avvisoPercento): number {
  return Math.max(1, Math.floor((totale * percento) / 100));
}

/** Testo da cui nasce l'impronta di un riconoscimento: stessa foto, stesse note, stessi scarti → stessa risposta. */
export function testoImpronta(foto: string, nota: string, scartate: string[]): string {
  const scarti = [...scartate].map((s) => s.toLowerCase().trim()).filter(Boolean).sort().join("|");
  return `${foto}\n${nota.trim().toLowerCase()}\n${scarti}`;
}

/**
 * Le correzioni che entrano nella domanda a Gemini (quelle di chi chiede e quelle approvate dal gestore),
 * in un testo sempre uguale a parità di correzioni. Si aggiunge all'impronta: se una correzione cambia,
 * la risposta tenuta da prima non si riusa. Senza correzioni è vuoto, e l'impronta resta quella di sempre.
 */
export function testoCorrezioni(
  mie: { sbagliato: string; giusto: string; nota?: string }[],
  comuni: { sbagliato: string; giusto: string }[],
): string {
  const coppia = (voce: { sbagliato: string; giusto: string }) => `${voce.sbagliato.trim().toLowerCase()}>${voce.giusto.trim().toLowerCase()}`;
  const personali = mie.map((voce) => `${coppia(voce)}:${(voce.nota ?? "").trim().toLowerCase()}`).sort().join("|");
  const approvate = comuni.map(coppia).sort().join("|");
  return personali || approvate ? `${personali}\n${approvate}` : "";
}
