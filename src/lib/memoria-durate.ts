/**
 * Per quanto si tengono in memoria le risposte dei servizi gratuiti (in secondi).
 * Stanno qui, fuori dai moduli del server, perché le leggono anche i file delle funzioni.
 */
export const GIORNO = 24 * 60 * 60;

/** Una lettura del mare vale 3 ore: poi arrivano le previsioni nuove. */
export const MARE_TENUTO = 3 * 60 * 60;

/** Un luogo trovato si tiene 90 giorni; una ricerca senza risultati un giorno solo (magari era scritta male). */
export const LUOGHI_TENUTI = 90 * GIORNO;
export const LUOGHI_VUOTI = GIORNO;

/** Quello che iNaturalist e WoRMS dicono di una specie cambia di rado: 90 giorni. */
export const SPECIE_TENUTE = 90 * GIORNO;
/** «Non c'è una foto libera»: si riprova dopo una settimana, magari nel frattempo è arrivata. */
export const SENZA_FOTO_TENUTO = 7 * GIORNO;
