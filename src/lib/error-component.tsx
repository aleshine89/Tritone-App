import { useEffect, useState } from "react";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert, WifiOff } from "lucide-react";
import { useT } from "@/lib/i18n";
import { CHIAVE_PAGINE_PRONTE } from "@/lib/versione-pagina";

const FALLBACK_MESSAGE = "Si è verificato un errore imprevisto. Prova a ricaricare la pagina.";
const RICARICA = "tritone-chunk-reload";

const MESSAGGIO_AGGIORNAMENTO = "L'app è stata aggiornata. Premi Ricarica per entrare.";

function errorMessage(error: unknown): string {
  if (moduloVecchio(error)) return MESSAGGIO_AGGIORNAMENTO;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

function moduloVecchio(error: unknown): boolean {
  const text = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return /dynamically imported module|module script failed|Importing a module script failed/i.test(text);
}

/** C'è rete davvero? Lo si chiede al server: il telefono a volte dice di sì anche quando il segnale non passa. */
async function cERete(): Promise<boolean> {
  try {
    return (await fetch("/api/versione", { cache: "no-store" })).ok;
  } catch {
    return false;
  }
}

/** Butta la copia tenuta sul telefono e ricarica. Senza rete non fa niente e torna false: quella copia è l'unico modo di aprire l'app. */
async function ricaricaPulita(): Promise<boolean> {
  if (!(await cERete())) return false;
  try {
    if ("serviceWorker" in navigator) {
      const registri = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registri.map((registro) => registro.unregister()));
    }
    if ("caches" in window) {
      const chiavi = await caches.keys();
      await Promise.all(chiavi.map((chiave) => caches.delete(chiave)));
    }
    // la copia è stata buttata: le pagine principali vanno preparate di nuovo (pwa.tsx)
    localStorage.removeItem(CHIAVE_PAGINE_PRONTE);
  } catch {
    /* si ricarica comunque */
  }
  const url = new URL(window.location.href);
  url.searchParams.set("aggiorna", String(Date.now()));
  window.location.replace(url.toString());
  return true;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  const t = useT();
  // 27/12/2026: una pagina mai aperta, chiesta senza rete, non è un guasto: lo si dice e si aspetta il segnale.
  const [senzaRete, setSenzaRete] = useState(false);

  useEffect(() => {
    if (!moduloVecchio(error)) return;
    let giaProvato = false;
    try {
      giaProvato = sessionStorage.getItem(RICARICA) === "1";
      if (!giaProvato) sessionStorage.setItem(RICARICA, "1");
    } catch {
      giaProvato = true;
    }
    if (giaProvato) {
      // la ricarica da sola è già stata fatta: resta da capire se manca la rete, per dirlo con le parole giuste
      void cERete().then((rete) => {
        if (!rete) setSenzaRete(true);
      });
      return;
    }
    void ricaricaPulita().then((partita) => {
      if (partita) return;
      setSenzaRete(true);
      try {
        sessionStorage.removeItem(RICARICA);
      } catch {
        /* resta com'è */
      }
    });
  }, [error]);

  useEffect(() => {
    if (!senzaRete) return;
    const onRete = () => void ricaricaPulita();
    window.addEventListener("online", onRete);
    return () => window.removeEventListener("online", onRete);
  }, [senzaRete]);

  // Senza rete non è un guasto: stessa veste dell'app, niente triangolo rosso.
  if (senzaRete) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="text-brass" aria-hidden="true">
          <WifiOff className="size-10" strokeWidth={1.75} />
        </span>
        <h1 className="text-2xl">{t("Sei senza rete")}</h1>
        <p className="max-w-md text-sm text-mist">{t("Questa pagina si apre quando torna il segnale.")}</p>
        <button
          type="button"
          className="mt-2 min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium text-ink"
          onClick={() => void ricaricaPulita().then((partita) => setSenzaRete(!partita))}
        >
          {t("Riprova")}
        </button>
        <a href="/" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm">
          {t("Torna alla Home")}
        </a>
      </main>
    );
  }

  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center " +
        "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50"
      }
    >
      <span className="text-red-500" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="text-lg font-semibold">{t("Qualcosa è andato storto")}</h1>
      <p className="max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400">
        {t(errorMessage(error))}
      </p>
      <button
        type="button"
        className="mt-2 min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium text-ink"
        onClick={() => {
          try {
            sessionStorage.removeItem(RICARICA);
          } catch {
            /* ricarica lo stesso */
          }
          void ricaricaPulita().then((partita) => setSenzaRete(!partita));
        }}
      >
        {t("Ricarica")}
      </button>
    </main>
  );
}

/** Un link sbagliato (25/12/2026): pagina in italiano o inglese con il tasto per tornare alla Home. */
export function PaginaNonTrovata() {
  const t = useT();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl">{t("Pagina non trovata")}</h1>
      <p className="max-w-md text-sm text-mist">{t("Il link è sbagliato o la pagina non c'è più.")}</p>
      <a href="/" className="mt-2 inline-flex min-h-11 items-center rounded-full bg-lagoon px-5 text-sm font-medium text-ink">
        {t("Torna alla Home")}
      </a>
    </main>
  );
}

export function segnaAppAperta() {
  try {
    sessionStorage.removeItem(RICARICA);
  } catch {
    /* il telefono tiene la pagina com'è */
  }
}