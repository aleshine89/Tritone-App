/**
 * Controlli fatti sul telefono prima di candidare una foto per il catalogo (sua scelta del 15/12/2026):
 * troppo piccola, troppo scura o mossa/sfocata → non parte nemmeno, così il gestore non la vede.
 */

function carica(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Foto non aperta."));
    img.src = src;
  });
}

export type Esito = { ok: true } | { ok: false; motivo: "piccola" | "scura" | "mossa" };

export async function valutaFoto(src: string): Promise<Esito> {
  const img = await carica(src);
  if (Math.min(img.naturalWidth, img.naturalHeight) < 600) return { ok: false, motivo: "piccola" };
  // Analisi su una copia piccola: luminosità media e nitidezza (varianza del laplaciano).
  const lato = 256;
  const scala = lato / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * scala));
  const h = Math.max(1, Math.round(img.naturalHeight * scala));
  const tela = document.createElement("canvas");
  tela.width = w;
  tela.height = h;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { ok: true };
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const grigio = new Float32Array(w * h);
  let somma = 0;
  for (let i = 0; i < w * h; i++) {
    const g = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    grigio[i] = g;
    somma += g;
  }
  if (somma / (w * h) < 35) return { ok: false, motivo: "scura" };
  let media = 0;
  let quad = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = 4 * grigio[i] - grigio[i - 1] - grigio[i + 1] - grigio[i - w] - grigio[i + w];
      media += l;
      quad += l * l;
      n++;
    }
  }
  const varianza = n ? quad / n - (media / n) ** 2 : 0;
  if (varianza < 40) return { ok: false, motivo: "mossa" };
  return { ok: true };
}

/** Miniatura JPEG (lato lungo 480 px) che il gestore salva quando approva la foto. */
export async function faiMiniatura(src: string, lato = 480): Promise<string> {
  const img = await carica(src);
  const scala = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(img.naturalWidth * scala));
  tela.height = Math.max(1, Math.round(img.naturalHeight * scala));
  const ctx = tela.getContext("2d");
  if (!ctx) throw new Error("Miniatura non creata.");
  ctx.drawImage(img, 0, 0, tela.width, tela.height);
  return tela.toDataURL("image/jpeg", 0.72);
}
