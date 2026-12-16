import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PASSI, STRUMENTI, VALORI_ZERO, lavora, lavoraDietro, piccola, type Strumento, type Valori } from "@/lib/ritocco";
import { useT } from "@/lib/i18n";

// L'editor di «Ritocca una foto», nello stile delle modifiche di Instagram (sua scelta del 13/12/2026):
// strumenti tondi sotto la foto, ognuno col suo cursore e «Annulla»/«Fatto»; tieni premuto per l'originale.
// Mentre muovi i cursori lavora su una copia di 640 px; «Salva» elabora la foto intera.

const ICONE: Record<Strumento, string> = {
  colori: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  sosp: '<circle cx="7" cy="8" r="1.4" fill="currentColor"/><circle cx="15" cy="6" r="1" fill="currentColor"/><circle cx="17" cy="13" r="1.6" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/><circle cx="12" cy="10" r=".8" fill="currentColor"/><path d="M4 20l16-16" />',
  velo: '<path d="M4 9c3-2 5 2 8 0s5 2 8 0M4 14c3-2 5 2 8 0s5 2 8 0M4 19c3-2 5 2 8 0s5 2 8 0"/>',
  nit: '<path d="M12 4l8 15H4z"/>',
  rum: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/><circle cx="10" cy="15" r=".9" fill="currentColor"/><circle cx="15" cy="15" r=".9" fill="currentColor"/>',
};

export function RitoccaFoto({
  sorgente,
  salva = "Salva",
  onSalva,
  onAnnulla,
}: {
  sorgente: ImageData;
  /** testo del tasto in alto a destra */
  salva?: string;
  onSalva: (finita: ImageData, valori: Valori) => void | Promise<void>;
  onAnnulla: () => void;
}) {
  const t = useT();
  const [valori, setValori] = useState<Valori>({ ...VALORI_ZERO });
  const [aperto, setAperto] = useState<Strumento | null>(null);
  const [prima, setPrima] = useState(0);
  const [originale, setOriginale] = useState(false);
  const [lavoro, setLavoro] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [passo, setPasso] = useState<{ fatti: number; totale: number } | null>(null);
  const cPrima = useRef<HTMLCanvasElement>(null);
  const cDopo = useRef<HTMLCanvasElement>(null);
  const anteprima = useRef<ImageData | null>(null);
  const cache = useRef<ImageData[]>([]);
  const valoriRef = useRef(valori);
  const coda = useRef<{ da: number | null; occupato: boolean; timer: number | undefined }>({ da: null, occupato: false, timer: undefined });

  useEffect(() => {
    const a = piccola(sorgente, 640);
    anteprima.current = a;
    cache.current = [];
    for (const c of [cPrima.current, cDopo.current]) {
      if (!c) continue;
      c.width = a.width;
      c.height = a.height;
      c.getContext("2d")?.putImageData(a, 0, 0);
    }
  }, [sorgente]);

  useEffect(() => {
    const prec = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prec; };
  }, []);

  function disegna(da: number) {
    const a = anteprima.current;
    const c = cDopo.current;
    if (!a || !c) return;
    const img = lavora(a, valoriRef.current, Math.min(da, cache.current.length), cache.current);
    c.getContext("2d")?.putImageData(img, 0, 0);
  }

  // ricalcola dal passo cambiato, senza accodare lavori
  function chiedi(k: Strumento) {
    const q = coda.current;
    const da = PASSI.findIndex((p) => p[0] === k);
    q.da = q.da === null ? da : Math.min(q.da, da);
    if (q.occupato) return;
    window.clearTimeout(q.timer);
    q.timer = window.setTimeout(() => {
      q.occupato = true;
      setLavoro(true);
      requestAnimationFrame(() => window.setTimeout(() => {
        const d = q.da ?? 0;
        q.da = null;
        disegna(d);
        q.occupato = false;
        setLavoro(false);
        if (q.da !== null) chiedi(PASSI[q.da][0]);
      }, 0));
    }, 40);
  }

  function cambia(k: Strumento, v: number) {
    const nuovi = { ...valoriRef.current, [k]: v };
    valoriRef.current = nuovi;
    setValori(nuovi);
    chiedi(k);
  }

  function apri(k: Strumento) {
    setPrima(valori[k]);
    setAperto(k);
  }

  function chiudi(tieni: boolean) {
    if (!tieni && aperto) cambia(aperto, prima);
    setAperto(null);
  }

  function fine() {
    if (salvo) return;
    setSalvo(true);
    setPasso(null);
    const valoriFinali = valoriRef.current;
    void lavoraDietro(sorgente, valoriFinali, (fatti, totale) => setPasso({ fatti, totale }))
      .then((fatta) => onSalva(fatta, valoriFinali))
      .finally(() => {
        setSalvo(false);
        setPasso(null);
      });
  }

  const nomeAperto = aperto ? STRUMENTI.find((s) => s.k === aperto)?.nome ?? "" : "";

  const pagina = (
    <div className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-black text-foam" role="dialog" aria-modal="true" aria-label={t("Ritocca una foto")}>
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center justify-between px-3 pb-2 pt-[max(12px,env(safe-area-inset-top))] font-semibold">
          <button type="button" className="min-h-11 px-2 text-[15px]" onClick={() => (aperto ? chiudi(false) : onAnnulla())}>{t("Annulla")}</button>
          <span>{t("Modifica")}</span>
          <button type="button" disabled={salvo} className="min-h-11 px-2 text-[15px] text-lagoon disabled:opacity-60" onClick={fine}>
            {salvo ? t("Elaboro…") : t(salva)}
          </button>
        </div>
        <div
          className="relative w-full select-none bg-[#0b3a45]"
          style={{ aspectRatio: `${sorgente.width} / ${sorgente.height}`, touchAction: "none", WebkitTouchCallout: "none" }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setOriginale(true); }}
          onPointerUp={() => setOriginale(false)}
          onPointerCancel={() => setOriginale(false)}
          onPointerLeave={() => setOriginale(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <canvas ref={cDopo} className="absolute inset-0 block size-full" />
          <canvas ref={cPrima} className={`absolute inset-0 block size-full ${originale ? "opacity-100" : "opacity-0"}`} />
          <span className={`absolute left-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold ${originale ? "opacity-100" : "opacity-0"}`}>{t("Originale")}</span>
          <span className={`absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2.5 py-1 text-xs transition-opacity ${lavoro && !salvo ? "opacity-100" : "opacity-0"}`}>{t("Elaboro…")}</span>
          {salvo ? (
            <div className="absolute inset-0 grid place-items-center bg-black/45">
              <div className="w-56 rounded-2xl bg-black/75 px-4 py-3 text-center">
                <p className="text-sm font-semibold">{t("Preparo la foto intera…")}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-lagoon transition-[width] duration-300" style={{ width: `${passo && passo.totale ? Math.round(((passo.fatti + 0.5) / passo.totale) * 100) : 6}%` }} />
                </div>
                {passo && passo.totale ? <p className="mt-1.5 text-xs text-mist">{t("Passo {n} di {totale}", { n: Math.min(passo.fatti + 1, passo.totale), totale: passo.totale })}</p> : null}
              </div>
            </div>
          ) : null}
        </div>
        <p className="mb-1 mt-2 text-center text-[12.5px] text-mist/70">{t("Tieni premuto sulla foto per vedere l'originale")}</p>

        {aperto ? (
          <div className="px-[18px] pt-1.5">
            <div className="text-center text-xl font-semibold text-lagoon">{valori[aperto]}</div>
            <input
              type="range"
              min={0}
              max={100}
              value={valori[aperto]}
              aria-label={t("Intensità")}
              className="mt-1 h-8 w-full accent-foam"
              onChange={(e) => cambia(aperto, Number(e.target.value))}
            />
            <div className="mt-2.5 flex items-center justify-between border-t border-line/40 pt-1.5">
              <button type="button" className="min-h-11 px-1 text-[15px]" onClick={() => chiudi(false)}>{t("Annulla")}</button>
              <span className="font-semibold">{t(nomeAperto)}</span>
              <button type="button" className="min-h-11 px-1 text-[15px] font-semibold text-lagoon" onClick={() => chiudi(true)}>{t("Fatto")}</button>
            </div>
          </div>
        ) : (
          <div className="flex justify-between gap-1 overflow-x-auto px-2 pb-6 pt-2.5">
            {STRUMENTI.map((s) => {
              const acceso = valori[s.k] > 0;
              return (
                <button key={s.k} type="button" className={`flex shrink-0 basis-[66px] flex-col items-center gap-1.5 py-1 text-[12.5px] ${acceso ? "text-foam" : "text-mist"}`} onClick={() => apri(s.k)}>
                  <span className={`grid size-[54px] place-items-center rounded-full border-[1.5px] ${acceso ? "border-lagoon text-lagoon" : "border-white/30 text-foam"}`}>
                    <svg viewBox="0 0 24 24" className="size-[26px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: ICONE[s.k] }} />
                  </span>
                  {t(s.nome)}
                  <i className={`size-[5px] rounded-full ${acceso ? "bg-lagoon" : "bg-transparent"}`} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
  return typeof document === "undefined" ? null : createPortal(pagina, document.body);
}
