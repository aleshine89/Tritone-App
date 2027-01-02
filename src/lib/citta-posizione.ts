/**
 * Dove sta una città (camera iperbarica più vicina, mappa dei diving): le parti pure, provate in citta-posizione.test.ts.
 * La domanda e la chiave della memoria sono le stesse per tutti: una città cercata una volta non si richiede più.
 */

export type PuntoCitta = { lat: number; lon: number; nome: string };

/** Spazi doppi via, al massimo 80 caratteri: com'è scritta nei Dati del diving. */
export function pulisciLuogo(valore: unknown): string {
  return String(valore ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
}

/** La domanda per la ricerca dei luoghi: «Numana, Marche». La provincia non si ripete se è già dentro la città. */
export function domandaCitta(citta: string, provincia: string): string {
  const base = pulisciLuogo(citta);
  const prov = pulisciLuogo(provincia);
  return prov && !base.toLowerCase().includes(prov.toLowerCase()) ? `${base}, ${prov}` : base;
}

/**
 * La chiave con cui la risposta resta nella memoria dei servizi.
 * «2» dal 2/1/2027: la scelta tra le risposte è cambiata (il centro abitato prima del centro del comune),
 * e le posizioni tenute con la regola di prima non si usano più.
 */
export function chiaveCitta(domanda: string): string {
  return `citta:2:${domanda.toLowerCase()}`;
}

type VoceLuogo = { display_name?: string; lat?: string; lon?: string; place_rank?: number; category?: string };

/**
 * Tra le risposte della ricerca sceglie la città: con «Ancona» arriva prima la provincia.
 * Province e regioni hanno un rango più basso (fino a 12): la città, il paese o la frazione ne hanno uno dal 13 in su.
 * Tra queste si preferisce il centro abitato («place») al confine del comune: il confine porta il centro della sua
 * area, che può cadere in campagna (Numana: tre chilometri più a sud del paese).
 */
export function scegliCitta(lista: unknown): PuntoCitta | null {
  const voci = (Array.isArray(lista) ? lista : []) as VoceLuogo[];
  const buone = voci.filter((voce) => voce && Number.isFinite(Number(voce.lat)) && Number.isFinite(Number(voce.lon)) && String(voce.lat ?? "") !== "" && String(voce.lon ?? "") !== "");
  const citta = buone.filter((voce) => Number(voce.place_rank) >= 13);
  const scelta = citta.find((voce) => voce.category === "place") ?? citta[0] ?? buone[0];
  if (!scelta) return null;
  return { lat: Number(scelta.lat), lon: Number(scelta.lon), nome: String(scelta.display_name ?? "").split(",").slice(0, 2).join(",").trim() };
}

export type DivingNelLuogo = { id: number; citta: string; provincia: string; sede: string };
/** Un paese sulla mappa dei diving, con i suoi diving. */
export type LuogoDiving = { nome: string; lat: number; lon: number; ids: number[] };

/** Due paesi nello stesso punto (fino a un centinaio di metri) sono lo stesso pallino. */
export function chiaveLuogo(luogo: { lat: number; lon: number }): string {
  return `${luogo.lat.toFixed(3)},${luogo.lon.toFixed(3)}`;
}
export type GruppoLuogo = { domanda: string; chiave: string; nome: string; ids: number[] };

/**
 * I diving raccolti per luogo: un gruppo per ogni città (o sede, se la città non è scritta).
 * `senza` sono i diving che non hanno scritto né città né sede: sulla mappa non ci possono stare.
 */
export function raccogliPerLuogo(diving: DivingNelLuogo[]): { gruppi: GruppoLuogo[]; senza: number[] } {
  const gruppi = new Map<string, GruppoLuogo>();
  const senza: number[] = [];
  for (const item of diving) {
    const base = pulisciLuogo(item.citta) || pulisciLuogo(item.sede);
    if (base.length < 2) {
      senza.push(item.id);
      continue;
    }
    const domanda = domandaCitta(base, item.provincia);
    const chiave = chiaveCitta(domanda);
    const gruppo = gruppi.get(chiave);
    if (gruppo) gruppo.ids.push(item.id);
    else gruppi.set(chiave, { domanda, chiave, nome: base, ids: [item.id] });
  }
  return { gruppi: [...gruppi.values()], senza };
}

/**
 * La risposta per la mappa: i paesi trovati (con i diving di ognuno), quanti paesi restano da cercare
 * e quanti diving sulla mappa non ci sono (paese non scritto, o cercato e non trovato).
 * `trovati` ha una voce per ogni paese già cercato: il punto, oppure `null` se non esiste.
 */
export function componiLuoghi(gruppi: GruppoLuogo[], trovati: Map<string, PuntoCitta | null>, senza: number): { luoghi: LuogoDiving[]; mancano: number; fuori: number } {
  const perPunto = new Map<string, LuogoDiving>();
  let mancano = 0;
  let fuori = senza;
  for (const gruppo of gruppi) {
    if (!trovati.has(gruppo.chiave)) {
      mancano += 1;
      continue;
    }
    const punto = trovati.get(gruppo.chiave);
    const lat = Number(punto?.lat);
    const lon = Number(punto?.lon);
    if (!punto || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      fuori += gruppo.ids.length;
      continue;
    }
    const chiave = chiaveLuogo({ lat, lon });
    const gia = perPunto.get(chiave);
    if (gia) gia.ids.push(...gruppo.ids);
    else perPunto.set(chiave, { nome: gruppo.nome, lat, lon, ids: [...gruppo.ids] });
  }
  return { luoghi: [...perPunto.values()], mancano, fuori };
}

export type PuntoSchermo = { chiave: string; nome: string; x: number; y: number; quanti: number };
export type Grappolo = { chiavi: string[]; quanti: number };

/**
 * Paesi vicini (Numana e Sirolo visti da lontano) sullo schermo si coprirebbero e quello sotto non si toccherebbe più:
 * i pallini più vicini di `raggio` punti diventano un grappolo solo, col totale dei diving.
 * Il primo di ogni grappolo è il paese con più diving (a parità, in ordine alfabetico): dà il nome al grappolo.
 */
export function raggruppaVicini(punti: PuntoSchermo[], raggio: number): Grappolo[] {
  const ordinati = [...punti].sort((a, b) => b.quanti - a.quanti || a.nome.localeCompare(b.nome, "it") || a.chiave.localeCompare(b.chiave));
  const grappoli: { capo: PuntoSchermo; chiavi: string[]; quanti: number }[] = [];
  for (const punto of ordinati) {
    const vicino = grappoli.find((voce) => Math.hypot(voce.capo.x - punto.x, voce.capo.y - punto.y) < raggio);
    if (vicino) {
      vicino.chiavi.push(punto.chiave);
      vicino.quanti += punto.quanti;
    } else grappoli.push({ capo: punto, chiavi: [punto.chiave], quanti: punto.quanti });
  }
  return grappoli.map((voce) => ({ chiavi: voce.chiavi, quanti: voce.quanti }));
}
