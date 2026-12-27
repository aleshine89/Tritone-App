import { unisciChiavi, type ChiaveDelTelefono } from "./copia-chiavi";

const CHIAVE = "diving-hub-chiave-privata";
const MIA = "diving-hub-chiave-mia";
const IN_ATTESA = "diving-hub-chiave-da-copiare";
const FILE_ATTESA = "diving-hub-chiave-file-da-copiare";
const FILE_VISTO = "tritone-codice-file-visto";
// Tutte le chiavi che questo telefono ha avuto (gruppo 3): un codice incollato non cancella mai quello di prima.
const PORTACHIAVI = "tritone-portachiavi";
// La chiave della copia di sicurezza (vedi copia-chiavi.ts) e di chi è.
const COPIA = "tritone-copia-chiavi";
/** Evento: le chiavi del telefono sono cambiate (la copia sul server va aggiornata). */
export const EVENTO_CHIAVI = "tritone-chiavi-cambiate";
/** Evento: è appena nata la chiave personale (va mostrato il codice di recupero). */
export const EVENTO_CHIAVE_NUOVA = "tritone-chiave-nuova";
/** Evento: sul server c'è una copia ma il telefono non ha le chiavi (va chiesto il codice). */
export const EVENTO_CHIAVE_DA_RECUPERARE = "tritone-chiave-da-recuperare";
export const MSG_CHIAVE_DA_RECUPERARE = "Prima scrivi il tuo codice di recupero: così ritrovi le chiavi dei tuoi documenti.";

function avvisa(evento: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(evento));
}

export function leggiPortachiavi(): ChiaveDelTelefono[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(PORTACHIAVI) ?? "[]") as unknown;
    return Array.isArray(parsed) ? (parsed as ChiaveDelTelefono[]).filter((item) => item && typeof item.privata === "string" && item.privata) : [];
  } catch {
    return [];
  }
}

function scriviPortachiavi(chiavi: ChiaveDelTelefono[]) {
  localStorage.setItem(PORTACHIAVI, JSON.stringify(chiavi));
}

function ricorda(chiave: ChiaveDelTelefono) {
  scriviPortachiavi(unisciChiavi(leggiPortachiavi(), [{ ...chiave, quando: chiave.quando ?? Date.now() }]));
}

/** Tutte le chiavi del telefono: quelle in uso e quelle vecchie, senza doppioni. */
export function tutteLeChiavi(): ChiaveDelTelefono[] {
  if (typeof localStorage === "undefined") return [];
  const inUso: ChiaveDelTelefono[] = [];
  const mia = chiaveMia();
  if (mia) inUso.push({ tipo: "mia", privata: normalizzaPrivata(mia.privata), pubblica: mia.pubblica });
  const centro = localStorage.getItem(CHIAVE);
  if (centro) inUso.push({ tipo: "centro", privata: normalizzaPrivata(centro) });
  return unisciChiavi(inUso, leggiPortachiavi().map((item) => ({ ...item, privata: normalizzaPrivata(item.privata) })));
}

/** Le chiavi del centro (diving) che ci sono sul telefono. */
export function chiaviCentro(): string[] {
  return tutteLeChiavi().filter((item) => item.tipo === "centro").map((item) => item.privata);
}

/** Le chiavi personali (quella in uso per prima). */
export function chiaviMie(): string[] {
  return tutteLeChiavi().filter((item) => item.tipo === "mia").map((item) => item.privata);
}

/** Aggiunge chiavi arrivate dalla copia di sicurezza o dal titolare: se manca quella in uso, la prima diventa in uso. */
export function aggiungiChiavi(chiavi: ChiaveDelTelefono[]) {
  const prima = tutteLeChiavi().length;
  scriviPortachiavi(unisciChiavi(leggiPortachiavi(), chiavi));
  if (!chiaveMia()) {
    const mia = chiavi.find((item) => item.tipo === "mia" && item.pubblica);
    if (mia?.pubblica) localStorage.setItem(MIA, JSON.stringify({ pubblica: mia.pubblica, privata: mia.privata }));
  }
  if (!localStorage.getItem(CHIAVE)) {
    const centro = chiavi.find((item) => item.tipo === "centro");
    if (centro) localStorage.setItem(CHIAVE, centro.privata);
  }
  if (tutteLeChiavi().length !== prima) avvisa(EVENTO_CHIAVI);
}

export type CopiaLocale = { userId: string; kb: string; creata: number; controllata?: number; salvato?: boolean };

/** La chiave della copia di sicurezza che c'è su questo telefono (solo se è della persona entrata). */
export function copiaLocale(userId: string): CopiaLocale | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(COPIA) ?? "null") as CopiaLocale | null;
    return parsed && parsed.userId === userId && parsed.kb ? parsed : null;
  } catch {
    return null;
  }
}

export function salvaCopiaLocale(copia: CopiaLocale) {
  localStorage.setItem(COPIA, JSON.stringify(copia));
}

// Il telefono non crea una chiave personale nuova se sul server c'è già la copia di quella vecchia:
// prima va scritto il codice, altrimenti la copia vecchia verrebbe sostituita e i file vecchi non si aprirebbero più.
// 25/12/2026: finché il telefono non ha chiesto al server se la copia c'è (null), una chiave nuova non nasce alla cieca.
let chiaveNuovaBloccata: boolean | null = null;
export function bloccaChiaveNuova(blocca: boolean) {
  chiaveNuovaBloccata = blocca;
}

/** Uscendo dall'account: via le chiavi e la copia da questo telefono. */
export function togliTutteLeChiavi() {
  if (typeof localStorage === "undefined") return;
  for (const key of [CHIAVE, MIA, PORTACHIAVI, COPIA, FILE_VISTO]) localStorage.removeItem(key);
  if (typeof sessionStorage !== "undefined") for (const key of [IN_ATTESA, FILE_ATTESA]) sessionStorage.removeItem(key);
  chiaveNuovaBloccata = null;
}

export function chiaveSulTelefono(): string {
  if (typeof localStorage === "undefined") return "";
  return localStorage.getItem(CHIAVE) ?? "";
}

export function salvaChiaveSulTelefono(privata: string, clubId?: number) {
  const pulita = normalizzaPrivata(privata);
  const vecchia = localStorage.getItem(CHIAVE);
  if (vecchia && normalizzaPrivata(vecchia) !== pulita) ricorda({ tipo: "centro", privata: normalizzaPrivata(vecchia) });
  localStorage.setItem(CHIAVE, pulita);
  ricorda({ tipo: "centro", privata: pulita, ...(clubId ? { clubId } : {}) });
  avvisa(EVENTO_CHIAVI);
}

/** Il diving passa a un altro titolare: la chiave del centro esce da questo telefono (anche dal portachiavi). */
export function togliChiaveDalTelefono() {
  const vecchia = localStorage.getItem(CHIAVE);
  localStorage.removeItem(CHIAVE);
  if (vecchia) scriviPortachiavi(leggiPortachiavi().filter((item) => normalizzaPrivata(item.privata) !== normalizzaPrivata(vecchia)));
  avvisa(EVENTO_CHIAVI);
}

export function chiaveDaCopiare(): string {
  if (typeof sessionStorage === "undefined") return "";
  return sessionStorage.getItem(IN_ATTESA) ?? "";
}

export function tieniChiaveDaCopiare(privata: string) {
  sessionStorage.setItem(IN_ATTESA, privata);
}

export function confermaChiaveCopiata() {
  sessionStorage.removeItem(IN_ATTESA);
}

export function chiaveFileDaCopiare(): string {
  if (typeof sessionStorage === "undefined") return "";
  return sessionStorage.getItem(FILE_ATTESA) ?? "";
}

export function tieniChiaveFileDaCopiare(codice: string) {
  sessionStorage.setItem(FILE_ATTESA, codice);
}

export function confermaChiaveFileCopiata() {
  sessionStorage.removeItem(FILE_ATTESA);
}

export function codiceFileGiaSpiegato(): boolean {
  if (typeof localStorage === "undefined") return true;
  if (localStorage.getItem(FILE_VISTO) === "1") return true;
  if (chiaveMia()) {
    localStorage.setItem(FILE_VISTO, "1");
    return true;
  }
  return false;
}

export function segnaCodiceFileSpiegato() {
  localStorage.setItem(FILE_VISTO, "1");
  if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(FILE_ATTESA);
}

export function codiceFilePerCopia(): string {
  const pair = chiaveMia();
  if (!pair) return "";
  return JSON.stringify({ pubblica: pair.pubblica, privata: pair.privata });
}

function b64(bytes: ArrayBuffer): string {
  const data = new Uint8Array(bytes);
  let text = "";
  for (let i = 0; i < data.length; i += 0x8000) {
    text += String.fromCharCode(...data.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

function fromB64(value: string): ArrayBuffer {
  const text = atob(value);
  const data = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) data[i] = text.charCodeAt(i);
  return data.buffer;
}

async function importaPubblica(spki: string) {
  return crypto.subtle.importKey("spki", fromB64(spki), { name: "ECDH", namedCurve: "P-256" }, false, []);
}

async function importaPrivata(pkcs8: string) {
  return crypto.subtle.importKey("pkcs8", fromB64(pkcs8), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
}

export async function creaCoppia(): Promise<{ pubblica: string; privata: string }> {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pubblica = await crypto.subtle.exportKey("spki", pair.publicKey);
  const privata = await crypto.subtle.exportKey("pkcs8", pair.privateKey);
  return { pubblica: b64(pubblica), privata: b64(privata) };
}

async function chiaveAes(privata: CryptoKey, pubblica: CryptoKey) {
  const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: pubblica }, privata, 256);
  return crypto.subtle.importKey("raw", bits, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function cifra(pubblica: string, testo: string): Promise<string> {
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const school = await importaPubblica(pubblica);
  const aes = await chiaveAes(eph.privateKey, school);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const closed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(testo));
  const ephPub = await crypto.subtle.exportKey("spki", eph.publicKey);
  return JSON.stringify({ e: b64(ephPub), i: b64(iv.buffer), c: b64(closed) });
}

export function normalizzaPrivata(codice: string): string {
  let text = codice.trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(text.slice(start, end + 1)) as { privata?: string };
      if (parsed.privata) text = parsed.privata;
    } catch {
      const match = text.match(/"privata"\s*:\s*"([^"]+)"/);
      if (match) text = match[1];
    }
  }
  return text.replace(/\s+/g, "");
}

export async function decifra(privata: string, busta: string): Promise<string> {
  const parsed = JSON.parse(busta) as { e?: string; i?: string; c?: string };
  if (!parsed.e || !parsed.i || !parsed.c) throw new Error("Modulo illeggibile.");
  const mine = await importaPrivata(normalizzaPrivata(privata));
  const eph = await importaPubblica(parsed.e);
  const aes = await chiaveAes(mine, eph);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(parsed.i) }, aes, fromB64(parsed.c));
  return new TextDecoder().decode(plain);
}

export function chiaveMia(): { pubblica: string; privata: string } | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(MIA);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { pubblica?: string; privata?: string };
    if (!parsed.pubblica || !parsed.privata) return null;
    return { pubblica: parsed.pubblica, privata: parsed.privata };
  } catch {
    return null;
  }
}

export function salvaChiaveMia(privata: string, pubblica: string) {
  const vecchia = chiaveMia();
  if (vecchia && vecchia.privata !== privata) ricorda({ tipo: "mia", privata: vecchia.privata, pubblica: vecchia.pubblica });
  localStorage.setItem(MIA, JSON.stringify({ pubblica, privata }));
  ricorda({ tipo: "mia", privata, pubblica });
  avvisa(EVENTO_CHIAVI);
}

/** La chiave personale: se non c'è la crea (la prima volta che serve chiudere un documento) e fa vedere il codice di recupero. */
export async function assicuratiChiaveMia(): Promise<{ pubblica: string; privata: string; nuova: boolean }> {
  const presente = chiaveMia();
  if (presente) return { ...presente, nuova: false };
  if (chiaveNuovaBloccata === null) {
    // Nessuno ha ancora guardato: lo chiedo al server. Se non risponde, meglio non creare una chiave che coprirebbe la copia vecchia.
    try {
      const { statoChiavi } = await import("@/lib/chiavi.functions");
      chiaveNuovaBloccata = Boolean((await statoChiavi()).copia);
    } catch {
      throw new Error("Non riesco a controllare il tuo codice di recupero: riprova quando c'è rete.");
    }
  }
  if (chiaveNuovaBloccata) {
    avvisa(EVENTO_CHIAVE_DA_RECUPERARE);
    throw new Error(MSG_CHIAVE_DA_RECUPERARE);
  }
  const pair = await creaCoppia();
  salvaChiaveMia(pair.privata, pair.pubblica);
  avvisa(EVENTO_CHIAVE_NUOVA);
  return { ...pair, nuova: true };
}

export async function cifraFile(dataUrl: string): Promise<{ busta: string; nuova: boolean; codice: string }> {
  const pair = await assicuratiChiaveMia();
  return {
    busta: await cifra(pair.pubblica, dataUrl),
    nuova: pair.nuova,
    codice: JSON.stringify({ pubblica: pair.pubblica, privata: pair.privata }),
  };
}

/**
 * Il codice vecchio (quello lungo tra graffe) incollato a mano. Non sostituisce mai la chiave che c'è:
 * se è diversa la tiene accanto (diversa = true) e il telefono prova tutte e due.
 */
export function importaChiaveMia(codice: string): { diversa: boolean } {
  const testo = codice.trim();
  const parsed = JSON.parse(testo.slice(testo.indexOf("{"), testo.lastIndexOf("}") + 1)) as { pubblica?: string; privata?: string };
  if (!parsed.pubblica || !parsed.privata) throw new Error("Codice non valido.");
  const presente = chiaveMia();
  if (!presente) {
    salvaChiaveMia(parsed.privata, parsed.pubblica);
    return { diversa: false };
  }
  if (presente.privata === parsed.privata) return { diversa: false };
  ricorda({ tipo: "mia", privata: parsed.privata, pubblica: parsed.pubblica });
  avvisa(EVENTO_CHIAVI);
  return { diversa: true };
}

async function provaTutte(chiavi: string[], busta: string, messaggio: string): Promise<string> {
  for (const privata of chiavi) {
    try {
      return await decifra(privata, busta);
    } catch {
      // non è questa: provo la prossima
    }
  }
  throw new Error(messaggio);
}

export async function decifraFile(busta: string): Promise<string> {
  if (!busta.startsWith("{")) return busta;
  const mie = chiaviMie();
  if (!mie.length) throw new Error("Su questo telefono mancano le chiavi dei tuoi documenti.");
  const altre = tutteLeChiavi().map((item) => item.privata).filter((item) => !mie.includes(item));
  return provaTutte([...mie, ...altre], busta, "Su questo telefono mancano le chiavi dei tuoi documenti.");
}

/** Apre una busta del diving con le chiavi del centro che ci sono sul telefono (anche quelle vecchie). */
export async function decifraConCentro(busta: string): Promise<string> {
  const centro = chiaviCentro();
  if (!centro.length) throw new Error("Su questo telefono non c'è la chiave del diving.");
  return provaTutte(centro, busta, "Su questo telefono la chiave del diving non apre questi dati.");
}

/**
 * Busta per più chiavi (documenti dei soci): il file si chiude una volta sola con una chiave a caso,
 * e la chiave a caso si chiude per ognuno (diving e socio). Così il file non raddoppia.
 * Formato: { v: 2, k: [busta della chiave per ognuno], i, c }.
 */
export async function cifraPerChiavi(pubbliche: string[], testo: string): Promise<string> {
  const lista = pubbliche.filter(Boolean);
  if (!lista.length) throw new Error("Manca la chiave per chiudere il file.");
  const grezza = crypto.getRandomValues(new Uint8Array(32));
  const aes = await crypto.subtle.importKey("raw", grezza, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const chiuso = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(testo));
  const k = await Promise.all(lista.map((pubblica) => cifra(pubblica, b64(grezza.buffer))));
  return JSON.stringify({ v: 2, k, i: b64(iv.buffer), c: b64(chiuso) });
}

/** Apre una busta (anche quella per più chiavi) con le chiavi che ci sono su questo telefono: del centro e personale. */
export async function apriConChiaviDelTelefono(busta: string): Promise<string> {
  if (!busta.startsWith("{")) return busta;
  const private_ = tutteLeChiavi().map((item) => item.privata);
  if (!private_.length) throw new Error("Su questo telefono non c'è la chiave per aprire il file.");
  const parsed = JSON.parse(busta) as { v?: number; k?: string[]; i?: string; c?: string };
  if (parsed.v === 2 && Array.isArray(parsed.k) && parsed.i && parsed.c) {
    for (const chiaveChiusa of parsed.k) {
      for (const privata of private_) {
        try {
          const grezza = fromB64(await decifra(privata, chiaveChiusa));
          const aes = await crypto.subtle.importKey("raw", grezza, "AES-GCM", false, ["decrypt"]);
          const aperto = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(parsed.i) }, aes, fromB64(parsed.c));
          return new TextDecoder().decode(aperto);
        } catch {
          // non è la chiave giusta: provo la prossima
        }
      }
    }
    throw new Error("Questo file si apre solo col telefono del diving o di chi l'ha caricato.");
  }
  return provaTutte(private_, busta, "Su questo telefono non c'è la chiave per aprire il file.");
}
