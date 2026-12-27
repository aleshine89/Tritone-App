// «Scarica i miei dati» (25/12/2026): tipi comuni, la cartella compressa e la pagina «Leggimi».
// Niente server qui: il server dà le sezioni, il telefono apre i file chiusi e prepara la cartella.

export type Campo = { k: string; etichetta: string; valore?: string };
export type Tabella = { colonne: Campo[]; righe: Array<Record<string, string>> };
export type Sezione = { id: string; titolo: string; campi: Campo[]; tabella?: Tabella; cifrata?: { busta: string } };
/** Un file da prendere. Con `unisci` il contenuto (aperto) è un elenco di campi che va dentro una riga di una sezione. */
export type FileCopia = { percorso: string; tabella: string; id: string; campo?: string; cifrato: boolean; unisci?: Unisci };
export type Unisci = { sezione: string; riga: number; colonna: string; etichette: Record<string, string> };
export type CopiaDati = { versione: number; creato: string; lingua: "it" | "en"; persona: string; titolo?: string; sezioni: Sezione[]; file: FileCopia[] };

/** Date e ore come le vede chi legge, in Italia: il database dà oggetti Date o testi ISO. */
const ROMA_GIORNO = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
const ROMA_ORA = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hour12: false });
const comeData = (v: unknown): Date | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(v)) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
};
export function giornoRoma(v: unknown): string {
  const d = comeData(v);
  if (d) return ROMA_GIORNO.format(d);
  return typeof v === "string" ? v.slice(0, 10) : "";
}
export function quandoRoma(v: unknown): string {
  const d = comeData(v);
  if (d) return `${ROMA_GIORNO.format(d)} ${ROMA_ORA.format(d)}`;
  return typeof v === "string" ? v.slice(0, 16).replace("T", " ") : "";
}

export const campo = (k: string, etichetta: string, valore?: string): Campo => (valore === undefined ? { k, etichetta } : { k, etichetta, valore });
export const sezione = (id: string, titolo: string, campi: Campo[], tabella?: Tabella, cifrata?: { busta: string }): Sezione => ({ id, titolo, campi, ...(tabella ? { tabella } : {}), ...(cifrata ? { cifrata } : {}) });

const ANAGRAFICA: Record<string, [string, string]> = {
  nome: ["Nome", "First name"],
  cognome: ["Cognome", "Last name"],
  codice_fiscale: ["Codice fiscale", "Tax code"],
  data_nascita: ["Data di nascita", "Date of birth"],
  luogo_nascita: ["Luogo di nascita", "Place of birth"],
  sesso: ["Sesso", "Sex"],
  cittadinanza: ["Cittadinanza", "Citizenship"],
  indirizzo: ["Indirizzo", "Address"],
  cap: ["CAP", "Postcode"],
  citta: ["Città", "City"],
  provincia: ["Provincia", "Province"],
  telefono: ["Telefono", "Phone"],
  email: ["Email", "Email"],
  tipo_documento: ["Documento", "ID document"],
  numero_documento: ["Numero del documento", "Document number"],
  emergenza_nome: ["Contatto di emergenza", "Emergency contact"],
  emergenza_telefono: ["Telefono di emergenza", "Emergency phone"],
  emergenza_rapporto: ["Rapporto", "Relationship"],
  didattica: ["Didattica", "Agency"],
  didattica_specifica: ["Didattica (altra)", "Agency (other)"],
  livello: ["Livello", "Level"],
  numero_brevetto: ["Numero brevetto", "Certification number"],
  data_rilascio: ["Rilascio brevetto", "Certification issued"],
  istruttore_rilascio: ["Istruttore", "Instructor"],
  immersioni_totali: ["Immersioni totali", "Total dives"],
  profondita_massima: ["Profondità massima", "Maximum depth"],
  specialita: ["Specialità", "Specialties"],
  specialita_altra: ["Altre specialità", "Other specialties"],
};

/** L'anagrafica aperta diventa una sezione come le altre. */
export function campiAnagrafica(dati: Record<string, unknown>, en: boolean): Campo[] {
  return Object.entries(dati)
    .filter(([, v]) => typeof v === "string" && v.trim())
    .map(([k, v]) => campo(k, ANAGRAFICA[k]?.[en ? 1 : 0] ?? k, String(v)));
}

const T = {
  titolo: ["I miei dati su Tritone", "My data on Tritone"],
  creata: ["Copia creata il", "Copy made on"],
  indice: ["Contenuto", "Contents"],
  cartella: [
    "In questa cartella: questa pagina, il file dati.json con gli stessi dati (per portarli in un'altra app) e le cartelle con i file.",
    "In this folder: this page, the file dati.json with the same data (to take them to another app) and the folders with the files.",
  ],
  mancano: ["File non inclusi", "Files not included"],
  chiusa: ["Questa sezione è chiusa con la tua chiave e su questo telefono la chiave non c'è. Scarica la copia dal telefono dove hai la chiave.", "This section is locked with your key, and the key isn't on this phone. Download the copy from the phone that has your key."],
  chiusaCentro: ["chiusa con la chiave del diving, che su questo telefono non c'è", "locked with the dive centre key, which isn't on this phone"],
  vuoto: ["Niente.", "Nothing."],
} as const;

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Il testo protetto, con i percorsi dei file della cartella trasformati in link. */
const valoreHtml = (v: string, file: Set<string>): string => {
  let out = esc(v);
  if (!v.includes("/") && !file.has(v)) return out;
  for (const p of [...file].filter((p) => v.includes(p)).sort((a, b) => b.length - a.length)) out = out.split(esc(p)).join(`<a href="${esc(encodeURI(p))}">${esc(p)}</a>`);
  return out;
};

export function paginaLeggimi(copia: CopiaDati, mancanti: Array<{ percorso: string; motivo: string }>, altri: string[] = []): string {
  const en = copia.lingua === "en";
  const tr = (k: keyof typeof T) => T[k][en ? 1 : 0];
  const presenti = new Set([...copia.file.filter((f) => !f.unisci).map((f) => f.percorso).filter((p) => !mancanti.some((m) => m.percorso === p)), ...altri]);
  const quando = new Date(copia.creato).toLocaleString(en ? "en-GB" : "it-IT", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Rome" });
  const blocchi = copia.sezioni.map((s) => {
    let corpo = "";
    const campi = s.campi.filter((c) => c.valore);
    if (campi.length) corpo += `<dl>${campi.map((c) => `<dt>${esc(c.etichetta)}</dt><dd>${valoreHtml(c.valore ?? "", presenti)}</dd>`).join("")}</dl>`;
    if (s.cifrata) corpo += `<p class="nota">${esc(tr("chiusa"))}</p>`;
    if (s.tabella && s.tabella.righe.length) {
      const colonne = s.tabella.colonne.filter((c) => s.tabella?.righe.some((r) => String(r[c.k] ?? "").trim()));
      if (colonne.length > 7) {
        // tante colonne (il logbook): una scheda per riga, si legge meglio anche stampata
        corpo += s.tabella.righe
          .map((r) => `<div class="scheda">${colonne.filter((c) => String(r[c.k] ?? "").trim()).map((c) => `<p><b>${esc(c.etichetta)}</b> ${valoreHtml(String(r[c.k]), presenti)}</p>`).join("")}</div>`)
          .join("");
      } else {
        corpo += `<table><thead><tr>${colonne.map((c) => `<th>${esc(c.etichetta)}</th>`).join("")}</tr></thead><tbody>${s.tabella.righe.map((r) => `<tr>${colonne.map((c) => `<td>${valoreHtml(String(r[c.k] ?? ""), presenti)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      }
    }
    return `<section id="${esc(s.id)}"><h2>${esc(s.titolo)}</h2>${corpo || `<p class="nota">${esc(tr("vuoto"))}</p>`}</section>`;
  });
  const mancano = mancanti.length ? `<section><h2>${esc(tr("mancano"))}</h2><ul>${mancanti.map((m) => `<li>${esc(m.percorso)}: ${esc(m.motivo)}</li>`).join("")}</ul></section>` : "";
  return `<!DOCTYPE html><html lang="${copia.lingua}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(copia.titolo ?? tr("titolo"))}</title><style>
body{font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#122028;max-width:60rem;margin:0 auto;padding:1.5rem}
h1{font-size:1.8rem;margin:0}h2{font-size:1.25rem;margin:2rem 0 .6rem;padding-bottom:.3rem;border-bottom:2px solid #0f766e;color:#0f4f4a}
.sotto{color:#4e6168;margin:.3rem 0 1rem}nav ol{columns:2;padding-left:1.2rem}nav a,a{color:#0f766e}
dl{display:grid;grid-template-columns:minmax(10rem,auto) 1fr;gap:.3rem 1rem;margin:0}dt{color:#4e6168}dd{margin:0;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%;font-size:.9rem;display:block;overflow-x:auto}th,td{border:1px solid #d3dde0;padding:.35rem .5rem;text-align:left;vertical-align:top;min-width:6rem;overflow-wrap:break-word}th{background:#eef4f4}
.scheda{border:1px solid #d3dde0;border-radius:.6rem;padding:.6rem .9rem;margin:.6rem 0;break-inside:avoid}.scheda p{margin:.15rem 0}.scheda b{color:#4e6168;font-weight:600;margin-right:.3rem}
.nota{color:#8a5610}@media print{nav{display:none}a{color:inherit}}
</style></head><body><h1>${esc(copia.titolo ?? tr("titolo"))}</h1><p class="sotto">${esc(copia.persona)} · ${esc(tr("creata"))} ${esc(quando)}</p><p>${esc(tr("cartella"))}</p>
<nav><h2>${esc(tr("indice"))}</h2><ol>${copia.sezioni.map((s) => `<li><a href="#${esc(s.id)}">${esc(s.titolo)}</a></li>`).join("")}</ol></nav>
${blocchi.join("\n")}${mancano}</body></html>`;
}

/** Gli stessi dati per le macchine: una voce per sezione, chiavi fisse. */
export function datiJson(copia: CopiaDati): string {
  const out: Record<string, unknown> = { tritone: "copia dei dati", versione: copia.versione, creato: copia.creato, persona: copia.persona };
  for (const s of copia.sezioni) {
    const voce: Record<string, unknown> = {};
    const campi = s.campi.filter((c) => c.valore);
    if (campi.length) voce.campi = Object.fromEntries(campi.map((c) => [c.k, c.valore]));
    if (s.tabella?.righe.length) voce.righe = s.tabella.righe;
    out[s.id] = voce;
  }
  return JSON.stringify(out, null, 2);
}

/** data:...;base64,xxx (o testo) in byte. */
export function byteDaDato(dato: string): Uint8Array {
  const m = /^data:[^,]*?(;base64)?,/.exec(dato);
  if (!m) return new TextEncoder().encode(dato);
  const corpo = dato.slice(m[0].length);
  if (!m[1]) return new TextEncoder().encode(decodeURIComponent(corpo));
  const bin = atob(corpo);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ZIP senza compressione (le foto sono già compresse): intestazioni locali, indice centrale, fine.
const TAB_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(dati: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < dati.length; i++) c = TAB_CRC[(c ^ dati[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function creaZip(voci: Array<{ nome: string; dati: Uint8Array }>, quando = new Date()): Uint8Array {
  const ora = ((quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1)) & 0xffff;
  const data = (((quando.getFullYear() - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate()) & 0xffff;
  const parti: Uint8Array[] = [];
  const centrale: Uint8Array[] = [];
  let posizione = 0;
  for (const voce of voci) {
    const nome = new TextEncoder().encode(voce.nome);
    const crc = crc32(voce.dati);
    const locale = new DataView(new ArrayBuffer(30));
    locale.setUint32(0, 0x04034b50, true);
    locale.setUint16(4, 20, true);
    locale.setUint16(6, 0x0800, true); // nomi in UTF-8
    locale.setUint16(8, 0, true);
    locale.setUint16(10, ora, true);
    locale.setUint16(12, data, true);
    locale.setUint32(14, crc, true);
    locale.setUint32(18, voce.dati.length, true);
    locale.setUint32(22, voce.dati.length, true);
    locale.setUint16(26, nome.length, true);
    locale.setUint16(28, 0, true);
    parti.push(new Uint8Array(locale.buffer), nome, voce.dati);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, ora, true);
    c.setUint16(14, data, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, voce.dati.length, true);
    c.setUint32(24, voce.dati.length, true);
    c.setUint16(28, nome.length, true);
    c.setUint32(42, posizione, true);
    centrale.push(new Uint8Array(c.buffer), nome);
    posizione += 30 + nome.length + voce.dati.length;
  }
  const lungCentrale = centrale.reduce((s, p) => s + p.length, 0);
  const fine = new DataView(new ArrayBuffer(22));
  fine.setUint32(0, 0x06054b50, true);
  fine.setUint16(8, voci.length, true);
  fine.setUint16(10, voci.length, true);
  fine.setUint32(12, lungCentrale, true);
  fine.setUint32(16, posizione, true);
  const tutto = [...parti, ...centrale, new Uint8Array(fine.buffer)];
  const out = new Uint8Array(tutto.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of tutto) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/**
 * Prepara la cartella: apre l'anagrafica, prende i file uno alla volta (aprendo quelli chiusi), scrive Leggimi e dati.json.
 * `prendi` chiede un file al server, `apri` apre una busta con le chiavi del telefono.
 */
export async function preparaCopia(
  copia: CopiaDati,
  prendi: (f: FileCopia) => Promise<string>,
  apri: (busta: string) => Promise<string>,
  avanzamento?: (fatti: number, totale: number) => void,
): Promise<{ zip: Uint8Array; mancanti: Array<{ percorso: string; motivo: string }> }> {
  const en = copia.lingua === "en";
  const sezioni: Sezione[] = [];
  for (const s of copia.sezioni) {
    if (!s.cifrata) {
      sezioni.push(s);
      continue;
    }
    try {
      const dati = JSON.parse(await apri(s.cifrata.busta)) as Record<string, unknown>;
      sezioni.push({ id: s.id, titolo: s.titolo, campi: campiAnagrafica(dati, en) });
    } catch {
      sezioni.push({ ...s, cifrata: { busta: "" } });
    }
  }
  const pronta: CopiaDati = { ...copia, sezioni };
  const voci: Array<{ nome: string; dati: Uint8Array }> = [];
  const mancanti: Array<{ percorso: string; motivo: string }> = [];
  let fatti = 0;
  for (const f of copia.file) {
    if (f.unisci) {
      await unisciCampi(f, f.unisci, sezioni, voci, prendi, apri, en);
      avanzamento?.(++fatti, copia.file.length);
      continue;
    }
    try {
      let dato = await prendi(f);
      if (f.cifrato || dato.startsWith("{\"")) {
        try {
          dato = await apri(dato);
        } catch {
          if (f.cifrato) throw new Error(en ? "locked with your key, which isn't on this phone" : "chiuso con la tua chiave, che su questo telefono non c'è");
        }
      }
      voci.push({ nome: f.percorso, dati: byteDaDato(dato) });
    } catch (reason) {
      mancanti.push({ percorso: f.percorso, motivo: reason instanceof Error ? reason.message : String(reason) });
    }
    avanzamento?.(++fatti, copia.file.length);
  }
  const leggimi = en ? "Read me.html" : "Leggimi.html";
  voci.unshift({ nome: "dati.json", dati: new TextEncoder().encode(datiJson(pronta)) });
  const altri = voci.map((v) => v.nome).filter((nome) => !copia.file.some((f) => f.percorso === nome));
  voci.unshift({ nome: leggimi, dati: new TextEncoder().encode(paginaLeggimi(pronta, mancanti, altri)) });
  return { zip: creaZip(voci), mancanti };
}

/** Una busta di campi (la parte riservata di una scheda): i testi vanno nella riga, le foto e le firme diventano file. */
async function unisciCampi(
  f: FileCopia,
  u: Unisci,
  sezioni: Sezione[],
  voci: Array<{ nome: string; dati: Uint8Array }>,
  prendi: (f: FileCopia) => Promise<string>,
  apri: (busta: string) => Promise<string>,
  en: boolean,
) {
  const riga = sezioni.find((s) => s.id === u.sezione)?.tabella?.righe[u.riga];
  if (!riga) return;
  const pezzi: string[] = [];
  try {
    const campi = JSON.parse(await apri(await prendi(f))) as Record<string, unknown>;
    for (const [k, v] of Object.entries(campi)) {
      const s = typeof v === "string" ? v : v == null ? "" : JSON.stringify(v);
      if (!s.trim()) continue;
      const etichetta = u.etichette[k] ?? k;
      if (s.startsWith("data:")) {
        const tipo = s.slice(5, s.indexOf(";") > 0 ? s.indexOf(";") : s.indexOf(","));
        const est = tipo.includes("png") ? "png" : tipo.includes("pdf") ? "pdf" : tipo.includes("jpeg") || tipo.includes("jpg") ? "jpg" : (tipo.split("/")[1] ?? "bin");
        const nome = `${f.percorso}-${k.replace(/[^a-z0-9_]/gi, "")}.${est}`;
        voci.push({ nome, dati: byteDaDato(s) });
        pezzi.push(`${etichetta}: ${nome}`);
      } else pezzi.push(`${etichetta}: ${s}`);
    }
  } catch {
    pezzi.push(T.chiusaCentro[en ? 1 : 0]);
  }
  riga[u.colonna] = [riga[u.colonna], ...pezzi].filter(Boolean).join(" | ");
}

/** Fa scaricare la cartella compressa. */
export function scaricaZip(zip: Uint8Array, nome: string) {
  const blob = new Blob([zip as BlobPart], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
