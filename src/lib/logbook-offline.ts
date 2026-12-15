import type { LogEntry } from "@/lib/fondale.functions";

/**
 * Logbook senza rete (sua scelta del 15/12/2026).
 * - L'elenco delle immersioni resta sul telefono: senza segnale si vede lo stesso.
 * - Una nuova immersione salvata senza rete aspetta qui e parte da sola quando torna il segnale.
 * Vale con l'app già aperta, come il registro delle uscite.
 */

export type FotoInCoda = { name: string; type: string; data: string };
export type ImmersioneInCoda = { tmp: string; creata: string; bozza: LogEntry; specieIds: string[]; foto: FotoInCoda[] };

const chiaveElenco = (userId: string) => `tritone-logbook-elenco-${userId}`;
const chiaveCoda = (userId: string) => `tritone-logbook-coda-${userId}`;

export function salvaElencoLocale(userId: string, righe: LogEntry[]) {
  try {
    localStorage.setItem(chiaveElenco(userId), JSON.stringify(righe));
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

/** Mette in coda; se le foto non ci stanno nel telefono, la salva senza foto. Dice se le foto sono rimaste. */
export function aggiungiInCoda(userId: string, voce: Omit<ImmersioneInCoda, "tmp" | "creata">): { conFoto: boolean } {
  const nuova: ImmersioneInCoda = { ...voce, tmp: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, creata: new Date().toISOString() };
  const coda = leggiCoda(userId);
  try {
    localStorage.setItem(chiaveCoda(userId), JSON.stringify([...coda, nuova]));
    return { conFoto: true };
  } catch {
    localStorage.setItem(chiaveCoda(userId), JSON.stringify([...coda, { ...nuova, foto: [] }]));
    return { conFoto: voce.foto.length === 0 };
  }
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
