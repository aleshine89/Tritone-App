/**
 * Firma della guida sul logbook (24/12/2026, suo «Ok falla», chat Stratega; legge 70, art. 12 c. 8 lett. o).
 * La firma col dito è una firma elettronica semplice: vale come prova solo se si sa chi ha firmato e cosa.
 * Per questo, a ogni firma, il server salva da solo chi (account), quando, con quale browser e l'impronta
 * dei dati firmati; dopo la firma quei dati non si cambiano più, se non con una correzione che lascia traccia.
 *
 * Qui solo le parti pure (provate in firme-logbook.test.ts): quali campi sono firmati e il testo da improntare.
 */

/** I dati del libretto che la guida firma: dopo la firma restano bloccati. */
export const CAMPI_FIRMATI = [
  "data",
  "localita",
  "ora",
  "oraFine",
  "profondita",
  "profonditaPrevista",
  "autorespiratore",
  "miscela",
  "brevetto",
  "centro",
  "guidaNome",
] as const;

export type CampoFirmato = (typeof CAMPI_FIRMATI)[number];
export type DatiFirmati = Record<CampoFirmato, string>;

/** «verificata» = firmata dalla guida col suo account; «sul_posto» = firmata col dito sul telefono del sub. */
export type TipoFirma = "verificata" | "sul_posto";

const NUMERICI: ReadonlySet<CampoFirmato> = new Set(["profondita", "profonditaPrevista"]);

/** Lo stesso valore scritto in modi diversi («18,0», « 18 ») conta uguale: niente blocchi per una virgola. */
export function normaFirmato(campo: CampoFirmato, valore: unknown): string {
  const testo = valore == null ? "" : String(valore).trim();
  if (campo === "data") return testo.slice(0, 10);
  if (campo === "ora" || campo === "oraFine") return testo.slice(0, 5);
  if (NUMERICI.has(campo)) {
    const numero = testo.replace(",", ".");
    return numero && Number.isFinite(Number(numero)) ? String(Number(numero)) : numero;
  }
  return testo.replace(/\s+/g, " ");
}

export function datiFirmati(voce: Partial<Record<CampoFirmato, unknown>>): DatiFirmati {
  const dati = {} as DatiFirmati;
  for (const campo of CAMPI_FIRMATI) dati[campo] = normaFirmato(campo, voce[campo]);
  return dati;
}

/** I campi firmati che cambierebbero passando da «prima» a «dopo». */
export function campiCambiati(prima: DatiFirmati, dopo: DatiFirmati): CampoFirmato[] {
  return CAMPI_FIRMATI.filter((campo) => prima[campo] !== dopo[campo]);
}

/**
 * Il testo su cui si calcola l'impronta SHA-256: sempre le stesse chiavi nello stesso ordine,
 * così chiunque, rifacendo il conto sugli stessi dati, ritrova la stessa impronta.
 */
export function testoDaImprontare(parti: {
  entryId: number;
  sub: string;
  tipo: TipoFirma;
  guida: string;
  dati: DatiFirmati;
  firmaSha: string;
}): string {
  const dati: Record<string, string> = {};
  for (const campo of CAMPI_FIRMATI) dati[campo] = parti.dati[campo];
  return JSON.stringify({ v: 1, immersione: parti.entryId, sub: parti.sub, tipo: parti.tipo, guida: parti.guida, dati, firma: parti.firmaSha });
}
