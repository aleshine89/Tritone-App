/**
 * Punti d'immersione: quali dati sono nati da «Cerca info in rete», la ricerca con l'IA che fa il titolare del diving.
 * Chi apre la scheda del punto lo legge sotto la nota (Reg. UE 2024/1689, art. 50: dire quando un'informazione nasce dall'IA).
 * Qui si segna solo quale campo, mai da dove: le fonti restano al gestore.
 */
export const CAMPI_RICERCA = ["forma", "min", "max", "entrata", "assetto", "grotta", "gorgonie", "posidonia", "note"] as const;
export type CampoRicerca = (typeof CAMPI_RICERCA)[number];

/** I dati di un punto che la ricerca può proporre. */
export type ValoriPunto = {
  forma: string;
  min: number | null;
  max: number | null;
  entrata: string;
  assetto: string;
  grotta: boolean;
  gorgonie: boolean;
  posidonia: boolean;
  note: string;
};

/** La proposta salvata in punti_ricerche: gli stessi campi, con null dove la ricerca non ha trovato niente. */
export type PropostaRicerca = Record<string, unknown>;

const testo = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Un dato scritto davvero: i vuoti e i «no» non sono un'informazione trovata. */
function pieno(campo: CampoRicerca, valori: ValoriPunto): boolean {
  if (campo === "min" || campo === "max") return valori[campo] != null;
  if (campo === "grotta" || campo === "gorgonie" || campo === "posidonia") return valori[campo] === true;
  return testo(valori[campo]) !== "";
}

function uguali(campo: CampoRicerca, a: ValoriPunto, b: ValoriPunto): boolean {
  if (campo === "min" || campo === "max") {
    const x = a[campo];
    const y = b[campo];
    return x != null && y != null && Math.abs(x - y) < 0.05;
  }
  if (campo === "grotta" || campo === "gorgonie" || campo === "posidonia") return a[campo] === b[campo];
  return testo(a[campo]) === testo(b[campo]);
}

/** Legge la proposta come dati di un punto. Se la ricerca non aveva trovato pagine sul punto, niente. */
export function valoriDaProposta(proposta: PropostaRicerca | null | undefined): ValoriPunto | null {
  if (!proposta || (proposta.trovato !== true && proposta.trovato !== "true")) return null;
  return {
    forma: testo(proposta.forma),
    min: numero(proposta.min),
    max: numero(proposta.max),
    entrata: testo(proposta.entrata),
    assetto: testo(proposta.assetto),
    grotta: proposta.grotta === true,
    gorgonie: proposta.gorgonie === true,
    posidonia: proposta.posidonia === true,
    note: testo(proposta.note),
  };
}

/**
 * Quali campi, nei dati che si stanno salvando, vengono dalla ricerca:
 * - quelli uguali all'ultima proposta della ricerca;
 * - quelli già segnati prima, se non sono stati toccati.
 * Un campo che il diving riscrive a mano perde il segno.
 */
export function campiDaRicerca(input: { proposta: PropostaRicerca | null | undefined; nuovo: ValoriPunto; vecchio?: ValoriPunto | null; prima?: readonly string[] }): CampoRicerca[] {
  const trovati = valoriDaProposta(input.proposta);
  const prima = new Set(input.prima ?? []);
  const vecchio = input.vecchio ?? null;
  return CAMPI_RICERCA.filter((campo) => {
    if (!pieno(campo, input.nuovo)) return false;
    if (trovati && pieno(campo, trovati) && uguali(campo, trovati, input.nuovo)) return true;
    return prima.has(campo) && vecchio != null && uguali(campo, vecchio, input.nuovo);
  });
}

/** Dal database (jsonb, anche vuoto) alla lista pulita. */
export function listaCampiRicerca(v: unknown): CampoRicerca[] {
  let raw: unknown = v;
  if (typeof v === "string") {
    try {
      raw = JSON.parse(v);
    } catch {
      raw = null;
    }
  }
  return Array.isArray(raw) ? CAMPI_RICERCA.filter((campo) => raw.includes(campo)) : [];
}

/** Le voci da mostrare a chi legge: minima e massima sono una voce sola, «profondità». */
export type VoceRicerca = "forma" | "profondita" | "entrata" | "assetto" | "grotta" | "gorgonie" | "posidonia" | "note";

export function vociRicerca(campi: readonly string[]): VoceRicerca[] {
  const voci: VoceRicerca[] = [];
  for (const campo of listaCampiRicerca(campi)) {
    const voce: VoceRicerca = campo === "min" || campo === "max" ? "profondita" : campo;
    if (!voci.includes(voce)) voci.push(voce);
  }
  return voci;
}
