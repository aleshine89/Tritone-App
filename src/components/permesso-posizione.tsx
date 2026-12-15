import { useCallback, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { FoglioBasso } from "@/components/foglio-basso";
import { useT } from "@/lib/i18n";

/**
 * La posizione del telefono, con un foglio che spiega cosa fare (sua richiesta del 14/12/2026).
 * - Permesso mai chiesto: prima il nostro foglio («Consenti»), poi la finestra del telefono.
 * - Permesso bloccato: il telefono non fa più comparire la sua finestra (lo decide il sistema, non l'app),
 *   quindi il foglio spiega dove riaccenderlo, passo per passo, e ha «Riprova».
 * - GPS spento o senza segnale: lo dice, con «Riprova».
 */
type Stato = null | "chiedi" | "bloccato" | "spento";
type Richiesta = { ok: (pos: GeolocationPosition) => void; opzioni: PositionOptions };

function dispositivo(): "iphone" | "android-app" | "android" | "computer" {
  if (typeof navigator === "undefined") return "computer";
  const ua = navigator.userAgent;
  const installata = typeof window !== "undefined" && window.matchMedia?.("(display-mode: standalone)").matches;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/.test(ua)) return installata ? "android-app" : "android";
  return "computer";
}

async function statoPermesso(): Promise<PermissionState | "sconosciuto"> {
  try {
    const p = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    return p?.state ?? "sconosciuto";
  } catch {
    return "sconosciuto";
  }
}

export function usePosizione() {
  const t = useT();
  const [stato, setStato] = useState<Stato>(null);
  const [cerco, setCerco] = useState(false);
  const richiesta = useRef<Richiesta | null>(null);

  const leggi = useCallback(() => {
    const r = richiesta.current;
    if (!r) return;
    setCerco(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCerco(false);
        setStato(null);
        richiesta.current = null;
        r.ok(pos);
      },
      (err) => {
        setCerco(false);
        setStato(err.code === err.PERMISSION_DENIED ? "bloccato" : "spento");
      },
      r.opzioni,
    );
  }, []);

  /** Chiede la posizione; `ok` parte solo quando c'è. Tutti i casi di errore li gestisce il foglio. */
  const prendi = useCallback(
    async (ok: (pos: GeolocationPosition) => void, opzioni: PositionOptions = { enableHighAccuracy: false, timeout: 12000, maximumAge: 120000 }) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        richiesta.current = null;
        setStato("spento");
        return;
      }
      richiesta.current = { ok, opzioni };
      const permesso = await statoPermesso();
      if (permesso === "granted" || permesso === "sconosciuto") leggi();
      else if (permesso === "denied") setStato("bloccato");
      else setStato("chiedi");
    },
    [leggi],
  );

  const chiudi = useCallback(() => {
    setStato(null);
    setCerco(false);
    richiesta.current = null;
  }, []);

  const tipo = dispositivo();
  const passi: string[] =
    tipo === "iphone"
      ? [
          t("Apri Impostazioni › Privacy e sicurezza › Localizzazione e controlla che sia accesa."),
          t("Nella stessa pagina scorri fino a Safari (o al browser che usi) e scegli «Mentre usi l’app»."),
          t("Torna su Tritone: se la chiede ancora, in Safari tocca «aA» nella barra › Impostazioni sito web › Posizione › Consenti."),
        ]
      : tipo === "android-app"
        ? [
            t("Tieni premuta l’icona di Tritone nella schermata Home e tocca «Informazioni app» (la «i»)."),
            t("Tocca Autorizzazioni › Posizione e scegli «Consenti solo mentre l’app è in uso»."),
            t("Torna qui e tocca «Riprova»."),
          ]
        : tipo === "android"
          ? [
              t("Tocca l’icona a sinistra dell’indirizzo, in alto (il lucchetto o le due righe)."),
              t("Tocca Autorizzazioni › Posizione e scegli «Consenti»."),
              t("Torna qui e tocca «Riprova»."),
            ]
          : [t("Tocca il lucchetto a sinistra dell’indirizzo, accendi Posizione e ricarica la pagina.")];

  const foglio = (
    <FoglioBasso aperto={stato !== null} onChiudi={chiudi} titolo={t("La tua posizione")}>
      <div className="pb-2">
        <div className="mx-auto mt-1 grid size-12 place-items-center rounded-full border border-lagoon/50 text-lagoon">
          <MapPin className="size-6" aria-hidden />
        </div>
        {stato === "chiedi" ? (
          <>
            <h2 className="mt-3 text-center font-display text-xl">{t("Tritone può usare la tua posizione?")}</h2>
            <p className="mt-2 text-center text-sm leading-relaxed text-mist">
              {t("Serve per mostrarti i punti vicini e per segnare dove sei. La usiamo solo quando tocchi il tasto, mai in sottofondo.")}
            </p>
            <p className="mt-2 text-center text-xs text-mist">{t("Dopo «Consenti» il telefono ti chiede conferma: scegli «Consenti» anche lì.")}</p>
            <div className="mt-4 grid gap-2">
              <button type="button" className="min-h-12 rounded-full bg-lagoon text-sm font-semibold text-ink disabled:opacity-60" disabled={cerco} onClick={leggi}>
                {cerco ? t("Cerco la tua posizione…") : t("Consenti")}
              </button>
              <button type="button" className="min-h-11 rounded-full text-sm text-mist" onClick={chiudi}>
                {t("Non ora")}
              </button>
            </div>
          </>
        ) : stato === "bloccato" ? (
          <>
            <h2 className="mt-3 text-center font-display text-xl">{t("La posizione è bloccata per Tritone")}</h2>
            <p className="mt-2 text-center text-sm leading-relaxed text-mist">
              {t("Il telefono non ci lascia richiedere il permesso una seconda volta: va riacceso a mano, ci vogliono pochi secondi.")}
            </p>
            <ol className="mt-4 grid gap-2">
              {passi.map((passo, i) => (
                <li key={passo} className="flex gap-3 rounded-2xl border border-line p-3 text-sm leading-relaxed">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-lagoon/15 text-xs font-semibold text-lagoon">{i + 1}</span>
                  <span>{passo}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 grid gap-2">
              <button type="button" className="min-h-12 rounded-full bg-lagoon text-sm font-semibold text-ink disabled:opacity-60" disabled={cerco || !richiesta.current} onClick={leggi}>
                {cerco ? t("Cerco la tua posizione…") : t("Riprova")}
              </button>
              <button type="button" className="min-h-11 rounded-full text-sm text-mist" onClick={chiudi}>
                {t("Chiudi")}
              </button>
            </div>
          </>
        ) : stato === "spento" ? (
          <>
            <h2 className="mt-3 text-center font-display text-xl">{t("Non trovo la tua posizione")}</h2>
            <p className="mt-2 text-center text-sm leading-relaxed text-mist">
              {t("Controlla che la Posizione del telefono sia accesa (tendina in alto, icona del segnaposto). Al chiuso o sotto coperta il GPS può metterci un po’.")}
            </p>
            <div className="mt-4 grid gap-2">
              <button type="button" className="min-h-12 rounded-full bg-lagoon text-sm font-semibold text-ink disabled:opacity-60" disabled={cerco || !richiesta.current} onClick={leggi}>
                {cerco ? t("Cerco la tua posizione…") : t("Riprova")}
              </button>
              <button type="button" className="min-h-11 rounded-full text-sm text-mist" onClick={chiudi}>
                {t("Chiudi")}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </FoglioBasso>
  );

  return { prendi, foglio };
}
