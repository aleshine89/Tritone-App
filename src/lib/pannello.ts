import { useSyncExternalStore } from "react";

/** Pannello gestore (19/12/2026): le linguette stanno nell'indirizzo (?sezione=), così il tasto indietro ci torna. */
export const SEZIONI_PANNELLO = ["oggi", "persone", "soldi", "contenuti", "numeri", "impostazioni"] as const;
export type SezionePannello = (typeof SEZIONI_PANNELLO)[number];

export function sezioneValida(value: unknown): SezionePannello | undefined {
  return typeof value === "string" && (SEZIONI_PANNELLO as readonly string[]).includes(value) ? (value as SezionePannello) : undefined;
}

/**
 * Quante cose da fare ha il gestore: le conta il pannello quando si apre (e quando arrivano notifiche nuove),
 * la barra in basso le mostra sull'icona. Nessuna lettura in più al database.
 */
let daFare = 0;
const ascolta = new Set<() => void>();

export function impostaDaFareGestore(n: number) {
  if (n === daFare) return;
  daFare = n;
  for (const avvisa of ascolta) avvisa();
}

export function useDaFareGestore(): number {
  return useSyncExternalStore(
    (avvisa) => {
      ascolta.add(avvisa);
      return () => ascolta.delete(avvisa);
    },
    () => daFare,
    () => 0,
  );
}
