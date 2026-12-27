/**
 * Tetto giornaliero delle mail (27/12/2026, pacchetto B). Il piano gratuito di Brevo dà 300 mail al giorno.
 * Tutti i numeri in un posto solo: per cambiarli basta toccare questi.
 * - Le mail che non possono aspettare (codici di accesso, nuova password, ordini, recessi, avvisi del piano) partono sempre.
 * - Le altre (promemoria delle scadenze, errori e resoconto al gestore) partono solo finché restano posti fuori dalla riserva.
 */
export const LIMITI_MAIL = {
  /** mail al giorno del piano gratuito */
  giorno: 300,
  /** posti tenuti liberi per le mail che non possono aspettare */
  riserva: 50,
  /** a questa percentuale del totale arriva un avviso al gestore */
  avvisoPercento: 80,
} as const;

export const TITOLO_AVVISO_MAIL = "Mail quasi al tetto di oggi";

/** Oltre questo numero partono solo le mail che non possono aspettare. */
export function tettoRimandabili(giorno: number = LIMITI_MAIL.giorno, riserva: number = LIMITI_MAIL.riserva): number {
  return Math.max(0, giorno - riserva);
}

/** A questo numero di mail arriva l'avviso al gestore. */
export function sogliaAvvisoMail(giorno: number = LIMITI_MAIL.giorno, percento: number = LIMITI_MAIL.avvisoPercento): number {
  return Math.max(1, Math.floor((giorno * percento) / 100));
}

/** Quante mail che possono aspettare ci stanno ancora oggi. */
export function postiLiberi(partite: number, tetto: number = tettoRimandabili()): number {
  return Math.max(0, tetto - Math.max(0, Math.floor(partite) || 0));
}

export function testoAvvisoMail(oggi: string, n: number): string {
  return `Oggi (${oggi}) sono partite ${n} mail su ${LIMITI_MAIL.giorno}. Da ${tettoRimandabili()} partono solo codici di accesso, ordini e recessi: i promemoria delle scadenze aspettano domani.`;
}
