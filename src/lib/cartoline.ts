// Le cartoline da condividere (immersione e anno sott'acqua): si disegnano sul telefono, in un canvas, e diventano un PNG.
// Niente server e niente librerie: solo i caratteri e i colori dell'app.

export type Formato = "storia" | "post";

export type DatiCartolina = {
  numero: number | null;
  data: string; // AAAA-MM-GG
  punto: string;
  luogo: string;
  centro: string;
  profondita: number | null;
  minuti: number | null;
  temperatura: number | null;
  profilo: { t: number; d: number }[];
  specie: string[];
  nome: string;
  foto: string; // data URL o "" se non c'è
};

export type DatiAnno = {
  anno: number;
  nome: string;
  immersioni: number;
  ore: string;
  profondita: number;
  specie: number;
  posti: number;
};

const C = {
  abisso: "#050d12",
  acqua: "#0b3a45",
  medio: "#072530",
  spuma: "#f4f1ea",
  nebbia: "rgba(244,241,234,0.74)",
  laguna: "#5eead4",
  ottone: "#e8b86d",
  linea: "rgba(255,255,255,0.16)",
};
const DISPLAY = "Fraunces, Georgia, serif";
const SANS = "Outfit, system-ui, sans-serif";
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

export function dataLunga(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MESI[Number(m[2]) - 1] ?? ""} ${m[1]}`;
}

function numero(value: number): string {
  return value.toLocaleString("it-IT", { maximumFractionDigits: 1 });
}

async function caratteriPronti() {
  try {
    await Promise.all([
      document.fonts.load(`600 40px ${DISPLAY}`),
      document.fonts.load(`500 40px ${DISPLAY}`),
      document.fonts.load(`600 40px ${SANS}`),
      document.fonts.load(`500 40px ${SANS}`),
      document.fonts.load(`400 40px ${SANS}`),
    ]);
  } catch {
    // se i caratteri non arrivano, il canvas usa quelli di riserva
  }
}

function immagine(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function aBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Immagine non creata."))), "image/png"));
}

/** Testo a capo entro una larghezza; restituisce la y dopo l'ultima riga. */
function aCapo(ctx: CanvasRenderingContext2D, testo: string, x: number, y: number, larghezza: number, riga: number, maxRighe = 3): number {
  const parole = testo.split(/\s+/).filter(Boolean);
  let corrente = "";
  let righe = 0;
  for (let i = 0; i < parole.length; i++) {
    const prova = corrente ? `${corrente} ${parole[i]}` : parole[i];
    if (ctx.measureText(prova).width > larghezza && corrente) {
      ctx.fillText(corrente, x, y);
      y += riga;
      righe++;
      corrente = parole[i];
      if (righe === maxRighe - 1) {
        corrente = parole.slice(i).join(" ");
        while (ctx.measureText(`${corrente}…`).width > larghezza && corrente.length > 1) corrente = corrente.slice(0, -1);
        if (corrente !== parole.slice(i).join(" ")) corrente += "…";
        break;
      }
    } else corrente = prova;
  }
  if (corrente) {
    ctx.fillText(corrente, x, y);
    y += riga;
  }
  return y;
}

function tondo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fondoAcqua(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, C.acqua);
  g.addColorStop(0.5, C.medio);
  g.addColorStop(1, C.abisso);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const luce = ctx.createRadialGradient(w * 0.5, -h * 0.05, 0, w * 0.5, -h * 0.05, w * 0.95);
  luce.addColorStop(0, "rgba(94,234,212,0.30)");
  luce.addColorStop(1, "rgba(94,234,212,0)");
  ctx.fillStyle = luce;
  ctx.fillRect(0, 0, w, h);
}

/** Senza foto, la parte alta della storia: raggi di luce, bolle e il tridente in trasparenza. */
function mareVuoto(ctx: CanvasRenderingContext2D, w: number, h: number, logo: HTMLImageElement | null) {
  ctx.save();
  const sfuma = ctx.createLinearGradient(0, 0, 0, h);
  sfuma.addColorStop(0, "rgba(255,255,255,0.09)");
  sfuma.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sfuma;
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * 190;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 80, 0);
    ctx.lineTo(x + 230, h);
    ctx.lineTo(x + 140, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  const bolle = [[0.78, 0.5, 9], [0.82, 0.42, 6], [0.76, 0.36, 4], [0.8, 0.3, 7], [0.2, 0.62, 5], [0.24, 0.55, 3]];
  for (const [bx, by, r] of bolle) {
    ctx.beginPath();
    ctx.arc(w * bx, h * by, r * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (logo) {
    const lato = Math.round(w * 0.36);
    ctx.save();
    ctx.globalAlpha = 0.22;
    tondo(ctx, (w - lato) / 2, h * 0.36, lato, lato, lato * 0.24);
    ctx.clip();
    ctx.drawImage(logo, (w - lato) / 2, h * 0.36, lato, lato);
    ctx.restore();
  }
}

function firma(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, x: number, y: number, dimensione: number, testo: string) {
  if (logo) {
    ctx.save();
    tondo(ctx, x, y - dimensione * 0.78, dimensione, dimensione, dimensione * 0.24);
    ctx.clip();
    ctx.drawImage(logo, x, y - dimensione * 0.78, dimensione, dimensione);
    ctx.restore();
    x += dimensione + dimensione * 0.35;
  }
  ctx.fillStyle = C.nebbia;
  ctx.font = `500 ${Math.round(dimensione * 0.5)}px ${SANS}`;
  ctx.fillText(testo, x, y);
}

/** La curva dell'immersione: profondità verso il basso, riempita d'acqua sopra. */
function curva(ctx: CanvasRenderingContext2D, punti: { t: number; d: number }[], profondita: number | null, x: number, y: number, w: number, h: number) {
  let ordinati = [...punti].filter((p) => Number.isFinite(p.t) && Number.isFinite(p.d)).sort((a, b) => a.t - b.t);
  if (ordinati.length < 2) {
    const max = profondita && profondita > 0 ? profondita : 18;
    ordinati = [
      { t: 0, d: 0 },
      { t: 0.12, d: max },
      { t: 0.55, d: max * 0.94 },
      { t: 0.78, d: max * 0.55 },
      { t: 0.88, d: Math.min(5, max) },
      { t: 0.96, d: Math.min(5, max) },
      { t: 1, d: 0 },
    ];
  }
  const t0 = ordinati[0].t;
  const t1 = ordinati[ordinati.length - 1].t || 1;
  const maxD = ordinati.reduce((m, p) => Math.max(m, p.d), 1);
  const px = (t: number) => x + ((t - t0) / (t1 - t0 || 1)) * w;
  const py = (d: number) => y + (d / maxD) * h;
  ctx.beginPath();
  ctx.moveTo(px(ordinati[0].t), py(ordinati[0].d));
  for (const p of ordinati) ctx.lineTo(px(p.t), py(p.d));
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = "rgba(94,234,212,0.16)";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px(ordinati[0].t), py(ordinati[0].d));
  for (const p of ordinati) ctx.lineTo(px(p.t), py(p.d));
  ctx.strokeStyle = C.laguna;
  ctx.lineWidth = Math.max(3, w / 260);
  ctx.lineJoin = "round";
  ctx.stroke();
}

export async function disegnaImmersione(dati: DatiCartolina, formato: Formato): Promise<Blob> {
  await caratteriPronti();
  const w = 1080;
  const h = formato === "storia" ? 1920 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Il telefono non riesce a creare l'immagine.");
  const [foto, logo] = await Promise.all([immagine(dati.foto), immagine("/brand/icona-512.png")]);

  fondoAcqua(ctx, w, h);
  // la foto dell'immersione, se c'è: in alto nella storia, su tutto lo sfondo nel post
  if (foto) {
    const altezzaFoto = formato === "storia" ? h * 0.5 : h;
    const scala = Math.max(w / foto.width, altezzaFoto / foto.height);
    const fw = foto.width * scala;
    const fh = foto.height * scala;
    ctx.save();
    ctx.globalAlpha = formato === "storia" ? 1 : 0.5;
    ctx.drawImage(foto, (w - fw) / 2, (altezzaFoto - fh) / 2, fw, fh);
    ctx.restore();
    const sfuma = ctx.createLinearGradient(0, altezzaFoto * 0.35, 0, altezzaFoto);
    sfuma.addColorStop(0, "rgba(7,37,48,0)");
    sfuma.addColorStop(1, formato === "storia" ? C.medio : "rgba(5,13,18,0.92)");
    ctx.fillStyle = sfuma;
    ctx.fillRect(0, 0, w, altezzaFoto);
  }

  if (!foto && formato === "storia") mareVuoto(ctx, w, h * 0.55, logo);

  const m = 80;
  ctx.textBaseline = "alphabetic";
  // in alto: numero dell'immersione e marchio
  ctx.fillStyle = C.nebbia;
  ctx.font = `500 30px ${SANS}`;
  const alto = dati.numero ? `LOGBOOK · IMMERSIONE N. ${dati.numero}` : "LOGBOOK";
  ctx.fillText(alto.split("").join(String.fromCharCode(8202)), m, m + 30);

  // dal basso verso l'alto: piede, specie, cifre, curva, nome
  let y = h - m;
  firma(ctx, logo, m, y, 56, `${dati.nome ? `${dati.nome} · ` : ""}tritoneapp.it`);
  y -= 70;
  ctx.strokeStyle = C.linea;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(m, y);
  ctx.lineTo(w - m, y);
  ctx.stroke();
  y -= 46;

  if (dati.specie.length && formato === "storia") {
    ctx.font = `500 30px ${SANS}`;
    let x = m;
    const righe: { x: number; testo: string; lw: number }[][] = [[]];
    for (const nome of dati.specie.slice(0, 6)) {
      const lw = ctx.measureText(nome).width + 48;
      if (x + lw > w - m) {
        righe.push([]);
        x = m;
      }
      righe[righe.length - 1].push({ x, testo: nome, lw });
      x += lw + 14;
    }
    const usate = righe.slice(0, 2).reverse();
    for (const riga of usate) {
      for (const pill of riga) {
        tondo(ctx, pill.x, y - 40, pill.lw, 58, 29);
        ctx.fillStyle = "rgba(255,255,255,0.10)";
        ctx.fill();
        ctx.fillStyle = C.spuma;
        ctx.fillText(pill.testo, pill.x + 24, y - 1);
      }
      y -= 74;
    }
    y -= 14;
  }

  const cifre = [
    dati.profondita ? [`${numero(dati.profondita)} m`, "MAX"] : null,
    dati.minuti ? [`${Math.round(dati.minuti)}′`, "DURATA"] : null,
    dati.temperatura !== null && Number.isFinite(dati.temperatura) ? [`${numero(dati.temperatura)}°C`, "ACQUA"] : null,
  ].filter((v): v is string[] => Boolean(v));
  if (cifre.length) {
    const col = (w - m * 2) / 3;
    cifre.forEach(([valore, etichetta], i) => {
      ctx.fillStyle = C.spuma;
      ctx.font = `600 ${formato === "storia" ? 84 : 72}px ${SANS}`;
      ctx.fillText(valore, m + col * i, y - 40);
      ctx.fillStyle = C.nebbia;
      ctx.font = `500 26px ${SANS}`;
      ctx.fillText(etichetta.split("").join(String.fromCharCode(8202)), m + col * i, y);
    });
    y -= formato === "storia" ? 160 : 140;
  }

  const altezzaCurva = formato === "storia" ? 190 : 140;
  curva(ctx, dati.profilo, dati.profondita, m, y - altezzaCurva, w - m * 2, altezzaCurva);
  y -= altezzaCurva + 56;

  // nome del punto, luogo e data
  ctx.fillStyle = C.nebbia;
  ctx.font = `500 34px ${SANS}`;
  const sotto = [dati.luogo, dati.centro ? `con ${dati.centro}` : ""].filter(Boolean).join(" · ");
  if (sotto) {
    ctx.fillText(sotto, m, y);
    y -= 66;
  }
  ctx.fillStyle = C.spuma;
  ctx.font = `600 ${formato === "storia" ? 92 : 80}px ${DISPLAY}`;
  const titolo = dati.punto || dati.luogo || "Immersione";
  // il titolo va a capo verso l'alto: lo misuro prima
  const misura = document.createElement("canvas").getContext("2d");
  let righeTitolo = 1;
  if (misura) {
    misura.font = ctx.font;
    righeTitolo = Math.min(2, Math.ceil(misura.measureText(titolo).width / (w - m * 2)));
  }
  const passo = formato === "storia" ? 100 : 88;
  aCapo(ctx, titolo, m, y - passo * (righeTitolo - 1), w - m * 2, passo, 2);
  y -= passo * righeTitolo + 4;
  ctx.fillStyle = C.laguna;
  ctx.font = `500 30px ${SANS}`;
  ctx.fillText(dataLunga(dati.data).toUpperCase().split("").join(String.fromCharCode(8202)), m, y);

  return aBlob(canvas);
}

export async function disegnaAnno(dati: DatiAnno): Promise<Blob> {
  await caratteriPronti();
  const w = 1080;
  const h = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Il telefono non riesce a creare l'immagine.");
  const logo = await immagine("/brand/icona-512.png");
  fondoAcqua(ctx, w, h);
  // raggi di luce
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const x = 60 + i * 170;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 70, 0);
    ctx.lineTo(x + 200, h * 0.55);
    ctx.lineTo(x + 120, h * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const m = 90;
  ctx.fillStyle = C.laguna;
  ctx.font = `500 34px ${SANS}`;
  ctx.fillText(`IL MIO ${dati.anno}`.split("").join(String.fromCharCode(8202)), m, 250);
  ctx.fillStyle = C.spuma;
  ctx.font = `600 104px ${DISPLAY}`;
  let y = aCapo(ctx, dati.nome ? `${dati.nome},` : "Il mio anno", m, 380, w - m * 2, 112, 2);
  ctx.fillStyle = C.ottone;
  y = aCapo(ctx, "un anno sott'acqua", m, y, w - m * 2, 112, 2);

  const voci: [string, string][] = [
    [String(dati.immersioni), dati.immersioni === 1 ? "immersione" : "immersioni"],
    [`${dati.ore} h`, "sott'acqua"],
    [`${numero(dati.profondita)} m`, "la più profonda"],
    dati.specie ? [String(dati.specie), "specie viste"] : [String(dati.posti), dati.posti === 1 ? "posto" : "posti diversi"],
  ];
  const colonna = (w - m * 2) / 2;
  voci.forEach(([valore, etichetta], i) => {
    const x = m + colonna * (i % 2);
    const yy = h - 640 + Math.floor(i / 2) * 230;
    ctx.fillStyle = C.spuma;
    ctx.font = `600 120px ${SANS}`;
    ctx.fillText(valore, x, yy);
    ctx.fillStyle = C.nebbia;
    ctx.font = `500 36px ${SANS}`;
    ctx.fillText(etichetta, x, yy + 54);
  });
  ctx.strokeStyle = C.linea;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(m, h - 200);
  ctx.lineTo(w - m, h - 200);
  ctx.stroke();
  firma(ctx, logo, m, h - 110, 64, "Fatto con Tritone · tritoneapp.it");
  return aBlob(canvas);
}

/** Apre la condivisione del telefono (WhatsApp, Instagram, …); se non c'è, scarica l'immagine. */
export async function condividiImmagine(blob: Blob, nomeFile: string, testo: string): Promise<"condivisa" | "salvata" | "annullata"> {
  const file = new File([blob], nomeFile, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text: testo });
      return "condivisa";
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") return "annullata";
    }
  }
  salvaImmagine(blob, nomeFile);
  return "salvata";
}

export function salvaImmagine(blob: Blob, nomeFile: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
