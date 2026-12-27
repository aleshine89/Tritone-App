import { useEffect, useState } from "react";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert, WifiOff } from "lucide-react";
import { useT } from "@/lib/i18n";
import { pezzoNonArrivato, riparaPezzi, ripartiConPezziBuoni } from "@/lib/ripara-pezzi";
import { CHIAVE_PAGINE_PRONTE } from "@/lib/versione-pagina";

const FALLBACK_MESSAGE = "Si è verificato un errore imprevisto. Prova a ricaricare la pagina.";
/** La chiave di prima del 27/12/2026: non si usa più, la si toglie soltanto dai telefoni che l'hanno ancora. */
const RICARICA = "tritone-chunk-reload";

const MESSAGGIO_AGGIORNAMENTO = "L'app è stata aggiornata. Premi Ricarica per entrare.";

function errorMessage(error: unknown): string {
  if (pezzoNonArrivato(error)) return MESSAGGIO_AGGIORNAMENTO;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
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
async function ricaricaPulita(error?: unknown): Promise<boolean> {
  if (!(await cERete())) return false;
  try {
    // un pezzo rimasto «non c'è» nella memoria del telefono: lo si richiede al server prima di ricaricare
    await Promise.race([riparaPezzi(error), new Promise((ok) => window.setTimeout(ok, 8000))]);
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
  // Un pezzo dell'app non è arrivato: di solito è appena uscita una versione nuova. Prima ci si rimedia da soli
  // (ripara-pezzi.ts) e intanto lo si dice con calma; il triangolo rosso arriva solo se da soli non si riesce.
  const [rimedio, setRimedio] = useState(() => pezzoNonArrivato(error));

  useEffect(() => {
    if (!pezzoNonArrivato(error)) {
      setRimedio(false);
      return;
    }
    let qui = true;
    setRimedio(true);
    // Se dopo mezzo minuto non si è ancora riusciti, si mostra il tasto «Ricarica»; intanto si continua a provare.
    const stanco = window.setTimeout(() => {
      if (qui) setRimedio(false);
    }, 30_000);
    void ripartiConPezziBuoni(error).then((partita) => {
      if (partita || !qui) return;
      setRimedio(false);
      // resta da capire se manca la rete, per dirlo con le parole giuste
      void cERete().then((rete) => {
        if (qui && !rete) setSenzaRete(true);
      });
    });
    return () => {
      qui = false;
      window.clearTimeout(stanco);
    };
  }, [error]);

  useEffect(() => {
    if (!senzaRete) return;
    const onRete = () => void ricaricaPulita(error);
    window.addEventListener("online", onRete);
    return () => window.removeEventListener("online", onRete);
  }, [senzaRete, error]);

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
          onClick={() => void ricaricaPulita(error).then((partita) => setSenzaRete(!partita))}
        >
          {t("Riprova")}
        </button>
        <a href="/" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm">
          {t("Torna alla Home")}
        </a>
      </main>
    );
  }

  // Si sta rimediando da soli: la stessa schermata con cui l'app si apre, con due parole in più.
  if (rimedio) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-abyss px-6 text-center text-foam" role="status">
        <img src="/brand/mark-384.webp" alt="" className="logo-accesso h-28 w-28 rounded-[22%] object-contain" />
        <p className="mt-6 text-sm text-mist">{t("Aggiorno Tritone…")}</p>
        <p className="mt-1 max-w-xs text-xs text-mist">{t("È uscita una versione nuova: un attimo e si apre.")}</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="text-danger" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={1.75} />
      </span>
      <h1 className="text-2xl">{t("Qualcosa è andato storto")}</h1>
      <p className="max-w-md text-sm break-words text-mist">
        {t(errorMessage(error))}
      </p>
      <button
        type="button"
        className="mt-2 min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium text-ink"
        onClick={() => void ricaricaPulita(error).then((partita) => setSenzaRete(!partita))}
      >
        {t("Ricarica")}
      </button>
      <a href="/" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm">
        {t("Torna alla Home")}
      </a>
    </main>
  );
}

/** Il fondale col pesce delle pagine vuote (components/bello.tsx), ridisegnato qui: questa pagina non deve dipendere da altri pezzi dell'app. */
function PesceSulFondale() {
  return (
    <svg viewBox="0 0 170 120" className="h-28 w-40" aria-hidden="true">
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
  );
}

/** Un link sbagliato (25/12/2026): pagina in italiano o inglese con il tasto per tornare alla Home. */
export function PaginaNonTrovata() {
  const t = useT();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <PesceSulFondale />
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