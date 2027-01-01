// Un pezzo del registro attrezzatura: come si riconosce, qual è il suo ultimo intervento e in che stato è.
// Le stesse regole valgono per la pagina «Registro attrezzatura» e per «Sei in regola?» (1/1/2027): stanno qui una volta sola,
// così le due pagine contano sempre le stesse cose.
import { scadenzaStato } from "./format.ts";

export type InterventoPezzo = {
  id: number;
  categoria: string;
  marca: string;
  modello: string;
  matricola: string;
  dataIntervento: string;
  tipo: string;
  esito: string;
  scadenza: string;
  createdAt: string;
};

export type StatoPezzo = "scaduta" | "in-scadenza" | "revisione" | "ok" | "mancante" | "fuori";

/** Stesso pezzo = stessa categoria e stessa matricola; senza matricola ogni intervento è un pezzo a sé. */
export function chiavePezzo(item: Pick<InterventoPezzo, "id" | "categoria" | "matricola">): string {
  const matricola = item.matricola.toUpperCase().replace(/[\s.\-/]+/g, "");
  return `${item.categoria.trim().toLowerCase()}|${matricola || `#${item.id}`}`;
}

export function piuRecente(a: Pick<InterventoPezzo, "dataIntervento" | "createdAt">, b: Pick<InterventoPezzo, "dataIntervento" | "createdAt">): number {
  return (b.dataIntervento || b.createdAt).localeCompare(a.dataIntervento || a.createdAt) || b.createdAt.localeCompare(a.createdAt);
}

export function statoPezzo(ultimo: Pick<InterventoPezzo, "esito" | "tipo" | "scadenza">, oggi: string): StatoPezzo {
  if (ultimo.esito === "Fuori servizio" || ultimo.tipo === "Fuori servizio") return "fuori";
  const scadenza = scadenzaStato(ultimo.scadenza, oggi);
  if (scadenza === "scaduta") return "scaduta";
  if (ultimo.esito === "Da revisionare") return "revisione";
  return scadenza;
}

export function nomePezzo(item: Pick<InterventoPezzo, "categoria" | "marca" | "modello">): string {
  return [item.categoria, [item.marca, item.modello].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || "Attrezzatura";
}

/** L'ultimo intervento di ogni pezzo. */
export function ultimiInterventi<T extends InterventoPezzo>(interventi: T[]): T[] {
  const perPezzo = new Map<string, T>();
  for (const item of interventi) {
    const chiave = chiavePezzo(item);
    const prima = perPezzo.get(chiave);
    if (!prima || piuRecente(item, prima) < 0) perPezzo.set(chiave, item);
  }
  return [...perPezzo.values()];
}
