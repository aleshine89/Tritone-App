/**
 * Chi vende e gestisce Tritone (D.Lgs. 70/2003, art. 7): un posto solo per la pagina «Chi siamo e note legali»,
 * il piede di tutte le mail e il piede dei PDF. Sono i dati che prima stavano scritti a mano nella mail d'ordine.
 * Una voce vuota non viene mostrata.
 */
export const VENDITORE = {
  nome: "Alessandro Mogliani",
  sede: "Via Fermi 9, 60027 Osimo (AN)",
  partitaIva: "02972060426",
  email: "tritone.app@gmail.com",
  // La PEC non si mostra nell'app (sua scelta, 26/12/2026, chat Programmo): porta il nome di un'altra attività. Resta nei Termini.
  pec: "" as string,
  sito: "tritoneapp.it",
} as const;

/** Nome, sede e partita IVA su una riga: la stessa che chiude i PDF e, fino al 26/12/2026, la mail d'ordine. */
export const RIGA_VENDITORE = `Tritone · ${VENDITORE.nome}, ${VENDITORE.sede} · P.IVA ${VENDITORE.partitaIva}`;

/** Ultima riga di ogni mail di servizio: nome, sede, partita IVA e sito. */
export function piedeMail(): string {
  return `${RIGA_VENDITORE} · ${VENDITORE.sito}`;
}
