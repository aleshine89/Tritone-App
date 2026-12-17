// Disegna le pagine di un PDF con PDF.js: serve perché Chrome su Android
// non mostra i PDF dentro un iframe. Questo modulo si carica solo quando
// si apre un PDF (import dinamico da foto-vista.tsx).
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export type DocumentoPdf = PDFDocumentProxy;

export async function apriPdf(dati: ArrayBuffer): Promise<DocumentoPdf> {
  return getDocument({ data: new Uint8Array(dati) }).promise;
}

/** Disegna la pagina n (da 1) nel canvas, larga `larghezza` px CSS. */
export async function disegnaPagina(doc: DocumentoPdf, n: number, canvas: HTMLCanvasElement, larghezza: number, fermo?: () => boolean) {
  const pagina = await doc.getPage(n);
  const base = pagina.getViewport({ scale: 1 });
  const scala = larghezza / base.width;
  // Densità dello schermo, ma con un tetto: pagine enormi finiscono la memoria dei telefoni.
  const densita = Math.min(window.devicePixelRatio || 1, 2.5);
  const area = base.width * scala * base.height * scala;
  const pixel = Math.min(densita, 4096 / (base.width * scala), 4096 / (base.height * scala), Math.sqrt(6_000_000 / area));
  const vista = pagina.getViewport({ scale: scala * pixel });
  // Si disegna su un foglio a parte e si copia alla fine: niente pagina bianca durante lo zoom
  // e niente due disegni insieme sullo stesso canvas.
  const foglio = document.createElement("canvas");
  foglio.width = Math.floor(vista.width);
  foglio.height = Math.floor(vista.height);
  await pagina.render({ canvas: foglio, viewport: vista }).promise;
  pagina.cleanup();
  if (fermo?.()) return;
  canvas.width = foglio.width;
  canvas.height = foglio.height;
  canvas.getContext("2d")?.drawImage(foglio, 0, 0);
  foglio.width = 0;
  foglio.height = 0;
}

/** Misure di ogni pagina a scala 1 (punti PDF). */
export async function misurePagine(doc: DocumentoPdf) {
  const misure: { w: number; h: number }[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    const v = pagina.getViewport({ scale: 1 });
    misure.push({ w: v.width, h: v.height });
  }
  return misure;
}
