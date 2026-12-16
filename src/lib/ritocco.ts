// «Ritocca una foto» (sua scelta del 13/12/2026, gratis per tutti): tutto sul telefono, la foto non va da nessuna parte.
// Strumenti: Colori (giro della tinta tipo Dive+ e livelli), Sospensione (apertura in 4 direzioni, solo su fondo liscio),
// Velo (canale scuro su verde e blu), Nitidezza, Rumore (filtro guidato). Lavorano su piani 0..1, uno per canale.

type Piano = Float32Array<ArrayBuffer>;
type Piani = [Piano, Piano, Piano];

export type Strumento = "colori" | "sosp" | "velo" | "nit" | "rum";
export type Valori = Record<Strumento, number>;

export const STRUMENTI: { k: Strumento; nome: string }[] = [
  { k: "colori", nome: "Colori" },
  { k: "sosp", nome: "Sospensione" },
  { k: "velo", nome: "Velo" },
  { k: "nit", nome: "Nitidezza" },
  { k: "rum", nome: "Rumore" },
];

export const VALORI_ZERO: Valori = { colori: 0, sosp: 0, velo: 0, nit: 0, rum: 0 };

const piani = (img: ImageData): Piani => {
  const n = img.width * img.height, p = img.data, r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++, k += 4) { r[i] = p[k] / 255; g[i] = p[k + 1] / 255; b[i] = p[k + 2] / 255; }
  return [r, g, b];
};
const immagine = (w: number, h: number, [r, g, b]: Piano[]): ImageData => {
  const o = new ImageData(w, h), q = o.data;
  for (let i = 0, k = 0; i < r.length; i++, k += 4) { q[k] = r[i] * 255; q[k + 1] = g[i] * 255; q[k + 2] = b[i] * 255; q[k + 3] = 255; }
  return o;
};
const lumi = ([r, g, b]: Piano[]): Piano => {
  const l = new Float32Array(r.length);
  for (let i = 0; i < l.length; i++) l[i] = r[i] * 0.3 + g[i] * 0.59 + b[i] * 0.11;
  return l;
};

/** Sfocatura a scatola con l'immagine integrale. */
function sfocaP(a: Piano, w: number, h: number, rad: number): Piano {
  const W1 = w + 1, I = new Float64Array(W1 * (h + 1)), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += a[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + s; } }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - rad), y1 = Math.min(h, y + rad + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - rad), x1 = Math.min(w, x + rad + 1);
      o[y * w + x] = (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) / ((y1 - y0) * (x1 - x0));
    }
  }
  return o;
}

// Minimo/massimo scorrevole (van Herk – Gil-Werman): il costo non cresce con la finestra.
const _linee = new Map<string, Int32Array[]>();
function linee(w: number, h: number, dx: number, dy: number): Int32Array[] {
  const key = `${w}x${h}:${dx},${dy}`;
  const gia = _linee.get(key);
  if (gia) return gia;
  const starts: [number, number][] = [];
  if (dy === 0) for (let y = 0; y < h; y++) starts.push([0, y]);
  else if (dx === 0) for (let x = 0; x < w; x++) starts.push([x, 0]);
  else if (dy === 1) { for (let x = 0; x < w; x++) starts.push([x, 0]); for (let y = 1; y < h; y++) starts.push([0, y]); }
  else { for (let x = 0; x < w; x++) starts.push([x, h - 1]); for (let y = 0; y < h - 1; y++) starts.push([0, y]); }
  const out = starts.map(([x0, y0]) => { let x = x0, y = y0; const v: number[] = []; while (x >= 0 && x < w && y >= 0 && y < h) { v.push(y * w + x); x += dx; y += dy; } return Int32Array.from(v); });
  if (_linee.size > 16) _linee.clear();
  _linee.set(key, out);
  return out;
}
let _buf = new Float32Array(0), _g = new Float32Array(0), _hh = new Float32Array(0);
function scorri1D(src: Piano, dst: Piano, idx: Int32Array, r: number, max: boolean) {
  const n = idx.length, k = 2 * r + 1, L = n + 2 * r, pad = max ? -Infinity : Infinity;
  if (_buf.length < L + k) { _buf = new Float32Array(L + k); _g = new Float32Array(L + k); _hh = new Float32Array(L + k); }
  const a = _buf, g = _g, h = _hh, M = Math.ceil(L / k) * k;
  for (let i = 0; i < M; i++) a[i] = i >= r && i < r + n ? src[idx[i - r]] : pad;
  for (let i = 0; i < M; i++) g[i] = i % k === 0 ? a[i] : max ? (a[i] > g[i - 1] ? a[i] : g[i - 1]) : (a[i] < g[i - 1] ? a[i] : g[i - 1]);
  for (let i = M - 1; i >= 0; i--) h[i] = i % k === k - 1 || i === M - 1 ? a[i] : max ? (a[i] > h[i + 1] ? a[i] : h[i + 1]) : (a[i] < h[i + 1] ? a[i] : h[i + 1]);
  for (let j = 0; j < n; j++) { const u = h[j], v = g[j + 2 * r]; dst[idx[j]] = max ? (u > v ? u : v) : (u < v ? u : v); }
}
function dir1D(a: Piano, w: number, h: number, rad: number, max: boolean, dx: number, dy: number): Piano {
  const o = new Float32Array(a.length);
  for (const idx of linee(w, h, dx, dy)) scorri1D(a, o, idx, rad, max);
  return o;
}
function estremo(a: Piano, w: number, h: number, rad: number, max: boolean): Piano {
  return dir1D(dir1D(a, w, h, rad, max, 1, 0), w, h, rad, max, 0, 1);
}
const scala = (w: number, h: number) => Math.max(1, Math.round(Math.max(w, h) / 500));

// SOSPENSIONE: apertura morfologica lungo 4 direzioni. Un punto è sospensione solo se sparisce in tutte: tondo e piccolo.
function apriDir(a: Piano, w: number, h: number, rad: number, dx: number, dy: number): Piano {
  return dir1D(dir1D(a, w, h, rad, false, dx, dy), w, h, rad, true, dx, dy);
}
const DIREZ: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
function togliSospensione(src: ImageData, forza: number): ImageData {
  const w = src.width, h = src.height, P = piani(src), L = lumi(P), rad = Math.max(2, Math.round(scala(w, h) * (1.5 + (forza / 100) * 3.5))), n = L.length;
  const soglia = 0.14 - (forza / 100) * 0.115;
  const apL = DIREZ.map(([dx, dy]) => apriDir(L, w, h, rad, dx, dy));
  let peso: Piano = new Float32Array(n);
  const resta = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    resta[i] = Math.max(apL[0][i], apL[1][i], apL[2][i], apL[3][i]);
    const d = L[i] - resta[i];
    peso[i] = Math.max(0, Math.min(1, (d - soglia) / (soglia + 0.01)));
  }
  // solo dove il fondo dietro è liscio (acqua): sul fondale pieno di dettagli non si tocca
  const m1 = sfocaP(resta, w, h, rad * 2), q2 = new Float32Array(n);
  for (let i = 0; i < n; i++) q2[i] = resta[i] * resta[i];
  const m2 = sfocaP(q2, w, h, rad * 2);
  for (let i = 0; i < n; i++) { const sd = Math.sqrt(Math.max(0, m2[i] - m1[i] * m1[i])); peso[i] *= Math.max(0, Math.min(1, 1 - (sd - 0.025) / 0.035)); }
  peso = sfocaP(estremo(peso, w, h, 1, true), w, h, 1);
  // riempimento: media dei pixel vicini che non sono puntini
  const libero = new Float32Array(n);
  for (let i = 0; i < n; i++) libero[i] = 1 - Math.min(1, peso[i] * 1.5);
  const den = sfocaP(libero, w, h, rad);
  const out = P.map((c) => {
    const cw = new Float32Array(n);
    for (let i = 0; i < n; i++) cw[i] = c[i] * libero[i];
    const num = sfocaP(cw, w, h, rad), o = new Float32Array(n);
    for (let i = 0; i < n; i++) { const fondo = den[i] > 0.02 ? num[i] / den[i] : resta[i]; const k = 1 - libero[i]; o[i] = c[i] + (fondo - c[i]) * k; }
    return o;
  });
  return immagine(w, h, out);
}

// VELO: canale scuro subacqueo (solo verde e blu), luce dell'acqua, trasmissione, poi via la foschia.
function togliVelo(src: ImageData, forza: number): ImageData {
  const w = src.width, h = src.height, [r, g, b] = piani(src), n = r.length, rad = 7 * scala(w, h), om = (forza / 100) * 0.9;
  const gb = new Float32Array(n);
  for (let i = 0; i < n; i++) gb[i] = Math.min(g[i], b[i]);
  const scuro = estremo(gb, w, h, rad, false);
  const hs = new Uint32Array(1024);
  for (let i = 0; i < n; i++) hs[Math.min(1023, (scuro[i] * 1023) | 0)]++;
  let cum = 0, lim = 1023;
  while (lim > 0 && cum + hs[lim] < Math.max(10, n / 1000)) cum += hs[lim--];
  let A = [0, 0, 0], cnt = 0;
  for (let i = 0; i < n; i++) if (((scuro[i] * 1023) | 0) >= lim) { A[0] += r[i]; A[1] += g[i]; A[2] += b[i]; cnt++; }
  A = A.map((v) => Math.max(0.05, v / Math.max(1, cnt)));
  const gbA = new Float32Array(n);
  for (let i = 0; i < n; i++) gbA[i] = Math.min(g[i] / A[1], b[i] / A[2]);
  let t = estremo(gbA, w, h, rad, false);
  for (let i = 0; i < n; i++) t[i] = 1 - om * t[i];
  t = sfocaP(sfocaP(t, w, h, rad), w, h, rad);
  const out = [r, g, b].map((c, k) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = Math.max(0, Math.min(1, (c[i] - A[k]) / Math.max(t[i], 0.4) + A[k])); return o; });
  return immagine(w, h, out);
}

// COLORI: si gira la tinta finché il rosso medio torna normale, il rosso si ricostruisce dai tre canali,
// poi i livelli di ogni canale si allargano dove la foto ha davvero dati. Colore morbido, dettaglio nitido.
function giraRosso(r: number, g: number, b: number, h: number): [number, number, number] {
  const U = Math.cos((h * Math.PI) / 180), W = Math.sin((h * Math.PI) / 180);
  return [(0.299 + 0.701 * U + 0.168 * W) * r, (0.587 - 0.587 * U + 0.33 * W) * g, (0.114 - 0.114 * U - 0.497 * W) * b];
}
function correggi(src: ImageData, forza: number): ImageData {
  const w = src.width, h = src.height, p = src.data, n = w * h, f = forza / 100;
  let ar = 0, ag = 0, ab = 0;
  for (let k = 0; k < p.length; k += 4) { ar += p[k]; ag += p[k + 1]; ab += p[k + 2]; }
  ar /= n; ag /= n; ab /= n;
  let giro = 0, rosso = ar;
  while (rosso < 60) { const s = giraRosso(ar, ag, ab, giro); rosso = s[0] + s[1] + s[2]; giro++; if (giro > 120) break; }
  const hr = new Uint32Array(256), hg = new Uint32Array(256), hb = new Uint32Array(256);
  for (let k = 0; k < p.length; k += 4) { const s = giraRosso(p[k], p[k + 1], p[k + 2], giro); hr[Math.max(0, Math.min(255, Math.round(s[0] + s[1] + s[2])))]++; hg[p[k + 1]]++; hb[p[k + 2]]++; }
  const soglia = n / 2000;
  const tratto = (hh: Uint32Array): [number, number] => {
    const v = [0];
    for (let i = 0; i < 256; i++) if (hh[i] - soglia < 2) v.push(i);
    v.push(255);
    let lo = 0, hi = 255, md = 0;
    for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1]; if (d > md) { md = d; hi = v[i]; lo = v[i - 1]; } }
    return [lo, Math.max(hi, lo + 8)];
  };
  const [rl, rh] = tratto(hr), [gl, gh] = tratto(hg), [bl, bh] = tratto(hb);
  const s1 = giraRosso(1, 1, 1, giro);
  const gR = 256 / (rh - rl), gG = 256 / (gh - gl), gB = 256 / (bh - bl);
  const oR = (-rl / 256) * gR, oG = (-gl / 256) * gG, oB = (-bl / 256) * gB;
  const m0 = s1[0] * gR, m1 = s1[1] * gR, m2 = s1[2] * gR * 1.2;
  const o: Piani = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    const r = p[k] / 255, g = p[k + 1] / 255, b = p[k + 2] / 255;
    o[0][i] = Math.max(0, Math.min(1, r * m0 + g * m1 + b * m2 + oR));
    o[1][i] = Math.max(0, Math.min(1, g * gG + oG));
    o[2][i] = Math.max(0, Math.min(1, b * gB + oB));
  }
  const s = o.map((c) => sfocaP(c, w, h, scala(w, h) + 1)), Ln = lumi(o), Ls = lumi(s);
  const fin = o.map((_c, k) => {
    const z = new Float32Array(n);
    for (let i = 0, j = k; i < n; i++, j += 4) { const v = Math.max(0, Math.min(1, s[k][i] + Ln[i] - Ls[i])); z[i] = p[j] / 255 + (v - p[j] / 255) * f; }
    return z;
  });
  return immagine(w, h, fin);
}

// NITIDEZZA: maschera di contrasto sulla sola luce, e solo dove c'è un bordo vero (sotto soglia è rumore).
function nitidezza(src: ImageData, forza: number): ImageData {
  const w = src.width, h = src.height, P = piani(src), L = lumi(P), m = sfocaP(L, w, h, scala(w, h) + 1), q = (forza / 100) * 2.2, so = 0.012;
  const out = P.map((c) => {
    const o = new Float32Array(c.length);
    for (let i = 0; i < c.length; i++) { let d = L[i] - m[i]; d = Math.abs(d) < so ? 0 : d - Math.sign(d) * so; o[i] = Math.max(0, Math.min(1, c[i] + d * q)); }
    return o;
  });
  return immagine(w, h, out);
}

// RUMORE: filtro guidato dalla luce. Liscia le zone piatte (acqua, grana) e lascia i bordi.
function rumore(src: ImageData, forza: number): ImageData {
  const w = src.width, h = src.height, P = piani(src), I = lumi(P), n = I.length, r = scala(w, h) + 1, eps = (forza / 100) ** 2 * 0.012 + 1e-5;
  const II = new Float32Array(n);
  for (let i = 0; i < n; i++) II[i] = I[i] * I[i];
  const mI = sfocaP(I, w, h, r), vI = sfocaP(II, w, h, r);
  for (let i = 0; i < n; i++) vI[i] -= mI[i] * mI[i];
  const out = P.map((c) => {
    const Ip = new Float32Array(n);
    for (let i = 0; i < n; i++) Ip[i] = I[i] * c[i];
    const mp = sfocaP(c, w, h, r), mIp = sfocaP(Ip, w, h, r), a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i] = (mIp[i] - mI[i] * mp[i]) / (vI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; }
    const ma = sfocaP(a, w, h, r), mb = sfocaP(b, w, h, r), o = new Float32Array(n);
    for (let i = 0; i < n; i++) o[i] = Math.max(0, Math.min(1, ma[i] * I[i] + mb[i]));
    return o;
  });
  return immagine(w, h, out);
}

/** Ordine di lavoro: prima il velo, poi i colori, la sospensione, il rumore e per ultima la nitidezza. */
export const PASSI: [Strumento, (img: ImageData, forza: number) => ImageData][] = [
  ["velo", togliVelo],
  ["colori", correggi],
  ["sosp", togliSospensione],
  ["rum", rumore],
  ["nit", nitidezza],
];

/** Applica gli strumenti accesi. Con «deposito» tiene ogni passo, così si ricalcola solo da quello cambiato. */
export function lavora(img: ImageData, valori: Valori, da = 0, deposito?: ImageData[]): ImageData {
  let cur = da === 0 || !deposito ? img : deposito[da - 1];
  for (let i = deposito ? da : 0; i < PASSI.length; i++) {
    const [k, fn] = PASSI[i];
    cur = valori[k] > 0 ? fn(cur, valori[k]) : cur;
    if (deposito) deposito[i] = cur;
  }
  return cur;
}

/** Copia piccola per l'anteprima mentre si muovono i cursori. */
export function piccola(img: ImageData, max: number): ImageData {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  if (s === 1) return img;
  const a = document.createElement("canvas");
  a.width = img.width; a.height = img.height;
  a.getContext("2d")?.putImageData(img, 0, 0);
  const b = document.createElement("canvas");
  b.width = Math.round(img.width * s); b.height = Math.round(img.height * s);
  const g = b.getContext("2d");
  if (!g) return img;
  g.drawImage(a, 0, 0, b.width, b.height);
  return g.getImageData(0, 0, b.width, b.height);
}

/** Legge una foto (file o data URL) in pixel, al massimo «lato» px sul lato lungo. */
export async function leggiFoto(sorgente: Blob | string, lato = 2000): Promise<ImageData> {
  const url = typeof sorgente === "string" ? sorgente : URL.createObjectURL(sorgente);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((ok, ko) => { img.onload = () => ok(); img.onerror = () => ko(new Error("Questa foto non si legge.")); img.src = url; });
    const s = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
    const g = c.getContext("2d");
    if (!g) throw new Error("Questa foto non si legge.");
    g.drawImage(img, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height);
  } finally {
    if (typeof sorgente !== "string") URL.revokeObjectURL(url);
  }
}

/** Da pixel a JPEG (data URL). */
export function inJpeg(img: ImageData, qualita = 0.88): string {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  c.getContext("2d")?.putImageData(img, 0, 0);
  return c.toDataURL("image/jpeg", qualita);
}

/** Foto d'esempio: un fondale con la dominante blu, la sospensione e un velo d'acqua. */
export function fotoEsempio(): ImageData {
  const W = 600, H = 800;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  if (!g) return new ImageData(W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, "#5aa9c9"); gr.addColorStop(0.6, "#2c6f8f"); gr.addColorStop(1, "#1b4a5e");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = "#8a7a5c"; g.beginPath(); g.moveTo(0, 620); g.bezierCurveTo(150, 560, 300, 640, 450, 590); g.bezierCurveTo(520, 570, 570, 600, 600, 590); g.lineTo(600, 800); g.lineTo(0, 800); g.fill();
  g.fillStyle = "#6b5d45";
  for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(30 + i * 45, 690 + (i % 3) * 30, 40, 22, 0, 0, 7); g.fill(); }
  g.strokeStyle = "#d8322a"; g.lineCap = "round";
  const ramo = (x: number, y: number, a: number, l: number, w: number) => { if (l < 8) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); ramo(x2, y2, a - 0.38, l * 0.74, w * 0.72); ramo(x2, y2, a + 0.34, l * 0.72, w * 0.72); };
  ramo(170, 640, -1.6, 120, 12); ramo(430, 610, -1.5, 95, 10);
  ([["#f2b51d", 300, 640, 34], ["#ef7d22", 520, 600, 26], ["#f2b51d", 70, 650, 22]] as const).forEach(([col, x, y, r]) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, r * 1.3, 0, 0, 7); g.fill(); g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(x, y - r * 0.7, r * 0.3, r * 0.2, 0, 0, 7); g.fill(); });
  g.fillStyle = "#e0402e"; g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 30, a = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(380 + Math.cos(a) * r, 720 + Math.sin(a) * r); }
  g.fill();
  const pesce = (x: number, y: number, s: number, col: string, dir: number) => { g.save(); g.translate(x, y); g.scale(dir * s, s); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 40, 18, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-36, 0); g.lineTo(-62, -16); g.lineTo(-62, 16); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(24, -4, 5, 0, 7); g.fill(); g.fillStyle = "#111"; g.beginPath(); g.arc(25, -4, 2.5, 0, 7); g.fill(); g.restore(); };
  pesce(330, 520, 1.6, "#c8452f", -1);
  [[110, 300], [180, 260], [260, 330], [420, 250], [480, 310], [360, 200], [520, 380]].forEach(([x, y], i) => pesce(x, y, 0.45, "#3b3f52", i % 2 ? 1 : -1));
  g.globalCompositeOperation = "lighter"; g.fillStyle = "rgba(255,255,255,.05)";
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(80 + i * 90, 0); g.lineTo(130 + i * 90, 0); g.lineTo(60 + i * 110, 560); g.lineTo(20 + i * 110, 560); g.fill(); }
  g.globalCompositeOperation = "source-over";
  let seme = 7;
  const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const r = 1 + caso() * 2.6; g.fillStyle = `rgba(255,255,250,${0.55 + caso() * 0.4})`; g.beginPath(); g.arc(caso() * W, caso() * H * 0.85, r, 0, 7); g.fill(); }
  g.fillStyle = "rgba(150,170,170,.16)"; g.fillRect(0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2]; p[i] = r * 0.28 + 6; p[i + 1] = gg * 0.78 + r * 0.1 + 24; p[i + 2] = b * 0.9 + 40; }
  return d;
}

/** JPEG per il logbook: lato lungo al massimo «lato» px e peso sotto «tetto» byte, come le altre foto. */
export function inJpegLogbook(img: ImageData, lato = 1600, tetto = 280_000): string {
  const piccolo = piccola(img, lato);
  const c = document.createElement("canvas");
  c.width = piccolo.width; c.height = piccolo.height;
  c.getContext("2d")?.putImageData(piccolo, 0, 0);
  let q = 0.86;
  let url = c.toDataURL("image/jpeg", q);
  while (url.length * 0.75 > tetto && q > 0.45) { q -= 0.08; url = c.toDataURL("image/jpeg", q); }
  return url;
}
