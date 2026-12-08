import { useEffect, useState, type ReactNode } from "react";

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

/** Un numero che sale da zero al valore, la prima volta che compare. */
export function Conta({ n, durata = 900 }: { n: number; durata?: number }) {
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
      setValore(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) frame = requestAnimationFrame(passo);
    };
    setValore(0);
    frame = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(frame);
  }, [n, durata]);
  return <span className="tabular-nums">{valore}</span>;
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

/** Schermata vuota con un piccolo fondale e un pesce. */
export function FondaleVuoto({ titolo, children, className = "" }: { titolo: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`grid justify-items-center gap-1 rounded-3xl border border-line bg-deep p-5 text-center ${className}`}>
      <svg viewBox="0 0 170 120" className="h-24 w-36" aria-hidden>
        <path d="M0 100 Q30 90 60 100 T120 100 T170 100 V120 H0Z" className="fondale-sabbia" />
        <path d="M30 100 q-4-18 2-30 M36 100 q4-14-2-24 M140 100 q-3-14 3-22" className="fondale-alga" />
        <g className="fondale-pesce">
          <path d="M70 55 q18-14 36 0 q-18 14-36 0z M106 55 l12-8 v16z" className="fondale-corpo" />
          <circle cx="78" cy="53" r="2" className="fondale-occhio" />
        </g>
        <circle className="fondale-bolla" cx="66" cy="48" r="3" />
        <circle className="fondale-bolla" cx="62" cy="40" r="2" />
        <circle className="fondale-bolla" cx="68" cy="34" r="2.5" />
      </svg>
      <p className="font-medium">{titolo}</p>
      {children}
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
