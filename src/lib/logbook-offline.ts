import type { LogEntry } from "@/lib/logbook.functions";
import { rigaSenzaImmagini } from "@/lib/logbook-pesanti";

/**
 * Logbook senza rete (sua scelta del 15/12/2026).
 * - L'elenco delle immersioni resta sul telefono: senza segnale si vede lo stesso.
 * - Una nuova immersione salvata senza rete aspetta qui e parte da sola quando torna il segnale.
 * Vale con l'app già aperta, come il registro delle uscite.
 */

export type FotoInCoda = { name: string; type: string; data: string };
export type VoceInCoda = { type: string; data: string };
/**
 * Un'immersione in attesa sul telefono (gruppo 2, 18/12/2026).
 * - `tmp` è anche il codice che va al server: se l'invio si ripete, il server non la raddoppia.
 * - `entryId`: l'immersione è già arrivata, mancano solo foto, specie o nota vocale.
 * - `errore`: il server l'ha rifiutata (non per la rete): resta in «Da sistemare» e le altre partono lo stesso.
 * - `perse`: allegati che il server ha rifiutato, da dire a chi ha salvato.
 */
export type ImmersioneInCoda = {
  tmp: string;
  creata: string;
  bozza: LogEntry;
  specieIds: string[];
  foto: FotoInCoda[];
  voce?: VoceInCoda | null;
  entryId?: number;
  errore?: string;
};

const chiaveElenco = (userId: string) => `tritone-logbook-elenco-${userId}`;
const chiaveCoda = (userId: string) => `tritone-logbook-coda-${userId}`;

export function salvaElencoLocale(userId: string, righe: LogEntry[]) {
  try {
    localStorage.setItem(chiaveElenco(userId), JSON.stringify(righe));
    return;
  } catch {
    // Non ci sta: provo senza le immagini (firme, foto del profilo, miniature), che tornano quando si apre l'immersione.
  }
  try {
    localStorage.setItem(chiaveElenco(userId), JSON.stringify(righe.map(rigaSenzaImmagini)));
  } catch {
    // Telefono pieno: senza copia di riserva si lavora lo stesso.
  }
}

export function leggiElencoLocale(userId: string): LogEntry[] | null {
  try {
    const raw = JSON.parse(localStorage.getItem(chiaveElenco(userId)) ?? "null") as LogEntry[] | null;
    return Array.isArray(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function leggiCoda(userId: string): ImmersioneInCoda[] {
  try {
    const raw = JSON.parse(localStorage.getItem(chiaveCoda(userId)) ?? "[]") as ImmersioneInCoda[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

/** Un codice unico per un'immersione nuova (lo stesso per tutti i tentativi di invio). */
export function nuovoCodice(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Mette in coda; se foto e nota vocale non ci stanno nel telefono, la salva senza. Dice se sono rimaste. */
export function aggiungiInCoda(userId: string, voce: Omit<ImmersioneInCoda, "tmp" | "creata"> & { tmp?: string }): { conFoto: boolean } {
  const nuova: ImmersioneInCoda = { ...voce, tmp: voce.tmp || nuovoCodice(), creata: new Date().toISOString() };
  const coda = leggiCoda(userId).filter((item) => item.tmp !== nuova.tmp);
  try {
    localStorage.setItem(chiaveCoda(userId), JSON.stringify([...coda, nuova]));
    return { conFoto: true };
  } catch {
    localStorage.setItem(chiaveCoda(userId), JSON.stringify([...coda, { ...nuova, foto: [], voce: null }]));
    return { conFoto: voce.foto.length === 0 && !voce.voce };
  }
}

/** Cambia una voce della coda (null = toglila). */
export function cambiaInCoda(userId: string, tmp: string, cambia: (voce: ImmersioneInCoda) => ImmersioneInCoda | null) {
  const coda = leggiCoda(userId)
    .map((voce) => (voce.tmp === tmp ? cambia(voce) : voce))
    .filter((voce): voce is ImmersioneInCoda => voce !== null);
  try {
    if (coda.length) localStorage.setItem(chiaveCoda(userId), JSON.stringify(coda));
    else localStorage.removeItem(chiaveCoda(userId));
  } catch {
    // Telefono pieno: la coda resta com'era, al prossimo giro si riprova.
  }
}

export type EsitoCoda = { inviate: number; daSistemare: number; allegatiPersi: number };

/**
 * Manda la coda al server, una voce alla volta.
 * - Senza rete si ferma: si riprova al prossimo ritorno del segnale.
 * - Un'immersione rifiutata dal server va in «Da sistemare» e si passa alla successiva.
 * - Ogni pezzo arrivato si toglie subito dalla coda: niente doppioni se la rete cade a metà.
 */
export async function svuotaCoda(
  userId: string,
  invio: {
    salva: (bozza: LogEntry, codice: string) => Promise<{ id: number }>;
    specie: (entryId: number, ids: string[], giorno: string) => Promise<unknown>;
    foto: (entryId: number, foto: FotoInCoda) => Promise<unknown>;
    voce: (entryId: number, voce: VoceInCoda) => Promise<unknown>;
    messaggio: (reason: unknown) => string;
  },
): Promise<EsitoCoda> {
  const esito: EsitoCoda = { inviate: 0, daSistemare: 0, allegatiPersi: 0 };
  /** Rete: ferma tutto. Server: il pezzo si perde (e si conta). */
  const prova = async (fare: () => Promise<unknown>): Promise<boolean> => {
    try {
      await fare();
      return true;
    } catch (reason) {
      if (senzaRete(reason)) throw reason;
      esito.allegatiPersi += 1;
      return false;
    }
  };
  try {
    for (const iniziale of leggiCoda(userId)) {
      if (iniziale.errore) continue;
      let entryId = iniziale.entryId;
      if (!entryId) {
        try {
          entryId = (await invio.salva(iniziale.bozza, iniziale.tmp)).id;
        } catch (reason) {
          if (senzaRete(reason)) throw reason;
          const errore = invio.messaggio(reason);
          cambiaInCoda(userId, iniziale.tmp, (voce) => ({ ...voce, errore }));
          esito.daSistemare += 1;
          continue;
        }
        const arrivata = entryId;
        cambiaInCoda(userId, iniziale.tmp, (voce) => ({ ...voce, entryId: arrivata }));
        esito.inviate += 1;
      }
      const id = entryId;
      if (iniziale.specieIds.length) {
        await prova(() => invio.specie(id, iniziale.specieIds, iniziale.bozza.data));
        cambiaInCoda(userId, iniziale.tmp, (voce) => ({ ...voce, specieIds: [] }));
      }
      for (const foto of iniziale.foto) {
        await prova(() => invio.foto(id, foto));
        cambiaInCoda(userId, iniziale.tmp, (voce) => ({ ...voce, foto: voce.foto.slice(1) }));
      }
      if (iniziale.voce) {
        const nota = iniziale.voce;
        await prova(() => invio.voce(id, nota));
      }
      cambiaInCoda(userId, iniziale.tmp, () => null);
    }
  } catch (reason) {
    if (!senzaRete(reason)) throw reason;
  }
  return esito;
}

export function togliDallaCoda(userId: string, tmp: string) {
  const coda = leggiCoda(userId).filter((voce) => voce.tmp !== tmp);
  if (coda.length) localStorage.setItem(chiaveCoda(userId), JSON.stringify(coda));
  else localStorage.removeItem(chiaveCoda(userId));
}

/** Errore di rete (niente segnale), non un errore del server come «manca la data». */
export function senzaRete(reason: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = reason instanceof Error ? reason.message : String(reason ?? "");
  return reason instanceof TypeError || /failed to fetch|networkerror|load failed|network request failed/i.test(msg);
}
