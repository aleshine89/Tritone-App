// «Per quando?» nella pagina Moduli del subacqueo: oggi, domani o altri giorni.
// La scelta vale per tutto il giro dei moduli e per il conto «n di 4 inviati».
// Qui solo regole senza schermo, così si provano da sole.

/** Un giorno solo (dal = al) o più giorni di fila, in AAAA-MM-GG. */
export type Quando = { dal: string; al: string };

/** Giorni di fila ammessi al massimo in una scelta arrivata da fuori (indirizzo, memoria). */
export const MASSIMO_GIORNI = 62;

const FORMA = /^\d{4}-\d{2}-\d{2}$/;

/** Oggi nell'ora del telefono (AAAA-MM-GG): «oggi» cambia a mezzanotte di chi guarda, non a quella UTC. */
export function oggiLocale(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Vero se è un giorno che esiste davvero (il 31 febbraio no). */
export function giornoVero(valore: unknown): valore is string {
  if (typeof valore !== "string" || !FORMA.test(valore)) return false;
  const [a, m, g] = valore.split("-").map(Number);
  const data = new Date(Date.UTC(a, m - 1, g));
  return data.getUTCFullYear() === a && data.getUTCMonth() === m - 1 && data.getUTCDate() === g;
}

/** Il giorno spostato di `quanti` giorni (anche indietro), passando bene da mesi e anni. */
export function spostaGiorno(giorno: string, quanti: number): string {
  const [a, m, g] = giorno.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, g + quanti)).toISOString().slice(0, 10);
}

/** Quanti giorni ci sono tra due giorni (0 se sono lo stesso). */
export function giorniTra(dal: string, al: string): number {
  const conta = (giorno: string) => {
    const [a, m, g] = giorno.split("-").map(Number);
    return Date.UTC(a, m - 1, g);
  };
  return Math.round((conta(al) - conta(dal)) / 86_400_000);
}

/**
 * Una scelta arrivata da fuori (indirizzo della pagina, memoria del telefono): buona solo se i due giorni esistono,
 * sono in ordine e non sono troppi. Se manca la fine vale un giorno solo. Altrimenti null: si usa oggi.
 */
export function quandoValido(dal: unknown, al?: unknown): Quando | null {
  if (!giornoVero(dal)) return null;
  const fine = al == null || al === "" ? dal : al;
  if (!giornoVero(fine) || fine < dal || giorniTra(dal, fine) > MASSIMO_GIORNI) return null;
  return { dal, al: fine };
}

/** La scelta ricordata vale ancora? Sì finché non è tutta nel passato. */
export function quandoAncoraBuono(quando: Quando | null, oggi: string): Quando | null {
  return quando && quando.al >= oggi ? quando : null;
}

export type TipoQuando = "oggi" | "domani" | "giorno" | "periodo";

/** Come chiamare la scelta: oggi, domani, un altro giorno, più giorni. */
export function tipoQuando(quando: Quando, oggi: string): TipoQuando {
  if (quando.dal !== quando.al) return "periodo";
  if (quando.dal === oggi) return "oggi";
  if (quando.dal === spostaGiorno(oggi, 1)) return "domani";
  return "giorno";
}

/**
 * Un modulo vale per la scelta se copre tutti i suoi giorni.
 * `periodoDal`/`periodoAl` sono i giorni dell'uscita scritti nel modulo; se non ci sono vale il giorno in cui è stato mandato.
 */
export function copreQuando(modulo: { periodoDal?: string; periodoAl?: string; giornoInvio: string }, quando: Quando): boolean {
  if (modulo.periodoDal && modulo.periodoAl) return modulo.periodoDal <= quando.dal && quando.al <= modulo.periodoAl;
  return quando.dal === quando.al && modulo.giornoInvio === quando.dal;
}

/**
 * Il tocco su un giorno del calendario.
 * Il primo tocco sceglie quel giorno e basta, anche se ce n'era già uno acceso: chi vuole solo domani non si ritrova
 * «da oggi a domani». Il secondo tocco su un altro giorno fa il periodo. Con un periodo già fatto si riparte da un giorno.
 */
export function toccoSulGiorno(adesso: Quando | null, giorno: string, primoTocco: boolean): Quando {
  if (!adesso || primoTocco || adesso.dal !== adesso.al || adesso.dal === giorno) return { dal: giorno, al: giorno };
  return giorno < adesso.dal ? { dal: giorno, al: adesso.dal } : { dal: adesso.dal, al: giorno };
}
