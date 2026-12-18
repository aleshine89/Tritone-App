/**
 * Codice di recupero e copia di sicurezza delle chiavi (gruppo 3, 18/12/2026).
 * Solo crittografia, niente React né server: così si prova con `node --test`.
 *
 * Come funziona:
 * - Il telefono crea una «chiave della copia» K (32 byte a caso) e la tiene in memoria locale.
 * - L'elenco delle chiavi del telefono (portachiavi: personali vecchie e nuove, del centro) si chiude con K
 *   e va sul server. Quando le chiavi cambiano il telefono lo richiude con K e lo rimanda: il codice non serve.
 * - K si chiude una volta con una chiave ricavata dal codice di recupero (PBKDF2-SHA256, 600.000 giri, sale a caso)
 *   e va sul server anche lei. Il codice lo vede solo la persona: il server ha solo testo cifrato.
 * - Telefono nuovo: scrivi il codice → si ricava la chiave → si apre K → si apre il portachiavi.
 * - Codice nuovo: si richiude la stessa K con il codice nuovo; il portachiavi non cambia.
 */

export type ChiaveDelTelefono = {
  tipo: "mia" | "centro";
  privata: string;
  pubblica?: string;
  clubId?: number;
  quando?: number;
};

export type CopiaChiusa = { sale: string; giri: number; chiaveChiusa: string };

// Alfabeto di Crockford: niente I, L, O, U, che si confondono. 24 lettere × 5 bit = 120 bit.
export const ALFABETO = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const LUNGHEZZA_CODICE = 24;
export const GIRI = 600_000;

function b64(bytes: ArrayBuffer | Uint8Array): string {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text = "";
  for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(text);
}

function daB64(value: string): Uint8Array<ArrayBuffer> {
  const text = atob(value);
  const data = new Uint8Array(new ArrayBuffer(text.length));
  for (let i = 0; i < text.length; i += 1) data[i] = text.charCodeAt(i);
  return data;
}

/** Codice nuovo: 24 caratteri a caso (120 bit). */
export function creaCodice(): string {
  const byte = crypto.getRandomValues(new Uint8Array(15));
  let bit = 0;
  let accumulo = 0;
  let codice = "";
  for (const b of byte) {
    accumulo = (accumulo << 8) | b;
    bit += 8;
    while (bit >= 5) {
      codice += ALFABETO[(accumulo >> (bit - 5)) & 31];
      bit -= 5;
    }
    accumulo &= (1 << bit) - 1;
  }
  return codice;
}

/** «K7PM3XQA…» → «K7PM-3XQA-…», a gruppi di quattro. */
export function formattaCodice(codice: string): string {
  return (codice.match(/.{1,4}/g) ?? []).join("-");
}

/** Toglie spazi e trattini, mette in maiuscolo e corregge le lettere che si confondono (O→0, I e L→1). "" se non è un codice. */
export function normalizzaCodice(testo: string): string {
  const pulito = testo
    .toUpperCase()
    .replace(/[\s\-_.]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (pulito.length !== LUNGHEZZA_CODICE) return "";
  for (const lettera of pulito) if (!ALFABETO.includes(lettera)) return "";
  return pulito;
}

/** Il testo incollato è un codice vecchio (quello lungo tra graffe)? */
export function sembraCodiceVecchio(testo: string): boolean {
  return testo.includes("{") && testo.includes("privata");
}

async function chiaveDalCodice(codice: string, sale: Uint8Array<ArrayBuffer>, giri: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalizzaCodice(codice)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sale, iterations: giri }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function chiudiAes(chiave: CryptoKey, dati: Uint8Array<ArrayBuffer>): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const chiuso = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, chiave, dati);
  return `${b64(iv)}.${b64(chiuso)}`;
}

async function apriAes(chiave: CryptoKey, testo: string): Promise<Uint8Array<ArrayBuffer>> {
  const [iv, chiuso] = testo.split(".");
  if (!iv || !chiuso) throw new Error("Copia illeggibile.");
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: daB64(iv) }, chiave, daB64(chiuso)));
}

async function chiaveAes(kb: string, usi: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", daB64(kb), "AES-GCM", false, usi);
}

/** La chiave della copia, nuova (base64). */
export function creaChiaveCopia(): string {
  return b64(crypto.getRandomValues(new Uint8Array(32)));
}

/** Chiude la chiave della copia con il codice di recupero. */
export async function chiudiChiaveCopia(kb: string, codice: string, giri = GIRI): Promise<CopiaChiusa> {
  if (!normalizzaCodice(codice)) throw new Error("Codice non valido.");
  const sale = crypto.getRandomValues(new Uint8Array(16));
  const chiave = await chiaveDalCodice(codice, sale, giri);
  return { sale: b64(sale), giri, chiaveChiusa: await chiudiAes(chiave, daB64(kb)) };
}

/** Riapre la chiave della copia con il codice. Se il codice è sbagliato lancia «Codice non giusto.». */
export async function apriChiaveCopia(copia: CopiaChiusa, codice: string): Promise<string> {
  if (!normalizzaCodice(codice)) throw new Error("Codice non valido.");
  const chiave = await chiaveDalCodice(codice, daB64(copia.sale), copia.giri);
  try {
    return b64(await apriAes(chiave, copia.chiaveChiusa));
  } catch {
    throw new Error("Codice non giusto.");
  }
}

export async function chiudiPortachiavi(kb: string, chiavi: ChiaveDelTelefono[]): Promise<string> {
  return chiudiAes(await chiaveAes(kb, ["encrypt"]), new TextEncoder().encode(JSON.stringify({ v: 1, chiavi })));
}

export async function apriPortachiavi(kb: string, testo: string): Promise<ChiaveDelTelefono[]> {
  const aperto = JSON.parse(new TextDecoder().decode(await apriAes(await chiaveAes(kb, ["decrypt"]), testo))) as { chiavi?: unknown };
  return Array.isArray(aperto.chiavi) ? (aperto.chiavi as ChiaveDelTelefono[]).filter((item) => item && typeof item.privata === "string" && item.privata) : [];
}

/** Unisce due elenchi senza doppioni (stessa privata = stessa chiave). Il primo elenco ha la precedenza. */
export function unisciChiavi(prima: ChiaveDelTelefono[], dopo: ChiaveDelTelefono[]): ChiaveDelTelefono[] {
  const visti = new Set<string>();
  const fuori: ChiaveDelTelefono[] = [];
  for (const chiave of [...prima, ...dopo]) {
    if (!chiave?.privata || visti.has(chiave.privata)) continue;
    visti.add(chiave.privata);
    fuori.push(chiave);
  }
  return fuori;
}

/** La chiave pubblica (spki, base64) che va con una privata (pkcs8, base64): serve a controllare che una chiave sia quella giusta. */
export async function pubblicaDaPrivata(privata: string): Promise<string> {
  const chiave = await crypto.subtle.importKey("pkcs8", daB64(privata), { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const jwk = await crypto.subtle.exportKey("jwk", chiave);
  const pubblica = await crypto.subtle.importKey("jwk", { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true }, { name: "ECDH", namedCurve: "P-256" }, true, []);
  return b64(await crypto.subtle.exportKey("spki", pubblica));
}

/** Impronta della chiave della copia (SHA-256): il server la usa per riconoscere un telefono con una copia vecchia. */
export async function improntaChiaveCopia(kb: string): Promise<string> {
  return b64(await crypto.subtle.digest("SHA-256", daB64(kb)));
}

/**
 * Cassaforte del telefono (18/12/2026): uscendo, le chiavi restano sul telefono chiuse con una chiave casuale
 * che sta solo sul server (una per persona e telefono). Rientrando con lo stesso account il server la ridà
 * e le chiavi tornano senza codice di recupero. Dentro c'è anche la chiave della copia (copia), così la copia
 * di sicurezza continua ad aggiornarsi senza chiedere il codice.
 */
export type ContenutoCassaforte<C = unknown> = { userId: string; chiavi: ChiaveDelTelefono[]; copia: C | null };

export async function chiudiCassaforte<C>(chiave: string, contenuto: ContenutoCassaforte<C>): Promise<string> {
  return chiudiAes(await chiaveAes(chiave, ["encrypt"]), new TextEncoder().encode(JSON.stringify({ v: 1, ...contenuto })));
}

/** Apre la cassaforte; lancia se la chiave non è quella giusta o se è di un'altra persona. */
export async function apriCassaforte<C>(chiave: string, testo: string, userId: string): Promise<ContenutoCassaforte<C>> {
  const aperto = JSON.parse(new TextDecoder().decode(await apriAes(await chiaveAes(chiave, ["decrypt"]), testo))) as Partial<ContenutoCassaforte<C>>;
  if (aperto.userId !== userId) throw new Error("Cassaforte di un'altra persona.");
  const chiavi = Array.isArray(aperto.chiavi) ? aperto.chiavi.filter((item) => item && typeof item.privata === "string" && item.privata) : [];
  return { userId, chiavi, copia: aperto.copia ?? null };
}

/** Id casuale del telefono (32 cifre esadecimali). */
export function creaIdTelefono(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
