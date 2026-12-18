import { useEffect } from "react";

/**
 * Lavoro a metà sullo schermo (gruppo 4): un modulo toccato e non salvato, il registro con un foglio aperto,
 * un'immersione in modifica. Finché c'è, l'app non si ricarica da sola per un aggiornamento:
 * l'aggiornamento aspetta il salvataggio, o che il telefono vada in secondo piano senza lavoro aperto.
 */

const aperti = new Set<string>();
const EVENTO = "tritone-lavoro-cambiato";

export function segnaLavoro(chi: string, aperto: boolean) {
  const prima = aperti.has(chi);
  if (aperto) aperti.add(chi);
  else aperti.delete(chi);
  if (prima !== aperto && typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO));
}

/** Si sta scrivendo in un campo: anche senza lavoro segnato, non è il momento di ricaricare. */
function staiScrivendo(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export function lavoroAperto(): boolean {
  return aperti.size > 0 || staiScrivendo();
}

export function quandoCambiaLavoro(fn: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(EVENTO, fn);
  return () => window.removeEventListener(EVENTO, fn);
}

/** Segna il lavoro finché `aperto` è vero e il componente è sullo schermo. */
export function useLavoroAperto(chi: string, aperto: boolean) {
  useEffect(() => {
    segnaLavoro(chi, aperto);
    return () => segnaLavoro(chi, false);
  }, [chi, aperto]);
}
