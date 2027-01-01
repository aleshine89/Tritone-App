import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Errore } from "@/components/errore";
import { AvvisoCestino } from "@/components/cestino";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Anchor, Bell, BookOpen, ChevronDown, CircleUserRound, ClipboardList, LogOut, Ship, Waves } from "lucide-react";
import { attivaStaff, mieiStaff, type StaffMio } from "@/lib/fondale.functions";
import { prendiInvitoDallIndirizzo } from "@/lib/invito-staff";
import { dimenticaInvitoSoci, prendiInvitoSoci } from "@/lib/soci-trasloco";
import { dimenticaInvitoModuli, passaDivingAiModuli, prendiInvitoModuli } from "@/lib/invito-moduli";
import { Conferme } from "@/components/bello";
import { Domande } from "@/components/chiedi";
import { RedirectToSignIn } from "@/lib/auth/gates";
// uscendo si puliscono anche chiavi e dati dal telefono (gruppo 3)
import { esci as signOut } from "@/lib/esci";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { dimenticaUtenteNoto, useCurrentUser, useCurrentUserState } from "@/lib/auth/use-current-user";
import { nomeDaAccount } from "@/lib/nome-account";
import { FoglioBasso } from "@/components/foglio-basso";
import { avvisaScadenze } from "@/lib/avvisi-scadenza";
import { segnaAppAperta } from "@/lib/error-component";
import { contaUso, impostaTipoUso, nomePagina } from "@/lib/uso-pagine";
import { ClubLogo } from "@/components/club-logo";
import { Copyright } from "@/components/copyright";
import { PiedeStampa } from "@/components/testata-stampa";
import { MascheraPro } from "@/components/maschera-pro";
import { entroUnMese } from "@/lib/prezzi";
import { createProfile, getSessionContext, accettaLegali, impostaLingua, type SessionContext } from "@/lib/fondale.functions";
import { insieme } from "@/lib/insieme";
import { senzaRete } from "@/lib/logbook-offline";
import { preparaLogbook } from "@/lib/logbook-pronto";
import { segnaRete } from "@/lib/rete-vista";
import { EVENTO_DENTRO } from "@/lib/versione-pagina";
import { DichiarazioniLegali, LegaliGate, tutteSpuntate, type SpunteLegali } from "@/components/legali-gate";
import { GuardianoChiavi } from "@/components/guardiano-chiavi";
import { dichiarazioniDi } from "@/lib/legali";
import { AL_GIORNO, curiositaDelGiorno, curiositaDiAvvio, letteOggi, salvaLette } from "@/lib/curiosita";
import {
  collegaPushProprietario,
  mostraAvviso,
  notificheTelefonoAttive,
} from "@/lib/push-client";
import { ROLE_LABEL, isStaff } from "@/lib/forms";
import { LinguaDeiModuli, messaggioErrore, useLingua, useT, useZonaModuli } from "@/lib/i18n";
import { dimenticaLinguaDaSalvare, linguaDaSalvare } from "@/lib/lingua-da-salvare";
import { LinguaRapida } from "@/components/lingua-rapida";
import { formatDay } from "@/lib/format";
import { useDaFareGestore } from "@/lib/pannello";
import { daControllare, daRileggere, PASSO_NORMALE } from "@/lib/ritmo-controlli";

/** Ogni quanto batte il timer dei controlli e ogni quanto il telefono dice «sono presente». Il passo vero lo decide ritmo-controlli. */
const OGNI_CONTROLLO = PASSO_NORMALE;
const OGNI_PRESENZA = 5 * 60_000;

export type Frame = SessionContext & {
  email: string | null;
  refresh: () => Promise<void>;
  vista: "gestione" | "club";
  setVista: (vista: "gestione" | "club") => void;
  comeCliente: boolean;
  setComeCliente: (next: boolean) => void;
  desk: boolean;
  pronta: boolean;
  /** Dati presi dal telefono: il server non ha ancora risposto. */
  lenta: boolean;
};

const FondaleContext = createContext<Frame | null>(null);

export function useFondale(): Frame {
  const value = useContext(FondaleContext);
  if (!value) throw new Error("Contesto mancante");
  return value;
}

let cache: SessionContext | null = null;

/**
 * Copia sul telefono dell'ultimo profilo aperto: con la rete lenta o assente l'app si apre con questi dati
 * e dice «Connessione lenta…», invece di restare ferma o mandare all'iscrizione (gruppo 3, C1).
 */
const SESSIONE_NOTA = "tritone-sessione-nota";

function leggiSessioneNota(userId: string): SessionContext | null {
  try {
    const dato = JSON.parse(localStorage.getItem(SESSIONE_NOTA) ?? "null") as SessionContext | null;
    return dato?.profile?.userId === userId ? dato : null;
  } catch {
    return null;
  }
}

function ricordaSessione(next: SessionContext) {
  try {
    if (next.profile) localStorage.setItem(SESSIONE_NOTA, JSON.stringify(next));
  } catch {
    // memoria piena o bloccata: si lavora lo stesso
  }
  // dentro l'app con il proprio profilo: da qui si prepara la copia per aprirla senza rete (pwa.tsx)
  if (next.profile && typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_DENTRO));
}

export function clearFondaleCache() {
  cache = null;
  try {
    localStorage.removeItem(SESSIONE_NOTA);
  } catch {
    // niente da fare
  }
  dimenticaUtenteNoto();
}

function Splash({ label, children }: { label: string; children?: ReactNode }) {
  const t = useT();
  return (
    <div className="apertura flex min-h-dvh flex-col items-center justify-center bg-abyss px-4 text-foam">
      <div className="acqua" aria-hidden>
        <svg viewBox="0 0 400 18" preserveAspectRatio="none">
          <path d="M0 9 Q25 0 50 9 T100 9 T150 9 T200 9 T250 9 T300 9 T350 9 T400 9 V18 H0Z" />
        </svg>
      </div>
      <img src="/brand/mark-384.webp" alt="" className="logo logo-accesso h-28 w-28 rounded-[22%] object-contain" />
      <div className="etichetta flex flex-col items-center">
        {label ? <p className="mt-6 text-sm text-mist">{t(label)}</p> : null}
        {children}
      </div>
    </div>
  );
}

/** `moduli`: una pagina dei moduli. Il subacqueo la legge nella lingua scelta col mappamondo dei Moduli; il diving sempre in quella dell'app. */
export function AppFrame({ children, moduli = false }: { children: ReactNode; moduli?: boolean }) {
  const t = useT();
  const { user, isPending } = useCurrentUserState();
  const current = useCurrentUser();
  const [lenta, setLenta] = useState(false);
  const { setLingua } = useLingua();
  const [session, setSession] = useState<SessionContext | null>(cache);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [vista, setVistaState] = useState<"gestione" | "club">("gestione");
  const [comeCliente, setComeClienteState] = useState(false);
  const [pronta, setPronta] = useState(false);
  const unreadRef = useRef<number | null>(null);
  const bucketRef = useRef<string | null>(null);

  function setVista(next: "gestione" | "club") {
    setVistaState(next);
    try {
      localStorage.setItem("diving-hub-vista", next);
    } catch {
      /* il telefono può bloccare la memoria locale */
    }
  }

  function setComeCliente(next: boolean) {
    setComeClienteState(next);
    try {
      localStorage.setItem("diving-hub-cliente", next ? "1" : "0");
    } catch {
      /* il telefono può bloccare la memoria locale */
    }
  }

  // Link d'invito dello staff (25/12/2026): il codice resta da parte anche se prima serve accedere.
  const [invito] = useState(() => prendiInvitoDallIndirizzo());
  const vaiA = useNavigate();
  useEffect(() => {
    if (!invito || !session?.profile || session.owner || session.platform) return;
    void vaiA({ to: "/profilo", search: { scuola: false, apri: "diving" } });
  }, [invito, Boolean(session?.profile)]);

  // Invito ai soci (26/12/2026): https://tritoneapp.it/?soci=ID apre la scheda socio di quel diving, anche dopo l'iscrizione.
  const [invitoSoci] = useState(() => prendiInvitoSoci());
  useEffect(() => {
    if (!invitoSoci || !session?.profile || session.owner || session.platform) return;
    dimenticaInvitoSoci();
    void vaiA({ to: "/nuova/$formKey", params: { formKey: "scheda-socio" }, search: { diving: invitoSoci } });
  }, [invitoSoci, Boolean(session?.profile)]);

  // Cartello «Inquadra e compila» (1/1/2027): https://tritoneapp.it/?moduli=ID apre «Moduli» con quel diving già scelto, anche dopo l'iscrizione.
  const [invitoModuli] = useState(() => prendiInvitoModuli());
  useEffect(() => {
    if (!invitoModuli || !session?.profile) return;
    dimenticaInvitoModuli();
    // il titolare e il gestore in «Moduli» vedono i moduli ricevuti: per loro il cartello non fa niente
    if (session.owner || session.platform) return;
    passaDivingAiModuli(invitoModuli);
    void vaiA({ to: "/moduli" });
  }, [invitoModuli, Boolean(session?.profile)]);

  useEffect(() => {
    try {
      if (localStorage.getItem("diving-hub-vista") === "club") setVistaState("club");
      if (localStorage.getItem("diving-hub-cliente") === "1") setComeClienteState(true);
    } catch {
      /* ignora */
    }
    setPronta(true);
    segnaAppAperta();
  }, []);

  // La lingua è quella del profilo. Senza profilo quella del server è solo la lingua di partenza: vale quella scelta
  // sul telefono (pagina d'ingresso, benvenuto), che si scrive nel profilo una volta sola appena il profilo c'è.
  const haProfilo = Boolean(session?.profile);
  useEffect(() => {
    if (!haProfilo || (session?.lingua !== "en" && session?.lingua !== "it")) return;
    const scelta = linguaDaSalvare();
    if (!scelta || scelta === session.lingua) {
      if (scelta) dimenticaLinguaDaSalvare();
      setLingua(session.lingua);
      return;
    }
    let live = true;
    impostaLingua({ data: { lingua: scelta } }).then(
      (next) => {
        dimenticaLinguaDaSalvare();
        if (!live) return;
        cache = next;
        ricordaSessione(next);
        setSession(next);
      },
      // senza rete si riprova alla prossima apertura: intanto resta la lingua scelta sul telefono
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [haProfilo, session?.lingua, setLingua]);

  // Il logbook pronto anche senza rete: se su questo telefono non è mai stato aperto, il suo elenco si prende
  // una volta, a telefono fermo (logbook-pronto.ts). Non quando si sta già lavorando con i dati del telefono.
  const idProfilo = session?.profile?.userId;
  useEffect(() => {
    if (!idProfilo || lenta) return;
    const dopo = window.setTimeout(() => void preparaLogbook(idProfilo), 10000);
    return () => window.clearTimeout(dopo);
  }, [idProfilo, lenta]);

  async function refresh() {
    const next = await getSessionContext();
    segnaRete(true);
    cache = next;
    ricordaSessione(next);
    setSession(next);
    setLenta(false);
  }

  useEffect(() => {
    if (!user) return;
    let live = true;
    let tentativo: number | undefined;
    // Con la rete lenta si apre subito l'ultimo profilo salvato sul telefono, e intanto si riprova.
    const nota = cache ? null : leggiSessioneNota(user.id);
    const slow = window.setTimeout(() => {
      if (!live) return;
      const salvata = leggiSessioneNota(user.id);
      if (salvata) {
        setSession((current) => current ?? salvata);
        setLenta(true);
      } else setError("Ci sta mettendo troppo. Controlla la rete e riprova.");
    }, nota ? 2500 : 8000);
    const prova = (ritardo: number) => {
      getSessionContext()
        .then((next) => {
          segnaRete(true);
          if (!live) return;
          cache = next;
          ricordaSessione(next);
          setSession(next);
          setLenta(false);
          setError(null);
        })
        .catch((reason: unknown) => {
          if (!live) return;
          const message = reason instanceof Error ? reason.message : "";
          if (message.toLowerCase().includes("unauthorized")) {
            clearFondaleCache();
            setSignedOut(true);
            return;
          }
          // il server non si raggiunge: finché non torna, le pagine non ancora sul telefono dicono «sei senza rete»
          if (senzaRete(reason)) segnaRete(false);
          const salvata = leggiSessioneNota(user.id);
          if (salvata) {
            // Niente rete: si resta dentro con i dati del telefono e si riprova da soli.
            setSession((current) => current ?? salvata);
            setLenta(true);
            tentativo = window.setTimeout(() => prova(Math.min(ritardo * 2, 60000)), ritardo);
          } else setError(messaggioErrore(reason, "Non riesco ad aprire Tritone."));
        })
        .finally(() => window.clearTimeout(slow));
    };
    prova(10000);
    return () => {
      live = false;
      window.clearTimeout(slow);
      window.clearTimeout(tentativo);
    };
  }, [user?.id]);

  // Torna la rete: si riprova subito.
  useEffect(() => {
    if (!lenta) return;
    const torna = () => void refresh().catch(() => undefined);
    window.addEventListener("online", torna);
    return () => window.removeEventListener("online", torna);
  }, [lenta]);

  useEffect(() => {
    if (!session?.profile) return;
    if (!notificheTelefonoAttive()) return;
    void collegaPushProprietario(false).catch(() => undefined);
  }, [session?.profile?.userId]);

  // Gruppo 4 (costi): prima ogni 25 secondi si rileggeva tutto il profilo (10-15 richieste) e si scriveva
  // «sono presente». Ora ogni minuto una sola domanda leggera, «c'è qualcosa di nuovo?», e la rilettura
  // completa solo se la risposta cambia (o comunque ogni 10 minuti); «sono presente» ogni 5 minuti.
  // Sempre solo con la pagina davanti agli occhi: una scheda in secondo piano non tiene sveglio il database.
  // 27/12/2026 (pacchetto B): con le notifiche del telefono attive e niente di nuovo da mezz'ora si passa al passo calmo,
  // una domanda ogni 10 minuti; quando arriva una notifica il service worker avvisa la pagina e si guarda subito.
  useEffect(() => {
    if (!session?.profile) return;
    let segno = "";
    let ultimaLettura = Date.now();
    let ultimaPresenza = 0;
    let ultimoControllo = Date.now();
    let ultimaNovita = Date.now();
    let notificaInAttesa = false;
    let coda = 0;
    const presenza = () => {
      if (Date.now() - ultimaPresenza < OGNI_PRESENZA) return;
      ultimaPresenza = Date.now();
      void insieme.segnaPresenza().catch(() => undefined);
    };
    const rileggi = () => {
      ultimaLettura = Date.now();
      void refresh().catch(() => undefined);
    };
    const controlla = (subito = false) => {
      if (document.visibilityState !== "visible") return;
      const adesso = Date.now();
      const ritmo = { notificheAttive: notificheTelefonoAttive(), ultimaNovita };
      if (!subito && !daControllare(ritmo, ultimoControllo, adesso)) return;
      ultimoControllo = adesso;
      notificaInAttesa = false;
      presenza();
      if (daRileggere(ritmo, ultimaLettura, adesso)) {
        rileggi();
        return;
      }
      void insieme
        .segnaleNovita()
        .then((nuovo) => {
          if (segno && nuovo !== segno) {
            ultimaNovita = Date.now();
            rileggi();
          }
          segno = nuovo;
        })
        .catch(() => undefined);
    };
    presenza();
    void insieme.segnaleNovita().then((nuovo) => (segno = nuovo)).catch(() => undefined);
    const timer = window.setInterval(() => controlla(), OGNI_CONTROLLO);
    const tornata = () => {
      if (document.visibilityState !== "visible") return;
      // Tornando sull'app si guarda subito, ma al massimo una volta al minuto (subito se intanto è arrivata una notifica).
      if (!notificaInAttesa && Date.now() - ultimoControllo < OGNI_CONTROLLO) return;
      controlla(true);
    };
    // È arrivata una notifica sul telefono: si guarda subito, senza aspettare il prossimo battito.
    const notifica = (event: MessageEvent) => {
      if ((event.data as { tipo?: unknown } | null)?.tipo !== "tritone-avviso") return;
      ultimaNovita = Date.now();
      if (document.visibilityState !== "visible") {
        notificaInAttesa = true;
        return;
      }
      // più notifiche insieme: una sola domanda, un attimo dopo l'ultima
      window.clearTimeout(coda);
      coda = window.setTimeout(() => controlla(true), 1200);
    };
    document.addEventListener("visibilitychange", tornata);
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", notifica);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(coda);
      document.removeEventListener("visibilitychange", tornata);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", notifica);
    };
  }, [session?.profile?.userId]);

  useEffect(() => {
    if (!session?.profile) return;
    const gestore = session.platform && !comeCliente && vista !== "club";
    const scuola = !comeCliente && (isStaff(session.profile.role) || (session.platform && vista === "club" && session.club.id != null)) && !gestore;
    const bucket = gestore ? "gestore" : scuola ? `scuola:${session.club.id ?? 0}` : "sub";
    const corrente = gestore ? session.unreadGestore : scuola ? session.unread : session.unreadSub;
    const testo = gestore ? session.avvisoGestore : scuola ? session.avviso : session.avvisoSub;
    const previous = unreadRef.current;
    const stesso = bucketRef.current === bucket;
    if (previous !== null && stesso && corrente > previous && notificheTelefonoAttive()) {
      void mostraAvviso(session.club.nome || "Tritone", t(testo || "Nuova scheda registrata."));
    }
    unreadRef.current = corrente;
    bucketRef.current = bucket;
  }, [session?.unread, session?.unreadGestore, session?.unreadSub, session?.profile?.role, session?.platform, session?.club.id, session?.club.nome, session?.avviso, session?.avvisoGestore, session?.avvisoSub, vista, comeCliente, t]);

  useEffect(() => {
    if (!session?.profile) return;
    let live = true;
    insieme
      .listScadenze()
      .then((items) => {
        if (live) return avvisaScadenze(items, session.oggi);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [session?.profile?.userId, session?.oggi]);

  if (isPending && !session) return <Splash label="Apro Tritone…" />;
  if (!isPending && !user) return <RedirectToSignIn />;
  if (signedOut) return <RedirectToSignIn />;
  if (error) {
    return (
      <Splash label={error}>
        <button
          type="button"
          className="mt-4 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink"
          onClick={() => {
            setError(null);
            void refresh().catch(() => setError("Non riesco ad aprire Tritone. Controlla la rete e riprova."));
          }}
        >
          {t("Riprova")}
        </button>
      </Splash>
    );
  }
  if (!session) return <Splash label="Apro Tritone…" />;

  if (!session.profile) {
    return (
      <Onboarding
        onDone={(next) => {
          cache = next;
          // subito anche nella copia sul telefono: chi perde la rete appena iscritto riapre l'app da dentro
          ricordaSessione(next);
          setSession(next);
        }}
      />
    );
  }

  if (session.sospesa) {
    return (
      <Splash label="Questo diving è sospeso. Il gestore di Tritone può riattivarlo.">
        <button
          type="button"
          className="mt-4 min-h-11 rounded-full border border-line px-4 text-sm"
          onClick={() => {
            clearFondaleCache();
            signOut().catch(() => undefined);
          }}
        >
          {t("Esci")}
        </button>
      </Splash>
    );
  }

  const frame: Frame = {
    ...session,
    email: current?.primaryEmail ?? null,
    refresh,
    vista,
    setVista,
    comeCliente,
    setComeCliente,
    desk: isStaff(session.profile?.role) || (session.platform && vista === "club" && session.club.id != null),
    pronta,
    lenta,
  };

  return (
    <FondaleContext.Provider value={frame}>
      {session.legaliOk ? (
        <>
          <Shell moduli={moduli}>{children}</Shell>
          <Curiosita oggi={session.oggi} />
          {/* la chiave dei documenti nasce col primo documento: niente più codice al primo avvio */}
          <GuardianoChiavi />
        </>
      ) : (
        <LegaliGate
          tipo={session.tipoLegale}
          onDone={(next) => {
            cache = next;
            // la copia sul telefono deve sapere che i documenti sono accettati: senza rete non li richiede
            ricordaSessione(next);
            setSession(next);
          }}
          onEsci={() => {
            clearFondaleCache();
            signOut().catch(() => undefined);
          }}
        />
      )}
    </FondaleContext.Provider>
  );
}

type NavTo = "/" | "/moduli" | "/archivio" | "/attrezzatura" | "/logbook" | "/personale" | "/smile" | "/uscite";

function Curiosita({ oggi }: { oggi: string }) {
  const t = useT();
  const frame = useFondale();
  const note = curiositaDelGiorno(oggi);
  const [vista, setVista] = useState<number | null>(null);
  const [aperta, setAperta] = useState(false);
  // 25/12/2026: solo a chi è nell'area Subacqueo, e mai alla primissima apertura dell'app.
  const daSub = frame.comeCliente || (frame.profile?.role === "subacqueo" && !frame.owner && !frame.platform);

  useEffect(() => {
    if (!daSub) return;
    try {
      if (localStorage.getItem("diving-hub-prima") !== "1") return;
    } catch {
      return;
    }
    if (!curiositaDiAvvio()) return;
    setVista(letteOggi(oggi));
    setAperta(true);
  }, [oggi, daSub]);

  if (vista === null || !aperta || vista >= note.length) return null;
  const nota = note[vista];
  const ultima = vista >= AL_GIORNO - 1;

  function segna(resta: boolean) {
    const next = vista! + 1;
    salvaLette(oggi, next);
    setVista(next);
    setAperta(resta && next < note.length);
  }

  return (
    <div className="no-print fixed inset-0 z-40 grid place-items-end bg-ink/50 p-4 sm:place-items-center" onClick={() => segna(false)}>
      <div
        role="dialog"
        aria-labelledby="curiosita-titolo"
        className="w-full max-w-md rounded-card border border-line bg-deep p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-xs uppercase tracking-widest text-lagoon">
          {t("Curiosità · {tema} · {n} di {totale}", { tema: t(nota.tema), n: vista + 1, totale: AL_GIORNO })}
        </p>
        <h2 id="curiosita-titolo" className="mt-2 text-3xl">{t("Prima di entrare in acqua")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-foam">{t(nota.testo)}</p>
        <div className="mt-5 grid gap-2">
          {ultima ? null : (
            <button type="button" className="min-h-11 w-full rounded-full bg-lagoon px-4 text-sm font-medium" onClick={() => segna(true)}>
              {t("Salta, un'altra")}
            </button>
          )}
          <button type="button" className="min-h-11 w-full rounded-full border border-line px-4 text-sm" onClick={() => { salvaLette(oggi, AL_GIORNO); setVista(AL_GIORNO); setAperta(false); }}>
            {ultima ? t("Per oggi basta") : t("Chiudi")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Shell({ children, moduli }: { children: ReactNode; moduli: boolean }) {
  const t = useT();
  const frame = useFondale();
  // Le pagine dei moduli viste dal subacqueo si leggono nella lingua scelta col mappamondo dei Moduli (1/1/2027).
  const moduliDelSub = moduli && !((frame.owner || frame.desk) && !frame.comeCliente);
  const linguaModuli = useZonaModuli(moduliDelSub);
  const asClub = frame.desk && frame.platform;
  const comeCliente = (frame.owner || isStaff(frame.profile?.role) || frame.platform) && frame.comeCliente;
  const staff = (isStaff(frame.profile?.role) || asClub) && !comeCliente;
  const path = useRouterState({ select: (state) => state.location.pathname });
  const gate = typeof window !== "undefined" && hasGateSessionMarker();
  const voce = useRouterState({ select: (state) => (state.location.search as { voce?: unknown }).voce });
  const tipoUso = frame.platform || !frame.profile ? null : staff ? "diving" : "subacqueo";

  useEffect(() => {
    impostaTipoUso(tipoUso);
    if (!tipoUso) return;
    const pagina = nomePagina(path, typeof voce === "string" ? voce : undefined);
    if (pagina) contaUso(pagina);
  }, [path, voce, tipoUso]);

  const gestoreAttivo = frame.platform && !comeCliente && frame.vista !== "club";
  const conto = gestoreAttivo ? frame.unreadGestore : staff ? frame.unread : frame.unreadSub;
  // Pannello gestore: le cose da fare sull'icona in basso (le conta il pannello, nessuna lettura in più).
  const daFareGestore = useDaFareGestore();
  const segno = (to: string) => (gestoreAttivo && to === "/" && daFareGestore > 0 ? daFareGestore : 0);

  const links: { to: NavTo; label: string; icon: ComponentType<{ className?: string; strokeWidth?: number }>; exact: boolean; also?: string[] }[] =
    comeCliente
      ? [
          { to: "/", label: "Home", icon: Waves, exact: true },
          { to: "/logbook", label: "Logbook", icon: BookOpen, exact: false },
          { to: "/moduli", label: "Moduli", icon: ClipboardList, exact: false, also: ["/nuova", "/scheda"] },
        ]
      : frame.platform && frame.vista !== "club"
        ? [{ to: "/", label: "Pannello", icon: Waves, exact: true }]
        : staff
          ? [
              { to: "/", label: "Home", icon: Waves, exact: true },
              { to: "/uscite", label: "Registro", icon: frame.club.mezzoNautico ? Ship : Anchor, exact: false, also: ["/smile"] },
              { to: "/moduli", label: "Moduli", icon: ClipboardList, exact: false, also: ["/nuova", "/scheda", "/archivio"] },
            ]
          : [
              { to: "/", label: "Home", icon: Waves, exact: true },
              { to: "/logbook", label: "Logbook", icon: BookOpen, exact: false },
              { to: "/moduli", label: "Moduli", icon: ClipboardList, exact: false, also: ["/nuova", "/scheda"] },
            ];

  return (
    <div className="cornice-app min-h-dvh bg-transparent text-foam md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="no-print hidden border-r border-line bg-abyss/80 md:flex md:flex-col md:justify-between">
        <div>
          <div className="px-5 py-6">
            {frame.platform && !asClub ? (
              <p className="mt-3 text-xs text-mist">{t("Gestione scuole")}</p>
            ) : comeCliente || frame.profile?.role === "subacqueo" ? (
              <p className="mt-3 text-xs text-mist">{t("Subacqueo. Il diving lo scegli solo quando invii un modulo.")}</p>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-xs text-mist">
                <ClubLogo id={frame.club.id} hasLogo={frame.club.hasLogo} name={frame.club.nome} className="h-8 w-8 rounded-lg bg-white object-contain" />
                <span className="min-w-0 truncate">{frame.club.nome || t("Scuole subacquee")}</span>
              </p>
            )}
          </div>
          <nav className="flex flex-col gap-1 px-3">
            {links.map((link) => (
              <NavLink key={link.to} {...link} segno={segno(link.to)} />
            ))}
          </nav>
        </div>
        <ProfileChip gate={gate} />
        <Copyright className="px-4 pb-4" />
      </aside>
      <div className="min-w-0">
        <BarraTipi />
        {frame.lenta ? <ConnessioneLenta /> : null}
        <RigaNome conto={conto} path={path} />
        <Conferme />
        <Domande />
        <AvvisoRinnovo />
        {path === "/" ? <RiquadroPiano /> : null}
        <PrimaVolta />
        <ScaricoAggiornamento />
        <main className="px-4 py-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:px-8 md:pb-12"><div key={path} className="pagina" lang={linguaModuli ?? undefined}>{moduli ? <LinguaDeiModuli attiva={moduliDelSub}>{children}</LinguaDeiModuli> : children}</div><Copyright className="no-print mt-10" /><PiedeStampa /></main><AvvisoCestino />
      </div>
      <nav className="barra-sotto no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-deep/85 px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-lg gap-1">
          {links.map((link) => {
            const active = link.exact
              ? path === link.to
              : path.startsWith(link.to) || (link.also ?? []).some((item) => path.startsWith(item));
            const Icon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 ${active ? "text-lagoon" : "text-mist"}`}
              >
                <span className={`relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 ${active ? "bg-lagoon/15" : ""}`}>
                  <Icon className="size-6 shrink-0" strokeWidth={active ? 2 : 1.6} />
                  {segno(link.to) ? (
                    <span className="absolute -top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-warning-fill px-1 text-xs font-semibold text-ink" aria-label={t("{n} cose da fare", { n: segno(link.to) })}>
                      {segno(link.to)}
                    </span>
                  ) : null}
                </span>
                <span className={`text-xs leading-tight ${active ? "font-semibold" : "font-medium"}`}>{t(link.label)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Rete lenta o assente: si lavora con i dati del telefono, e lo si dice (gruppo 3, C1). */
function ConnessioneLenta() {
  const t = useT();
  const frame = useFondale();
  const [busy, setBusy] = useState(false);
  // Il telefono sa quando la rete manca del tutto (modalità aereo, nessun segnale): in quel caso lo si dice chiaro.
  const [spenta, setSpenta] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const guarda = () => setSpenta(navigator.onLine === false);
    window.addEventListener("online", guarda);
    window.addEventListener("offline", guarda);
    return () => {
      window.removeEventListener("online", guarda);
      window.removeEventListener("offline", guarda);
    };
  }, []);
  return (
    <div role="status" className="no-print flex items-center justify-between gap-3 border-b border-warning/40 bg-warning/10 px-4 py-2 text-sm md:px-8">
      <span className="text-warning">{spenta ? t("Sei senza rete. Vedi i dati salvati sul telefono.") : t("Connessione lenta… Vedi i dati salvati sul telefono.")}</span>
      <button
        type="button"
        disabled={busy}
        className="min-h-11 shrink-0 rounded-full border border-warning/60 px-3 text-sm text-warning disabled:opacity-60"
        onClick={() => {
          setBusy(true);
          void frame.refresh().catch(() => undefined).finally(() => setBusy(false));
        }}
      >
        {busy ? t("Riprovo…") : t("Riprova")}
      </button>
    </div>
  );
}

function PrimaVolta() {
  const t = useT();
  const frame = useFondale();
  const [aperta, setAperta] = useState(false);

  useEffect(() => {
    try {
      setAperta(localStorage.getItem("diving-hub-prima") !== "1");
    } catch {
      setAperta(false);
    }
  }, []);

  if (!aperta) return null;

  function chiudi() {
    try {
      localStorage.setItem("diving-hub-prima", "1");
    } catch {
      /* il telefono può bloccare la memoria locale */
    }
    setAperta(false);
  }

  return (
    <div className="no-print border-b border-line bg-deep px-4 py-4">
      {frame.platform ? (
        <p className="text-sm leading-relaxed text-foam">{t("Sei il gestore. In alto passi da Gestore a Diving e Subacqueo.")}</p>
      ) : frame.owner ? (
        <>
          <p className="text-sm leading-relaxed text-foam">{t("Sei titolare di {diving}.", { diving: frame.club.nome || t("un diving") })}</p>
          <p className="mt-1 text-sm leading-relaxed text-foam">{t("In alto scegli: «Titolare» per registro, moduli e staff, «Subacqueo» per il tuo logbook e i tuoi documenti.")}</p>
        </>
      ) : isStaff(frame.profile?.role) ? (
        <>
          <p className="text-sm leading-relaxed text-foam">{t("Sei nello staff di {diving}.", { diving: frame.club.nome || t("un diving") })}</p>
          <p className="mt-1 text-sm leading-relaxed text-foam">{t("In alto scegli: «Staff» per registro e moduli del diving, «Subacqueo» per il tuo logbook e i tuoi documenti.")}</p>
        </>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-foam">{t("Per mandare i moduli al diving apri «Moduli».")}</p>
          <p className="mt-1 text-sm leading-relaxed text-foam">{t("Hai un codice staff o titolare? Lo inserisci dal Profilo.")}</p>
        </>
      )}
      <button type="button" className="mt-3 min-h-11 text-sm text-lagoon" onClick={chiudi}>
        {t("Ho capito")}
      </button>
    </div>
  );
}

function BarraTipi() {
  const t = useT();
  const frame = useFondale();
  const navigate = useNavigate();
  const asClub = frame.desk && frame.platform && frame.vista === "club";
  const comeCliente = (frame.owner || isStaff(frame.profile?.role) || frame.platform) && frame.comeCliente;
  const mostra = frame.platform || frame.owner || isStaff(frame.profile?.role);
  const gestoreAttivo = frame.platform && !comeCliente && frame.vista !== "club";
  const divingAttivo = !comeCliente && !gestoreAttivo && (frame.owner || isStaff(frame.profile?.role) || asClub);
  const latoDiving = frame.owner ? t("Titolare") : t("Staff");
  // 25/12/2026: un pallino sulle metà non aperte che hanno avvisi da leggere.
  const pallino = (n: number) =>
    n > 0 ? <span aria-label={t("Avvisi da leggere")} className="ml-1.5 inline-block size-2.5 rounded-full bg-warning-fill align-middle" /> : null;

  function apri(mode: "gestore" | "diving" | "sub") {
    if (mode === "gestore") {
      frame.setComeCliente(false);
      frame.setVista("gestione");
    } else if (mode === "diving") {
      frame.setComeCliente(false);
      frame.setVista("club");
    } else {
      frame.setComeCliente(true);
    }
    void navigate({ to: "/" });
  }

  if (!mostra) return null;

  return (
    <header className="no-print sticky top-0 z-20 bg-abyss/90 px-4 pb-1.5 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur md:px-8">
      <div role="group" aria-label={t("Cambia vista")} className="interruttore mx-auto flex w-full max-w-sm rounded-full border border-line bg-deep/70 p-0.5">
        {frame.platform ? (
          <button
            type="button"
            aria-pressed={gestoreAttivo}
            className={`min-h-11 flex-1 rounded-full px-3 text-sm ${gestoreAttivo ? "bg-surface font-semibold text-foam ring-1 ring-lagoon" : "text-mist"}`}
            onClick={() => apri("gestore")}
          >
            {t("Gestore")}
            {gestoreAttivo ? null : pallino(frame.unreadGestore)}
          </button>
        ) : null}
        {frame.owner || isStaff(frame.profile?.role) || frame.platform ? (
          <button
            type="button"
            aria-pressed={divingAttivo}
            className={`min-h-11 flex-1 rounded-full px-3 text-sm ${divingAttivo ? "bg-surface font-semibold text-foam ring-1 ring-lagoon" : "text-mist"}`}
            onClick={() => apri("diving")}
          >
            {frame.platform && !frame.owner && !isStaff(frame.profile?.role) ? t("Diving") : latoDiving}
            {divingAttivo || frame.platform ? null : pallino(frame.unread)}
          </button>
        ) : null}
        <button
          type="button"
          aria-pressed={comeCliente}
          className={`min-h-11 flex-1 rounded-full px-3 text-sm ${comeCliente ? "bg-surface font-semibold text-foam ring-1 ring-lagoon" : "text-mist"}`}
          onClick={() => apri("sub")}
        >
          {t("Subacqueo")}
          {comeCliente ? null : pallino(frame.unreadSub)}
        </button>
      </div>
    </header>
  );
}

/** Il titolare deve pensare al piano: mancano 30 giorni o meno alla fine della prova o del piano, oppure è nei giorni di tolleranza. */
export function daRinnovare(frame: Frame): boolean {
  if (!frame.owner || frame.abbonamento.pagamentoInCorso) return false;
  return Boolean(frame.abbonamento.tolleranzaFino) || entroUnMese(frame.oggi, frame.abbonamento.scadenzaScuola ?? "");
}

/** Riquadro fisso in Home per il titolare (25/12/2026): scadenza vicina, tolleranza o pagamento in attesa. */
function RiquadroPiano() {
  const t = useT();
  const frame = useFondale();
  if (!frame.owner || frame.comeCliente) return null;
  const abb = frame.abbonamento;
  const prova = frame.club.piano === "trial";
  if (abb.pagamentoInCorso) {
    return (
      <div className="mx-4 mt-3 rounded-2xl border border-line bg-surface p-4 text-sm md:mx-8">
        <p>{t("Pagamento del piano registrato: il gestore lo controlla e attiva il piano entro 2 giorni lavorativi. Intanto il diving resta aperto.")}</p>
      </div>
    );
  }
  if (!daRinnovare(frame)) return null;
  const testo = abb.tolleranzaFino
    ? t(prova ? "La prova gratuita è finita il {data}. Fino al {fino} vedete tutto e ricevete i moduli, ma non potete creare uscite nuove." : "Il piano è scaduto il {data}. Fino al {fino} vedete tutto e ricevete i moduli, ma non potete creare uscite nuove.", { data: formatDay(abb.scadenzaScuola ?? ""), fino: formatDay(abb.tolleranzaFino) })
    : t(prova ? "La prova gratuita del diving finisce il {data}. Attiva il piano per continuare senza fermarti." : "Il piano del diving scade il {data}. Rinnovalo per continuare senza fermarti.", { data: formatDay(abb.scadenzaScuola ?? "") });
  return (
    <div className="mx-4 mt-3 rounded-2xl border border-brass bg-brass/10 p-4 text-sm md:mx-8">
      <p>{testo}</p>
      <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "struttura" }} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-brass px-4 text-sm font-medium text-ink">
        {t(prova ? "Attiva il piano" : "Rinnova il piano")}
      </Link>
    </div>
  );
}

function AvvisoRinnovo() {
  const t = useT();
  const frame = useFondale();
  const [aperto, setAperto] = useState(false);
  const scadenza = frame.abbonamento.scadenzaScuola ?? "";
  const mostra = !frame.comeCliente && daRinnovare(frame) && !frame.abbonamento.tolleranzaFino;
  useEffect(() => {
    if (!mostra) return;
    const chiave = `tritone-rinnovo-${scadenza}`;
    if (sessionStorage.getItem(chiave)) return;
    sessionStorage.setItem(chiave, "1");
    setAperto(true);
  }, [mostra, scadenza]);
  // Il foglio condiviso: si chiude con Esc o toccando fuori, e chi usa un lettore di schermo lo sente come finestra.
  return (
    <FoglioBasso aperto={aperto} onChiudi={() => setAperto(false)} titolo={t("Rinnova piano")}>
      <p className="px-1 text-sm text-mist">{t(frame.club.piano === "trial" ? "La prova gratuita del diving finisce il {data}." : "Il piano annuale scade il {data}.", { data: formatDay(scadenza) })}</p>
      <div className="mt-4 flex gap-2">
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "struttura" }} className="inline-flex min-h-11 items-center rounded-full bg-brass px-4 text-sm font-medium text-ink" onClick={() => setAperto(false)}>
          {t("Rinnova piano")}
        </Link>
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setAperto(false)}>
          {t("Chiudi")}
        </button>
      </div>
    </FoglioBasso>
  );
}

function NomeIntero({ nome, pro, argento }: { nome: string; pro?: boolean; argento?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [passo, setPasso] = useState(0);
  const misure = ["text-2xl", "text-xl", "text-lg", "text-base", "text-sm"];
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const adatta = () => {
      const el = ref.current;
      const contenitore = box.current;
      if (!el || !contenitore) return;
      let scelto = misure.length - 1;
      for (let i = 0; i < misure.length; i += 1) {
        el.className = `whitespace-nowrap leading-none ${misure[i]}`;
        if (contenitore.scrollWidth <= contenitore.clientWidth + 1) {
          scelto = i;
          break;
        }
      }
      setPasso(scelto);
    };
    adatta();
    const osserva = new ResizeObserver(adatta);
    osserva.observe(node);
    return () => osserva.disconnect();
  }, [nome, pro]);
  return (
    <div ref={box} className="flex min-w-0 flex-1 items-center gap-1.5">
      <p ref={ref} className={`whitespace-nowrap leading-none ${misure[passo]}`}>{nome}</p>
      {pro ? <MascheraPro className="size-8" argento={argento} /> : null}
    </div>
  );
}

/** 25/12/2026: chi è staff di più diving cambia diving dal nome in alto. */
function AltriDiving() {
  const t = useT();
  const frame = useFondale();
  const [elenco, setElenco] = useState<StaffMio[]>([]);
  const [aperto, setAperto] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    mieiStaff()
      .then((items) => {
        if (live) setElenco(items);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [frame.club.id]);

  if (elenco.length < 2) return null;
  return (
    <div className="relative shrink-0">
      <button type="button" aria-label={t("Cambia diving")} aria-expanded={aperto} className="grid h-11 w-11 place-items-center text-mist" onClick={() => setAperto((v) => !v)}>
        <ChevronDown className="size-5" strokeWidth={1.8} />
      </button>
      {aperto ? (
        <ul className="absolute right-0 top-12 z-40 w-64 max-w-[80vw] rounded-card border border-line bg-deep p-1 shadow-xl">
          {elenco.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={busy || item.attivo}
                className={`flex min-h-11 w-full flex-col justify-center rounded-xl px-3 text-left text-sm ${item.attivo ? "text-lagoon" : ""}`}
                onClick={() => {
                  setBusy(true);
                  void attivaStaff({ data: { id: item.id } })
                    .then(() => frame.refresh())
                    .catch(() => undefined)
                    .finally(() => {
                      setBusy(false);
                      setAperto(false);
                    });
                }}
              >
                <span>{item.nome}</span>
                {item.sede ? <span className="text-xs text-mist">{item.sede}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function RigaNome({ conto, path }: { conto: number; path: string }) {
  const t = useT();
  const frame = useFondale();
  const comeCliente = (frame.owner || isStaff(frame.profile?.role) || frame.platform) && frame.comeCliente;
  const nelDiving = !comeCliente && frame.vista === "club" && Boolean(frame.club.nome) && frame.profile?.role !== "subacqueo";
  const nome = nelDiving
    ? frame.club.nome
    : [frame.profile?.nome, frame.profile?.cognome].filter(Boolean).join(" ");

  return (
    <div className="no-print flex items-center justify-between gap-3 border-b border-line/60 px-4 py-2 md:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {nelDiving ? (
          <ClubLogo id={frame.club.id} hasLogo={frame.club.hasLogo} name={frame.club.nome} className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain" />
        ) : null}
        <NomeIntero
          nome={nome}
          pro={!nelDiving && frame.abbonamento.proAperto}
          argento={frame.abbonamento.ruolo === "staff" && frame.profile?.pianoAbb !== "pro"}
        />
        {nelDiving && !frame.owner && isStaff(frame.profile?.role) ? <AltriDiving /> : null}
      </div>
      <div className="flex shrink-0 items-center">
        <Link
          to="/notifiche"
          aria-label={t("Avvisi")}
          className={`relative grid h-11 w-11 place-items-center ${path.startsWith("/notifiche") ? "text-lagoon" : "text-foam"}`}
        >
          <Bell className="size-5" strokeWidth={1.6} />
          {conto > 0 ? (
            <span className="absolute right-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-xs font-semibold text-warning">
              {conto > 9 ? "9+" : conto}
            </span>
          ) : null}
        </Link>
        <Link
          to="/profilo"
          search={{ scuola: false }}
          aria-label={t("Profilo")}
          className={`grid h-11 w-11 place-items-center ${path.startsWith("/profilo") ? "text-lagoon" : "text-foam"}`}
        >
          <CircleUserRound className="size-6" strokeWidth={1.6} />
        </Link>
      </div>
    </div>
  );
}

function NavLink({
  to,
  label,
  icon: Icon,
  exact,
  also = [],
  segno = 0,
}: {
  to: NavTo;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  exact: boolean;
  also?: string[];
  segno?: number;
}) {
  const t = useT();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const active = exact ? path === to : path.startsWith(to) || also.some((item) => path.startsWith(item));
  return (
    <Link
      to={to}
      className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-base ${active ? "bg-surface font-medium text-foam" : "text-foam"}`}
    >
      <Icon className="size-5 shrink-0" strokeWidth={1.75} />
      {t(label)}
      {segno ? <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-warning-fill px-1 text-xs font-semibold text-ink">{segno}</span> : null}
    </Link>
  );
}

function ScaricoAggiornamento() {
  if (!import.meta.env.DEV) return null;
  return (
    <a href="/tritone-aggiornamento.zip" download="tritone-aggiornamento.zip" className="mx-4 mt-3 flex min-h-12 items-center justify-center rounded-2xl bg-lagoon px-4 text-center text-sm font-medium text-ink md:mx-8">
      Scarica aggiornamento per GitHub
    </a>
  );
}

function ProfileChip({ gate }: { gate: boolean }) {
  const t = useT();
  const frame = useFondale();
  const [busy, setBusy] = useState(false);
  return (
    <div className="border-t border-line px-4 py-4">
      <Link to="/profilo" search={{ scuola: false }} className="block">
        <p className="text-sm">
          {frame.profile?.nome} {frame.profile?.cognome}
        </p>
        <p className="text-xs text-mist">{frame.profile ? t(ROLE_LABEL[frame.profile.role]) : ""}</p>
      </Link>
      {!gate ? (
        <button
          type="button"
          disabled={busy}
          className="mt-3 flex min-h-11 items-center gap-2 text-sm text-mist"
          onClick={() => {
            setBusy(true);
            clearFondaleCache();
            signOut().catch(() => setBusy(false));
          }}
        >
          <LogOut className="size-4" />
          {busy ? t("Esco…") : t("Esci")}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Dopo la prima registrazione, una schermata sola (gruppo 3, B1): chi sei e, sotto, i documenti da accettare.
 * Si entra sempre come subacqueo; staff e diving si aggiungono dopo dal Profilo.
 * Le dichiarazioni restano una per documento e non spuntate (Termini 18.1), registrate come prima.
 */
function Onboarding({ onDone }: { onDone: (next: SessionContext) => void }) {
  const t = useT();
  // si parte dal nome dell'account (di solito quello di Google): chi entra lo controlla, non lo riscrive
  const current = useCurrentUser();
  const daAccount = current && !current.isDevFallback ? nomeDaAccount(current.displayName) : { nome: "", cognome: "" };
  const [nome, setNome] = useState(daAccount.nome);
  const [cognome, setCognome] = useState(daAccount.cognome);
  // se il nome dell'account arriva un attimo dopo, riempie i due campi solo se sono ancora vuoti
  const ancoraVuoti = !nome && !cognome;
  useEffect(() => {
    if (!ancoraVuoti || !daAccount.nome) return;
    setNome(daAccount.nome);
    setCognome(daAccount.cognome);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo quando arriva il nome: se lui svuota i campi non li riempio di nuovo
  }, [daAccount.nome, daAccount.cognome]);
  const [telefono, setTelefono] = useState("");
  const [spunte, setSpunte] = useState<SpunteLegali>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pronte = tutteSpuntate("subacqueo", spunte);

  return (
    <div className="benvenuto-acqua min-h-dvh px-4 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))] text-foam">
      <div className="mx-auto max-w-md">
        <LinguaRapida className="-mt-6 flex justify-end" />
        <img src="/brand/mark-384.webp" alt="" className="mx-auto size-[72px] rounded-[20px]" />
        <h1 className="mt-4 text-center text-4xl leading-none">{t("Benvenuto")}</h1>
        <p className="mt-2 text-center text-base text-mist">{t("Chi sei?")}</p>
        <form
          className="benvenuto-scheda mt-6 space-y-4 rounded-card border border-line bg-deep p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!nome.trim() || !cognome.trim()) {
              setError("Scrivi nome e cognome.");
              return;
            }
            if (!pronte) {
              setError("Spunta ogni dichiarazione per continuare.");
              return;
            }
            setBusy(true);
            setError(null);
            createProfile({
              data: { nome, cognome, telefono, role: "subacqueo", nomeScuola: "", sede: "", codice: "" },
            })
              .then(async (creato) => {
                // Se l'accettazione non si salva, il profilo c'è già: si chiedono solo i documenti.
                try {
                  // Solo le caselle spuntate davvero: se al profilo ne servono altre, le chiede la schermata dei documenti.
                  const voci = dichiarazioniDi("subacqueo").map((voce) => voce.chiave).filter((chiave) => spunte[chiave]);
                  return await accettaLegali({ data: { accetto: true, voci } });
                } catch {
                  return creato;
                }
              })
              .then(onDone)
              .catch((reason: unknown) => {
                setError(messaggioErrore(reason, "Non riesco a salvare il profilo."));
                setBusy(false);
              });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome" value={nome} onChange={setNome} autoComplete="given-name" />
            <Field label="Cognome" value={cognome} onChange={setCognome} autoComplete="family-name" />
          </div>
          <Field label="Telefono" value={telefono} onChange={setTelefono} autoComplete="tel" type="tel" hint="Facoltativo." />
          <div className="border-t border-line pt-4">
            <p className="mb-3 text-sm font-medium">{t("Documenti da accettare")}</p>
            <DichiarazioniLegali tipo="subacqueo" spunte={spunte} onChange={setSpunte} />
          </div>
          {error ? <Errore className="text-sm">{t(error)}</Errore> : null}
          <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-lagoon px-4 font-semibold text-ink shadow-[0_0_22px_rgba(94,234,212,0.25)] disabled:opacity-60">
            {busy ? t("Salvo…") : t("Accetta ed entra")}
          </button>
          <button
            type="button"
            className="min-h-11 w-full text-sm text-mist"
            onClick={() => {
              clearFondaleCache();
              signOut().catch(() => undefined);
            }}
          >
            {t("Esci")}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  hint,
  autoComplete,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  autoComplete?: string;
  type?: string;
}) {
  const t = useT();
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-mist">{t(label)}</span>
      <input
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-line bg-deep px-3 text-foam outline-none focus-visible:border-lagoon"
      />
      {hint ? <span className="mt-1 block text-xs text-mist">{t(hint)}</span> : null}
    </label>
  );
}

