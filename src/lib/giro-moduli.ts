// «Compila i moduli» (sua scelta del 15/12/2026): i moduli del giorno uno dopo l'altro.
// Il giro vive solo in questa scheda del browser (sessionStorage): chiuso il browser, si riparte dalla pagina Moduli.
// Dal pacchetto «Più facile»: il giro porta con sé i giorni scelti in «Per quando?», le bozze già salvate
// (si riaprono quelle, non un modulo nuovo) e ricorda che il diving è già stato confermato al primo modulo.
import { quandoValido, type Quando } from "./moduli-quando.ts";

const CHIAVE = "tritone-giro-moduli";

export type GiroModuli = {
  diving: number;
  chiavi: string[];
  totale: number;
  /** i giorni scelti in «Per quando?»; se mancano (giro cominciato con l'app di prima) vale oggi */
  dal?: string;
  al?: string;
  /** bozze già salvate per questi giorni: chiave del modulo → numero della scheda */
  bozze?: Record<string, number>;
  /** il diving è già stato confermato al primo modulo del giro */
  confermato?: boolean;
  /**
   * Solo al banco del diving (2/1/2027): l'anagrafica del cliente scritta nei moduli già mandati di questo giro.
   * Serve a non riscriverla in quelli che seguono; sparisce con il giro.
   */
  cliente?: Record<string, string>;
};

function scrivi(giro: GiroModuli) {
  sessionStorage.setItem(CHIAVE, JSON.stringify(giro));
}

export function leggiGiro(): GiroModuli | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(CHIAVE) ?? "null") as GiroModuli | null;
    return raw && Array.isArray(raw.chiavi) && Number.isInteger(raw.diving) ? raw : null;
  } catch {
    return null;
  }
}

export function iniziaGiro(diving: number, chiavi: string[], extra?: { quando?: Quando; bozze?: Record<string, number> }) {
  scrivi({ diving, chiavi, totale: chiavi.length, dal: extra?.quando?.dal, al: extra?.quando?.al, bozze: extra?.bozze });
}

export function chiudiGiro() {
  sessionStorage.removeItem(CHIAVE);
}

/** I giorni del giro in corso, se ci sono e sono a posto. */
export function quandoDelGiro(): Quando | null {
  const giro = leggiGiro();
  return giro ? quandoValido(giro.dal, giro.al) : null;
}

/** La bozza già salvata di questo modulo, per i giorni del giro: si riapre quella. */
export function bozzaNelGiro(formKey: string): number | null {
  const id = leggiGiro()?.bozze?.[formKey];
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null;
}

/** Al banco: i dati del cliente già scritti in questo giro, per il modulo che fa parte del giro. Fuori dal giro, niente. */
export function clienteDelGiro(formKey: string): Record<string, string> {
  const giro = leggiGiro();
  if (!giro || !giro.chiavi.includes(formKey) || !giro.cliente || typeof giro.cliente !== "object") return {};
  const out: Record<string, string> = {};
  for (const [chiave, valore] of Object.entries(giro.cliente)) if (typeof valore === "string" && valore) out[chiave] = valore;
  return out;
}

/** Al banco, prima di passare al modulo dopo: i dati del cliente appena scritti si aggiungono a quelli del giro. */
export function ricordaClienteGiro(formKey: string, dati: Record<string, string>) {
  const giro = leggiGiro();
  if (!giro || !giro.chiavi.includes(formKey)) return;
  scrivi({ ...giro, cliente: { ...(giro.cliente ?? {}), ...dati } });
}

/** Il diving è già stato confermato in questo giro? Vale solo per quel diving. */
export function giroConfermato(diving: number | ""): boolean {
  const giro = leggiGiro();
  return Boolean(giro && giro.confermato && giro.diving === diving);
}

/** Al primo modulo del giro: da qui in poi il diving non si richiede più. */
export function segnaGiroConfermato(diving: number | "") {
  const giro = leggiGiro();
  if (giro && giro.diving === diving) scrivi({ ...giro, confermato: true });
}

/**
 * Dopo l'invio di un modulo: lo toglie dal giro e dice il prossimo (null = finito o nessun giro).
 * Se nel modulo i giorni sono stati cambiati, il resto del giro li segue.
 */
export function avanzaGiro(formKey: string, inviatoPer?: Quando | null): { prossimo: string | null; fatti: number; totale: number } | null {
  const giro = leggiGiro();
  if (!giro || !giro.chiavi.includes(formKey)) return null;
  const chiavi = giro.chiavi.filter((k) => k !== formKey);
  const giorni = inviatoPer ? { dal: inviatoPer.dal, al: inviatoPer.al } : {};
  if (chiavi.length) scrivi({ ...giro, ...giorni, chiavi });
  else chiudiGiro();
  return { prossimo: chiavi[0] ?? null, fatti: giro.totale - chiavi.length, totale: giro.totale };
}

/** Per il cartellino in cima al modulo: «Modulo 2 di 4». */
export function postoNelGiro(formKey: string): { numero: number; totale: number } | null {
  const giro = leggiGiro();
  if (!giro || !giro.chiavi.includes(formKey)) return null;
  return { numero: giro.totale - giro.chiavi.length + 1, totale: giro.totale };
}
