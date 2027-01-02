// PDF di Tritone scritti a mano (niente librerie): stessa carta per tutti.
// Testata scura col marchio, titolo e sottotitolo; tabelle con intestazione e righe alternate;
// in fondo a ogni pagina «Tritone · tritoneapp.it» e «Pagina n di N».

const MAPPA: Record<string, string> = {
  "’": "'",
  "‘": "'",
  "“": "\"",
  "”": "\"",
  "–": "-",
  "—": "-",
  " ": " ",
  "€": "EUR",
};

// caratteri WinAnsi fuori da Latin-1
const WIN: Record<string, number> = { "•": 149, "…": 133, "€": 128 };

function pdfTesto(value: string): string {
  let out = "";
  for (const ch of value) {
    if (WIN[ch] && ch !== "€") {
      out += "\\" + WIN[ch].toString(8).padStart(3, "0");
      continue;
    }
    const mapped = MAPPA[ch] ?? ch;
    const code = mapped.codePointAt(0) ?? 63;
    if (mapped === "\\") out += "\\\\";
    else if (mapped === "(") out += "\\(";
    else if (mapped === ")") out += "\\)";
    else if (code >= 32 && code <= 126) out += mapped;
    else if (code >= 160 && code <= 255) out += "\\" + code.toString(8).padStart(3, "0");
    else if (mapped.length > 1) out += mapped;
    else out += "?";
  }
  return out;
}

// larghezze Helvetica (1/1000 em) per i caratteri da 32 a 126
const HELV = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELV_B = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

type Font = "F1" | "F2";

function larghezza(value: string, size: number, font: Font): number {
  const tab = font === "F2" ? HELV_B : HELV;
  let w = 0;
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 63;
    if (code >= 32 && code <= 126) w += tab[code - 32];
    else if (ch === "·" || ch === "•") w += 278;
    else if (ch === "°") w += 400;
    else if (ch === "…") w += 1000;
    else if ("ÀÁÈÉÌÍÒÓÙÚÂÊÎÔÛÄËÏÖÜ".includes(ch)) w += 700;
    else if ("ìíîï".includes(ch)) w += 278;
    else w += 556;
  }
  return (w * size) / 1000;
}

function spezzaLargo(value: string, size: number, font: Font, max: number): string[] {
  const out: string[] = [];
  for (const paragrafo of value.split("\n")) {
    const words = paragrafo.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let current = "";
    for (let word of words) {
      while (larghezza(word, size, font) > max) {
        let i = word.length - 1;
        while (i > 1 && larghezza(word.slice(0, i), size, font) > max) i -= 1;
        if (current) {
          out.push(current);
          current = "";
        }
        out.push(word.slice(0, i));
        word = word.slice(i);
      }
      const next = current ? `${current} ${word}` : word;
      if (current && larghezza(next, size, font) > max) {
        out.push(current);
        current = word;
      } else current = next;
    }
    if (current) out.push(current);
  }
  return out.length ? out : [""];
}

/** Logo del diving per la testata: JPEG così com'è, oppure RGB (e alfa) già compressi con deflate. */
export type LogoPdf =
  | { tipo: "jpeg"; dati: Uint8Array; w: number; h: number }
  | { tipo: "flate"; rgb: Uint8Array; alfa: Uint8Array | null; w: number; h: number };

function assembla(streams: string[], landscape = false, logo: LogoPdf | null = null): Uint8Array {
  const enc = new TextEncoder();
  const font1 = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  const font2 = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  const body: { id: number; testa: string; dati?: Uint8Array; coda?: string }[] = [
    { id: 3, testa: font1 },
    { id: 4, testa: font2 },
  ];
  let next = 5;
  let xobj = "";
  if (logo) {
    const imgId = next++;
    if (logo.tipo === "jpeg") {
      body.push({ id: imgId, testa: `<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.dati.length} >>\nstream\n`, dati: logo.dati, coda: "\nendstream" });
    } else {
      let smask = "";
      if (logo.alfa) {
        const maskId = next++;
        body.push({ id: maskId, testa: `<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${logo.alfa.length} >>\nstream\n`, dati: logo.alfa, coda: "\nendstream" });
        smask = ` /SMask ${maskId} 0 R`;
      }
      body.push({ id: imgId, testa: `<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode${smask} /Length ${logo.rgb.length} >>\nstream\n`, dati: logo.rgb, coda: "\nendstream" });
    }
    xobj = ` /XObject << /Logo ${imgId} 0 R >>`;
  }
  const pageIds: number[] = [];
  for (const stream of streams) {
    const contentId = next++;
    const pageId = next++;
    pageIds.push(pageId);
    body.push({ id: contentId, testa: `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream` });
    body.push({
      id: pageId,
      testa: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${landscape ? "842 595" : "595 842"}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobj} >> >>`,
    });
  }
  const kids = pageIds.map((id) => `${id} 0 R`).join(" ");
  body.unshift({ id: 2, testa: `<< /Type /Pages /Kids [${kids}] /Count ${pageIds.length} >>` });
  body.unshift({ id: 1, testa: "<< /Type /Catalog /Pages 2 0 R >>" });
  body.sort((a, b) => a.id - b.id);

  const pezzi: Uint8Array[] = [];
  let pos = 0;
  const metti = (bytes: Uint8Array) => {
    pezzi.push(bytes);
    pos += bytes.length;
  };
  metti(enc.encode("%PDF-1.4\n%\u00e2\u00e3\n"));
  const offsets: number[] = [0];
  for (const obj of body) {
    offsets[obj.id] = pos;
    metti(enc.encode(`${obj.id} 0 obj\n${obj.testa}`));
    if (obj.dati) metti(obj.dati);
    metti(enc.encode(`${obj.coda ?? ""}\nendobj\n`));
  }
  const xrefPos = pos;
  const count = body.length + 1;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  metti(enc.encode(xref));
  const out = new Uint8Array(pos);
  let at = 0;
  for (const p of pezzi) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// colori (RGB 0-1)
const C = {
  inchiostro: "0.08 0.14 0.17",
  grigio: "0.38 0.44 0.47",
  chiaro: "0.6 0.65 0.67",
  abisso: "0.035 0.11 0.14",
  laguna: "0.2 0.78 0.7",
  lagunaScura: "0.06 0.42 0.4",
  ottone: "0.86 0.67 0.36",
  bianco: "1 1 1",
  fondoTesta: "0.9 0.96 0.95",
  zebra: "0.965 0.975 0.975",
  filo: "0.84 0.87 0.88",
  avviso: "0.995 0.965 0.9",
  avvisoBordo: "0.9 0.76 0.5",
};

export type Colonna = { titolo: string; peso: number; destra?: boolean };

class Carta {
  readonly W: number;
  readonly H: number;
  readonly sx = 40;
  readonly dx: number;
  private pagine: string[][] = [];
  private ops: string[] = [];
  y = 0;
  private readonly fondo = 54;

  private readonly opts: { kicker: string; titolo: string; sotto: string[]; landscape?: boolean; ripeti?: string; logo?: LogoPdf | null };

  constructor(opts: { kicker: string; titolo: string; sotto: string[]; landscape?: boolean; ripeti?: string; logo?: LogoPdf | null }) {
    this.opts = opts;
    this.W = opts.landscape ? 842 : 595;
    this.H = opts.landscape ? 595 : 842;
    this.dx = this.W - 40;
    this.testata();
  }

  get largo() {
    return this.dx - this.sx;
  }

  testo(x: number, size: number, font: Font, value: string, colore = C.inchiostro, yy = this.y) {
    this.ops.push("BT", `${colore} rg`, `/${font} ${size} Tf`, `1 0 0 1 ${x.toFixed(2)} ${yy.toFixed(2)} Tm`, `(${pdfTesto(value)}) Tj`, "ET");
  }

  testoDestra(xDestra: number, size: number, font: Font, value: string, colore = C.inchiostro, yy = this.y) {
    this.testo(xDestra - larghezza(value, size, font), size, font, value, colore, yy);
  }

  rett(x: number, y: number, w: number, h: number, colore: string) {
    this.ops.push(`${colore} rg`, `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  cornice(x: number, y: number, w: number, h: number, colore: string, spessore = 0.6) {
    this.ops.push(`${colore} RG`, `${spessore} w`, `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }

  linea(x1: number, y1: number, x2: number, y2: number, colore = C.filo, spessore = 0.5) {
    this.ops.push(`${colore} RG`, `${spessore} w`, `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  grezzo(...ops: string[]) {
    this.ops.push(...ops);
  }

  /** prima pagina: fascia scura con marchio, titolo e sottotitolo */
  private testata() {
    const alto = 92;
    const top = this.H;
    this.rett(0, top - alto, this.W, alto, C.abisso);
    // onda sottile in laguna sul bordo della fascia
    const yOnda = top - alto + 10;
    const passi: string[] = [`${C.laguna} RG`, "1 w", `${this.sx} ${yOnda} m`];
    for (let x = this.sx; x + 40 <= this.dx + 0.5; x += 40) passi.push(`${x + 10} ${yOnda + 4} ${x + 30} ${yOnda - 4} ${x + 40} ${yOnda} c`);
    passi.push("S");
    this.ops.push(...passi);
    const logo = this.opts.logo;
    let destraTesto = this.dx;
    if (logo) {
      // riquadro bianco col logo del diving, in alto a destra
      const box = 62;
      const bx = this.dx - box;
      const by = top - 16 - box;
      this.grezzo(`${C.bianco} rg`, `${bx} ${by} ${box} ${box} re f`);
      const dentro = box - 8;
      const scala = Math.min(dentro / logo.w, dentro / logo.h);
      const lw = logo.w * scala;
      const lh = logo.h * scala;
      this.grezzo("q", `${lw.toFixed(2)} 0 0 ${lh.toFixed(2)} ${(bx + (box - lw) / 2).toFixed(2)} ${(by + (box - lh) / 2).toFixed(2)} cm`, "/Logo Do", "Q");
      destraTesto = bx - 14;
    }
    this.testo(this.sx, 9, "F2", "T R I T O N E", C.ottone, top - 28);
    if (this.opts.kicker) this.testoDestra(destraTesto, 8, "F1", this.opts.kicker.toUpperCase(), C.laguna, top - 28);
    const largoTitolo = destraTesto - this.sx;
    let size = 20;
    while (size > 13 && larghezza(this.opts.titolo, size, "F2") > largoTitolo) size -= 1;
    const righe = spezzaLargo(this.opts.titolo, size, "F2", largoTitolo).slice(0, 2);
    let yy = top - 54;
    if (righe.length > 1) {
      size = Math.min(size, 15);
      yy = top - 48;
    }
    for (const riga of righe) {
      this.testo(this.sx, size, "F2", riga, C.bianco, yy);
      yy -= size + 3;
    }
    this.y = top - alto - 22;
    for (const riga of this.opts.sotto.filter(Boolean)) {
      for (const pezzo of spezzaLargo(riga, 10, "F1", this.largo)) {
        this.testo(this.sx, 10, "F1", pezzo, C.grigio);
        this.y -= 14;
      }
    }
    this.y -= 8;
  }

  /** pagine dopo la prima: riga piccola col titolo */
  private continua() {
    const yy = this.H - 34;
    this.testo(this.sx, 8, "F2", "TRITONE", C.ottone, yy);
    this.testo(this.sx + 48, 8, "F1", this.opts.ripeti ?? this.opts.titolo, C.grigio, yy);
    this.linea(this.sx, yy - 8, this.dx, yy - 8, C.filo, 0.5);
    this.y = yy - 28;
  }

  nuovaPagina() {
    this.pagine.push(this.ops);
    this.ops = [];
    this.continua();
  }

  /** c'è posto per `altezza`? altrimenti pagina nuova. Torna true se ha girato pagina. */
  serve(altezza: number): boolean {
    if (this.y - altezza >= this.fondo) return false;
    this.nuovaPagina();
    return true;
  }

  sezione(titolo: string, dettaglio = "") {
    this.serve(46);
    this.y -= 6;
    this.rett(this.sx, this.y - 3, 3, 15, C.laguna);
    this.testo(this.sx + 10, 12, "F2", titolo);
    if (dettaglio) this.testoDestra(this.dx, 9, "F1", dettaglio, C.grigio);
    this.y -= 20;
  }

  paragrafo(value: string, size = 9.5, colore = C.inchiostro, font: Font = "F1", rientro = 0) {
    for (const riga of spezzaLargo(value, size, font, this.largo - rientro)) {
      this.serve(size + 4);
      this.testo(this.sx + rientro, size, font, riga, colore);
      this.y -= size + 4;
    }
  }

  /** riquadro chiaro con bordo, per avvisi e totali */
  riquadro(righe: string[], tono: "avviso" | "nota" = "nota", size = 9.5) {
    const linee = righe.flatMap((riga, i) => spezzaLargo(riga, size, i === 0 && tono === "nota" ? "F2" : "F1", this.largo - 24).map((l) => ({ l, b: i === 0 && tono === "nota" })));
    const h = linee.length * (size + 4) + 14;
    this.serve(h + 6);
    const top = this.y + size + 2;
    this.rett(this.sx, top - h, this.largo, h, tono === "avviso" ? C.avviso : C.fondoTesta);
    this.rett(this.sx, top - h, 3, h, tono === "avviso" ? C.avvisoBordo : C.laguna);
    this.y = top - 7 - size;
    for (const { l, b } of linee) {
      this.testo(this.sx + 14, size, b ? "F2" : "F1", l);
      this.y -= size + 4;
    }
    this.y = top - h - 14;
  }

  tabella(colonne: Colonna[], righe: string[][], opts: { size?: number; numerate?: boolean; evidenzia?: (riga: string[], i: number) => boolean } = {}) {
    const size = opts.size ?? 9;
    const cols = opts.numerate ? [{ titolo: "#", peso: 0.05 }, ...colonne] : colonne;
    const somma = cols.reduce((tot, c) => tot + c.peso, 0);
    const w = cols.map((c) => (c.peso / somma) * this.largo);
    const pad = 5;
    const passo = size + 3.5;
    const intestazione = () => {
      const linee = cols.map((c, i) => spezzaLargo(c.titolo.toUpperCase(), size - 1.5, "F2", w[i] - pad * 2));
      const h = Math.max(...linee.map((l) => l.length)) * passo + 8;
      this.serve(h + passo + 10);
      const top = this.y + size;
      this.rett(this.sx, top - h, this.largo, h, C.fondoTesta);
      let x = this.sx;
      linee.forEach((l, i) => {
        let yy = top - 5 - (size - 1.5);
        for (const pezzo of l) {
          if (cols[i].destra) this.testoDestra(x + w[i] - pad, size - 1.5, "F2", pezzo, C.lagunaScura, yy);
          else this.testo(x + pad, size - 1.5, "F2", pezzo, C.lagunaScura, yy);
          yy -= passo;
        }
        x += w[i];
      });
      this.y = top - h - size - 1;
    };
    intestazione();
    righe.forEach((rigaOrig, n) => {
      const riga = opts.numerate ? [String(n + 1), ...rigaOrig] : rigaOrig;
      const linee = cols.map((_, i) => spezzaLargo(riga[i] ?? "", size, "F1", w[i] - pad * 2));
      const h = Math.max(...linee.map((l) => l.length)) * passo + 6;
      if (this.serve(h + 2)) intestazione();
      const top = this.y + size + 1;
      if (opts.evidenzia?.(rigaOrig, n)) this.rett(this.sx, top - h, this.largo, h, C.avviso);
      else if (n % 2 === 1) this.rett(this.sx, top - h, this.largo, h, C.zebra);
      let x = this.sx;
      linee.forEach((l, i) => {
        let yy = top - 4 - size;
        for (const pezzo of l) {
          const colore = opts.numerate && i === 0 ? C.chiaro : C.inchiostro;
          if (cols[i].destra) this.testoDestra(x + w[i] - pad, size, "F1", pezzo, colore, yy);
          else this.testo(x + pad, size, "F1", pezzo, colore, yy);
          yy -= passo;
        }
        x += w[i];
      });
      this.linea(this.sx, top - h, this.dx, top - h, C.filo, 0.4);
      this.y = top - h - size - 1;
    });
    this.y -= 6;
  }

  fine(): Uint8Array {
    this.pagine.push(this.ops);
    const totale = this.pagine.length;
    const flussi = this.pagine.map((ops, i) => {
      const piede: string[] = [];
      const yy = 30;
      piede.push(`${C.filo} RG`, "0.5 w", `${this.sx} ${yy + 12} m ${this.dx} ${yy + 12} l S`);
      const scrivi = (x: number, value: string, font: Font, colore: string) =>
        piede.push("BT", `${colore} rg`, `/${font} 7.5 Tf`, `1 0 0 1 ${x.toFixed(2)} ${yy} Tm`, `(${pdfTesto(value)}) Tj`, "ET");
      scrivi(this.sx, "Tritone", "F2", C.lagunaScura);
      scrivi(this.sx + 32, "· tritoneapp.it", "F1", C.chiaro);
      const pag = `Pagina ${i + 1} di ${totale}`;
      scrivi(this.dx - larghezza(pag, 7.5, "F1"), pag, "F1", C.grigio);
      return [...ops, ...piede].join("\n");
    });
    return assembla(flussi, this.opts.landscape, this.opts.logo ?? null);
  }
}

export function scriviPdfFoglio(input: {
  titolo: string;
  data: string;
  uscita: string;
  colonne: [string, string, string];
  /** Con `gruppo` le righe escono divise per guida, con un titolo per ogni gruppo. */
  righe: { nome: string; brevetto: string; profondita: string; gruppo?: string }[];
  titoloGruppo?: (gruppo: string, quanti: number) => string;
  /** Riga finale, es. «Totale a bordo: 9». */
  totale?: string;
  logo?: LogoPdf | null;
}): Uint8Array {
  const carta = new Carta({ kicker: input.data, titolo: input.titolo, sotto: [input.uscita], ripeti: `${input.titolo} · ${input.data}`, logo: input.logo });
  const colonne: Colonna[] = [
    { titolo: input.colonne[0], peso: 0.36 },
    { titolo: input.colonne[1], peso: 0.42 },
    { titolo: input.colonne[2], peso: 0.17, destra: true },
  ];
  const cella = (row: { nome: string; brevetto: string; profondita: string }) => [row.nome, row.brevetto, row.profondita];
  const gruppi: string[] = [];
  for (const row of input.righe) if (row.gruppo !== undefined && !gruppi.includes(row.gruppo)) gruppi.push(row.gruppo);
  if (gruppi.length) {
    for (const gruppo of gruppi) {
      const righe = input.righe.filter((row) => row.gruppo === gruppo);
      const titolo = input.titoloGruppo ? input.titoloGruppo(gruppo, righe.length) : `${gruppo} · ${righe.length}`;
      carta.sezione(titolo);
      carta.tabella(colonne, righe.map(cella), { numerate: true });
    }
    const senza = input.righe.filter((row) => row.gruppo === undefined);
    if (senza.length) carta.tabella(colonne, senza.map(cella), { numerate: true });
  } else {
    carta.tabella(colonne, input.righe.map(cella), { numerate: true });
  }
  if (input.totale) carta.riquadro([input.totale]);
  return carta.fine();
}

export function scriviPdfElenco(input: {
  titolo: string;
  periodo: string;
  colonne: [string, string, string, string];
  righe: { data: string; barca: string; localita: string; persone: string }[];
  vuoto: string;
  logo?: LogoPdf | null;
}): Uint8Array {
  const carta = new Carta({ kicker: "Elenco", titolo: input.titolo, sotto: [input.periodo], logo: input.logo });
  if (!input.righe.length) carta.riquadro([input.vuoto]);
  else
    carta.tabella(
      [
        { titolo: input.colonne[0], peso: 0.2 },
        { titolo: input.colonne[1], peso: 0.25 },
        { titolo: input.colonne[2], peso: 0.41 },
        { titolo: input.colonne[3], peso: 0.14, destra: true },
      ],
      input.righe.map((row) => [row.data, row.barca, row.localita, row.persone]),
    );
  return carta.fine();
}

/** Un blocco = una scheda: la prima riga è il titolo, le righe che iniziano con «- » sono voci di elenco. */
/** `sezioni`: un titolo prima del blocco numero `prima` (il registro attrezzatura ci mette i reparti). */
export function scriviPdfBlocchi(input: {
  titolo: string;
  nota: string;
  blocchi: string[][];
  vuoto: string;
  logo?: LogoPdf | null;
  sezioni?: { prima: number; titolo: string; dettaglio?: string }[];
}): Uint8Array {
  const carta = new Carta({ kicker: "", titolo: input.titolo, sotto: [input.nota], logo: input.logo });
  if (!input.blocchi.length) {
    carta.riquadro([input.vuoto]);
    return carta.fine();
  }
  const largo = carta.largo - 26;
  for (const [numero, blocco] of input.blocchi.entries()) {
    const sezione = input.sezioni?.find((voce) => voce.prima === numero);
    if (sezione) {
      // il titolo non resta solo in fondo alla pagina: con lui ci sta almeno l'inizio del primo pezzo
      carta.serve(120);
      carta.sezione(sezione.titolo, sezione.dettaglio ?? "");
    }
    const [testa = "", ...resto] = blocco;
    const titolo = spezzaLargo(testa, 10.5, "F2", largo);
    const voci = resto.filter((riga) => riga.trim()).map((riga) => {
      const elenco = riga.startsWith("- ");
      return { elenco, linee: spezzaLargo(elenco ? riga.slice(2) : riga, 9, "F1", largo - (elenco ? 12 : 0)) };
    });
    const altezza = titolo.length * 14 + voci.reduce((tot, v) => tot + v.linee.length * 12.5 + (v.elenco ? 3 : 0), 0) + 18;
    // le schede corte non si spezzano tra due pagine
    if (altezza < 500) carta.serve(altezza + 8);
    const top = carta.y + 14;
    const altoQui = Math.min(altezza, top - 54);
    carta.rett(carta.sx, top - altoQui, carta.largo, altoQui, C.zebra);
    carta.rett(carta.sx, top - altoQui, 3, altoQui, C.laguna);
    carta.y = top - 18;
    for (const riga of titolo) {
      carta.testo(carta.sx + 14, 10.5, "F2", riga);
      carta.y -= 14;
    }
    for (const voce of voci) {
      if (voce.elenco) carta.y -= 3;
      voce.linee.forEach((riga, i) => {
        if (carta.serve(13)) carta.y -= 2;
        if (voce.elenco && i === 0) carta.testo(carta.sx + 14, 9, "F1", "•", C.laguna);
        carta.testo(carta.sx + 14 + (voce.elenco ? 12 : 0), 9, "F1", riga, voce.elenco ? C.inchiostro : C.grigio);
        carta.y -= 12.5;
      });
    }
    carta.y -= 16;
  }
  return carta.fine();
}

function maiuscola(value: string): string {
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}

export function scriviPdfPiano(input: {
  titolo: string;
  sottotitolo: string;
  info: string[];
  colonne: string[];
  righe: string[][];
  avvisi: string[];
  segmenti: { da: number; depth: number; runtime: number; minutes: number; sosta: boolean; cambio: boolean }[];
  nota: string;
}): Uint8Array {
  const carta = new Carta({ kicker: "Piano d'immersione", titolo: maiuscola(input.titolo.replace(/^Tritone\s*·\s*/i, "")), sotto: [input.sottotitolo] });
  const info = input.info.filter(Boolean);
  if (info.length) carta.riquadro(info.length > 1 ? info : [info[0]], "nota", 9.5);

  const segmenti = input.segmenti.filter((row) => Number.isFinite(row.runtime) && Number.isFinite(row.depth));
  if (segmenti.length) {
    carta.sezione("Profilo");
    carta.serve(200);
    const x0 = carta.sx + 34;
    const w = carta.largo - 44;
    const h = 150;
    const y0 = carta.y - h - 4;
    const maxT = Math.max(1, ...segmenti.map((row) => row.runtime));
    const maxD = Math.max(6, ...segmenti.map((row) => Math.max(row.da, row.depth)));
    const passoD = maxD > 60 ? 20 : maxD > 30 ? 10 : 5;
    const fondoD = Math.ceil(maxD / passoD) * passoD;
    const passoT = maxT > 120 ? 30 : maxT > 60 ? 15 : maxT > 20 ? 10 : 5;
    const fondoT = Math.ceil(maxT / passoT) * passoT;
    const px = (t: number) => x0 + (t / fondoT) * w;
    const py = (d: number) => y0 + h - (d / fondoD) * h;
    // griglia
    for (let d = 0; d <= fondoD; d += passoD) {
      carta.linea(x0, py(d), x0 + w, py(d), C.filo, 0.4);
      carta.testoDestra(x0 - 6, 7.5, "F1", `${d} m`, C.grigio, py(d) - 2.5);
    }
    for (let t = 0; t <= fondoT; t += passoT) {
      carta.linea(px(t), y0, px(t), y0 + h, C.filo, 0.3);
      const etichetta = `${t}'`;
      carta.testo(px(t) - larghezza(etichetta, 7.5, "F1") / 2, 7.5, "F1", etichetta, C.grigio, y0 - 11);
    }
    // area sotto il profilo, poi la linea
    const punti: [number, number][] = [[px(0), py(0)]];
    for (const row of segmenti) {
      const t0 = Math.max(0, row.runtime - row.minutes);
      punti.push([px(t0), py(row.da)], [px(row.runtime), py(row.depth)]);
    }
    carta.grezzo(`${C.fondoTesta} rg`, `${punti[0][0].toFixed(2)} ${py(0).toFixed(2)} m`, ...punti.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)} l`), `${punti[punti.length - 1][0].toFixed(2)} ${py(0).toFixed(2)} l`, "h f");
    carta.grezzo(`${C.lagunaScura} RG`, "1.6 w", "1 J 1 j", `${punti[0][0].toFixed(2)} ${punti[0][1].toFixed(2)} m`, ...punti.slice(1).map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)} l`), "S");
    for (const row of segmenti) {
      if (!row.sosta && !row.cambio) continue;
      const cx = px(row.runtime);
      const cy = py(row.depth);
      carta.rett(cx - 2.5, cy - 2.5, 5, 5, row.cambio ? C.ottone : C.lagunaScura);
    }
    carta.y = y0 - 26;
    carta.testo(carta.sx, 7.5, "F1", "Quota nel tempo. Quadratini: soste (verde) e cambi gas (oro).", C.grigio);
    carta.y -= 18;
  }

  if (input.righe.length) {
    carta.sezione("Tappe");
    const pesi = [0.22, 0.16, 0.16, 0.22, 0.24];
    carta.tabella(
      input.colonne.map((titolo, i) => ({ titolo, peso: pesi[i] ?? 0.2, destra: i > 0 && i < 3 })),
      input.righe.map((riga) => input.colonne.map((_, i) => riga[i] ?? "")),
    );
  }
  const avvisi = input.avvisi.filter(Boolean);
  if (avvisi.length) carta.riquadro(avvisi, "avviso", 9);
  if (input.nota) {
    carta.y -= 4;
    carta.paragrafo(input.nota, 8, C.grigio);
  }
  return carta.fine();
}

export function scriviPdfReport(input: {
  titolo: string;
  centro: string;
  periodo: string;
  generato: string;
  vuoto: string;
  senzaSub: string;
  guida: string;
  colonneSub: string[];
  colonneStaff: string[];
  immersioni: { titolo: string; guide: { nome: string; righe: string[][] }[] }[];
  staffTitolo: string;
  staffVuoto: string;
  staff: string[][];
  logo?: LogoPdf | null;
}): Uint8Array {
  const carta = new Carta({
    kicker: input.centro,
    titolo: input.titolo,
    sotto: [[input.centro, input.periodo, input.generato].filter(Boolean).join("   ·   ")],
    landscape: true,
    ripeti: `${input.titolo} · ${input.centro}`,
    logo: input.logo,
  });
  const pesiSub = [124, 150, 96, 64, 118, 122, 104];
  const pesiStaff = [210, 90, 146, 166, 166];
  const colSub = input.colonneSub.map((titolo, i) => ({ titolo, peso: pesiSub[i] ?? 100 }));
  const colStaff = input.colonneStaff.map((titolo, i) => ({ titolo, peso: pesiStaff[i] ?? 100 }));

  if (!input.immersioni.length) carta.riquadro([input.vuoto]);
  for (const immersione of input.immersioni) {
    carta.sezione(immersione.titolo.replace(/\s{2,}/g, "  ·  "));
    const guide = immersione.guide.length ? immersione.guide : [{ nome: "—", righe: [] }];
    for (const gruppo of guide) {
      carta.serve(60);
      carta.testo(carta.sx, 9.5, "F2", `${input.guida}: `, C.lagunaScura);
      carta.testo(carta.sx + larghezza(`${input.guida}: `, 9.5, "F2"), 9.5, "F1", gruppo.nome || "—");
      carta.y -= 16;
      carta.tabella(colSub, gruppo.righe.length ? gruppo.righe.map((riga) => riga.slice(0, 7)) : [[input.senzaSub]], { size: 8.5 });
    }
    carta.y -= 6;
  }
  carta.sezione(input.staffTitolo);
  carta.tabella(colStaff, input.staff.length ? input.staff.map((riga) => riga.slice(0, 5)) : [[input.staffVuoto]], { size: 8.5 });
  return carta.fine();
}

export type PezzoModulo =
  | { k: "sezione"; t: string }
  | { k: "nota"; t: string }
  | { k: "campo"; t: string }
  | { k: "coppia"; a: string; b: string }
  | { k: "scelta"; t: string; opzioni: string[] }
  | { k: "sino"; t: string }
  | { k: "spunta"; t: string }
  | { k: "firma"; t: string };

/** Modulo da stampare e compilare a penna. */
export function scriviPdfModulo(input: { kicker: string; titolo: string; piede: string; pezzi: PezzoModulo[]; logo?: LogoPdf | null }): Uint8Array {
  const carta = new Carta({ kicker: input.kicker, titolo: input.titolo, sotto: [], ripeti: `${input.titolo} (continua)`, logo: input.logo });
  const sx = carta.sx;
  const casella = (x: number, y: number) => {
    carta.rett(x, y, 9, 9, C.bianco);
    carta.cornice(x, y, 9, 9, C.grigio, 0.7);
  };
  const etichetta = (x: number, value: string, w: number) => {
    const righe = spezzaLargo(value.toUpperCase(), 7, "F2", w);
    for (const riga of righe) {
      carta.testo(x, 7, "F2", riga, C.grigio);
      carta.y -= 9;
    }
    return righe.length;
  };

  for (const pezzo of input.pezzi) {
    if (pezzo.k === "sezione") {
      carta.y -= 4;
      carta.sezione(pezzo.t);
      continue;
    }
    if (pezzo.k === "nota") {
      carta.paragrafo(pezzo.t, 8.5, C.grigio);
      carta.y -= 4;
      continue;
    }
    if (pezzo.k === "campo") {
      carta.serve(34);
      etichetta(sx, pezzo.t, carta.largo);
      carta.y -= 12;
      carta.linea(sx, carta.y, carta.dx, carta.y, C.chiaro, 0.6);
      carta.y -= 16;
      continue;
    }
    if (pezzo.k === "coppia") {
      carta.serve(34);
      const meta = carta.largo / 2 - 10;
      const base = carta.y;
      const na = etichetta(sx, pezzo.a, meta);
      carta.y = base;
      const nb = etichetta(sx + meta + 20, pezzo.b, meta);
      carta.y = base - Math.max(na, nb) * 9 - 12;
      carta.linea(sx, carta.y, sx + meta, carta.y, C.chiaro, 0.6);
      carta.linea(sx + meta + 20, carta.y, carta.dx, carta.y, C.chiaro, 0.6);
      carta.y -= 16;
      continue;
    }
    if (pezzo.k === "scelta") {
      const titolo = spezzaLargo(pezzo.t, 9, "F2", carta.largo);
      carta.serve(titolo.length * 12 + 20);
      for (const riga of titolo) {
        carta.testo(sx, 9, "F2", riga);
        carta.y -= 13;
      }
      let x = sx;
      for (const voce of pezzo.opzioni) {
        const w = larghezza(voce, 9, "F1") + 26;
        if (x + w > carta.dx && x > sx) {
          x = sx;
          carta.y -= 15;
          carta.serve(15);
        }
        casella(x, carta.y - 1.5);
        carta.testo(x + 13, 9, "F1", voce);
        x += w;
      }
      carta.y -= 20;
      continue;
    }
    if (pezzo.k === "sino") {
      const righe = spezzaLargo(pezzo.t, 9, "F1", carta.largo - 90);
      const h = Math.max(righe.length * 12, 12) + 8;
      carta.serve(h + 4);
      const base = carta.y;
      for (const riga of righe) {
        carta.testo(sx, 9, "F1", riga);
        carta.y -= 12;
      }
      casella(carta.dx - 78, base - 1.5);
      carta.testo(carta.dx - 65, 9, "F1", "Sì", C.inchiostro, base);
      casella(carta.dx - 36, base - 1.5);
      carta.testo(carta.dx - 23, 9, "F1", "No", C.inchiostro, base);
      carta.y = base - h + 4;
      carta.linea(sx, carta.y + 6, carta.dx, carta.y + 6, C.filo, 0.3);
      carta.y -= 8;
      continue;
    }
    if (pezzo.k === "spunta") {
      const righe = spezzaLargo(pezzo.t, 9, "F1", carta.largo - 18);
      carta.serve(righe.length * 12 + 8);
      casella(sx, carta.y - 1.5);
      for (const riga of righe) {
        carta.testo(sx + 16, 9, "F1", riga);
        carta.y -= 12;
      }
      carta.y -= 6;
      continue;
    }
    // firma
    carta.serve(62);
    etichetta(sx, pezzo.t, carta.largo);
    carta.y -= 4;
    const firmaW = carta.largo * 0.62;
    carta.rett(sx, carta.y - 34, firmaW, 34, C.zebra);
    carta.linea(sx, carta.y - 34, sx + firmaW, carta.y - 34, C.grigio, 0.7);
    carta.linea(sx + firmaW + 20, carta.y - 34, carta.dx, carta.y - 34, C.grigio, 0.7);
    carta.y -= 45;
    carta.testo(sx, 7, "F2", "FIRMA", C.grigio);
    carta.testo(sx + firmaW + 20, 7, "F2", "DATA", C.grigio);
    carta.y -= 18;
  }

  if (input.piede) {
    carta.y -= 6;
    carta.serve(30);
    carta.linea(carta.sx, carta.y + 8, carta.dx, carta.y + 8, C.filo, 0.5);
    carta.y -= 4;
    carta.paragrafo(input.piede, 7.5, C.grigio);
  }
  return carta.fine();
}
