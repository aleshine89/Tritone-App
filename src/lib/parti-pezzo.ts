// Attrezzatura personale (2/1/2027): un pezzo può avere dentro le sue parti, ognuna con nome, marca e matricola.
// Per esempio «Octopus»: primo stadio, secondo stadio, secondo stadio di riserva, manometro.
// Le date e il certificato restano uno solo, del pezzo intero.

export type PartePezzo = { nome: string; marca: string; matricola: string };

/** Quante parti può avere un pezzo. */
export const PARTI_MASSIMO = 12;

function corto(valore: unknown, massimo: number): string {
  return (typeof valore === "string" ? valore : typeof valore === "number" ? String(valore) : "").replace(/\s+/g, " ").trim().slice(0, massimo);
}

/**
 * Ripulisce l'elenco delle parti, da dove arrivi (il telefono, o il database come testo o come elenco):
 * restano solo le parti con un nome, con testi corti, al massimo dodici.
 */
export function leggiParti(valore: unknown): PartePezzo[] {
  let elenco: unknown = valore;
  if (typeof valore === "string") {
    try {
      elenco = JSON.parse(valore);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(elenco)) return [];
  const out: PartePezzo[] = [];
  for (const voce of elenco) {
    if (!voce || typeof voce !== "object") continue;
    const riga = voce as Record<string, unknown>;
    const nome = corto(riga.nome, 80);
    if (!nome) continue;
    out.push({ nome, marca: corto(riga.marca, 80), matricola: corto(riga.matricola, 80) });
    if (out.length >= PARTI_MASSIMO) break;
  }
  return out;
}

/** Una parte in una riga, per la copia dei dati: «Primo stadio (Marca, matricola)». */
export function parteInRiga(parte: PartePezzo): string {
  const altro = [parte.marca, parte.matricola].filter(Boolean).join(", ");
  return altro ? `${parte.nome} (${altro})` : parte.nome;
}
