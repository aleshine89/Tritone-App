import { PAGINA_LOGBOOK, listLogbook, type LogEntry } from "@/lib/fondale.functions";
import { leggiElencoLocale, salvaElencoLocale } from "@/lib/logbook-offline";
import { reteAssente } from "@/lib/rete-vista";

let inCorso = false;

/**
 * Il logbook pronto anche senza rete. Se su questo telefono non è mai stato aperto, l'elenco (quello leggero) si prende
 * qui, una volta sola: così in barca si apre con le immersioni che c'erano. Da lì in poi lo tiene aggiornato la pagina
 * del logbook a ogni apertura, come sempre.
 */
export async function preparaLogbook(userId: string): Promise<void> {
  if (inCorso || !userId || typeof navigator === "undefined" || reteAssente()) return;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  if (leggiElencoLocale(userId)) return;
  inCorso = true;
  try {
    let tutte: LogEntry[] = [];
    for (let da = 0; da < 100000; da += PAGINA_LOGBOOK) {
      const pezzo = await listLogbook({ data: { da, leggero: true } });
      tutte = [...tutte, ...pezzo];
      if (pezzo.length < PAGINA_LOGBOOK) break;
    }
    // nel frattempo la pagina del logbook può averlo già salvato, più fresco
    if (!leggiElencoLocale(userId)) salvaElencoLocale(userId, tutte);
  } catch {
    // niente rete o server occupato: si riprova alla prossima apertura
  } finally {
    inCorso = false;
  }
}
