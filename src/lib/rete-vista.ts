// Il server risponde, adesso? (27/12/2026) Il telefono a volte dice «in rete» anche quando il segnale non passa
// (in barca capita): qui si tiene l'esito dell'ultima chiamata fatta dall'app, che è la risposta vera.

let ultima: boolean | null = null;

/** Da chiamare dopo una chiamata al server: true se ha risposto, false se non ci si è arrivati. */
export function segnaRete(risponde: boolean) {
  ultima = risponde;
}

/** True se la rete manca: lo dice il telefono, oppure l'ultima chiamata al server non è arrivata. */
export function reteAssente(): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return ultima === false;
}
