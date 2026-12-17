import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import type { DocumentoPdf } from "@/lib/pdf-pagine";

type Misura = { w: number; h: number };
const MARGINE = 8;
const ZOOM_MAX = 4;

/**
 * Pagine di un PDF disegnate dall'app (PDF.js), una sotto l'altra.
 * Zoom con due dita, doppio tocco, oppure − / +. Si disegnano solo le pagine vicine a quelle a schermo.
 */
export function PaginePdf({ src, alt }: { src: string; alt: string }) {
  const t = useT();
  const scatola = useRef<HTMLDivElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<DocumentoPdf | null>(null);
  const [misure, setMisure] = useState<Misura[]>([]);
  const [errore, setErrore] = useState(false);
  const [larghezza, setLarghezza] = useState(0);
  const [zoom, setZoom] = useState(1);
  const ancora = useRef<{ x: number; y: number; da: number } | null>(null);
  const [lib, setLib] = useState<typeof import("@/lib/pdf-pagine") | null>(null);

  // Carica PDF.js e il documento.
  useEffect(() => {
    let morto = false;
    let aperto: DocumentoPdf | null = null;
    setDoc(null);
    setMisure([]);
    setErrore(false);
    (async () => {
      const modulo = await import("@/lib/pdf-pagine");
      const risposta = await fetch(src);
      if (!risposta.ok) throw new Error(String(risposta.status));
      const dati = await risposta.arrayBuffer();
      aperto = await modulo.apriPdf(dati);
      const m = await modulo.misurePagine(aperto);
      if (morto) return;
      setLib(modulo);
      setMisure(m);
      setDoc(aperto);
    })().catch(() => {
      if (!morto) setErrore(true);
    });
    return () => {
      morto = true;
      void aperto?.loadingTask.destroy();
    };
  }, [src]);

  // Larghezza disponibile, aggiornata se si gira il telefono.
  useEffect(() => {
    const el = scatola.current;
    if (!el) return;
    const misura = () => setLarghezza(el.clientWidth);
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Dopo uno zoom tiene fermo il punto sotto le dita.
  useLayoutEffect(() => {
    const el = scatola.current;
    const a = ancora.current;
    if (!el || !a) return;
    const r = zoom / a.da;
    el.scrollLeft = (el.scrollLeft + a.x) * r - a.x;
    el.scrollTop = (el.scrollTop + a.y) * r - a.y;
    ancora.current = null;
  }, [zoom]);

  function cambiaZoom(nuovo: number, x?: number, y?: number) {
    const el = scatola.current;
    const z = Math.min(ZOOM_MAX, Math.max(1, nuovo));
    if (!el || Math.abs(z - zoom) < 0.01) return;
    ancora.current = { x: x ?? el.clientWidth / 2, y: y ?? el.clientHeight / 2, da: zoom };
    setZoom(z);
  }

  // Due dita: durante il gesto si ingrandisce con CSS, alla fine si ridisegna nitido.
  const pizzico = useRef<{ d: number; x: number; y: number; r: number } | null>(null);
  const tocco = useRef(0);
  useEffect(() => {
    const el = scatola.current;
    if (!el) return;
    const distanza = (e: TouchEvent) => {
      const [a, b] = [e.touches[0]!, e.touches[1]!];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    const centro = (e: TouchEvent) => {
      const box = el.getBoundingClientRect();
      const [a, b] = [e.touches[0]!, e.touches[1]!];
      return { x: (a.clientX + b.clientX) / 2 - box.left, y: (a.clientY + b.clientY) / 2 - box.top };
    };
    const inizio = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pizzico.current = { d: distanza(e), ...centro(e), r: 1 };
        return;
      }
      if (e.touches.length === 1) {
        const ora = Date.now();
        if (ora - tocco.current < 300) {
          e.preventDefault();
          const box = el.getBoundingClientRect();
          const x = e.touches[0]!.clientX - box.left;
          const y = e.touches[0]!.clientY - box.top;
          setZoom((z) => {
            const nuovo = z > 1.2 ? 1 : 2.5;
            ancora.current = { x, y, da: z };
            return nuovo;
          });
          tocco.current = 0;
        } else tocco.current = ora;
      }
    };
    const muovi = (e: TouchEvent) => {
      const p = pizzico.current;
      if (!p || e.touches.length !== 2) return;
      e.preventDefault();
      const zAttuale = Number(el.dataset.zoom || "1");
      p.r = Math.min(ZOOM_MAX / zAttuale, Math.max(1 / zAttuale, distanza(e) / p.d));
      const d = dentro.current;
      if (d) {
        d.style.transformOrigin = `${el.scrollLeft + p.x}px ${el.scrollTop + p.y}px`;
        d.style.transform = `scale(${p.r})`;
      }
    };
    const fine = (e: TouchEvent) => {
      const p = pizzico.current;
      if (!p || e.touches.length >= 2) return;
      pizzico.current = null;
      const d = dentro.current;
      if (d) d.style.transform = "";
      const zAttuale = Number(el.dataset.zoom || "1");
      const z = Math.min(ZOOM_MAX, Math.max(1, zAttuale * p.r));
      if (Math.abs(z - zAttuale) > 0.01) {
        ancora.current = { x: p.x, y: p.y, da: zAttuale };
        setZoom(z);
      }
    };
    el.addEventListener("touchstart", inizio, { passive: false });
    el.addEventListener("touchmove", muovi, { passive: false });
    el.addEventListener("touchend", fine);
    el.addEventListener("touchcancel", fine);
    return () => {
      el.removeEventListener("touchstart", inizio);
      el.removeEventListener("touchmove", muovi);
      el.removeEventListener("touchend", fine);
      el.removeEventListener("touchcancel", fine);
    };
  }, []);

  const larghezzaPagina = Math.max(0, (larghezza - MARGINE * 2) * zoom);

  return (
    <div className="relative h-full w-full">
      <div
        ref={scatola}
        data-zoom={zoom}
        className="h-full w-full overflow-auto overscroll-contain rounded-xl bg-deep"
        style={{ touchAction: "pan-x pan-y" }}
      >
        {errore ? (
          <p className="grid h-full place-items-center px-6 text-center text-sm text-mist">
            {t("Non riesco a mostrarlo qui. Scaricalo con il tasto qui sotto.")}
          </p>
        ) : !doc || !lib || !larghezza ? (
          <p className="grid h-full place-items-center text-sm text-mist">{t("Apro…")}</p>
        ) : (
          <div ref={dentro} className="flex flex-col gap-2 py-2" style={{ width: larghezzaPagina + MARGINE * 2, paddingInline: MARGINE }}>
            {misure.map((m, i) => (
              <Pagina
                key={i}
                doc={doc}
                n={i + 1}
                disegna={lib.disegnaPagina}
                larghezza={larghezzaPagina}
                altezza={(larghezzaPagina * m.h) / m.w}
                radice={scatola}
                alt={misure.length > 1 ? `${alt} · ${i + 1}/${misure.length}` : alt}
              />
            ))}
          </div>
        )}
      </div>
      {doc && !errore ? (
        <div className="pointer-events-none absolute right-2 bottom-2 flex gap-2">
          <button
            type="button"
            className="pointer-events-auto grid size-11 place-items-center rounded-full bg-black/70 text-xl text-white disabled:opacity-40"
            onClick={() => cambiaZoom(zoom / 1.5)}
            disabled={zoom <= 1}
            aria-label={t("Rimpicciolisci")}
          >
            −
          </button>
          <button
            type="button"
            className="pointer-events-auto grid size-11 place-items-center rounded-full bg-black/70 text-xl text-white disabled:opacity-40"
            onClick={() => cambiaZoom(zoom * 1.5)}
            disabled={zoom >= ZOOM_MAX}
            aria-label={t("Ingrandisci")}
          >
            +
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Pagina({
  doc,
  n,
  disegna,
  larghezza,
  altezza,
  radice,
  alt,
}: {
  doc: DocumentoPdf;
  n: number;
  disegna: (doc: DocumentoPdf, n: number, canvas: HTMLCanvasElement, larghezza: number, fermo?: () => boolean) => Promise<void>;
  larghezza: number;
  altezza: number;
  radice: React.RefObject<HTMLDivElement | null>;
  alt: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [vicina, setVicina] = useState(n <= 2);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const io = new IntersectionObserver(([voce]) => setVicina(Boolean(voce?.isIntersecting)), {
      root: radice.current,
      rootMargin: "100% 0px",
    });
    io.observe(c);
    return () => io.disconnect();
  }, [radice]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !larghezza) return;
    if (!vicina) {
      // Pagina lontana: libera la memoria.
      c.width = 0;
      c.height = 0;
      return;
    }
    let fermo = false;
    const timer = window.setTimeout(() => {
      if (!fermo) void disegna(doc, n, c, larghezza, () => fermo).catch(() => undefined);
    }, 60);
    return () => {
      fermo = true;
      window.clearTimeout(timer);
    };
  }, [doc, n, disegna, larghezza, vicina]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={alt}
      className="block shrink-0 rounded-md bg-white shadow"
      style={{ width: larghezza, height: altezza }}
    />
  );
}
