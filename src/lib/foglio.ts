// Lettura di fogli Excel (.xlsx) e CSV nel telefono, senza librerie (26/12/2026).
// La usano il registro attrezzatura e il trasloco dei soci.

export function piega(testo: string): string {
  return testo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9°]+/g, " ")
    .trim();
}

/** Matricole scritte una per riga (o separate da virgola o punto e virgola), senza doppioni. */

/* ---------- lettura del foglio ---------- */

function righeCsv(testo: string): string[][] {
  const pulito = testo.replace(/^﻿/, "");
  const prima = pulito.split(/\r?\n/, 1)[0] ?? "";
  const sep = (prima.match(/;/g)?.length ?? 0) >= (prima.match(/,/g)?.length ?? 0) ? ";" : ",";
  const righe: string[][] = [];
  let riga: string[] = [];
  let campo = "";
  let virgolette = false;
  for (let i = 0; i < pulito.length; i++) {
    const c = pulito[i];
    if (virgolette) {
      if (c === '"' && pulito[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') virgolette = false;
      else campo += c;
    } else if (c === '"') virgolette = true;
    else if (c === sep) {
      riga.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && pulito[i + 1] === "\n") i++;
      riga.push(campo);
      righe.push(riga);
      riga = [];
      campo = "";
    } else campo += c;
  }
  if (campo || riga.length) {
    riga.push(campo);
    righe.push(riga);
  }
  return righe.filter((r) => r.some((v) => v.trim()));
}

async function voceZip(dati: Uint8Array, nome: string): Promise<string | null> {
  const vista = new DataView(dati.buffer, dati.byteOffset, dati.byteLength);
  let fine = -1;
  for (let i = dati.length - 22; i >= Math.max(0, dati.length - 66000); i--) {
    if (vista.getUint32(i, true) === 0x06054b50) {
      fine = i;
      break;
    }
  }
  if (fine < 0) throw new Error("Il file non è un Excel valido.");
  const quante = vista.getUint16(fine + 10, true);
  let p = vista.getUint32(fine + 16, true);
  for (let n = 0; n < quante; n++) {
    if (vista.getUint32(p, true) !== 0x02014b50) break;
    const metodo = vista.getUint16(p + 10, true);
    const compresso = vista.getUint32(p + 20, true);
    const lungNome = vista.getUint16(p + 28, true);
    const lungExtra = vista.getUint16(p + 30, true);
    const lungNota = vista.getUint16(p + 32, true);
    const locale = vista.getUint32(p + 42, true);
    const qui = new TextDecoder().decode(dati.subarray(p + 46, p + 46 + lungNome));
    p += 46 + lungNome + lungExtra + lungNota;
    if (qui !== nome) continue;
    const inizio = locale + 30 + vista.getUint16(locale + 26, true) + vista.getUint16(locale + 28, true);
    const pezzo = dati.subarray(inizio, inizio + compresso);
    if (metodo === 0) return new TextDecoder().decode(pezzo);
    if (metodo !== 8 || typeof DecompressionStream === "undefined") throw new Error("Questo Excel non si apre qui: salvalo come CSV e riprova.");
    const flusso = new Blob([pezzo.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(flusso).text();
  }
  return null;
}

function colonna(rif: string): number {
  const lettere = /^[A-Z]+/.exec(rif)?.[0] ?? "A";
  let n = 0;
  for (const l of lettere) n = n * 26 + (l.charCodeAt(0) - 64);
  return n - 1;
}

async function righeXlsx(dati: Uint8Array): Promise<string[][]> {
  const parser = new DOMParser();
  const condivise: string[] = [];
  const testiCondivisi = await voceZip(dati, "xl/sharedStrings.xml");
  if (testiCondivisi) {
    const doc = parser.parseFromString(testiCondivisi, "application/xml");
    for (const si of Array.from(doc.getElementsByTagName("si"))) {
      condivise.push(Array.from(si.getElementsByTagName("t")).map((t) => t.textContent ?? "").join(""));
    }
  }
  const foglio = await voceZip(dati, "xl/worksheets/sheet1.xml");
  if (!foglio) throw new Error("Nel file non trovo il primo foglio.");
  const doc = parser.parseFromString(foglio, "application/xml");
  const righe: string[][] = [];
  for (const r of Array.from(doc.getElementsByTagName("row"))) {
    const riga: string[] = [];
    for (const c of Array.from(r.getElementsByTagName("c"))) {
      const tipo = c.getAttribute("t") ?? "";
      const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const valore =
        tipo === "s" ? (condivise[Number(v)] ?? "") : tipo === "inlineStr" ? Array.from(c.getElementsByTagName("t")).map((t) => t.textContent ?? "").join("") : v;
      riga[colonna(c.getAttribute("r") ?? "A")] = valore;
    }
    righe.push(Array.from(riga, (v) => v ?? ""));
  }
  return righe.filter((r) => r.some((v) => v.trim()));
}

/** Righe del foglio: .xlsx oppure .csv (separato da punto e virgola o virgola). */
export async function leggiFoglio(file: File): Promise<string[][]> {
  const dati = new Uint8Array(await file.arrayBuffer());
  const zip = dati[0] === 0x50 && dati[1] === 0x4b;
  if (zip) return righeXlsx(dati);
  if (/\.xls$/i.test(file.name)) throw new Error("Il vecchio formato .xls non si apre: salvalo come .xlsx o CSV.");
  return righeCsv(new TextDecoder().decode(dati));
}
