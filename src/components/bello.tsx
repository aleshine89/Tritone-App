import { useEffect, useRef, useState, type ReactNode } from "react";
import { numero } from "@/lib/format";

/** Vibrazione breve di conferma (solo dove il telefono la permette, di solito Android). */
export function vibra(schema: number | number[] = [18, 40, 28]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(schema);
  } catch {
    /* alcuni browser la bloccano: va bene così */
  }
}

function senzaMovimento() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Un numero che sale da zero al valore, la prima volta che compare. Con «decimali» scrive anche i mezzi (18,5), nella lingua dell'app. */
export function Conta({ n, durata = 900, decimali = 0 }: { n: number; durata?: number; decimali?: number }) {
  const scala = 10 ** decimali;
  const [valore, setValore] = useState(n);
  useEffect(() => {
    if (senzaMovimento() || n <= 0) {
      setValore(n);
      return;
    }
    let frame = 0;
    const inizio = performance.now();
    const passo = (ora: number) => {
      const k = Math.min(1, (ora - inizio) / durata);
      setValore(k < 1 ? Math.round(n * (1 - Math.pow(1 - k, 3)) * scala) / scala : n);
      if (k < 1) frame = requestAnimationFrame(passo);
    };
    setValore(0);
    frame = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(frame);
  }, [n, durata, scala]);
  // un valore tondo si conta a numeri tondi; uno coi decimali li tiene anche mentre sale, così non balla
  return <span className="tabular-nums">{decimali === 0 || Number.isInteger(n) ? Math.round(valore) : numero(valore, decimali)}</span>;
}

/** Sagome grigie con la luce che scorre, al posto di «Carico…». */
export function Sagome({ righe = 3, className = "" }: { righe?: number; className?: string }) {
  return (
    <div className={`grid gap-3 ${className}`} role="status" aria-label="…">
      {Array.from({ length: righe }, (_, i) => (
        <div key={i} className={`sagoma ${i === righe - 1 ? "h-14" : "h-24"}`} />
      ))}
    </div>
  );
}

/** Onda sottile che si muove piano, sotto i titoli principali. */
export function Onda({ className = "" }: { className?: string }) {
  return (
    <div className={`onda ${className}`} aria-hidden>
      <svg viewBox="0 0 800 22" preserveAspectRatio="none">
        <path d="M0 12 Q50 2 100 12 T200 12 T300 12 T400 12 T500 12 T600 12 T700 12 T800 12 V22 H0Z" className="onda-acqua" />
        <path d="M0 15 Q50 7 100 15 T200 15 T300 15 T400 15 T500 15 T600 15 T700 15 T800 15" className="onda-linea" />
      </svg>
    </div>
  );
}

/** Chi abita il fondale di una schermata vuota: uno per sezione, stesso tratto. */
export type Abitante = "pesce" | "stella" | "conchiglia" | "polpo" | "medusa";

function AbitanteFondale({ chi }: { chi: Abitante }) {
  if (chi === "stella")
    return (
      <g className="fondale-saluta">
        <path d="M88 65 L92.4 75.9 L104.2 76.7 L95.1 84.3 L98 95.8 L88 89.5 L78 95.8 L80.9 84.3 L71.8 76.7 L83.6 75.9Z" className="fondale-corpo fondale-tondo" />
        <circle cx="84.6" cy="80.5" r="1.7" className="fondale-occhio" />
        <circle cx="91.4" cy="80.5" r="1.7" className="fondale-occhio" />
      </g>
    );
  if (chi === "conchiglia")
    return (
      <g>
        <path d="M68 92 A20 20 0 0 1 108 92 Q104 100 96 101 H80 Q72 100 68 92Z" className="fondale-corpo" />
        <path d="M88 99 L72.5 83 M88 99 L79.5 76 M88 99 L88 73.5 M88 99 L96.5 76 M88 99 L103.5 83" className="fondale-riga" />
      </g>
    );
  if (chi === "polpo")
    return (
      <g className="fondale-dondola">
        <path d="M77 70 q-7 9 -3 16 q3 5 -3 9 M84 72 q-3 9 0 15 q2 5 -2 9 M92 72 q3 9 0 15 q-2 5 2 9 M99 70 q7 9 3 16 q-3 5 3 9" className="fondale-braccio" />
        <path d="M72 68 A16 17 0 0 1 104 68 V73 H72Z" className="fondale-corpo" />
        <circle cx="83" cy="63" r="2.1" className="fondale-occhio" />
        <circle cx="93" cy="63" r="2.1" className="fondale-occhio" />
      </g>
    );
  if (chi === "medusa")
    return (
      <g className="fondale-dondola">
        <path d="M78 60 q-3 8 0 14 t0 12 M88 60 q3 8 0 14 t0 12 M98 60 q-3 8 0 14 t0 12" className="fondale-filo" />
        <path d="M72 58 A16 16 0 0 1 104 58 Q100 63 96 59.5 Q92 63 88 59.5 Q84 63 80 59.5 Q76 63 72 58Z" className="fondale-corpo" />
      </g>
    );
  return (
    <g className="fondale-pesce">
      <path d="M70 55 q18-14 36 0 q-18 14-36 0z M106 55 l12-8 v16z" className="fondale-corpo" />
      <circle cx="78" cy="53" r="2" className="fondale-occhio" />
    </g>
  );
}

/** Schermata vuota con un piccolo fondale e un abitante (di solito il pesce). */
export function FondaleVuoto({ titolo, children, className = "", chi = "pesce" }: { titolo: string; children?: ReactNode; className?: string; chi?: Abitante }) {
  return (
    <div className={`grid justify-items-center gap-1 rounded-3xl border border-line bg-deep p-5 text-center ${className}`}>
      <svg viewBox="0 0 170 120" className="h-24 w-36" aria-hidden>
        <path d="M0 100 Q30 90 60 100 T120 100 T170 100 V120 H0Z" className="fondale-sabbia" />
        <path d="M30 100 q-4-18 2-30 M36 100 q4-14-2-24 M140 100 q-3-14 3-22" className="fondale-alga" />
        <AbitanteFondale chi={chi} />
        <circle className="fondale-bolla" cx="66" cy="48" r="3" />
        <circle className="fondale-bolla" cx="62" cy="40" r="2" />
        <circle className="fondale-bolla" cx="68" cy="34" r="2.5" />
      </svg>
      <p className="font-medium">{titolo}</p>
      {children}
    </div>
  );
}

const TINTE = ["#5eead4", "#e8b86d", "#7dd3fc", "#f0a58f", "#a7f3d0", "#c4b5fd", "#fcd34d", "#93c5fd"];

/** Cerchietto con le iniziali: il colore dipende dal nome, quindi è sempre lo stesso. */
export function Iniziali({ cognome, nome, className = "" }: { cognome?: string | null; nome?: string | null; className?: string }) {
  const intero = `${cognome ?? ""} ${nome ?? ""}`.trim();
  let h = 0;
  for (let i = 0; i < intero.length; i++) h = (h * 31 + intero.charCodeAt(i)) >>> 0;
  const lettere = `${(cognome ?? "").trim().charAt(0)}${(nome ?? "").trim().charAt(0)}`.toUpperCase() || "?";
  return (
    <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-[#06141a] ${className}`} style={{ background: TINTE[h % TINTE.length] }}>
      {lettere}
    </span>
  );
}

/**
 * Riga che si segna scorrendola verso destra (appello). Il tocco normale resta com'era:
 * dopo uno scorrimento vero il clic viene ignorato, così non si apre niente per sbaglio.
 */
export function ScorriPerSegnare({ segnato, testo, onSegna, children, className = "" }: { segnato: boolean; testo: string; onSegna: () => void; children: ReactNode; className?: string }) {
  const [dx, setDx] = useState(0);
  const inizio = useRef<{ x: number; y: number; id: number } | null>(null);
  const orizzontale = useRef(false);
  const appenaScorso = useRef(false);
  const soglia = 80;
  return (
    <li className={`relative overflow-hidden ${className}`}>
      <span aria-hidden className={`absolute inset-0 flex items-center pl-4 text-sm font-semibold transition-opacity ${segnato ? "bg-warning-fill/80 text-ink" : "bg-lagoon text-ink"}`} style={{ opacity: dx > 8 ? 1 : 0 }}>
        {testo}
      </span>
      <div
        className="relative flex items-center gap-3 bg-deep py-2"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: inizio.current ? "none" : "transform 0.25s ease", touchAction: "pan-y" }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          inizio.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          orizzontale.current = false;
        }}
        onPointerMove={(e) => {
          const s = inizio.current;
          if (!s || s.id !== e.pointerId) return;
          const mx = e.clientX - s.x;
          const my = e.clientY - s.y;
          if (!orizzontale.current) {
            if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) {
              inizio.current = null;
              setDx(0);
              return;
            }
            if (mx > 10) {
              orizzontale.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }
          }
          if (orizzontale.current) setDx(Math.max(0, Math.min(160, mx)));
        }}
        onPointerUp={() => {
          if (orizzontale.current) {
            appenaScorso.current = true;
            window.setTimeout(() => (appenaScorso.current = false), 350);
            if (dx > soglia) {
              onSegna();
              vibra(15);
            }
          }
          inizio.current = null;
          orizzontale.current = false;
          setDx(0);
        }}
        onPointerCancel={() => {
          inizio.current = null;
          orizzontale.current = false;
          setDx(0);
        }}
        onClickCapture={(e) => {
          if (appenaScorso.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {children}
      </div>
    </li>
  );
}

/** Tira giù dall'alto della pagina per aggiornare: salgono le bollicine mentre ricarica. */
export function TiraGiu({ onAggiorna, testi }: { onAggiorna: () => Promise<unknown>; testi: { tira: string; lascia: string; aggiorno: string } }) {
  const [h, setH] = useState(0);
  const [gira, setGira] = useState(false);
  const stato = useRef({ y0: null as number | null, h: 0, gira: false });
  const callback = useRef(onAggiorna);
  callback.current = onAggiorna;
  const soglia = 64;

  useEffect(() => {
    const radice = document.documentElement;
    const prima = radice.style.overscrollBehaviorY;
    radice.style.overscrollBehaviorY = "contain";
    const giu = (e: TouchEvent) => {
      if (stato.current.gira || window.scrollY > 0 || e.touches.length !== 1) return;
      // non mentre si firma col dito, si scrive, si muove una mappa o si usa un foglio aperto
      const dove = e.target instanceof Element ? e.target : null;
      if (dove?.closest("canvas, input, textarea, select, [contenteditable], .foglio-basso, [role=dialog], .maplibregl-map")) return;
      stato.current.y0 = e.touches[0].clientY;
    };
    const muovi = (e: TouchEvent) => {
      const s = stato.current;
      if (s.y0 === null) return;
      const dy = e.touches[0].clientY - s.y0;
      if (dy <= 0 || window.scrollY > 0) {
        if (s.h) setH((s.h = 0));
        return;
      }
      s.h = Math.min(96, dy * 0.5);
      setH(s.h);
    };
    const su = () => {
      const s = stato.current;
      if (s.y0 === null) return;
      s.y0 = null;
      if (s.h >= soglia) {
        s.gira = true;
        setGira(true);
        setH((s.h = soglia));
        const minimo = new Promise((ok) => window.setTimeout(ok, 700));
        void Promise.all([callback.current().catch(() => undefined), minimo]).finally(() => {
          s.gira = false;
          setGira(false);
          setH((s.h = 0));
        });
      } else {
        setH((s.h = 0));
      }
    };
    window.addEventListener("touchstart", giu, { passive: true });
    window.addEventListener("touchmove", muovi, { passive: true });
    window.addEventListener("touchend", su);
    window.addEventListener("touchcancel", su);
    return () => {
      radice.style.overscrollBehaviorY = prima;
      window.removeEventListener("touchstart", giu);
      window.removeEventListener("touchmove", muovi);
      window.removeEventListener("touchend", su);
      window.removeEventListener("touchcancel", su);
    };
  }, []);

  return (
    <div aria-live="polite" className="tira-giu overflow-hidden" style={{ height: h, transition: stato.current.y0 === null ? "height 0.25s ease" : "none" }}>
      <div className={`grid h-16 place-items-center content-center gap-1 text-xs text-mist ${gira ? "gira" : ""}`}>
        <span className="bolle" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span>{gira ? testi.aggiorno : h >= soglia ? testi.lascia : testi.tira}</span>
      </div>
    </div>
  );
}

/** Mostra la striscia «Salvato ✓» in basso (la ascolta <Conferme />, montata una volta nell'app). Con `bolle` salgono le bollicine: è per l'immersione salvata. */
export function conferma(testo: string, opzioni?: { bolle?: boolean }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("tritone-conferma", { detail: opzioni?.bolle ? { testo, bolle: true } : testo }));
}

/** Le bollicine della conferma: dove partono (in % della striscia), quanto sono grandi (px), dopo quanto (ms). */
const BOLLE_CONFERMA: [number, number, number][] = [[10, 8, 0], [27, 5, 190], [44, 10, 80], [61, 6, 330], [77, 8, 230], [90, 4, 430]];

/** La striscia di conferma: compare in basso, sopra la barra, e sparisce da sola. */
export function Conferme() {
  const [testo, setTesto] = useState<string | null>(null);
  const [giro, setGiro] = useState(0);
  const [bolle, setBolle] = useState(false);
  useEffect(() => {
    let timer = 0;
    const ascolta = (e: Event) => {
      const cosa = (e as CustomEvent).detail as string | { testo?: string; bolle?: boolean } | null;
      const ricca = typeof cosa === "object" && cosa !== null;
      setTesto(String((ricca ? cosa.testo : cosa) ?? ""));
      setBolle(ricca && Boolean(cosa.bolle));
      setGiro((n) => n + 1);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTesto(null), 2400);
    };
    window.addEventListener("tritone-conferma", ascolta);
    return () => {
      window.removeEventListener("tritone-conferma", ascolta);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:bottom-8">
      {testo ? (
        <div key={giro} className="conferma-striscia relative flex items-center gap-2 rounded-full bg-foam px-4 py-2.5 text-sm font-semibold text-abyss shadow-lg">
          {bolle ? (
            <span className="conferma-bolle" aria-hidden>
              {BOLLE_CONFERMA.map(([da, lato, dopo], i) => (
                <i key={i} style={{ left: `${da}%`, width: lato, height: lato, animationDelay: `${dopo}ms` }} />
              ))}
            </span>
          ) : null}
          <Spunta className="size-5 [&_path]:stroke-tide" />
          <span>{testo}</span>
        </div>
      ) : null}
    </div>
  );
}

/** Spunta che si disegna, per le conferme importanti. */
export function Spunta({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`spunta ${className}`} aria-hidden>
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}
