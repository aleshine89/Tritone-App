import { deflateSync, inflateSync } from "node:zlib";
import type { LogoPdf } from "@/lib/foglio-pdf";

/** Logo del diving (data URL JPEG o PNG, come sta nel database) pronto per la testata dei PDF. Null se non si legge. */
export function logoPdfDaDataUrl(dataUrl: string | null | undefined): LogoPdf | null {
  if (!dataUrl) return null;
  const match = /^data:image\/(jpeg|png);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  try {
    const bytes = new Uint8Array(Buffer.from(match[2], "base64"));
    return match[1] === "jpeg" ? daJpeg(bytes) : daPng(bytes);
  } catch {
    return null;
  }
}

function daJpeg(bytes: Uint8Array): LogoPdf | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    const lunghezza = (bytes[i + 2] << 8) | bytes[i + 3];
    // SOF0-SOF15 tranne DHT, JPG, DAC
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const h = (bytes[i + 5] << 8) | bytes[i + 6];
      const w = (bytes[i + 7] << 8) | bytes[i + 8];
      const componenti = bytes[i + 9];
      if (componenti !== 3 || !w || !h) return null;
      return { tipo: "jpeg", dati: bytes, w, h };
    }
    i += 2 + lunghezza;
  }
  return null;
}

function daPng(bytes: Uint8Array): LogoPdf | null {
  const firma = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!firma.every((b, i) => bytes[i] === b)) return null;
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let w = 0;
  let h = 0;
  let profondita = 0;
  let colore = 0;
  let interlacciato = 0;
  let palette: Uint8Array | null = null;
  let trasparenze: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  let i = 8;
  while (i + 8 <= bytes.length) {
    const len = vista.getUint32(i);
    const tipo = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
    const dati = bytes.subarray(i + 8, i + 8 + len);
    if (tipo === "IHDR") {
      w = vista.getUint32(i + 8);
      h = vista.getUint32(i + 12);
      profondita = dati[8];
      colore = dati[9];
      interlacciato = dati[12];
    } else if (tipo === "PLTE") palette = dati;
    else if (tipo === "tRNS") trasparenze = dati;
    else if (tipo === "IDAT") idat.push(dati);
    else if (tipo === "IEND") break;
    i += 12 + len;
  }
  if (!w || !h || profondita !== 8 || interlacciato) return null;
  const canali = colore === 0 ? 1 : colore === 2 ? 3 : colore === 3 ? 1 : colore === 4 ? 2 : colore === 6 ? 4 : 0;
  if (!canali) return null;
  const grezzo = inflateSync(Buffer.concat(idat.map((d) => Buffer.from(d))));
  const riga = w * canali;
  const pixel = new Uint8Array(riga * h);
  for (let y = 0; y < h; y++) {
    const filtro = grezzo[y * (riga + 1)];
    const src = y * (riga + 1) + 1;
    const dst = y * riga;
    for (let x = 0; x < riga; x++) {
      const v = grezzo[src + x];
      const a = x >= canali ? pixel[dst + x - canali] : 0;
      const b = y > 0 ? pixel[dst - riga + x] : 0;
      const c = x >= canali && y > 0 ? pixel[dst - riga + x - canali] : 0;
      let p = v;
      if (filtro === 1) p = v + a;
      else if (filtro === 2) p = v + b;
      else if (filtro === 3) p = v + ((a + b) >> 1);
      else if (filtro === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        p = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      pixel[dst + x] = p & 255;
    }
  }
  const rgb = new Uint8Array(w * h * 3);
  const alfa = new Uint8Array(w * h);
  let conAlfa = false;
  for (let n = 0; n < w * h; n++) {
    let r = 0;
    let g = 0;
    let bb = 0;
    let al = 255;
    if (colore === 0) r = g = bb = pixel[n];
    else if (colore === 4) {
      r = g = bb = pixel[n * 2];
      al = pixel[n * 2 + 1];
    } else if (colore === 2) {
      r = pixel[n * 3];
      g = pixel[n * 3 + 1];
      bb = pixel[n * 3 + 2];
    } else if (colore === 6) {
      r = pixel[n * 4];
      g = pixel[n * 4 + 1];
      bb = pixel[n * 4 + 2];
      al = pixel[n * 4 + 3];
    } else if (colore === 3 && palette) {
      const k = pixel[n];
      r = palette[k * 3] ?? 0;
      g = palette[k * 3 + 1] ?? 0;
      bb = palette[k * 3 + 2] ?? 0;
      al = trasparenze && k < trasparenze.length ? trasparenze[k] : 255;
    }
    rgb[n * 3] = r;
    rgb[n * 3 + 1] = g;
    rgb[n * 3 + 2] = bb;
    alfa[n] = al;
    if (al !== 255) conAlfa = true;
  }
  return {
    tipo: "flate",
    rgb: new Uint8Array(deflateSync(rgb)),
    alfa: conAlfa ? new Uint8Array(deflateSync(alfa)) : null,
    w,
    h,
  };
}
