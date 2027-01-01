import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLingua, useT } from "@/lib/i18n";

/**
 * Foglio che sale dal fondo dello schermo, come nelle app del telefono.
 * Si chiude toccando fuori, con Esc o tirandolo giù dalla maniglia.
 */
export function FoglioBasso({ aperto, onChiudi, titolo, lingua, children }: { aperto: boolean; onChiudi: () => void; titolo?: string; lingua?: string; children: ReactNode }) {
  const t = useT();
  // Il foglio nasce fuori dalla pagina: se la pagina dei moduli si legge in un'altra lingua, lo dice anche lui al browser.
  const { zona } = useLingua();
  const [montato, setMontato] = useState(false);
  const [tiro, setTiro] = useState(0);
  const partenza = useRef<number | null>(null);

  useEffect(() => setMontato(true), []);

  useEffect(() => {
    if (!aperto) return;
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape") onChiudi();
    };
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prima;
      window.removeEventListener("keydown", esc);
    };
  }, [aperto, onChiudi]);

  useEffect(() => {
    if (!aperto) setTiro(0);
  }, [aperto]);

  if (!montato || !aperto) return null;

  return createPortal(
    <div className="foglio-basso fixed inset-0 z-50 flex items-end justify-center" role="presentation" lang={lingua ?? zona ?? undefined}>
      <button type="button" aria-label={t("Chiudi")} className="foglio-velo absolute inset-0 bg-black/50" onClick={onChiudi} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titolo}
        className="foglio-pannello relative max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-b-0 border-line bg-deep px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 shadow-2xl"
        style={tiro ? { transform: `translateY(${tiro}px)`, transition: "none" } : undefined}
      >
        <div
          className="mx-auto mb-2 flex h-6 w-24 touch-none items-center justify-center"
          onPointerDown={(event) => {
            partenza.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (partenza.current !== null) setTiro(Math.max(0, event.clientY - partenza.current));
          }}
          onPointerUp={() => {
            const chiudi = tiro > 80;
            partenza.current = null;
            setTiro(0);
            if (chiudi) onChiudi();
          }}
        >
          <span className="h-1.5 w-10 rounded-full bg-mist/40" />
        </div>
        {titolo ? <p className="px-1 pb-3 text-base font-medium">{titolo}</p> : null}
        {children}
      </div>
    </div>,
    document.body,
  );
}
