/** Misure di una firma fatta col dito, in pixel del riquadro (non del canvas). */
export type MisuraFirma = { lunghezza: number; larghezza: number; altezza: number };

/** Un tocco o un puntino non è una firma: servono un tratto lungo almeno così e un disegno largo o alto almeno così. */
export const TRATTO_MINIMO = 80;
export const DISEGNO_MINIMO = 30;

export function misuraVuota(): MisuraFirma & { minX: number; maxX: number; minY: number; maxY: number } {
  return { lunghezza: 0, larghezza: 0, altezza: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
}

/** Aggiunge un pezzo di tratto (da → a) alla misura. */
export function aggiungiTratto(
  misura: ReturnType<typeof misuraVuota>,
  da: { x: number; y: number },
  a: { x: number; y: number },
): void {
  misura.lunghezza += Math.hypot(a.x - da.x, a.y - da.y);
  for (const p of [da, a]) {
    misura.minX = Math.min(misura.minX, p.x);
    misura.maxX = Math.max(misura.maxX, p.x);
    misura.minY = Math.min(misura.minY, p.y);
    misura.maxY = Math.max(misura.maxY, p.y);
  }
  misura.larghezza = misura.maxX - misura.minX;
  misura.altezza = misura.maxY - misura.minY;
}

export function firmaBasta(misura: MisuraFirma): boolean {
  return misura.lunghezza >= TRATTO_MINIMO && Math.max(misura.larghezza, misura.altezza) >= DISEGNO_MINIMO;
}

/** Inchiostro delle firme: scuro, si vede su carta e nel PDF. */
export const INCHIOSTRO = "#14212d";
