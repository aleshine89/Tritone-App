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

/**
 * Le categorie di un pezzo, nell'ordine dei reparti. Un elenco solo per il modulo a mano, per «Tanti pezzi uguali»
 * e per il foglio Excel: una categoria nuova si aggiunge qui e al suo reparto.
 */
export const CATEGORIE = [
  "Bombola",
  "GAV",
  "Erogatore 1° stadio",
  "2° stadio",
  "Octopus",
  "Manometro / console",
  "Pinne",
  "Muta",
  "Computer",
  "Unità ossigeno",
  "Cassetta pronto soccorso",
  "Altro",
] as const;

export type Reparto = { id: string; nome: string; categorie: readonly string[]; sempre: boolean };

/**
 * I reparti del registro (2/1/2027, sua richiesta): bombole, GAV, erogatori, pinne e mute si vedono sempre;
 * gli altri solo se il centro ha quei pezzi, così non sparisce niente. Un erogatore completo sta tutto in «Erogatori»
 * (primo stadio, secondo stadio, octopus, manometro).
 */
export const REPARTI: readonly Reparto[] = [
  { id: "bombole", nome: "Bombole", categorie: ["Bombola"], sempre: true },
  { id: "gav", nome: "GAV", categorie: ["GAV"], sempre: true },
  { id: "erogatori", nome: "Erogatori", categorie: ["Erogatore 1° stadio", "2° stadio", "Octopus", "Manometro / console"], sempre: true },
  { id: "pinne", nome: "Pinne", categorie: ["Pinne"], sempre: true },
  { id: "mute", nome: "Mute", categorie: ["Muta"], sempre: true },
  { id: "computer", nome: "Computer", categorie: ["Computer"], sempre: false },
  { id: "soccorso", nome: "Ossigeno e primo soccorso", categorie: ["Unità ossigeno", "Cassetta pronto soccorso"], sempre: false },
  { id: "altro", nome: "Altro", categorie: ["Altro"], sempre: false },
];

const piana = (valore: string) => valore.trim().toLowerCase();

// Per le categorie scritte a mano nei registri di prima («Erogatore», «Bombola 12 l»): la parola dice il reparto.
const PAROLE: [RegExp, string][] = [
  [/bombol|cilindr/, "bombole"],
  [/(^|\s)(gav|jacket|bcd)(\s|$)/, "gav"],
  [/erogator|stadio|octopus|manometr|console/, "erogatori"],
  [/(^|\s)pinn[ae](\s|$)/, "pinne"],
  [/(^|\s)mut[ae](\s|$)|stagn/, "mute"],
  [/computer/, "computer"],
  [/ossigen|soccorso/, "soccorso"],
];

/** Il reparto di una categoria; quella che non conosco (o vuota) sta in «Altro». */
export function repartoDi(categoria: string): Reparto {
  const cercata = piana(categoria);
  const esatto = REPARTI.find((reparto) => reparto.categorie.some((c) => piana(c) === cercata));
  if (esatto) return esatto;
  const parola = PAROLE.find(([regola]) => regola.test(cercata))?.[1];
  return REPARTI.find((reparto) => reparto.id === parola) ?? REPARTI[REPARTI.length - 1];
}

/**
 * Cosa c'era scritto nel foglio quando la categoria non era tra le nostre: il carico da Excel la lascia nelle note
 * come «Categoria: Maschere». Serve a dire che cos'è un pezzo finito in «Altro».
 */
export function categoriaScritta(note: string): string {
  const trovata = /(?:^|\s·\s)Categoria:\s*([^·]+?)\s*(?=\s·\s|$)/i.exec(note);
  return trovata ? trovata[1].trim().slice(0, 40) : "";
}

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

/**
 * Il nome di un pezzo dentro il suo reparto: dove la categoria è una sola (bombole, GAV, pinne, mute) non si ripete
 * a ogni riga e resta marca e modello; in «Altro» si dice quello che era scritto nel foglio, se c'è.
 */
export function nomeNelReparto(item: Pick<InterventoPezzo, "categoria" | "marca" | "modello"> & { note?: string }): string {
  const reparto = repartoDi(item.categoria);
  const marca = [item.marca, item.modello].filter(Boolean).join(" ");
  if (reparto.id === "altro") {
    const scritta = categoriaScritta(item.note ?? "");
    return [scritta || (piana(item.categoria) === "altro" ? "" : item.categoria.trim()), marca].filter(Boolean).join(" · ") || "Attrezzatura";
  }
  if (reparto.categorie.length === 1 && marca) return marca;
  return nomePezzo(item);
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
