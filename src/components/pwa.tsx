import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { tOra, useT } from "@/lib/i18n";
import { lavoroAperto, quandoCambiaLavoro } from "@/lib/lavoro-aperto";
import { reteAssente, segnaRete } from "@/lib/rete-vista";
import { riparaPezzi, ripartiConPezziBuoni, segnaAppViva, versioneRaggiungibile } from "@/lib/ripara-pezzi";
import { caricaCatalogo } from "@/lib/scubadex-pigro";
import { CHIAVE_PAGINE_PRONTE, EVENTO_DENTRO, PAGINE_SENZA_RETE, chiestaSenzaRete, improntaPagina, nomeCopia } from "@/lib/versione-pagina";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
};

const SW_URL = "/sw.js?v=20261227c";
const RICARICATA_VERSIONE = "tritone-ricaricata-versione";

/** Quando è stata l'ultima ricarica fatta per questo motivo (0 se mai, o se il telefono blocca la memoria). */
function ultimaRicarica(chiave: string): number {
  try {
    return Number(sessionStorage.getItem(chiave) ?? 0);
  } catch {
    return 0;
  }
}

export function RegisterPwa() {
  // fuori da LinguaProvider: tOra legge la lingua scelta
  const t = tOra;
  const router = useRouter();
  const [inAttesa, setInAttesa] = useState(false);
  const [nonAperta, setNonAperta] = useState(false);

  // Senza rete è stata chiesta una pagina di cui il telefono non ha la copia, e sw.js ha aperto la home
  // (27/12/2026): se è una delle pagine principali ci si va subito, altrimenti lo si dice.
  useEffect(() => {
    const chiesta = chiestaSenzaRete(window.location.hash, window.location.origin);
    if (!chiesta) return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    if (chiesta.pronta) {
      router.history.push(chiesta.dove);
      return;
    }
    setNonAperta(true);
    const via = window.setTimeout(() => setNonAperta(false), 9000);
    return () => window.clearTimeout(via);
  }, [router]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let refreshing = false;
    let pronta = false;
    let fermo = false;
    // l'app è partita: da qui è lei a decidere quando ricaricare, non più le righe scritte nella pagina (ripara-pezzi.ts)
    segnaAppViva(true);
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
    // 27/12/2026: l'app può partire dalla copia tenuta sul telefono (senza rete, o se il server tarda).
    // Appena il server risponde, la pagina dice a sw.js con che versione sta girando: se sul telefono ce n'è
    // una più nuova, sw.js avvisa e la pagina si aggiorna. «chiedi» = partita senza rete: sw.js va a guardare.
    // «dentro» = l'utente è nell'app con il suo profilo: solo allora sw.js tiene la home e i pezzi già caricati.
    let senzaRete = false;
    let dentro = false;
    // 27/12/2026: nei primi secondi dopo una pubblicazione non tutti i server hanno già i pezzi nuovi, e chi
    // ricarica in quel momento può riceverne uno «non c'è». Quindi si aspetta mezzo minuto, e si ricarica solo
    // quando la pagina nuova e tutti i suoi pezzi rispondono davvero (al massimo si aspetta un altro minuto e mezzo).
    let aspettaNuova = false;
    const pausa = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));
    const quandoNuovaPronta = async () => {
      if (aspettaNuova || pronta) return;
      aspettaNuova = true;
      await pausa(20_000 + Math.random() * 20_000);
      for (let giro = 0; giro < 6 && !fermo; giro += 1) {
        if (await versioneRaggiungibile()) break;
        await pausa(15_000);
      }
      aspettaNuova = false;
      if (fermo) return;
      pronta = true;
      prova();
    };
    // per ridire a sw.js i pezzi già arrivati serve l'elenco intero: di suo il browser ne ricorda solo 250
    try {
      performance.setResourceTimingBufferSize(1000);
    } catch {
      /* resta il limite di sempre */
    }
    const diSono = () => {
      const impronta = improntaPagina();
      if (!impronta) return;
      const chiedi = senzaRete;
      void navigator.serviceWorker.ready
        .then((registro) => {
          // i pezzi già caricati: alla prima apertura sono arrivati prima che sw.js seguisse la pagina, e li tiene da qui
          const pezzi = performance
            .getEntriesByType("resource")
            .map((voce) => voce.name)
            .filter((nome) => nome.startsWith(`${window.location.origin}/assets/`));
          registro.active?.postMessage({ tipo: "tritone-sono", impronta, chiedi, dentro, pezzi });
        })
        .catch(() => undefined);
    };
    const guardaVersione = () => {
      void fetch("/api/versione", { cache: "no-store" })
        .then((risposta) => (risposta.ok ? (risposta.json() as Promise<{ v?: string }>) : null))
        .then((dato) => {
          segnaRete(true);
          const v = dato?.v ?? "";
          if (!v) return;
          if (!versione) {
            versione = v;
            diSono();
          } else if (v !== versione) {
            void quandoNuovaPronta();
          }
        })
        .catch(() => {
          segnaRete(false);
          if (!versione) senzaRete = true;
        });
    };
    const onMessaggio = (event: MessageEvent) => {
      if ((event.data as { tipo?: string } | null)?.tipo !== "tritone-versione-nuova") return;
      // una volta ogni due minuti al massimo: con la rete che va e viene non si ricarica in continuazione
      if (Date.now() - ultimaRicarica(RICARICATA_VERSIONE) < 120_000) return;
      try {
        sessionStorage.setItem(RICARICATA_VERSIONE, String(Date.now()));
      } catch {
        return;
      }
      pronta = true;
      prova();
    };
    navigator.serviceWorker.addEventListener("message", onMessaggio);
    // torna la rete: si guarda subito se nel frattempo è uscita una versione nuova
    const onRete = () => guardaVersione();
    window.addEventListener("online", onRete);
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
    // Un pezzo dell'app non è arrivato. Dopo una pubblicazione i pezzi vecchi non ci sono più, e allora basta
    // ricaricare; ma può anche essere un pezzo nuovo rimasto «non c'è» nella memoria del telefono, e allora prima
    // lo si richiede al server (ripara-pezzi.ts). Poi si ricarica: non sopra un modulo a metà, e al massimo
    // tre volte in cinque minuti. Intanto la pagina dice «Aggiorno Tritone…» (error-component).
    const onPezzoMancante = (event: Event) => {
      // senza rete ricaricare non serve: la pagina dice che manca il segnale (error-component)
      if (reteAssente()) return;
      const errore = (event as Event & { payload?: unknown }).payload;
      if (lavoroAperto()) {
        pronta = true;
        setInAttesa(true);
        // intanto il pezzo si rimette a posto, così la ricarica di dopo trova tutto
        void riparaPezzi(errore);
        return;
      }
      refreshing = true;
      void ripartiConPezziBuoni(errore).then((partita) => {
        if (!partita) refreshing = false;
      });
    };
    const dopoUnCampo = () => window.setTimeout(prova, 300);
    const smetti = quandoCambiaLavoro(prova);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("focusout", dopoUnCampo);
    window.addEventListener("vite:preloadError", onPezzoMancante);
    // Le pagine principali pronte anche senza rete: una volta per versione, a telefono fermo, si scaricano
    // i loro pezzi (sw.js li tiene). Così in barca il logbook si apre anche se oggi non l'avevi ancora aperto.
    let scaldaDopo = 0;
    let scaldando = false;
    const scalda = async () => {
      const impronta = improntaPagina();
      if (scaldando || !impronta || !navigator.serviceWorker.controller || !navigator.onLine) return;
      if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
      try {
        // già fatto per questa versione, e la copia sul telefono c'è ancora (il telefono può averla tolta per fare spazio)
        if (localStorage.getItem(CHIAVE_PAGINE_PRONTE) === impronta && (await caches.has(nomeCopia(impronta)))) return;
      } catch {
        return;
      }
      scaldando = true;
      try {
        for (const pagina of PAGINE_SENZA_RETE) {
          if (fermo || !navigator.onLine) return;
          await router.loadRouteChunk(router.routesById[pagina]);
          await new Promise((ok) => window.setTimeout(ok, 300));
        }
        // il catalogo delle specie: serve per segnare cosa hai visto in un'immersione scritta senza rete
        if (fermo || !navigator.onLine) return;
        await caricaCatalogo();
        localStorage.setItem(CHIAVE_PAGINE_PRONTE, impronta);
      } catch {
        // rete caduta a metà, o memoria del telefono non disponibile: si rifà alla prossima apertura
      } finally {
        scaldando = false;
      }
    };
    // Prima apertura: sw.js comincia a seguire la pagina un attimo dopo, e i pezzi arrivati prima non li ha visti.
    // Quando succede, la pagina glieli ridice (dopo qualche secondo, così ci sono anche quelli che stavano arrivando)
    // e prepara le pagine principali, se era rimasta ad aspettarlo.
    let seguitaDopo = 0;
    const onSeguita = () => {
      seguitaDopo = window.setTimeout(() => {
        diSono();
        if (dentro) void scalda();
      }, 3000);
    };
    if (!navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", onSeguita, { once: true });
    const onDentro = () => {
      if (dentro) return;
      dentro = true;
      // il server ha appena risposto: se la versione si sa già lo si dice a sw.js, altrimenti la si chiede ora
      if (versione) diSono();
      else guardaVersione();
      scaldaDopo = window.setTimeout(() => void scalda(), 8000);
    };
    window.addEventListener(EVENTO_DENTRO, onDentro);
    return () => {
      fermo = true;
      segnaAppViva(false);
      window.clearTimeout(scaldaDopo);
      window.clearTimeout(seguitaDopo);
      navigator.serviceWorker.removeEventListener("controllerchange", onSeguita);
      window.removeEventListener(EVENTO_DENTRO, onDentro);
      navigator.serviceWorker.removeEventListener("message", onMessaggio);
      window.removeEventListener("online", onRete);
      smetti();
      window.clearInterval(ogniTanto);
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("focusout", dopoUnCampo);
      window.removeEventListener("vite:preloadError", onPezzoMancante);
    };
  }, [router]);

  if (nonAperta) {
    return (
      <div className="no-print fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4" role="status">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-deep py-2 pl-4 pr-2 text-sm text-foam shadow-lg">
          <span>{t("Sei senza rete: quella pagina si apre quando torna il segnale.")}</span>
          <button type="button" className="min-h-11 shrink-0 rounded-full border border-line px-3 text-xs" onClick={() => setNonAperta(false)}>
            {t("Chiudi")}
          </button>
        </div>
      </div>
    );
  }
  if (!inAttesa) return null;
  return (
    <div className="no-print fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4" role="status">
      <div className="flex items-center gap-3 rounded-full border border-line bg-deep/95 py-1 pl-4 pr-1 text-xs text-mist shadow-lg">
        <span>{t("Aggiornamento pronto: arriva quando salvi.")}</span>
        <button type="button" className="min-h-11 rounded-full border border-line px-3 text-xs text-foam" onClick={() => window.location.reload()}>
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
