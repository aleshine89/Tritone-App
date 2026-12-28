import { Errore } from "@/components/errore";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { aggiungiTratto, firmaBasta, INCHIOSTRO, misuraVuota } from "@/lib/firma";
import { useT } from "@/lib/i18n";

/**
 * Riquadro per firmare col dito: inchiostro scuro su bianco (si vede su carta e nel PDF).
 * onChange riceve l'immagine e 1 se la firma è vera, "" e 0 se è solo un tocco o un puntino.
 */
export function TappetoFirmaDito({ onChange, etichetta }: { onChange: (data: string, tratti: number) => void; etichetta?: string }) {
  const t = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const misura = useRef(misuraVuota());
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const [corta, setCorta] = useState(false);
  const [segni, setSegni] = useState(false);

  function pulisci() {
    const canvas = ref.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * 2));
    canvas.height = Math.max(1, Math.floor(rect.height * 2));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = INCHIOSTRO;
    misura.current = misuraVuota();
    ultimo.current = null;
  }

  useEffect(() => {
    pulisci();
  }, []);

  function punto(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function giu(event: PointerEvent<HTMLCanvasElement>) {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const dove = punto(event);
    ultimo.current = dove;
    ctx.beginPath();
    ctx.moveTo(dove.x, dove.y);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function muovi(event: PointerEvent<HTMLCanvasElement>) {
    const da = ultimo.current;
    const ctx = ref.current?.getContext("2d");
    if (!da || !ctx) return;
    const a = punto(event);
    ctx.lineTo(a.x, a.y);
    ctx.stroke();
    aggiungiTratto(misura.current, da, a);
    ultimo.current = a;
    setSegni(true);
  }

  function su() {
    if (!ultimo.current || !ref.current) return;
    ultimo.current = null;
    const buona = firmaBasta(misura.current);
    setCorta(!buona);
    onChange(buona ? ref.current.toDataURL("image/png") : "", buona ? 1 : 0);
  }

  function ricomincia() {
    pulisci();
    setCorta(false);
    setSegni(false);
    onChange("", 0);
  }

  return (
    <div className="mt-3">
      <p className="mb-1 text-sm text-mist">{etichetta ?? t("Firma col dito")}</p>
      <canvas ref={ref} className="h-36 w-full touch-none rounded-xl border border-line bg-white" onPointerDown={giu} onPointerMove={muovi} onPointerUp={su} onPointerCancel={su} />
      {corta ? <Errore className="mt-1 text-sm">{t("Così non è una firma: firma di nuovo.")}</Errore> : null}
      {segni ? (
        <button type="button" className="mt-1 min-h-11 text-sm text-mist underline underline-offset-4" onClick={ricomincia}>
          {t("Firma di nuovo")}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Immagine di una firma della guida. Le firme vecchie erano chiare su sfondo trasparente e sparivano su carta:
 * qui si ridisegnano scure su bianco. Quelle nuove (già su bianco) restano come sono.
 */
export function FirmaImmagine({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [leggibile, setLeggibile] = useState(src);
  useEffect(() => {
    let live = true;
    setLeggibile(src);
    void scurisciFirma(src).then((nuova) => {
      if (live) setLeggibile(nuova);
    });
    return () => {
      live = false;
    };
  }, [src]);
  return <img src={leggibile} alt={alt} className={`bg-white ${className ?? ""}`} />;
}

const scurite = new Map<string, Promise<string>>();

function scurisciFirma(src: string): Promise<string> {
  if (!src.startsWith("data:image/png")) return Promise.resolve(src);
  const gia = scurite.get(src);
  if (gia) return gia;
  const lavoro = new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx || !canvas.width || !canvas.height) return resolve(src);
        ctx.drawImage(img, 0, 0);
        const dati = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const p = dati.data;
        // sfondo trasparente nell'angolo = firma vecchia
        if (p[3] !== 0) return resolve(src);
        const [r, g, b] = [0x14, 0x21, 0x2d];
        for (let i = 0; i < p.length; i += 4) {
          const a = p[i + 3] / 255;
          p[i] = Math.round(r * a + 255 * (1 - a));
          p[i + 1] = Math.round(g * a + 255 * (1 - a));
          p[i + 2] = Math.round(b * a + 255 * (1 - a));
          p[i + 3] = 255;
        }
        ctx.putImageData(dati, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
  scurite.set(src, lavoro);
  return lavoro;
}
