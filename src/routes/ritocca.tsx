import { useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AppFrame } from "@/components/app-frame";
import { RitoccaFoto } from "@/components/ritocca-foto";
import { fotoEsempio, inJpeg, leggiFoto } from "@/lib/ritocco";
import { messaggioErrore, useT } from "@/lib/i18n";

// «Ritocca una foto» (sua scelta del 13/12/2026): strumento a sé, gratis per tutti, senza tridente.
// La foto resta sul telefono: alla fine si salva nella galleria o si condivide.

export const Route = createFileRoute("/ritocca")({
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <Ritocca />
    </AppFrame>
  );
}

function Ritocca() {
  const t = useT();
  const file = useRef<HTMLInputElement>(null);
  const [sorgente, setSorgente] = useState<ImageData | null>(null);
  const [nome, setNome] = useState("foto");
  const [finita, setFinita] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  async function scegli(f: File | undefined) {
    if (!f) return;
    setErrore(null);
    try {
      setNome(f.name.replace(/\.[^.]+$/, "").slice(0, 60) || "foto");
      setSorgente(await leggiFoto(f, 2000));
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Questa foto non si legge. Scegline un'altra."));
    }
  }

  async function condividi() {
    if (!finita) return;
    try {
      const blob = await (await fetch(finita)).blob();
      const foto = new File([blob], `${nome}-ritoccata.jpg`, { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [foto] })) await navigator.share({ files: [foto] });
      else setErrore(t("Su questo telefono non si può condividere da qui: usa «Salva sul telefono»."));
    } catch {
      /* condivisione annullata */
    }
  }

  return (
    <div className="pagina mx-auto max-w-md">
      <Link to="/" className="text-sm text-lagoon">{t("Home")}</Link>
      {finita ? (
        <>
          <h1 className="mt-2 text-4xl leading-none">{t("Foto pronta")}</h1>
          <img src={finita} alt={t("Foto ritoccata")} className="mt-4 w-full rounded-2xl border border-line" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a href={finita} download={`${nome}-ritoccata.jpg`} className="flex min-h-12 items-center justify-center rounded-full bg-lagoon text-sm font-semibold text-ink">
              {t("Salva sul telefono")}
            </a>
            <button type="button" className="min-h-12 rounded-full border border-line text-sm" onClick={() => void condividi()}>
              {t("Condividi")}
            </button>
          </div>
          <button type="button" className="mt-3 min-h-11 w-full text-sm text-lagoon" onClick={() => { setFinita(null); setSorgente(null); }}>
            {t("Ritocca un'altra foto")}
          </button>
        </>
      ) : (
        <section className="mt-6 flex flex-col items-center text-center">
          <span className="grid size-20 place-items-center rounded-3xl border border-line bg-deep text-lagoon">
            <svg viewBox="0 0 48 48" className="size-11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="6" y="10" width="36" height="28" rx="5" />
              <circle cx="17" cy="20" r="3.5" />
              <path d="M8 34l10-9 7 6 6-5 9 8" />
            </svg>
          </span>
          <h1 className="mt-4 text-4xl leading-none">{t("Ritocca una foto")}</h1>
          <p className="mt-3 text-sm text-mist">{t("Scegli una foto subacquea dalla galleria del telefono: poi trovi tutti gli strumenti per sistemarla.")}</p>
          <button type="button" className="mt-6 min-h-12 w-full rounded-full bg-lagoon text-base font-semibold text-ink" onClick={() => file.current?.click()}>
            {t("Scegli foto dalla galleria")}
          </button>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { void scegli(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className="mt-3 min-h-11 text-sm text-lagoon underline underline-offset-2" onClick={() => { setNome("esempio"); setSorgente(fotoEsempio()); }}>
            {t("Prova con una foto d'esempio")}
          </button>
          <p className="mt-6 text-xs text-mist">{t("La foto resta sul telefono: non viene mandata da nessuna parte.")}</p>
          {errore ? <p className="mt-3 text-sm text-brass">{errore}</p> : null}
        </section>
      )}
      {finita && errore ? <p className="mt-3 text-sm text-brass">{errore}</p> : null}
      {sorgente && !finita ? (
        <RitoccaFoto
          sorgente={sorgente}
          onAnnulla={() => setSorgente(null)}
          onSalva={(img) => { setFinita(inJpeg(img)); setSorgente(null); }}
        />
      ) : null}
    </div>
  );
}
