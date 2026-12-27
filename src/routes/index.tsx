import { numero } from "@/lib/format";
import { Children, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { CalendarClock, ChevronDown, ClipboardList, Fish, ImagePlus, ListChecks, MapPinned, Phone, Plus, Waves } from "lucide-react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { sezioneValida, type SezionePannello } from "@/lib/pannello";
import { DocumentiHome } from "@/components/documenti-home";
import { IMieiDiving } from "@/components/area-soci";
import { InstallApp } from "@/components/pwa";
import { annoDaRaccontare } from "@/lib/anno-da-raccontare";
import { getFotoProfilo, setFotoProfilo, type SubmissionListItem } from "@/lib/fondale.functions";
import { insieme } from "@/lib/insieme";
import { invitoSalvato } from "@/lib/invito-staff";
import { isStaff } from "@/lib/forms";
import { giornoIniziato, giornoLocale, type GiornoIniziato } from "@/lib/moduli-oggi";
import { prepareFotoProfilo } from "@/lib/prepare-file";
import { useT, messaggioErrore } from "@/lib/i18n";
import { SegnoPro } from "@/components/segno-pro";
import { ConvalideInAttesa } from "@/components/convalida-log";
import type { ViaggioDaCompilare } from "@/lib/viaggi.functions";

// Tre pezzi che il subacqueo non usa (o usa due mesi l'anno) si scaricano solo quando servono:
// il pannello del gestore, il banco del diving e l'invito «Il tuo anno sott'acqua».
const caricaGestione = () => import("@/components/gestione");
const caricaBanco = () => import("@/components/banco-scuola");
const Gestione = lazy(() => caricaGestione().then((mod) => ({ default: mod.Gestione })));
const BancoScuola = lazy(() => caricaBanco().then((mod) => ({ default: mod.BancoScuola })));
const InvitoAnno = lazy(() =>
  import("@/components/anno-sottacqua").then(
    (mod) => ({ default: mod.InvitoAnno }),
    // senza rete questo pezzo può non arrivare: l'invito non si vede, ma la home resta in piedi
    () => ({ default: (() => null) as typeof import("@/components/anno-sottacqua").InvitoAnno }),
  ),
);

// Chi l'ultima volta ha aperto la home come diving o come gestore scarica il suo pannello subito, insieme al resto.
const CASA = "tritone-casa";
if (typeof window !== "undefined") {
  try {
    const casa = localStorage.getItem(CASA);
    if (casa === "banco") void caricaBanco().catch(() => undefined);
    else if (casa === "gestione") void caricaGestione().catch(() => undefined);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { sezione?: SezionePannello; cerca?: string } => ({
    ...(sezioneValida(search.sezione) ? { sezione: sezioneValida(search.sezione) } : {}),
    ...(typeof search.cerca === "string" && search.cerca.trim() ? { cerca: search.cerca.slice(0, 80) } : {}),
  }),
  component: Home,
});

function Home() {
  return (
    <AppFrame>
      <HomeBody />
    </AppFrame>
  );
}

/** 25/12/2026: nella Home del sub solo quando ha chiesto di entrare in uno staff, o ha aperto un link d'invito. */
function RichiestaStaffInCorso() {
  const t = useT();
  const [attese, setAttese] = useState<{ clubId: number; nome: string }[]>([]);
  const [invito] = useState(() => invitoSalvato());

  useEffect(() => {
    let live = true;
    insieme
      .mieRichiesteStaff()
      .then((items) => {
        if (live) setAttese(items);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  if (!attese.length && !invito) return null;
  return (
    <div className="mt-4 space-y-2">
      {attese.map((item) => (
        <p key={item.clubId} className="rounded-card border border-brass px-4 py-3 text-sm">
          {t("Richiesta inviata a {nome}: entri nello staff appena il titolare accetta. Ti arriva un avviso.", { nome: item.nome })}
        </p>
      ))}
      {invito && !attese.length ? (
        <Link to="/profilo" search={{ scuola: false, apri: "diving" }} className="block rounded-card border border-lagoon px-4 py-3 text-sm">
          {t("Hai un invito per lo staff di un diving. Tocca qui per chiedere di entrare.")}
        </Link>
      ) : null}
    </div>
  );
}

function HomeBody() {
  const t = useT();
  const frame = useFondale();
  const profile = frame.profile;
  const [rows, setRows] = useState<SubmissionListItem[] | null>(null);
  // Ore, media e massima: di sempre. «X di 20»: solo le immersioni di quest'anno (gruppo 2, 18/12/2026).
  const [anno, setAnno] = useState<{ immersioni: number; annoImmersioni: number; minuti: number; media: number; massima: number } | null>(null);

  const cliente = Boolean(frame.comeCliente && (frame.owner || frame.platform || isStaff(profile?.role)));
  const soloSub = Boolean(profile && profile.role === "subacqueo" && !frame.owner && !frame.platform);

  useEffect(() => {
    if (!profile || ((frame.platform || isStaff(profile.role)) && !cliente)) return;
    let live = true;
    insieme
      .listSubmissions({ data: { sort: "created", personali: true } })
      .then((items) => {
        if (live) setRows(items);
      })
      .catch(() => {
        if (live) setRows([]);
      });
    insieme
      .riepilogoLogbook({ data: { anno: Number(frame.oggi.slice(0, 4)) } })
      .then((numeri) => {
        if (live) setAnno(numeri);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [profile?.userId, profile?.role, frame.platform, cliente, frame.oggi]);

  const casa = !profile ? null : !cliente && frame.platform && (frame.vista !== "club" || !frame.club.id) ? "gestione" : !cliente && frame.desk ? "banco" : "";
  useEffect(() => {
    if (casa === null) return;
    try {
      if (casa) localStorage.setItem(CASA, casa);
      else localStorage.removeItem(CASA);
    } catch {
      /* il telefono può bloccare la memoria locale */
    }
  }, [casa]);

  if (!profile) return null;
  if (casa === "gestione") {
    return (
      <Suspense fallback={null}>
        <Gestione />
      </Suspense>
    );
  }
  if (casa === "banco") {
    return (
      <Suspense fallback={null}>
        <BancoScuola />
      </Suspense>
    );
  }
  const iniziato = rows ? giornoIniziato(rows, giornoLocale(new Date().toISOString())) : null;

  return (
    <div className="mx-auto max-w-3xl">
      {/* In cima un avviso alla volta, dal più urgente: gli altri si aprono con un tocco (27/12/2026). */}
      <UnoAllaVolta>
        {iniziato ? <DaFareOggi giorno={iniziato} /> : null}
        <BannerViaggi />
        <ConvalideInAttesa />
        {soloSub && frame.wizardOk === false ? (
          <Link to="/inizia" className="mt-4 block rounded-2xl border border-brass px-4 py-3 text-sm font-medium">
            {t("Completa i tuoi documenti")}
          </Link>
        ) : null}
        {soloSub ? <RichiestaStaffInCorso /> : null}
        {annoDaRaccontare() ? (
          <Suspense fallback={null}>
            <InvitoAnno nome={[profile.nome, profile.cognome].join(" ").trim()} />
          </Suspense>
        ) : null}
        {frame.abbonamento.ruolo === "sub" && !frame.abbonamento.proAperto ? (
          <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="mt-4 block rounded-2xl border border-brass bg-brass/15 px-4 py-3 text-sm font-medium text-brass">
            {t("Passa a Pro — 14,90 €/anno")}
          </Link>
        ) : null}
        {/* Dopo la prima immersione salvata l'invito a installare, una volta sola (gruppo 3, C6). */}
        {anno && anno.immersioni > 0 ? <InstallApp alto /> : null}
      </UnoAllaVolta>

      <div className="mt-4 rounded-card border border-line bg-deep p-3">
        <div className="flex items-stretch gap-4">
          <FotoProfilo />
          <Link to="/logbook" search={{ nuova: anno && anno.immersioni === 0 ? 1 : undefined, condivisione: undefined }} className="flex min-w-0 flex-1 flex-col justify-center py-1">
            <span className="text-sm text-mist">{t("Ore in acqua in totale")}</span>
            <span className="mt-1 font-display leading-none">
              <span className="text-5xl">{anno ? oreNumero(anno.minuti) : "—"}</span>
              {anno ? <span className="ml-1 text-2xl">h</span> : null}
            </span>
            <span className="my-3 block border-t border-line/80" />
            <span className="text-sm text-mist">{t("Media")}</span>
            <span className="mt-1 font-display text-4xl leading-none">{anno?.media ? `${anno.media} m` : "—"}</span>
          </Link>
        </div>
        <Link to="/logbook" search={{ nuova: undefined, condivisione: undefined }} className="mt-3 block px-1 pb-1">
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span>{t("{n} di {totale} immersioni nel {anno}", { n: anno?.annoImmersioni ?? 0, totale: 20, anno: frame.oggi.slice(0, 4) })}</span>
            {anno?.massima ? <span className="text-brass">{t("massima {m} m", { m: anno.massima })}</span> : null}
          </span>
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-line/40">
            <span className="block h-full rounded-full bg-gradient-to-r from-tide to-lagoon" style={{ width: `${anno ? Math.min(100, Math.max(2, Math.round((anno.annoImmersioni / 20) * 100))) : 0}%` }} />
          </span>
          <span className="mt-1.5 block text-xs text-mist">{t("Traguardo consigliato: 20 immersioni l'anno. Non è un obbligo.")}</span>
        </Link>
      </div>

      {/* I due gesti di tutti i giorni, affiancati: segnare un'immersione e mandare i moduli al diving (27/12/2026). */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/logbook" search={{ nuova: 1, condivisione: undefined }} className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-lagoon px-2 py-3 text-center text-sm font-semibold leading-tight text-ink shadow-[0_0_22px_rgba(94,234,212,0.25)] transition-transform duration-100 ease-out active:scale-[0.97]">
          <Plus className="size-6" strokeWidth={2.4} />
          {t("Nuova immersione")}
        </Link>
        <Link to="/moduli" className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-lagoon/70 bg-deep px-2 py-3 text-center text-sm font-semibold leading-tight transition-transform duration-100 ease-out active:scale-[0.97]">
          <ClipboardList className="size-6 text-lagoon" strokeWidth={1.75} />
          {t("Moduli per il diving")}
        </Link>
      </div>

      <IMieiDiving />

      <div className="mt-6 grid grid-cols-2 gap-3">
        {(
          [
            { nome: "Condizioni", riga: "Mare di oggi", icona: Waves, to: "/condizioni" as const },
            { nome: "Punti", riga: "Dove immergersi", icona: MapPinned, to: "/punti" as const },
            // Sei riquadri più «Emergenze» largo in fondo (27/12/2026). MOD & CNS sta dentro Pianifica,
            // Tools in fondo a «I tuoi documenti», la ricerca dei diving in Moduli.
            { nome: "Pianifica", riga: "Piano, MOD e CNS", icona: CalendarClock, to: "/personale" as const, voce: "pianifica" as const },
            { nome: "Specie", riga: "Riconosci e cerca", icona: Fish, to: "/personale" as const, voce: "specie" as const },
            { nome: "Checklist", riga: "Prima di entrare", icona: ListChecks, to: "/personale" as const, voce: "checklist" as const },
            { nome: "Ritocca una foto", riga: "Colori, sospensione, rumore", icona: ImagePlus, to: "/ritocca" as const },
            { nome: "Emergenze", riga: "Numeri utili", icona: Phone, to: "/personale" as const, voce: "emergenze" as const },
          ]
        ).map((voce) => (
          voce.to !== "/personale" ? (
            <Link key={voce.nome} to={voce.to} className="flex items-center gap-3 rounded-2xl border border-line bg-deep px-3 py-3 transition-transform duration-100 ease-out active:scale-[0.97] active:shadow-[0_0_16px_rgba(94,234,212,0.28),inset_0_0_0_2px_#1f8f84]">
              <voce.icona className="size-7 shrink-0 text-lagoon" strokeWidth={1.5} />
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-tight">{t(voce.nome)}</span>
                <span className="mt-0.5 block text-xs text-mist">{t(voce.riga)}</span>
              </span>
            </Link>
          ) : (
          <Link key={voce.nome} to="/personale" search={{ voce: voce.voce }} className={`flex items-center gap-3 rounded-2xl bg-deep px-3 py-3 transition-transform duration-100 ease-out active:scale-[0.97] active:shadow-[0_0_16px_rgba(94,234,212,0.28),inset_0_0_0_2px_#1f8f84] ${voce.voce === "emergenze" ? "col-span-2 border-2 border-brass" : "border border-line"}`}>
            <voce.icona className="size-7 shrink-0 text-lagoon" strokeWidth={1.5} />
            <span className="min-w-0">
              <span className="block text-sm font-medium leading-tight">
                {t(voce.nome)}
                {voce.voce === "specie" ? <SegnoPro /> : null}
              </span>
              <span className="mt-0.5 block text-xs text-mist">{t(voce.riga)}</span>
            </span>
          </Link>
          )
        ))}
      </div>

      <DocumentiHome />

      {anno && anno.immersioni === 0 ? <InstallApp /> : null}
    </div>
  );
}

/**
 * In cima alla Home si vede un avviso solo: il primo che c'è, nell'ordine in cui sono scritti qui sopra.
 * Gli altri restano nella pagina, nascosti, e si aprono con «Vedi altri avvisi» (la regola è in styles.css).
 * Ogni avviso sta in una scatola sua: quella di un avviso che non ha niente da dire resta vuota e non conta.
 */
function UnoAllaVolta({ children }: { children: ReactNode }) {
  const t = useT();
  const scatola = useRef<HTMLDivElement>(null);
  const [quanti, setQuanti] = useState(0);
  const [aperti, setAperti] = useState(false);

  useEffect(() => {
    const el = scatola.current;
    if (!el) return;
    const conta = () => setQuanti(el.querySelectorAll(":scope > .avviso-home:not(:empty)").length);
    conta();
    const occhio = new MutationObserver(conta);
    occhio.observe(el, { childList: true, subtree: true });
    return () => occhio.disconnect();
  }, []);

  return (
    <>
      <div ref={scatola} className={aperti ? "avvisi-home aperti" : "avvisi-home"}>
        {Children.map(children, (avviso) => (
          <div className="avviso-home">{avviso}</div>
        ))}
      </div>
      {quanti > 1 ? (
        <button type="button" aria-expanded={aperti} onClick={() => setAperti((v) => !v)} className="mt-1 flex min-h-11 w-full items-center justify-center gap-1 text-sm text-lagoon">
          {aperti ? t("Mostra solo il primo") : quanti === 2 ? t("Vedi un altro avviso") : t("Vedi altri {n} avvisi", { n: quanti - 1 })}
          <ChevronDown className={aperti ? "size-4 rotate-180" : "size-4"} aria-hidden />
        </button>
      ) : null}
    </>
  );
}

function BannerViaggi() {
  const t = useT();
  const [viaggi, setViaggi] = useState<ViaggioDaCompilare[]>([]);

  useEffect(() => {
    let live = true;
    insieme
      .viaggiDaCompilare()
      .then((rows) => {
        if (live) setViaggi(rows);
      })
      .catch(() => {
        if (live) setViaggi([]);
      });
    return () => {
      live = false;
    };
  }, []);

  if (!viaggi.length) return null;
  return (
    <div className="mt-4 grid gap-2">
      {viaggi.map((item) => (
        <Link
          key={item.id}
          to="/attivita-soci"
          search={{ id: undefined, club: undefined, socio: false, viaggio: item.id, invio: true }}
          className="block rounded-2xl border border-brass bg-brass/15 px-4 py-3"
        >
          <span className="block text-sm font-medium text-brass">{t("Invia moduli viaggio")}</span>
          <span className="mt-1 block text-sm">{item.titolo}</span>
          {item.clubNome ? <span className="mt-1 block text-xs text-mist">{item.clubNome}</span> : null}
        </Link>
      ))}
    </div>
  );
}

function oreNumero(minuti: number): string {
  const ore = Math.round(minuti / 6) / 10;
  return Number.isInteger(ore) ? String(ore) : numero(ore, 1);
}

function FotoProfilo() {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getFotoProfilo()
      .then((foto) => {
        if (live) setSrc(foto);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setErrore(null);
    try {
      const foto = await prepareFotoProfilo(file);
      await setFotoProfilo({ data: { foto } });
      setSrc(foto);
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Foto non salvata."));
    }
  }

  return (
    <button
      type="button"
      aria-label={src ? t("Cambia la tua foto") : t("Aggiungi la tua foto")}
      onClick={() => input.current?.click()}
      className="relative aspect-square w-1/2 shrink-0 overflow-hidden rounded-2xl bg-surface text-left"
    >
      {src ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="p-3 text-sm text-mist">{t("La tua foto")}</span>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          void onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {errore ? <span className="absolute inset-x-0 bottom-0 bg-ink/80 p-2 text-xs text-danger">{errore}</span> : null}
    </button>
  );
}

/** Compare solo se oggi hai cominciato i moduli per un diving e non li hai mandati tutti. */
function DaFareOggi({ giorno }: { giorno: GiornoIniziato }) {
  const t = useT();
  return (
    <Link
      to="/moduli"
      onClick={() => {
        try {
          // Moduli si apre già su questo diving
          sessionStorage.setItem("tritone-diving-scelto", String(giorno.clubId));
        } catch {
          /* si sceglie a mano */
        }
      }}
      className="mt-4 flex items-center gap-3 rounded-2xl border border-brass/60 bg-brass/10 px-4 py-3 transition-transform duration-100 ease-out active:scale-[0.97]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brass/20 text-brass">
        <ClipboardList className="size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs uppercase tracking-widest text-brass">{t("Da fare adesso")}</span>
        <span className="mt-0.5 block text-sm font-medium leading-snug">{t("Moduli di oggi per {nome}: {n} di {totale}", { nome: giorno.clubNome, n: giorno.inviati, totale: giorno.totale })}</span>
      </span>
      <span className="shrink-0 rounded-full bg-brass px-4 py-2 text-sm font-semibold text-ink">{t("Completa")}</span>
    </Link>
  );
}
