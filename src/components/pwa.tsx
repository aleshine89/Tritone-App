import { useEffect, useState } from "react";
import { tOra, useT } from "@/lib/i18n";
import { lavoroAperto, quandoCambiaLavoro } from "@/lib/lavoro-aperto";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
};

const SW_URL = "/sw.js?v=20261113a";
const RICARICATA = "tritone-ricaricata-aggiornamento";

export function RegisterPwa() {
  // fuori da LinguaProvider: tOra legge la lingua scelta
  const t = tOra;
  const [inAttesa, setInAttesa] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let refreshing = false;
    let pronta = false;
    const ricarica = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    // Versione nuova pronta: si ricarica subito solo se non c'è lavoro a metà (gruppo 4).
    const prova = () => {
      if (!pronta || refreshing) return;
      if (lavoroAperto()) {
        setInAttesa(true);
        return;
      }
      ricarica();
    };
    const onChange = () => {
      pronta = true;
      prova();
    };
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener("controllerchange", onChange);
    }
    // 26/12/2026: sw.js non cambia a ogni pubblicazione, quindi si guarda anche la versione del server.
    // Se è cambiata da quando l'app si è aperta, si aggiorna appena non c'è lavoro a metà.
    let versione = "";
    const guardaVersione = () => {
      void fetch("/api/versione", { cache: "no-store" })
        .then((risposta) => (risposta.ok ? (risposta.json() as Promise<{ v?: string }>) : null))
        .then((dato) => {
          const v = dato?.v ?? "";
          if (!v) return;
          if (!versione) versione = v;
          else if (v !== versione) {
            pronta = true;
            prova();
          }
        })
        .catch(() => undefined);
    };
    guardaVersione();
    const ogniTanto = window.setInterval(guardaVersione, 30 * 60_000);
    const refresh = () => {
      void navigator.serviceWorker.getRegistration().then((registration) => registration?.update());
      guardaVersione();
    };
    void navigator.serviceWorker.register(SW_URL, { updateViaCache: "none" }).catch(() => {});
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
      // in secondo piano, senza lavoro aperto: è il momento giusto per aggiornare
      else prova();
    };
    // Dopo una pubblicazione i pezzi vecchi dell'app non ci sono più: si ricarica, ma non sopra un modulo a metà.
    const onPezzoMancante = (event: Event) => {
      let ultima = 0;
      try {
        ultima = Number(sessionStorage.getItem(RICARICATA) ?? 0);
      } catch {
        /* niente */
      }
      if (Date.now() - ultima < 60_000) return;
      pronta = true;
      if (lavoroAperto()) {
        setInAttesa(true);
        return;
      }
      event.preventDefault();
      try {
        sessionStorage.setItem(RICARICATA, String(Date.now()));
      } catch {
        /* niente */
      }
      ricarica();
    };
    const dopoUnCampo = () => window.setTimeout(prova, 300);
    const smetti = quandoCambiaLavoro(prova);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("focusout", dopoUnCampo);
    window.addEventListener("vite:preloadError", onPezzoMancante);
    return () => {
      smetti();
      window.clearInterval(ogniTanto);
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("focusout", dopoUnCampo);
      window.removeEventListener("vite:preloadError", onPezzoMancante);
    };
  }, []);

  if (!inAttesa) return null;
  return (
    <div className="no-print fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4" role="status">
      <div className="flex items-center gap-3 rounded-full border border-line bg-deep/95 py-1 pl-4 pr-1 text-xs text-mist shadow-lg">
        <span>{t("Aggiornamento pronto: arriva quando salvi.")}</span>
        <button type="button" className="min-h-9 rounded-full border border-line px-3 text-xs text-foam" onClick={() => window.location.reload()}>
          {t("Aggiorna ora")}
        </button>
      </div>
    </div>
  );
}

type Telefono = "iphone" | "android" | null;

/** Che telefono è, solo se Tritone non è già installata: installata, o sul computer, il riquadro non serve. */
function telefonoDaInstallare(): Telefono {
  try {
    const installata = window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (installata) return null;
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
    if (/Android/.test(ua)) return "android";
  } catch {
    /* senza informazioni non si mostra */
  }
  return null;
}

export function InstallApp({ alto = false }: { alto?: boolean }) {
  const t = useT();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [telefono, setTelefono] = useState<Telefono>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("tritone-installa-chiuso") === "1") return;
    } catch {
      return;
    }
    setTelefono(telefonoDaInstallare());
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    // installata dal tasto: il riquadro sparisce
    const onInstallata = () => setTelefono(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstallata);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstallata);
    };
  }, []);

  if (!telefono) return null;

  function chiudi() {
    try {
      localStorage.setItem("tritone-installa-chiuso", "1");
    } catch {
      /* il telefono può bloccare la memoria locale */
    }
    setTelefono(null);
  }

  return (
    <div className={`${alto ? "mt-4 border-lagoon/60" : "mt-8 border-line"} rounded-2xl border bg-surface px-4 py-3 text-sm`}>
      <p className="font-medium">{t("Installa Tritone sul telefono")}</p>
      <p className="mt-1 text-mist">{t("Si apre a tutto schermo, come un'app, senza l'indirizzo in alto.")}</p>
      {telefono === "iphone" ? (
        <p className="mt-2">{t("In Safari tocca Condividi, poi «Aggiungi a Home».")}</p>
      ) : prompt ? null : (
        <p className="mt-2">{t("In Chrome tocca il menu ⋮, poi «Installa app».")}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {telefono === "android" && prompt ? (
          <button
            type="button"
            className="inline-flex min-h-11 items-center rounded-full bg-lagoon px-4 text-sm font-medium text-ink"
            onClick={() => {
              void prompt.prompt().finally(() => setPrompt(null));
            }}
          >
            {t("Installa sul telefono")}
          </button>
        ) : null}
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={chiudi}>
          {t("Chiudi")}
        </button>
      </div>
    </div>
  );
}
