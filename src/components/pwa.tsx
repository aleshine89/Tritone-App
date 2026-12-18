import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
};

const SW_URL = "/sw.js?v=20261113a";

export function RegisterPwa() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let refreshing = false;
    const onChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener("controllerchange", onChange);
    }
    const refresh = () => {
      void navigator.serviceWorker.getRegistration().then((registration) => registration?.update());
    };
    void navigator.serviceWorker.register(SW_URL, { updateViaCache: "none" }).catch(() => {});
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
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
