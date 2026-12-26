/**
 * Ogni quanto il telefono chiede al server «c'è qualcosa di nuovo?».
 * - Passo normale: una domanda leggera al minuto.
 * - Passo calmo: una ogni 10 minuti. Vale solo se su questo telefono le notifiche sono attive (le novità le porta la
 *   notifica, e quando arriva l'app guarda subito) e da mezz'ora non è cambiato niente.
 * Così un'app lasciata aperta e ferma non tiene sveglio il database. Appena succede qualcosa si torna al passo normale.
 */
export const PASSO_NORMALE = 60_000;
export const PASSO_CALMO = 10 * 60_000;
/** Dopo una novità (o una notifica arrivata) si resta al passo normale per mezz'ora. */
export const SVEGLIO_DOPO_NOVITA = 30 * 60_000;
/** Ogni quanto si rilegge comunque tutto, anche se il segno non cambia. */
export const RILETTURA_NORMALE = 10 * 60_000;
export const RILETTURA_CALMA = 30 * 60_000;
/** Il timer batte ogni minuto ma non è preciso al millisecondo: un battito arrivato poco prima vale lo stesso. */
const TOLLERANZA = 2_000;

export type Ritmo = {
  /** le notifiche del telefono sono attive su questo dispositivo */
  notificheAttive: boolean;
  /** quando è arrivata l'ultima novità: segno cambiato, notifica ricevuta, app appena aperta */
  ultimaNovita: number;
};

export function passoCalmo(ritmo: Ritmo, adesso: number): boolean {
  return ritmo.notificheAttive && adesso - ritmo.ultimaNovita >= SVEGLIO_DOPO_NOVITA;
}

export function passoControllo(ritmo: Ritmo, adesso: number): number {
  return passoCalmo(ritmo, adesso) ? PASSO_CALMO : PASSO_NORMALE;
}

export function passoRilettura(ritmo: Ritmo, adesso: number): number {
  return passoCalmo(ritmo, adesso) ? RILETTURA_CALMA : RILETTURA_NORMALE;
}

/** A questo battito del timer si chiede al server? */
export function daControllare(ritmo: Ritmo, ultimoControllo: number, adesso: number): boolean {
  return adesso - ultimoControllo >= passoControllo(ritmo, adesso) - TOLLERANZA;
}

/** A questo controllo si rilegge tutto, senza chiedere il segno? */
export function daRileggere(ritmo: Ritmo, ultimaLettura: number, adesso: number): boolean {
  return adesso - ultimaLettura >= passoRilettura(ritmo, adesso);
}

/**
 * Chi aspetta la conferma dell'indirizzo mail: ogni quanto l'app riprova a entrare da sola.
 * Fitto all'inizio, poi sempre più rado: nessuno stop, ma una pagina dimenticata aperta non bussa ogni 8 secondi per ore.
 */
export function attesaConferma(daQuanto: number): number {
  if (daQuanto < 2 * 60_000) return 8_000;
  if (daQuanto < 5 * 60_000) return 15_000;
  if (daQuanto < 15 * 60_000) return 30_000;
  return 60_000;
}
