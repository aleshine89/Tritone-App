import { useEffect, useRef, useState, type ReactNode } from "react";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { ScuolaChiusa } from "@/components/lucchetto";
import { conferma as mostraConferma, FondaleVuoto, Iniziali, Sagome, ScorriPerSegnare, Spunta, TiraGiu, vibra } from "@/components/bello";
import {
  aggiungiGruppoUscita,
  aggiungiPartecipante,
  cambiaGuidaGruppo,
  aggiornaIntestazioneUscita,
  chiudiRegistro,
  chiudiVerifica,
  creaUscita,
  eliminaGiornata,
  getUscita,
  listaFoglioBarca,
  listCandidatiUscita,
  listGuideUscita,
  listImbarcazioni,
  listUscite,
  listaLuoghi,
  aggiungiLuogo,
  togliLuogo,
  type LuogoDiving,
  riapriRegistro,
  sincronizzaAppello,
  salvaVerbale,
  leggiVerbale,
  VERBALE_CAMBIATO,
  togliGruppoUscita,
  togliPartecipante,
  type CandidatoUscita,
  type FoglioBarca,
  type GruppoUscita,
  type GuidaUscita,
  type RigaUscita,
  type UscitaGiorno,
  type VerbaleUscita,
} from "@/lib/fondale.functions";
import { ModuliPontile } from "@/components/moduli-pontile";
import { FirmaImmagine, TappetoFirmaDito } from "@/components/firma-dito";
import { formatDay, formatWhen, mesiCompiuti } from "@/lib/format";
import { scriviPdfElenco, scriviPdfFoglio } from "@/lib/foglio-pdf";
import { useLogoPdf } from "@/lib/logo-pdf";
import { TestataStampa } from "@/components/testata-stampa";
import { messaggioErrore, linguaAttuale, useT, type Traduci } from "@/lib/i18n";
import { chiedi } from "@/components/chiedi";
import { useLavoroAperto } from "@/lib/lavoro-aperto";
import { chiaveRiga, unisciAppello, type StatoAppelloTelefono } from "@/lib/appello";
import { accettaViaggio, listaViaggi, type ViaggioBreve } from "@/lib/viaggi.functions";

export const Route = createFileRoute("/uscite")({
  validateSearch: (search: Record<string, unknown>): { id: number | undefined; nuova?: 1 } => {
    const id = Number(search.id);
    // `nuova=1` (dalla home): apre subito il foglio «Nuova uscita».
    return { id: Number.isInteger(id) && id > 0 ? id : undefined, ...(String(search.nuova) === "1" ? { nuova: 1 as const } : {}) };
  },
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <RegistroGiorno />
    </AppFrame>
  );
}

const inputClass = "min-h-11 w-full rounded-xl border border-line bg-transparent px-3 text-foam outline-none focus-visible:border-lagoon";
const KIT = ["ARA monobombola", "ARA bibombola", "Rebreather", "Snorkeling", "Apnea"] as const;
const MIX = ["Aria", "Nitrox", "Trimix"] as const;
const NITROX = ["32", "36"] as const;
const TRIMIX = ["21/35", "18/45", "15/55"] as const;
const chipClass = (acceso: boolean) =>
  `min-h-11 rounded-full border px-4 text-sm ${acceso ? "border-lagoon bg-lagoon/15 text-foam" : "border-line"}`;

type FaseUscita = "prima" | "dopo" | "chiusa";
type RigaElenco = {
  id: number;
  data: string;
  localita: string;
  imbarcazione: string;
  orarioInizio: string;
  guidaNome: string;
  persone: number;
  fase: FaseUscita;
  viaggioId: number | null;
};

function RegistroGiorno() {
  const frame = useFondale();
  const search = Route.useSearch();
  if (!frame.abbonamento.scuolaAperta) return <ScuolaChiusa />;
  if (search.id) return <SchedaUscita id={search.id} />;
  return <Elenco nuova={search.nuova === 1} />;
}

/** Date in formato ISO (AAAA-MM-GG), senza fusi orari. */
function spostaGiorni(iso: string, giorni: number): string {
  const [anno, mese, giorno] = iso.split("-").map(Number);
  const data = new Date(Date.UTC(anno, mese - 1, giorno + giorni));
  return data.toISOString().slice(0, 10);
}

/** Primo e ultimo giorno del mese «2026-12». */
function giorniDelMese(mese: string): { dal: string; al: string } {
  const [anno, numero] = mese.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anno, numero, 0)).getUTCDate();
  return { dal: `${mese}-01`, al: `${mese}-${String(ultimo).padStart(2, "0")}` };
}

/** Le uscite arrivano mese per mese: unisce quelle nuove a quelle già scaricate (quelle del periodo vengono rimpiazzate). */
function unisciUscite(prima: RigaElenco[] | null, nuove: RigaElenco[], dal: string, al: string): RigaElenco[] {
  const ids = new Set(nuove.map((row) => row.id));
  const restano = (prima ?? []).filter((row) => {
    if (ids.has(row.id)) return false;
    const giorno = row.data.slice(0, 10);
    return giorno < dal || giorno > al;
  });
  return [...restano, ...nuove].sort((x, y) => (x.data < y.data ? 1 : x.data > y.data ? -1 : y.id - x.id));
}

function lunediDi(iso: string): string {
  const [anno, mese, giorno] = iso.split("-").map(Number);
  const settimana = new Date(Date.UTC(anno, mese - 1, giorno)).getUTCDay();
  return spostaGiorni(iso, settimana === 0 ? -6 : 1 - settimana);
}

/** Le barre delle tre tappe: imbarco, in acqua, chiuso. */
function Tappe({ fase }: { fase: FaseUscita }) {
  const t = useT();
  const indice = fase === "prima" ? 0 : fase === "dopo" ? 1 : 2;
  const nomi = [t("Imbarco"), t("In acqua"), t("Chiuso")];
  const stato = (i: number) => (fase === "chiusa" || i < indice ? "fatta" : i === indice ? "ora" : "dopo");
  return (
    <div aria-label={nomi[indice]}>
      <div className="grid grid-cols-3 gap-1">
        {nomi.map((nome, i) => (
          <span key={nome} className={`h-1.5 rounded-full ${stato(i) === "fatta" ? "bg-lagoon" : stato(i) === "ora" ? "bg-warning-fill" : "bg-surface"}`} />
        ))}
      </div>
      <div className="mt-1 grid grid-cols-3 gap-1 text-xs">
        {nomi.map((nome, i) => (
          <span key={nome} className={stato(i) === "fatta" ? "text-lagoon" : stato(i) === "ora" ? "font-medium text-warning" : "text-mist"}>
            {nome}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Foglio che sale dal basso, con il velo scuro. */
/** Un campo con il suo nome scritto sopra: resta a schermo anche mentre scrivi (il segnaposto spariva alla prima lettera). */
function CampoNome({ nome, className, children }: { nome: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs text-mist">{nome}</span>
      {children}
    </label>
  );
}

function Foglio({ children, onChiudi }: { children: ReactNode; onChiudi: () => void }) {
  // Come il foglio condiviso (27/12/2026): si chiude con Esc e chi usa il lettore di schermo sa che è una finestra.
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;
  useEffect(() => {
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape") chiudi.current();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-ink/80"
      onClick={(event) => {
        if (event.target === event.currentTarget) onChiudi();
      }}
    >
      <div role="dialog" aria-modal="true" className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-line bg-deep px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-surface" />
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  );
}

function Elenco({ nuova = false }: { nuova?: boolean }) {
  const frame = useFondale();
  const logoPdf = useLogoPdf(frame.club?.hasLogo ? frame.club.id : null);
  const t = useT();
  const riva = !frame.club.mezzoNautico;
  const [rows, setRows] = useState<RigaElenco[] | null>(null);
  const [arrivi, setArrivi] = useState<ViaggioBreve[]>([]);
  const [guide, setGuide] = useState<GuidaUscita[] | null>(null);
  const [barche, setBarche] = useState<{ id: number; nome: string }[] | null>(null);
  const [giorno, setGiorno] = useState(frame.oggi);
  const [data, setData] = useState(frame.oggi);
  const [localita, setLocalita] = useState("");
  const [punto, setPunto] = useState("");
  const [luoghi, setLuoghi] = useState<LuogoDiving[]>([]);
  const [ora, setOra] = useState("");
  const [barca, setBarca] = useState(riva ? "riva" : "");
  const [scelte, setScelte] = useState<string[]>([]);
  const [passaggio, setPassaggio] = useState(false);
  const [responsabile, setResponsabile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [aperta, setAperta] = useState(nuova);
  // foglio «Nuova uscita» aperto: l'aggiornamento dell'app aspetta
  useLavoroAperto("uscita-nuova", aperta);
  const [calendario, setCalendario] = useState(false);
  const [vistaMese, setVistaMese] = useState(false);
  const [mese, setMese] = useState(frame.oggi.slice(0, 7));
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  // Mesi già scaricati: niente più limite delle ultime 40 uscite.
  const mesiCaricati = useRef(new Set<string>());

  function caricaMese(meseDaCaricare: string) {
    const periodo = giorniDelMese(meseDaCaricare);
    mesiCaricati.current.add(meseDaCaricare);
    return listUscite({ data: periodo }).then((items) => setRows((current) => unisciUscite(current, items, periodo.dal, periodo.al)));
  }

  function ricaricaUscite() {
    const mesi = [...mesiCaricati.current];
    return Promise.all(mesi.map((item) => caricaMese(item)));
  }

  const mesiVisti = [...new Set([giorno.slice(0, 7), lunediDi(giorno).slice(0, 7), spostaGiorni(lunediDi(giorno), 6).slice(0, 7), mese])].sort();
  const chiaveMesi = mesiVisti.join(",");
  useEffect(() => {
    for (const item of mesiVisti) {
      if (mesiCaricati.current.has(item)) continue;
      void caricaMese(item).catch(() => {
        mesiCaricati.current.delete(item);
        setRows((current) => current ?? []);
      });
    }
  }, [chiaveMesi]);

  useEffect(() => {
    let live = true;
    listaViaggi()
      .then((items) => {
        if (live) setArrivi(items.filter((item) => item.mio === "ospito" && item.stato === "inviato"));
      })
      .catch(() => {
        if (live) setArrivi([]);
      });
    listaLuoghi()
      .then((items) => {
        if (live) setLuoghi(items);
      })
      .catch(() => undefined);
    // Le guide servono anche ai club senza barca (uscite da riva con la guida).
    listGuideUscita()
      .then((items) => {
        if (live) setGuide(items);
      })
      .catch(() => {
        if (live) setGuide([]);
      });
    if (riva) return () => {
      live = false;
    };
    listImbarcazioni()
      .then((items) => {
        if (live) setBarche(items);
      })
      .catch(() => {
        if (live) setBarche([]);
      });
    return () => {
      live = false;
    };
  }, [riva]);

  function toggleGuida(userId: string) {
    setScelte((current) => (current.includes(userId) ? current.filter((item) => item !== userId) : [...current, userId]));
  }

  function intervallo(): { da: string; a: string } | null {
    if (!dal) return null;
    if (!al || al === dal) return { da: dal, a: dal };
    return dal < al ? { da: dal, a: al } : { da: al, a: dal };
  }

  function scegliGiorno(iso: string) {
    if (!dal || al) {
      setDal(iso);
      setAl("");
      return;
    }
    if (iso === dal) {
      setDal("");
      setAl("");
      return;
    }
    if (iso < dal) {
      setAl(dal);
      setDal(iso);
    } else setAl(iso);
  }

  async function stampaElenco() {
    const scelto = intervallo();
    const da = scelto?.da ?? giorno;
    const a = scelto?.a ?? giorno;
    // Tutte le uscite del periodo, prese dal server: il PDF non dipende da quelle già scaricate.
    let delPeriodo: RigaElenco[];
    try {
      delPeriodo = await listUscite({ data: { dal: da, al: a } });
    } catch (reason) {
      setError(messaggioErrore(reason, "Lista non scaricata."));
      return;
    }
    const voci = delPeriodo
      .filter((row) => {
        const quando = row.data.slice(0, 10);
        return quando >= da && quando <= a;
      })
      .sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : x.id - y.id));
    const bytes = scriviPdfElenco({
      titolo: t("Registro"),
      periodo: da === a ? formatDay(da) : `${formatDay(da)} – ${formatDay(a)}`,
      colonne: [t("Data"), t("Barca"), t("Località"), t("Persone")],
      vuoto: t("Nessuna uscita in questa data."),
      logo: logoPdf,
      righe: voci.map((row) => ({
        data: formatDay(row.data),
        barca: row.imbarcazione || t("Da riva"),
        localita: row.localita || t("Senza località"),
        persone: String(row.persone),
      })),
    });
    const binario = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(binario).set(bytes);
    const file = new File([binario], `registro-${da}${a === da ? "" : `-${a}`}.pdf`, { type: "application/pdf" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  function apriNuova() {
    setData(giorno);
    setLocalita("");
    setPunto("");
    setOra("");
    setBarca(riva ? "riva" : "");
    setScelte([]);
    setPassaggio(false);
    setError(null);
    setAperta(true);
  }

  const tutte = rows ?? [];
  const lunedi = lunediDi(giorno);
  const settimana = Array.from({ length: 7 }, (_, i) => spostaGiorni(lunedi, i));
  const conUscite = new Set(tutte.filter((row) => !row.viaggioId).map((row) => row.data.slice(0, 10)));
  const conViaggi = new Set(tutte.filter((row) => row.viaggioId).map((row) => row.data.slice(0, 10)));
  const delGiorno = tutte.filter((row) => row.data.slice(0, 10) === giorno);
  const daChiudere = tutte.filter((row) => row.fase !== "chiusa" && row.data.slice(0, 10) !== giorno);
  // I posti fissi li salva lo staff col «+»: nessun suggerimento preso dalle uscite passate.
  async function salvaLuogo(tipo: "partenza" | "punto", nome: string) {
    try {
      setLuoghi(await aggiungiLuogo({ data: { tipo, nome } }));
      setError(null);
    } catch (reason) {
      setError(messaggioErrore(reason, "Posto non salvato."));
    }
  }
  async function togliPosto(id: number) {
    try {
      setLuoghi(await togliLuogo({ data: { id } }));
    } catch (reason) {
      setError(messaggioErrore(reason, "Posto non tolto."));
    }
  }
  const orari = [...new Set(tutte.map((row) => row.orarioInizio).filter((value) => /^\d{2}:\d{2}$/.test(value)))].slice(0, 4);
  const periodo = intervallo();
  const lingua = linguaAttuale() === "en" ? "en-GB" : "it-IT";
  const nomeGiorno = (iso: string, stile: "short" | "long") =>
    new Intl.DateTimeFormat(lingua, { weekday: stile, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
  const meseSettimana = new Intl.DateTimeFormat(lingua, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${giorno}T12:00:00Z`));
  const guideOk = (guide ?? []).filter((item) => item.puoUscire);
  // senza guide scelte, serve il nome del responsabile (legge 70, art. 12 c.3)
  const serveResponsabile = scelte.length === 0 && (riva || passaggio);
  const pronta = Boolean(data && localita.trim() && /^\d{2}:\d{2}$/.test(ora) && (riva || (barca && (scelte.length || passaggio))) && (!serveResponsabile || responsabile.trim().length >= 3));
  // cosa manca per aprire l'uscita: si legge sotto il bottone spento
  const mancaPerAprire = [
    !data ? t("la data") : "",
    !localita.trim() ? t("la località") : "",
    !/^\d{2}:\d{2}$/.test(ora) ? t("l'ora") : "",
    !riva && !barca ? t("la barca") : "",
    !riva && barca && !(scelte.length || passaggio) ? t("la guida") : "",
    serveResponsabile && responsabile.trim().length < 3 ? t("il nome del responsabile") : "",
  ].filter(Boolean);

  function cardUscita(row: RigaElenco, conData: boolean) {
    const aperta = row.fase !== "chiusa";
    return (
      <li key={row.id}>
        <Link to="/uscite" search={{ id: row.id }} className={`block space-y-3 rounded-card border bg-deep p-4 ${aperta ? "border-warning" : "border-line"}`}>
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl leading-tight">{riva ? row.localita || t("Senza località") : row.imbarcazione || t("Da riva")}</span>
            {row.orarioInizio ? <span className="font-medium tabular-nums text-lagoon">{row.orarioInizio}</span> : null}
          </span>
          <span className="block text-sm text-mist">
            {conData ? `${formatDay(row.data)} · ` : ""}
            {!riva ? `${row.localita || t("Senza località")} · ` : ""}
            {row.persone === 1 ? t("{n} persona", { n: row.persone }) : t("{n} persone", { n: row.persone })}
            {row.guidaNome && row.guidaNome !== "Solo passaggio" ? ` · ${row.guidaNome}` : ""}
          </span>
          <Tappe fase={row.fase} />
          {row.fase === "chiusa" && mesiCompiuti(row.data, frame.oggi) ? <span className="block text-xs text-warning">{t("Sei mesi compiuti")}</span> : null}
        </Link>
      </li>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-28">
      <TiraGiu
        onAggiorna={() => Promise.all([ricaricaUscite(), listaViaggi().then((items) => setArrivi(items.filter((item) => item.mio === "ospito" && item.stato === "inviato")))])}
        testi={{ tira: t("Tira giù per aggiornare"), lascia: t("Lascia per aggiornare"), aggiorno: t("Aggiorno…") }}
      />
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{riva ? t("Registro attività") : t("Registro")}</h1>
      <p className="mt-2 text-sm text-mist">{riva ? t("Uscite da riva: data, località, guide e persone.") : t("Tocca un giorno per vedere le sue uscite. Ogni barca ha la sua.")}</p>

      {arrivi.map((viaggio) => (
        <div key={viaggio.id} className="mt-4 rounded-2xl border border-line bg-deep px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-lagoon">{t("Viaggio in arrivo")}</p>
          <p className="mt-1 text-sm font-medium">{viaggio.titolo}</p>
          <p className="mt-1 text-sm text-mist">{viaggio.club} · {formatDay(viaggio.dal)} – {formatDay(viaggio.al)}</p>
          <p className="mt-2 text-sm">{t("Non è ancora un'uscita. Accetta per crearla.")}</p>
          <button
            type="button"
            disabled={busy}
            className="mt-3 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60"
            onClick={() => {
              setBusy(true);
              setError(null);
              void accettaViaggio({ data: { id: viaggio.id } })
                .then(() => ricaricaUscite())
                .then(() => {
                  setArrivi((current) => current.filter((item) => item.id !== viaggio.id));
                })
                .catch((reason: unknown) => setError(messaggioErrore(reason, "Non riesco ad accettare.")))
                .finally(() => setBusy(false));
            }}
          >
            {t("Accetta e crea le uscite")}
          </button>
        </div>
      ))}

      <div className="mt-4 flex items-center justify-between gap-2">
        <button type="button" className="min-h-11 min-w-11 text-lg text-lagoon" aria-label={t("Settimana precedente")} onClick={() => setGiorno(spostaGiorni(lunedi, -7))}>‹</button>
        <p className="text-sm capitalize text-mist">{meseSettimana}</p>
        <button type="button" className="min-h-11 min-w-11 text-lg text-lagoon" aria-label={t("Settimana successiva")} onClick={() => setGiorno(spostaGiorni(lunedi, 7))}>›</button>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {settimana.map((iso) => {
          const scelto = iso === giorno;
          const punto = conViaggi.has(iso) ? "bg-warning-fill" : conUscite.has(iso) ? (scelto ? "bg-ink" : "bg-lagoon") : "bg-transparent";
          return (
            <button
              key={iso}
              type="button"
              aria-pressed={scelto}
              onClick={() => setGiorno(iso)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border ${scelto ? "border-lagoon bg-lagoon text-ink" : "border-line"} ${iso === frame.oggi && !scelto ? "text-lagoon" : ""}`}
            >
              <span className={`text-xs uppercase tracking-wide ${scelto ? "text-ink" : "text-mist"}`}>{nomeGiorno(iso, "short").replace(".", "")}</span>
              <span className="text-lg tabular-nums">{Number(iso.slice(8))}</span>
              {/* il viaggio ha anche una forma diversa (un rombo), non solo un altro colore */}
              <span aria-hidden className={`size-1.5 ${conViaggi.has(iso) ? "rotate-45" : "rounded-full"} ${punto}`} />
              {conViaggi.has(iso) || conUscite.has(iso) ? <span className="sr-only">{conViaggi.has(iso) ? t("viaggio") : t("uscita")}</span> : null}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-3 text-xs text-mist">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-lagoon" />
            {t("uscita")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rotate-45 bg-warning-fill" />
            {t("viaggio")}
          </span>
        </p>
        <div className="flex gap-2">
          {giorno !== frame.oggi ? (
            <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setGiorno(frame.oggi)}>
              {t("Oggi")}
            </button>
          ) : null}
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" aria-expanded={vistaMese} onClick={() => { setVistaMese((aperto) => !aperto); setCalendario(false); }}>
            {t("Mese")}
          </button>
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" aria-expanded={calendario} onClick={() => { setCalendario((aperto) => !aperto); setVistaMese(false); }}>
            {t("Scarica lista")}
          </button>
        </div>
      </div>
      {vistaMese ? (
        <div className="mt-2">
          <p className="mb-1 text-xs text-mist">{t("I giorni con il pallino hanno uscite. Tocca un giorno per aprirlo.")}</p>
          <MiniCalendario
            mese={mese}
            oggi={frame.oggi}
            dal=""
            al=""
            segnati={tutte.map((row) => row.data.slice(0, 10))}
            onMese={setMese}
            onGiorno={(scelto) => {
              setGiorno(scelto);
              setVistaMese(false);
            }}
            onPulisci={() => undefined}
            soloGiorno
          />
        </div>
      ) : null}
      {calendario ? (
        <div className="mt-2">
          <MiniCalendario
            mese={mese}
            oggi={frame.oggi}
            dal={periodo?.da ?? ""}
            al={periodo?.a ?? ""}
            segnati={tutte.map((row) => row.data.slice(0, 10))}
            onMese={setMese}
            onGiorno={scegliGiorno}
            onPulisci={() => {
              setDal("");
              setAl("");
            }}
          />
          <button type="button" className="mt-2 min-h-11 w-full rounded-full bg-lagoon px-4 text-sm font-medium" onClick={() => void stampaElenco()}>
            {periodo
              ? t("Scarica la lista · {periodo}", { periodo: periodo.da === periodo.a ? formatDay(periodo.da) : `${formatDay(periodo.da)} – ${formatDay(periodo.a)}` })
              : t("Scarica la lista · {periodo}", { periodo: formatDay(giorno) })}
          </button>
        </div>
      ) : null}

      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-lagoon">
        {nomeGiorno(giorno, "long")} {formatDay(giorno)}
      </p>
      {rows === null ? <Sagome className="mt-3" righe={2} /> : null}
      {rows && delGiorno.length === 0 ? <FondaleVuoto className="mt-3" titolo={t("Nessuna uscita in questa data.")} /> : null}
      <ul className="entra mt-3 space-y-3">{delGiorno.map((row) => cardUscita(row, false))}</ul>

      {daChiudere.length ? (
        <>
          <p className="mt-6 text-xs font-medium uppercase tracking-widest text-warning">{t("Da chiudere, altri giorni")}</p>
          <ul className="mt-3 space-y-3">{daChiudere.map((row) => cardUscita(row, true))}</ul>
        </>
      ) : null}

      {error && !aperta ? <Errore className="mt-3 text-sm">{error}</Errore> : null}
      <Link to="/moduli" className="mt-6 inline-flex min-h-11 items-center text-sm text-lagoon">
        {t("Moduli ricevuti")}
      </Link>

      <div className="no-print fixed inset-x-0 z-20 border-t border-line bg-deep px-4 py-3 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] md:bottom-0">
        <div className="mx-auto max-w-3xl">
          <button type="button" className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium" onClick={apriNuova}>
            {t("+ Nuova uscita")}
          </button>
        </div>
      </div>

      {aperta ? (
        <Foglio onChiudi={() => setAperta(false)}>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!pronta) return;
              setBusy(true);
              setError(null);
              void creaUscita({
                data: {
                  data,
                  localita: localita.trim(),
                  punto: punto.trim(),
                  orarioInizio: ora,
                  daRiva: riva || barca === "riva",
                  imbarcazioneId: riva || barca === "riva" ? 0 : Number(barca),
                  guideIds: scelte,
                  // Da riva senza guide scelte: un gruppo «senza guida», come prima.
                  passaggio: riva ? passaggio || scelte.length === 0 : passaggio,
                  responsabile: scelte.length === 0 ? responsabile.trim() : "",
                },
              })
                .then((created) => {
                  window.location.assign(`/uscite?id=${created.id}`);
                })
                .catch((reason: unknown) => {
                  setError(messaggioErrore(reason, "Non riesco ad aprire l'uscita."));
                  setBusy(false);
                });
            }}
          >
            <div>
              <label className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-lagoon">
                <input type="date" required value={data} onChange={(event) => setData(event.target.value)} className="min-h-11 rounded-xl border border-line bg-transparent px-2 text-sm normal-case tracking-normal text-foam" aria-label={t("Data")} />
              </label>
              <h2 className="mt-2 font-display text-2xl">{t("Nuova uscita")}</h2>
            </div>
            {riva ? null : (
              <div>
                <p className="mb-2 text-xs text-mist">{t("Barca")}</p>
                <div className="flex flex-wrap gap-2">
                  {(barche ?? []).map((item) => (
                    <button key={item.id} type="button" className={chipClass(barca === String(item.id))} aria-pressed={barca === String(item.id)} onClick={() => setBarca(String(item.id))}>
                      {item.nome}
                    </button>
                  ))}
                  <button type="button" className={chipClass(barca === "riva")} aria-pressed={barca === "riva"} onClick={() => setBarca("riva")}>
                    {t("Da riva")}
                  </button>
                </div>
                {barche && barche.length === 0 ? <p className="mt-2 text-xs text-mist">{t("Le barche le aggiunge il titolare, in «Dati del diving». «Da riva» è per l'uscita senza barca.")}</p> : null}
              </div>
            )}
            <CampoPosti
              id="nuova-localita"
              etichetta={t("Località o porto di partenza")}
              esempio={t("es. Porto di Ancona")}
              richiesto
              valore={localita}
              onValore={setLocalita}
              posti={luoghi.filter((item) => item.tipo === "partenza")}
              onAggiungi={(nome) => salvaLuogo("partenza", nome)}
              onTogli={togliPosto}
            />
            <CampoPosti
              id="nuova-punto"
              etichetta={t("Punto di immersione")}
              esempio={t("es. Secca del Trave")}
              valore={punto}
              onValore={setPunto}
              posti={luoghi.filter((item) => item.tipo === "punto")}
              onAggiungi={(nome) => salvaLuogo("punto", nome)}
              onTogli={togliPosto}
            />
            <div>
              <p className="mb-2 text-xs text-mist">{t("Orario di inizio immersione")}</p>
              <div className="flex flex-wrap items-center gap-2">
                {orari.map((voce) => (
                  <button key={voce} type="button" className={chipClass(ora === voce)} aria-pressed={ora === voce} onClick={() => setOra(voce)}>
                    {voce}
                  </button>
                ))}
                <input type="time" required value={ora} onChange={(event) => setOra(event.target.value)} className="min-h-11 rounded-full border border-line bg-transparent px-3 text-foam" aria-label={t("Orario di inizio immersione")} />
              </div>
            </div>
            {barca === "" ? null : (
              <div>
                <p className="mb-2 text-xs text-mist">{riva || barca === "riva" ? t("Guide") : t("Guide sulla barca")}</p>
                <div className="flex flex-wrap gap-2">
                  {guideOk.map((item) => (
                    <button key={item.userId} type="button" className={chipClass(scelte.includes(item.userId))} aria-pressed={scelte.includes(item.userId)} onClick={() => toggleGuida(item.userId)}>
                      {item.cognome} {item.nome}
                    </button>
                  ))}
                  {guide?.filter((item) => !item.puoUscire).map((item) => (
                    <span key={item.userId} className="inline-flex min-h-11 flex-col justify-center rounded-2xl border border-danger/50 px-4 py-1.5 text-sm opacity-80">
                      <span className="line-through decoration-danger/60">{item.cognome} {item.nome}</span>
                      <span className="text-xs text-danger">{item.motivo.split(". ").map((piece) => t(piece)).join(". ")}</span>
                    </span>
                  ))}
                  <button type="button" className={chipClass(passaggio)} aria-pressed={passaggio} onClick={() => setPassaggio((value) => !value)}>
                    {riva || barca === "riva" ? t("Senza guida") : t("Supporto Logistico, senza guida in acqua")}
                  </button>
                </div>
                {riva ? <p className="mt-2 text-xs text-mist">{t("Se non scegli nessuna guida, l'uscita si apre senza guida.")}</p> : null}
                {scelte.length === 0 && (riva || passaggio) ? (
                  <label className="mt-3 block">
                    <span className="mb-1 block text-xs text-mist">{t("Responsabile dell'uscita (nome e cognome)")}</span>
                    <input
                      required
                      value={responsabile}
                      onChange={(event) => setResponsabile(event.target.value)}
                      maxLength={120}
                      placeholder={t("es. Rossi Marco")}
                      className="min-h-11 w-full rounded-xl border border-line bg-deep px-3 text-foam outline-none focus-visible:border-lagoon"
                    />
                    <span className="mt-1 block text-xs text-mist">{t("Senza guida in acqua, la legge 70 (art. 12) chiede comunque nel registro il nome di chi è responsabile.")}</span>
                  </label>
                ) : null}
                {guideOk.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessuna guida in regola, per ora.")}</p> : null}
              </div>
            )}
            {error ? <Errore className="text-sm">{error}</Errore> : null}
            {/* sopra il bottone spento: si legge insieme al bottone, senza scorrere fino in fondo */}
            {!busy && mancaPerAprire.length ? <p className="text-center text-xs text-mist">{t("Manca: {cosa}.", { cosa: mancaPerAprire.join(", ") })}</p> : null}
            <button type="submit" disabled={busy || !pronta} className="min-h-12 w-full rounded-full bg-lagoon px-5 font-medium disabled:opacity-50">
              {busy ? t("Apro…") : t("Apri l'uscita")}
            </button>
            <button type="button" className="min-h-11 w-full text-sm text-mist" onClick={() => setAperta(false)}>
              {t("Annulla")}
            </button>
          </form>
        </Foglio>
      ) : null}
    </div>
  );
}

function MiniCalendario({
  mese,
  oggi,
  dal,
  al,
  segnati,
  onMese,
  onGiorno,
  onPulisci,
  soloGiorno = false,
}: {
  soloGiorno?: boolean;
  mese: string;
  oggi: string;
  dal: string;
  al: string;
  segnati: string[];
  onMese: (mese: string) => void;
  onGiorno: (giorno: string) => void;
  onPulisci: () => void;
}) {
  const t = useT();
  const [anno, numero] = mese.split("-").map(Number);
  const titolo = new Intl.DateTimeFormat(linguaAttuale() === "en" ? "en-GB" : "it-IT", { month: "long", year: "numeric" }).format(new Date(anno, numero - 1, 1));
  const inizio = new Date(anno, numero - 1, 1);
  const vuoti = (inizio.getDay() + 6) % 7;
  const giorni = new Date(anno, numero, 0).getDate();
  const celle: (string | null)[] = Array.from({ length: vuoti }, () => null);
  for (let giorno = 1; giorno <= giorni; giorno += 1) celle.push(`${mese}-${String(giorno).padStart(2, "0")}`);
  const presenti = new Set(segnati);
  const nomi = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
  function sposta(delta: number) {
    const data = new Date(anno, numero - 1 + delta, 1);
    onMese(`${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`);
  }
  return (
    <div className="mt-3 rounded-2xl border border-line bg-deep p-3">
      <div className="flex items-center justify-between">
        <button type="button" className="min-h-11 min-w-11 text-lg text-lagoon" aria-label={t("Mese precedente")} onClick={() => sposta(-1)}>‹</button>
        <p className="text-sm capitalize">{titolo}</p>
        <button type="button" className="min-h-11 min-w-11 text-lg text-lagoon" aria-label={t("Mese successivo")} onClick={() => sposta(1)}>›</button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-mist">
        {nomi.map((nome) => <span key={nome}>{t(nome)}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {celle.map((data, index) => {
          if (!data) return <span key={`vuoto-${index}`} />;
          const dentro = Boolean(dal) && data >= dal && data <= (al || dal);
          return (
            <button
              key={data}
              type="button"
              onClick={() => onGiorno(data)}
              className={`min-h-11 rounded-lg border text-sm ${dentro ? "border-lagoon bg-lagoon/15" : "border-line"} ${data === oggi ? "text-lagoon" : ""}`}
            >
              {Number(data.slice(8))}
              {presenti.has(data) ? <span className="mt-0.5 block text-xs leading-none text-lagoon">•</span> : null}
            </button>
          );
        })}
      </div>
      {soloGiorno ? null : <p className="mt-2 text-xs text-mist">{t("Tocca un giorno. Un secondo tocco sceglie il periodo.")}</p>}
      {dal ? (
        <button type="button" className="inline-flex min-h-11 items-center text-sm text-lagoon" onClick={onPulisci}>{t("Tutte le date")}</button>
      ) : null}
    </div>
  );
}

function testoMetriScheda(metri: number | null | undefined, t: Traduci): string {
  if (metri == null || !(metri > 0)) return t("profondità non indicata");
  const valore = Number.isInteger(metri) ? String(metri) : metri.toFixed(1).replace(".", ",");
  return `${valore} m`;
}

function testoBrevetto(item: CandidatoUscita, t: Traduci): string {
  const nome = item.nomeBrevetto.trim() || [item.livello, item.didattica].filter(Boolean).join(" ") || t("Brevetto");
  const specifica = item.didatticaSpecifica.trim();
  const titolo = specifica && specifica.toLowerCase() !== nome.toLowerCase() ? `${specifica}, ${nome}` : nome;
  if (item.profondita == null || !(item.profondita > 0)) return t("{brevetto}, profondità non indicata", { brevetto: titolo });
  const metri = Number.isInteger(item.profondita) ? String(item.profondita) : item.profondita.toFixed(1).replace(".", ",");
  return t("{brevetto}, {metri} m", { brevetto: titolo, metri });
}

function rigaBrevetto(row: { allievo: boolean; didattica: string; livello: string; numeroBrevetto: string }, t: Traduci) {
  if (row.allievo) return row.livello ? t("Allievo · {livello}", { livello: row.livello }) : t("Allievo, senza brevetto");
  return [row.didattica, row.livello, row.numeroBrevetto].filter(Boolean).join(" ");
}

/**
 * Casella con i posti fissi del diving: il «+» in fondo salva quello scritto,
 * i posti salvati sono tasti da toccare, la «×» li toglie.
 */
function CampoPosti({
  id,
  etichetta,
  esempio,
  richiesto = false,
  valore,
  onValore,
  posti,
  onAggiungi,
  onTogli,
}: {
  id: string;
  etichetta: string;
  esempio: string;
  richiesto?: boolean;
  valore: string;
  onValore: (value: string) => void;
  posti: LuogoDiving[];
  onAggiungi: (nome: string) => Promise<void>;
  onTogli: (id: number) => Promise<void>;
}) {
  const t = useT();
  const [salvo, setSalvo] = useState(false);
  const scritto = valore.trim();
  const giaSalvato = posti.some((item) => item.nome.toLowerCase() === scritto.toLowerCase());
  const puoSalvare = scritto.length >= 2 && !giaSalvato && !salvo;
  return (
    <div>
      <label className="block text-xs text-mist" htmlFor={id}>{etichetta}</label>
      <div className="relative mt-1">
        <input id={id} required={richiesto} value={valore} placeholder={esempio} onChange={(event) => onValore(event.target.value)} className={`${inputClass} mt-0 pr-14`} />
        <button
          type="button"
          disabled={!puoSalvare}
          aria-label={t("Salva «{nome}» tra i posti fissi", { nome: scritto })}
          title={t("Salva tra i posti fissi")}
          className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-lagoon text-xl font-semibold leading-none text-ink disabled:bg-surface disabled:text-mist"
          onClick={() => {
            setSalvo(true);
            void onAggiungi(scritto).finally(() => setSalvo(false));
          }}
        >
          +
        </button>
      </div>
      {posti.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {posti.map((item) => (
            <span key={item.id} className={`inline-flex min-h-11 items-center rounded-full border pl-4 pr-1 text-sm ${valore === item.nome ? "border-lagoon bg-lagoon/15" : "border-line"}`}>
              <button type="button" className="min-h-11 pr-1 text-left" aria-pressed={valore === item.nome} onClick={() => onValore(item.nome)}>
                {item.nome}
              </button>
              <button type="button" aria-label={t("Togli «{nome}» dai posti fissi", { nome: item.nome })} className="grid size-11 place-items-center rounded-full text-base text-mist" onClick={() => void onTogli(item.id)}>
                ×
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-mist">{t("Scrivi il nome e tocca «+» per salvarlo: le prossime volte basta toccarlo.")}</p>
      )}
    </div>
  );
}

/** Riga con la spunta: si tocca per scegliere più persone, poi un solo tasto le aggiunge. */
function RigaSpunta({ spuntato, disabled, onClick, nome, children }: { spuntato: boolean; disabled: boolean; onClick: () => void; nome: string; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={spuntato}
      onClick={onClick}
      className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors disabled:opacity-60 ${spuntato ? "border-lagoon bg-lagoon/15" : "border-line bg-deep"}`}
    >
      <span className={`grid size-7 shrink-0 place-items-center rounded-lg border-2 text-sm font-bold ${spuntato ? "border-lagoon bg-lagoon text-ink" : "border-mist/60"}`} aria-hidden>
        {spuntato ? "✓" : ""}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-tight">{nome}</span>
        {children}
      </span>
    </button>
  );
}

function RigaSubScelta({
  selezionato,
  disabled,
  onClick,
  nome,
  azione,
  children,
}: {
  selezionato: boolean;
  disabled: boolean;
  onClick: () => void;
  nome: string;
  azione: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left disabled:opacity-60 ${selezionato ? "border-lagoon bg-lagoon/15" : "border-line bg-deep active:border-lagoon active:bg-lagoon/15"}`}
    >
      <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${selezionato ? "border-lagoon bg-lagoon" : "border-lagoon"}`} aria-hidden>
        {selezionato ? <span className="size-2.5 rounded-full bg-deep" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-tight">{nome}</span>
        {children}
      </span>
      <span className="shrink-0 text-xs text-lagoon">{azione}</span>
    </button>
  );
}

type Rientro = Pick<RigaUscita, "orarioFine" | "profondita" | "autorespiratore" | "miscela" | "percentualeO2">;
type Comune = { orarioFine: string; profondita: string; autorespiratore: string; gas: string; o2: string; he: string };
type Coda = { righe?: ({ id: number; nonImmerso?: boolean } & Rientro)[]; verbale?: VerbaleUscita & { base?: string } };
type Memoria = {
  comune?: Comune;
  diversi?: number[];
  rientri?: Record<number, Rientro>;
  appello?: Record<number, string>;
  nonImmersi?: number[];
  /** ora (ms) dell'ultimo tocco per persona ("r12") e per «uguale per tutti» ("comune") */
  tempi?: Record<string, number>;
  /** tocchi non ancora arrivati al server */
  daInviare?: string[];
  coda?: Coda;
};

type StatoAppelloLocale = StatoAppelloTelefono<Rientro, Comune>;

/** Chi ha fatto diverso tiene i suoi valori; quelli lasciati vuoti li prende da «uguale per tutti». */
function rientroCalcolato(stato: Pick<StatoAppelloLocale, "comune" | "diversi" | "rientri">, rigaId: number): Rientro {
  const base = rientroDaComune(stato.comune);
  const proprio = stato.diversi.includes(rigaId) ? stato.rientri[rigaId] : undefined;
  if (!proprio) return base;
  return {
    orarioFine: proprio.orarioFine || base.orarioFine,
    profondita: proprio.profondita || base.profondita,
    autorespiratore: proprio.autorespiratore || base.autorespiratore,
    miscela: proprio.miscela || base.miscela,
    percentualeO2: proprio.miscela ? proprio.percentualeO2 : base.percentualeO2,
  };
}

function righeDaStato(righe: RigaUscita[], stato: StatoAppelloLocale): ({ id: number; nonImmerso: boolean } & Rientro)[] {
  return righe.map((row) => ({ id: row.id, nonImmerso: stato.nonImmersi.includes(row.id), ...rientroCalcolato(stato, row.id) }));
}

function rientroIncompleto(r: Rientro): boolean {
  const gas = leggiGas(r.miscela, r.percentualeO2);
  return !/^\d{2}:\d{2}$/.test(r.orarioFine) || !r.profondita || !r.autorespiratore || !gasCompleto(gas.gas, gas.o2, gas.he);
}


const COMUNE_VUOTO: Comune = { orarioFine: "", profondita: "", autorespiratore: "ARA monobombola", gas: "Aria", o2: "", he: "" };

function oraAdesso(): string {
  const adesso = new Date();
  return `${String(adesso.getHours()).padStart(2, "0")}:${String(adesso.getMinutes()).padStart(2, "0")}`;
}

/** «Trimix 18/45» → gas Trimix, 18% ossigeno, 45% elio. L'elio sta nel testo della miscela: il database non ha un campo apposta. */
function leggiGas(miscela: string, percentualeO2: string): { gas: string; o2: string; he: string } {
  const trimix = /^trimix\s*(\d{1,2})\s*\/\s*(\d{1,2})/i.exec(miscela.trim());
  if (trimix) return { gas: "Trimix", o2: trimix[1], he: trimix[2] };
  if (/^trimix/i.test(miscela)) return { gas: "Trimix", o2: percentualeO2, he: "" };
  if (/^nitrox/i.test(miscela)) return { gas: "Nitrox", o2: percentualeO2, he: "" };
  return { gas: miscela || "Aria", o2: percentualeO2, he: "" };
}

function scriviGas(gas: string, o2: string, he: string): Pick<Rientro, "miscela" | "percentualeO2"> {
  if (gas === "Trimix") return { miscela: o2 && he ? `Trimix ${o2}/${he}` : "Trimix", percentualeO2: o2 };
  if (gas === "Nitrox") return { miscela: "Nitrox", percentualeO2: o2 };
  return { miscela: gas, percentualeO2: "" };
}

function gasCompleto(gas: string, o2: string, he: string): boolean {
  if (gas === "Nitrox") return /^\d{2}$/.test(o2);
  if (gas === "Trimix") return /^\d{1,2}$/.test(o2) && /^\d{1,2}$/.test(he);
  return Boolean(gas);
}

function rientroDaComune(comune: Comune): Rientro {
  return { orarioFine: comune.orarioFine, profondita: comune.profondita, autorespiratore: comune.autorespiratore, ...scriviGas(comune.gas, comune.o2, comune.he) };
}

function testoGas(row: Pick<Rientro, "miscela" | "percentualeO2">, t: Traduci): string {
  const gas = leggiGas(row.miscela, row.percentualeO2);
  if (gas.gas === "Trimix") return gas.o2 && gas.he ? `Trimix ${gas.o2}/${gas.he}` : t("Trimix");
  if (gas.gas === "Nitrox") return gas.o2 ? `Nitrox ${gas.o2}%` : t("Nitrox");
  return gas.gas ? t(gas.gas) : "";
}

/** Un errore di rete (niente segnale), non un errore dell'app. */
function senzaRete(reason: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (reason instanceof TypeError) return true;
  const testo = reason instanceof Error ? reason.message : String(reason ?? "");
  return /failed to fetch|load failed|networkerror|network request failed/i.test(testo);
}

function leggiMemoria(id: number): Memoria {
  try {
    const raw = localStorage.getItem(`tritone-registro-${id}`);
    return raw ? (JSON.parse(raw) as Memoria) : {};
  } catch {
    return {};
  }
}

function scriviMemoria(id: number, memoria: Memoria) {
  try {
    localStorage.setItem(`tritone-registro-${id}`, JSON.stringify(memoria));
  } catch {
    // Telefono pieno o memoria bloccata: si lavora lo stesso, solo senza copia di riserva.
  }
}

function cancellaMemoria(id: number) {
  try {
    localStorage.removeItem(`tritone-registro-${id}`);
  } catch {
    // niente da fare
  }
}

/** «2026-12-18T12:40» → «12:40» */
function oraDi(quando: string | null): string {
  return (quando ?? "").slice(11, 16);
}

function iniziali(cognome: string, nome: string): string {
  return `${nome.trim()[0] ?? ""}${cognome.trim()[0] ?? ""}`.toUpperCase() || "·";
}

function CampiGas({ gas, o2, he, onChange, prefisso }: { gas: string; o2: string; he: string; onChange: (next: { gas: string; o2: string; he: string }) => void; prefisso: string }) {
  const t = useT();
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-2 text-xs text-mist">{t("Miscela")}</p>
        <div className="flex flex-wrap gap-2">
          {MIX.map((item) => (
            <button key={item} type="button" className={chipClass(gas === item)} aria-pressed={gas === item} onClick={() => onChange({ gas: item, o2: item === gas ? o2 : "", he: item === gas ? he : "" })}>
              {t(item)}
            </button>
          ))}
        </div>
      </div>
      {gas === "Nitrox" ? (
        <div>
          <p className="mb-2 text-xs text-mist">{t("Ossigeno %")}</p>
          <div className="flex flex-wrap items-center gap-2">
            {NITROX.map((item) => (
              <button key={item} type="button" className={chipClass(o2 === item)} onClick={() => onChange({ gas, o2: item, he: "" })}>
                EAN {item}
              </button>
            ))}
            <input id={`${prefisso}-o2`} inputMode="numeric" maxLength={2} placeholder={t("altro %")} aria-label={t("Ossigeno %")} value={NITROX.includes(o2 as (typeof NITROX)[number]) ? "" : o2} onChange={(event) => onChange({ gas, o2: event.target.value.replace(/\D/g, "").slice(0, 2), he: "" })} className="min-h-11 w-28 rounded-full border border-line bg-transparent px-4 text-foam" />
          </div>
        </div>
      ) : null}
      {gas === "Trimix" ? (
        <div>
          <p className="mb-2 text-xs text-mist">{t("Ossigeno / elio %")}</p>
          <div className="flex flex-wrap gap-2">
            {TRIMIX.map((item) => (
              <button key={item} type="button" className={chipClass(`${o2}/${he}` === item)} onClick={() => onChange({ gas, o2: item.split("/")[0], he: item.split("/")[1] })}>
                {item}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input id={`${prefisso}-tx-o2`} inputMode="numeric" maxLength={2} placeholder={t("O₂ %")} aria-label={t("Ossigeno %")} value={o2} onChange={(event) => onChange({ gas, o2: event.target.value.replace(/\D/g, "").slice(0, 2), he })} className="min-h-11 w-28 rounded-full border border-line bg-transparent px-4 text-foam" />
            <input id={`${prefisso}-tx-he`} inputMode="numeric" maxLength={2} placeholder={t("elio %")} aria-label={t("Elio %")} value={he} onChange={(event) => onChange({ gas, o2, he: event.target.value.replace(/\D/g, "").slice(0, 2) })} className="min-h-11 w-28 rounded-full border border-line bg-transparent px-4 text-foam" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CampiRientro({ value, onChange, prefisso }: { value: Comune; onChange: (next: Comune) => void; prefisso: string }) {
  const t = useT();
  const metri = Number(value.profondita.replace(",", "."));
  const passo = (delta: number) => {
    const base = Number.isFinite(metri) && metri > 0 ? metri : 18;
    onChange({ ...value, profondita: String(Math.max(1, Math.min(150, Math.round(base + delta)))) });
  };
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs text-mist">{t("Ora di fine immersione")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={chipClass(false)} onClick={() => onChange({ ...value, orarioFine: oraAdesso() })}>
            {t("Adesso")}
          </button>
          <input id={`${prefisso}-fine`} type="time" value={value.orarioFine} onChange={(event) => onChange({ ...value, orarioFine: event.target.value })} aria-label={t("Ora di fine immersione")} className="min-h-11 rounded-full border border-line bg-transparent px-3 text-foam" />
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs text-mist">{t("Profondità massima")}</p>
        <div className="flex items-center gap-3">
          <button type="button" className="size-12 rounded-full border border-line text-xl" aria-label={t("Meno")} onClick={() => passo(-1)}>−</button>
          <input id={`${prefisso}-metri`} inputMode="decimal" value={value.profondita} placeholder="18" onChange={(event) => onChange({ ...value, profondita: event.target.value.replace(/[^\d.,]/g, "").slice(0, 5) })} aria-label={t("Profondità massima")} className="min-h-12 w-24 rounded-xl border border-line bg-transparent text-center font-display text-3xl tabular-nums text-foam" />
          <span className="text-mist">m</span>
          <button type="button" className="size-12 rounded-full border border-line text-xl" aria-label={t("Più")} onClick={() => passo(1)}>+</button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs text-mist">{t("Autorespiratore")}</p>
        <div className="flex flex-wrap gap-2">
          {KIT.map((item) => (
            <button key={item} type="button" className={chipClass(value.autorespiratore === item)} aria-pressed={value.autorespiratore === item} onClick={() => onChange({ ...value, autorespiratore: item })}>
              {t(item)}
            </button>
          ))}
        </div>
      </div>
      <CampiGas gas={value.gas} o2={value.o2} he={value.he} prefisso={prefisso} onChange={(gas) => onChange({ ...value, ...gas })} />
    </div>
  );
}

function SchedaUscita({ id }: { id: number }) {
  const frame = useFondale();
  const logoPdf = useLogoPdf(frame.club?.hasLogo ? frame.club.id : null);
  const t = useT();
  const riva = !frame.club.mezzoNautico;
  const [uscita, setUscita] = useState<UscitaGiorno | null>(null);
  const [candidati, setCandidati] = useState<{ delGiorno: CandidatoUscita[]; archivio: CandidatoUscita[] }>({ delGiorno: [], archivio: [] });
  const [cerca, setCerca] = useState("");
  const [manuale, setManuale] = useState({ cognome: "", nome: "", didattica: "", livello: "", numero: "" });
  const [allievo, setAllievo] = useState({ cognome: "", nome: "", corso: "" });
  const [modo, setModo] = useState<"archivio" | "brevetto" | "allievo">("archivio");
  const [gruppoAperto, setGruppoAperto] = useState<number | null>(null);
  const [sceltoId, setSceltoId] = useState<string | null>(null);
  const [scelti, setScelti] = useState<string[]>([]);
  const [comune, setComune] = useState<Comune>(COMUNE_VUOTO);
  const [diversi, setDiversi] = useState<number[]>([]);
  const [motivi, setMotivi] = useState<Record<number, string>>({});
  const [rientri, setRientri] = useState<Record<number, Rientro>>({});
  const [appello, setAppello] = useState<Record<number, string>>({});
  const [nonImmersi, setNonImmersi] = useState<number[]>([]);
  const [tempi, setTempi] = useState<Record<string, number>>({});
  const [daInviare, setDaInviare] = useState<string[]>([]);
  const [riapri, setRiapri] = useState(false);
  const [persona, setPersona] = useState<number | null>(null);
  const [bozza, setBozza] = useState<Comune>(COMUNE_VUOTO);
  const [guide, setGuide] = useState<GuidaUscita[]>([]);
  const [altraGuida, setAltraGuida] = useState(false);
  const [cambioGuida, setCambioGuida] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [foglio, setFoglio] = useState<FoglioBarca | null>(null);
  const [modifica, setModifica] = useState(false);
  const [barche, setBarche] = useState<{ id: number; nome: string }[]>([]);
  const [testa, setTesta] = useState({ data: "", localita: "", punto: "", ora: "", barca: "" });
  const [verbale, setVerbale] = useState<VerbaleUscita | null>(null);
  const [passo, setPasso] = useState<null | "domanda" | "scheda">(null);
  // verbale aperto per cambiarlo (chi l'ha scritto o il titolare)
  const [cambiaVerbale, setCambiaVerbale] = useState(false);
  // la copia del verbale su questo telefono è più vecchia di quella sul server: si chiede cosa fare
  const [verbaleConflitto, setVerbaleConflitto] = useState<(VerbaleUscita & { base?: string }) | null>(null);
  const [conferma, setConferma] = useState(false);
  const [online, setOnline] = useState(true);
  const [coda, setCoda] = useState<Coda | null>(null);
  // un foglio del registro aperto (domanda, scheda, verbale): l'aggiornamento dell'app aspetta
  useLavoroAperto("registro", passo !== null || cambiaVerbale);
  const pronta = useRef(false);
  // Lo stato più recente, letto dallo scambio col server che parte ogni pochi secondi.
  const statoRef = useRef<StatoAppelloLocale>({ appello, diversi, rientri, nonImmersi, comune, tempi, daInviare });
  statoRef.current = { appello, diversi, rientri, nonImmersi, comune, tempi, daInviare };
  const inVolo = useRef(false);

  function load(next: UscitaGiorno) {
    setUscita(next);
    setMotivi(Object.fromEntries(next.gruppi.map((gruppo) => [gruppo.id, gruppo.motivoRapporto])));
    const memoria = next.chiusaPrima && !next.chiusaDopo ? leggiMemoria(next.id) : {};
    const dalServer: Record<number, Rientro> = Object.fromEntries(
      next.righe.map((row) => [
        row.id,
        {
          orarioFine: row.orarioFine,
          profondita: row.profondita,
          autorespiratore: row.autorespiratore || "ARA monobombola",
          miscela: row.miscela || "Aria",
          percentualeO2: row.percentualeO2,
        },
      ]),
    );
    setRientri({ ...dalServer, ...(memoria.rientri ?? {}) });
    const prima = next.righe[0];
    const base: Comune = prima && prima.orarioFine
      ? { orarioFine: prima.orarioFine, profondita: prima.profondita, autorespiratore: prima.autorespiratore || "ARA monobombola", ...leggiGas(prima.miscela, prima.percentualeO2) }
      : COMUNE_VUOTO;
    setComune(memoria.comune ?? base);
    setDiversi(memoria.diversi ?? []);
    const giaSu = next.chiusaDopo ? {} : next.righe.filter((row) => row.orarioFine).reduce<Record<number, string>>((acc, row) => ({ ...acc, [row.id]: row.orarioFine }), {});
    setAppello(memoria.appello ?? (next.righe.some((row) => row.orarioFine) ? giaSu : {}));
    setNonImmersi(memoria.nonImmersi ?? next.righe.filter((row) => row.nonImmerso).map((row) => row.id));
    setTempi(memoria.tempi ?? {});
    setDaInviare(memoria.daInviare ?? []);
    setCoda(memoria.coda ?? null);
    pronta.current = true;
    if (!riva) {
      void listaFoglioBarca({ data: { id: next.id } })
        .then(setFoglio)
        .catch(() => undefined);
    }
  }

  useEffect(() => {
    let live = true;
    getUscita({ data: { id } })
      .then((item) => {
        if (live) load(item);
      })
      .catch((reason: unknown) => {
        if (live) setError(messaggioErrore(reason, "Non trovo l'uscita."));
      });
    listCandidatiUscita({ data: { id } })
      .then((items) => {
        if (live) setCandidati(items);
      })
      .catch(() => undefined);
    listGuideUscita()
      .then((items) => {
        if (live) setGuide(items);
      })
      .catch(() => undefined);
    leggiVerbale({ data: { id } })
      .then((item) => {
        if (live) setVerbale(item);
      })
      .catch(() => {
        if (live) setVerbale(null);
      });
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    setModifica(sessionStorage.getItem(`registro-modifica-${id}`) === "1");
  }, [id]);

  useEffect(() => {
    if (!modifica || !uscita) return;
    setTesta({
      data: uscita.data,
      localita: uscita.localita,
      punto: uscita.punto,
      ora: uscita.orarioInizio,
      barca: uscita.imbarcazioneId == null ? "riva" : String(uscita.imbarcazioneId),
    });
    void listImbarcazioni()
      .then(setBarche)
      .catch(() => setBarche([]));
  }, [modifica, uscita?.id]);

  // In mare il segnale va e viene: il rientro resta sul telefono finché il registro non è chiuso nell'app.
  useEffect(() => {
    if (!pronta.current || !uscita || !uscita.chiusaPrima || uscita.chiusaDopo) return;
    scriviMemoria(id, { comune, diversi, rientri, appello, nonImmersi, tempi, daInviare, coda: coda ?? undefined });
  }, [id, uscita, comune, diversi, rientri, appello, nonImmersi, tempi, daInviare, coda]);

  /** Manda al server i tocchi di questo telefono e prende quelli delle altre guide. Con `severo` un errore si fa sentire. */
  async function sincronizza(severo = false): Promise<StatoAppelloLocale | null> {
    if (inVolo.current && !severo) return null;
    inVolo.current = true;
    try {
      const prima = statoRef.current;
      const inviati: Record<string, number> = {};
      const voci = prima.daInviare
        .filter((chiave) => chiave.startsWith("r"))
        .map((chiave) => {
          const rigaId = Number(chiave.slice(1));
          inviati[chiave] = prima.tempi[chiave] ?? Date.now();
          const diverso = prima.diversi.includes(rigaId);
          return {
            rigaId,
            su: prima.appello[rigaId] ?? "",
            nonImmerso: prima.nonImmersi.includes(rigaId),
            diverso,
            rientro: diverso ? (prima.rientri[rigaId] ?? null) : null,
            quando: inviati[chiave],
          };
        });
      let comuneDaMandare: { valore: Comune; quando: number } | undefined;
      if (prima.daInviare.includes("comune")) {
        inviati.comune = prima.tempi.comune ?? Date.now();
        comuneDaMandare = { valore: prima.comune, quando: inviati.comune };
      }
      const risposta = await sincronizzaAppello({ data: { id, voci, comune: comuneDaMandare } });
      // Un'altra guida ha già chiuso il registro: si vede subito com'è stato chiuso.
      if (risposta.chiusa) {
        void getUscita({ data: { id } }).then(load).catch(() => undefined);
        return null;
      }
      const unito = unisciAppello(statoRef.current, risposta, inviati);
      statoRef.current = unito;
      setAppello(unito.appello);
      setDiversi(unito.diversi);
      setRientri(unito.rientri);
      setNonImmersi(unito.nonImmersi);
      setComune(unito.comune);
      setTempi(unito.tempi);
      setDaInviare(unito.daInviare);
      return unito;
    } catch (reason) {
      if (reason instanceof Error && reason.message === "Il registro è già chiuso.") {
        void getUscita({ data: { id } }).then(load).catch(() => undefined);
      }
      if (severo) throw reason;
      return null;
    } finally {
      inVolo.current = false;
    }
  }

  // Con più guide sulla stessa uscita: ognuno vede le spunte dell'altro dopo pochi secondi.
  const fasePerScambio = uscita ? (uscita.chiusaDopo ? "chiusa" : uscita.chiusaPrima ? "dopo" : "prima") : "prima";
  useEffect(() => {
    if (fasePerScambio !== "dopo" || !online || coda) return;
    void sincronizza();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void sincronizza();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [id, fasePerScambio, online, coda]);

  // Un tocco nuovo parte subito, senza aspettare il giro dei cinque secondi.
  useEffect(() => {
    if (fasePerScambio !== "dopo" || !online || coda || !daInviare.length) return;
    const timer = window.setTimeout(() => void sincronizza(), 400);
    return () => window.clearTimeout(timer);
  }, [daInviare, fasePerScambio, online, coda]);

  function tocca(...chiavi: string[]) {
    const ora = Date.now();
    setTempi((current) => ({ ...current, ...Object.fromEntries(chiavi.map((chiave) => [chiave, ora])) }));
    setDaInviare((current) => [...new Set([...current, ...chiavi])]);
  }

  useEffect(() => {
    const aggiorna = () => setOnline(navigator.onLine);
    aggiorna();
    window.addEventListener("online", aggiorna);
    window.addEventListener("offline", aggiorna);
    return () => {
      window.removeEventListener("online", aggiorna);
      window.removeEventListener("offline", aggiorna);
    };
  }, []);

  useEffect(() => {
    if (online && coda && !busy) void inviaCoda(coda);
  }, [online, coda]);

  async function inviaCoda(lavoro: Coda, aMano = false) {
    setBusy(true);
    setError(null);
    try {
      if (lavoro.verbale) {
        try {
          const salvato = await salvaVerbale({ data: { id, ...lavoro.verbale, base: lavoro.verbale.base ?? "" } });
          setVerbale(salvato);
        } catch (reason) {
          if (!(reason instanceof Error && reason.message.includes(VERBALE_CAMBIATO))) throw reason;
          // il registro si chiude lo stesso; per il verbale decide la guida
          setVerbaleConflitto(lavoro.verbale);
          void leggiVerbale({ data: { id } }).then(setVerbale).catch(() => undefined);
        }
      }
      if (lavoro.righe) {
        // Prima di chiudere prendo l'appello di tutte le guide: nessuno sovrascrive l'altro.
        const unito = await sincronizza(true);
        let righe = lavoro.righe;
        if (unito && uscita) {
          const inAcqua = uscita.righe.filter((row) => !unito.appello[row.id] && !unito.nonImmersi.includes(row.id));
          const senzaRientro = uscita.righe.filter((row) => !unito.nonImmersi.includes(row.id) && rientroIncompleto(rientroCalcolato(unito, row.id)));
          if (inAcqua.length || senzaRientro.length) throw new Error("L'appello è cambiato su un altro telefono: controlla e chiudi di nuovo.");
          righe = righeDaStato(uscita.righe, unito);
        }
        const next = await chiudiRegistro({ data: { id, righe } });
        cancellaMemoria(id);
        setCoda(null);
        load(next);
        if (aMano) {
          vibra();
          mostraConferma(t("Registro chiuso"));
        }
      } else {
        setCoda(null);
      }
    } catch (reason) {
      if (senzaRete(reason)) {
        setCoda(lavoro);
        scriviMemoria(id, { comune, diversi, rientri, appello, nonImmersi, tempi, daInviare, coda: lavoro });
      } else {
        setCoda(null);
        setError(messaggioErrore(reason, "Registro non chiuso."));
      }
    } finally {
      setBusy(false);
    }
  }

  if (!uscita) {
    return <p className="text-sm text-mist">{error ?? t("Apro il registro…")}</p>;
  }

  const giornata = uscita;
  const chiusaPrima = Boolean(giornata.chiusaPrima);
  const chiusaDopo = Boolean(giornata.chiusaDopo);
  const fase: FaseUscita = chiusaDopo ? "chiusa" : chiusaPrima ? "dopo" : "prima";
  const giaDentro = new Set(giornata.righe.map((row) => row.userId).filter((value): value is string => Boolean(value)));
  const delGiorno = candidati.delGiorno.filter((item) => item.fonte && !giaDentro.has(item.userId));
  const parole = cerca.trim().toLowerCase();
  const trovati = parole.length < 2
    ? []
    : candidati.archivio
        .filter((item) => item.fonte && !giaDentro.has(item.userId) && !delGiorno.some((row) => row.userId === item.userId) && `${item.cognome} ${item.nome}`.toLowerCase().includes(parole))
        .slice(0, 8);
  const giaGuide = new Set(giornata.gruppi.map((gruppo) => gruppo.guidaUserId).filter((value): value is string => Boolean(value)));
  const haPassaggio = giornata.gruppi.some((gruppo) => gruppo.passaggio);
  const gruppoCambio = cambioGuida != null && fase === "prima" ? (giornata.gruppi.find((gruppo) => gruppo.id === cambioGuida && !gruppo.passaggio) ?? null) : null;
  // una guida che ha già un gruppo su questa uscita non si sceglie: i gruppi non si uniscono da soli
  const guideCambio = guide.filter((item) => !giaGuide.has(item.userId));
  const giaSuAltri = giornata.gruppi.some((gruppo) => gruppo.id !== cambioGuida && !gruppo.passaggio && gruppo.guidaUserId);
  const nomeGruppo = (gruppo: GruppoUscita) => (gruppo.passaggio && riva ? (giornata.gruppi.length > 1 ? t("Senza guida") : t("Uscita da riva")) : t(gruppo.guidaNome));
  // In barca il gruppo senza guida (Supporto Logistico) non ha il limite di sei.
  const senzaLimite = (gruppo: GruppoUscita) => gruppo.passaggio && giornata.imbarcazioneId != null;
  const totale = giornata.righe.length;
  // Chi non si è immerso non si aspetta all'appello e non ha rientro.
  const mancano = giornata.righe.filter((row) => !appello[row.id] && !nonImmersi.includes(row.id));
  const rientroDi = (rigaId: number): Rientro => rientroCalcolato({ comune, diversi, rientri }, rigaId);
  const incompleti = giornata.righe.filter((row) => !nonImmersi.includes(row.id) && rientroIncompleto(rientroDi(row.id)));
  const gruppoInAggiunta = giornata.gruppi.find((gruppo) => gruppo.id === gruppoAperto) ?? null;
  const rigaPersona = giornata.righe.find((row) => row.id === persona) ?? null;

  function aggiornaComune(next: Comune) {
    setComune(next);
    tocca("comune");
  }

  function righeDaInviare() {
    return righeDaStato(giornata.righe, { appello, diversi, rientri, nonImmersi, comune, tempi, daInviare });
  }

  function aggiungiDa(item: CandidatoUscita, gruppoId: number) {
    setSceltoId(item.userId);
    setBusy(true);
    setError(null);
    void aggiungiPartecipante({
      data: {
        id,
        gruppoId,
        userId: item.userId,
        cognome: item.cognome,
        nome: item.nome,
        didattica: item.didattica,
        livello: item.livello,
        numero: item.numero,
        allievo: false,
      },
    })
      .then((next) => {
        setCerca("");
        load(next);
      })
      .catch((reason: unknown) => setError(senzaRete(reason) ? t("Senza rete non posso aggiungere persone. Fallo in porto, poi in mare va avanti anche senza segnale.") : messaggioErrore(reason, "Non aggiunto.")))
      .finally(() => {
        setSceltoId(null);
        setBusy(false);
      });
  }

  function spunta(userId: string) {
    setScelti((current) => (current.includes(userId) ? current.filter((value) => value !== userId) : [...current, userId]));
  }

  // Aggiunge in fila tutti i nomi spuntati, poi chiude il foglio.
  async function aggiungiScelti(gruppoId: number) {
    const tutti = [...delGiorno, ...candidati.archivio];
    const daAggiungere = scelti.map((userId) => tutti.find((item) => item.userId === userId)).filter((item): item is CandidatoUscita => Boolean(item));
    if (!daAggiungere.length) return;
    setBusy(true);
    setError(null);
    let ultimo: UscitaGiorno | null = null;
    let fatti = 0;
    try {
      for (const item of daAggiungere) {
        ultimo = await aggiungiPartecipante({
          data: { id, gruppoId, userId: item.userId, cognome: item.cognome, nome: item.nome, didattica: item.didattica, livello: item.livello, numero: item.numero, allievo: false },
        });
        fatti += 1;
      }
      setScelti([]);
      setCerca("");
      setGruppoAperto(null);
      mostraConferma(fatti === 1 ? t("1 aggiunto") : t("{n} aggiunti", { n: fatti }));
    } catch (reason) {
      setScelti((current) => current.slice(fatti));
      setError(senzaRete(reason) ? t("Senza rete non posso aggiungere persone. Fallo in porto, poi in mare va avanti anche senza segnale.") : messaggioErrore(reason, "Non aggiunto."));
    } finally {
      if (ultimo) load(ultimo);
      setBusy(false);
    }
  }

  function etichettaBrevetto(row: FoglioBarca["righe"][number]): string {
    if (row.allievo) return row.livello ? t("Allievo · {livello}", { livello: row.livello }) : t("Allievo, senza brevetto");
    return [row.didattica, row.livello, row.numeroBrevetto].filter(Boolean).join(" ") || t("Brevetto non indicato");
  }

  function metri(row: FoglioBarca["righe"][number]): string {
    if (row.profonditaMassima == null) return t("Profondità non indicata");
    const valore = Number.isInteger(row.profonditaMassima) ? String(row.profonditaMassima) : row.profonditaMassima.toFixed(1).replace(".", ",");
    return `${valore} m`;
  }

  function listaCorrente(): FoglioBarca {
    if (foglio && foglio.righe.length === giornata.righe.length) return foglio;
    return {
      data: giornata.data,
      uscita: [giornata.imbarcazione, giornata.localita, giornata.punto].filter(Boolean).join(" · "),
      ora: giornata.orarioInizio,
      righe: giornata.gruppi.flatMap((gruppo) =>
        gruppo.righe.map((row) => ({
          cognome: row.cognome,
          nome: row.nome,
          didattica: row.didattica,
          livello: row.livello,
          numeroBrevetto: row.numeroBrevetto,
          allievo: row.allievo,
          profonditaMassima: row.metriBrevetto,
          gruppo: gruppo.guidaNome,
        })),
      ),
    };
  }

  function stampaLista() {
    document.body.classList.add("stampa-lista");
    const fine = () => {
      document.body.classList.remove("stampa-lista");
      window.removeEventListener("afterprint", fine);
    };
    window.addEventListener("afterprint", fine);
    window.print();
  }

  async function condividiPdf() {
    const listaPdf = listaCorrente();
    const bytes = scriviPdfFoglio({
      titolo: t("Foglio barca"),
      data: formatDay(listaPdf.data),
      uscita: [listaPdf.uscita, listaPdf.ora ? t("uscita {ora}", { ora: listaPdf.ora }) : ""].filter(Boolean).join(" · "),
      colonne: [t("Nome"), t("Brevetto"), t("Profondità massima")],
      righe: listaPdf.righe.map((row) => ({
        nome: `${row.cognome} ${row.nome}`.trim(),
        brevetto: etichettaBrevetto(row),
        profondita: metri(row),
        gruppo: row.gruppo,
      })),
      titoloGruppo: (gruppo, quanti) => (gruppo === "Supporto Logistico" || gruppo === "Solo passaggio" ?`${t(gruppo)} · ${quanti}` : t("Gruppo di {guida} · {n}", { guida: t(gruppo), n: quanti })),
      totale: t("Totale a bordo: {n}", { n: listaPdf.righe.length }),
      logo: logoPdf,
    });
    const binario = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(binario).set(bytes);
    const file = new File([binario], `foglio-barca-${listaPdf.data}.pdf`, { type: "application/pdf" });
    const dati = { files: [file], title: t("Foglio barca") };
    const puo = typeof navigator.share === "function" && (typeof navigator.canShare !== "function" || navigator.canShare(dati));
    if (puo) {
      try {
        await navigator.share(dati);
        setError(null);
        return;
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(t("Condivisione non riuscita."));
        return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
    setError(t("Su questo telefono non posso allegare il PDF. L'ho scaricato."));
  }

  function elimina() {
    setBusy(true);
    void eliminaGiornata({ data: { id: uscita!.id } })
      .then(() => {
        cancellaMemoria(id);
        window.location.assign("/uscite");
      })
      .catch((reason: unknown) => {
        setError(messaggioErrore(reason, "Non eliminato."));
        setBusy(false);
        setConferma(false);
      });
  }

  function chiudiConVerbale(dato: VerbaleUscita | null) {
    const lavoro: Coda = { righe: chiusaDopo ? undefined : righeDaInviare(), verbale: dato ? { ...dato, base: verbale?.aggiornato ?? "" } : undefined };
    setPasso(null);
    setCambiaVerbale(false);
    if (!online) {
      setCoda(lavoro);
      scriviMemoria(id, { comune, diversi, rientri, appello, nonImmersi, tempi, daInviare, coda: lavoro });
      if (lavoro.righe) vibra();
      return;
    }
    void inviaCoda(lavoro, true);
  }

  const lista = listaCorrente();
  const puoCondividere = !riva && frame.desk && !frame.comeCliente;
  // Il passo da fare adesso, scritto in chiaro in cima al registro.
  const prossimo =
    fase === "chiusa"
      ? null
      : fase === "prima"
        ? totale === 0
          ? { n: 1, titolo: t("Aggiungi chi sale a bordo"), sotto: giornata.gruppi.length > 1 ? t("Tocca «Aggiungi» nel gruppo della guida.") : t("Tocca «Aggiungi subacquei» qui sotto.") }
          : { n: 2, titolo: t("Controlla la lista e i brevetti"), sotto: t("Quando sono tutti a bordo, tocca il tasto verde in basso.") }
        : mancano.length
          ? { n: 3, titolo: t("Appello: segna chi risale"), sotto: t("Tocca il cerchio o scorri il nome verso destra.") }
          : { n: 4, titolo: t("Scrivi il rientro e chiudi il registro"), sotto: t("Ora di fine, profondità e gas, poi il tasto verde in basso.") };
  const pulsanteSkipper = puoCondividere && totale ? (
    <div className="flex gap-2">
      <button type="button" className="min-h-12 flex-1 rounded-full bg-lagoon px-4 font-medium text-ink" onClick={() => void condividiPdf()}>
        {t("Lista allo skipper ({n})", { n: totale })}
      </button>
      <button type="button" className="min-h-12 rounded-full border border-line px-4 text-sm" onClick={stampaLista}>
        {t("Stampa")}
      </button>
    </div>
  ) : null;

  return (
    <div className="mx-auto max-w-3xl pb-36">
      {riva ? null : (
        <div className="print-only lista-skipper text-ink">
          <TestataStampa
            dentro
            cosa={formatDay(lista.data)}
            titolo={t("Foglio barca")}
            sotto={[[lista.uscita, lista.ora ? t("uscita {ora}", { ora: lista.ora }) : ""].filter(Boolean).join(" · ")]}
            diving={frame.club}
          />
          {[...new Set(lista.righe.map((row) => row.gruppo))].map((gruppo) => {
            const righe = lista.righe.filter((row) => row.gruppo === gruppo);
            return (
              <div key={gruppo} className="mt-4">
                <p className="font-medium">{gruppo === "Supporto Logistico" || gruppo === "Solo passaggio" ? `${t(gruppo)} · ${righe.length}` : t("Gruppo di {guida} · {n}", { guida: t(gruppo), n: righe.length })}</p>
                <table className="mt-1 w-full border-collapse text-left text-sm">
                  <thead>
                    <tr>
                      <th className="border-b border-rule py-1 pr-3">{t("Nome")}</th>
                      <th className="border-b border-rule py-1 pr-3">{t("Brevetto")}</th>
                      <th className="border-b border-rule py-1">{t("Profondità massima")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {righe.map((row, index) => (
                      <tr key={`${row.cognome}-${row.nome}-${index}`}>
                        <td className="border-b border-rule py-1 pr-3">{index + 1}. {row.cognome} {row.nome}</td>
                        <td className="border-b border-rule py-1 pr-3">{etichettaBrevetto(row)}</td>
                        <td className="border-b border-rule py-1">{metri(row)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
          <p className="mt-4 font-medium">{t("Totale a bordo: {n}", { n: lista.righe.length })}</p>
        </div>
      )}

      <div className="no-print">
        <div className="flex items-center justify-between gap-3">
          <Link to="/uscite" search={{ id: undefined }} className="inline-flex min-h-11 items-center text-sm text-lagoon">
            ‹ {t("Registro")}
          </Link>
          {giornata.orarioInizio ? <span className="font-medium tabular-nums text-lagoon">{giornata.orarioInizio}</span> : null}
        </div>
        <p className="text-xs font-medium uppercase tracking-widest text-lagoon">
          {formatDay(giornata.data)} · {giornata.localita}
          {giornata.punto ? ` · ${giornata.punto}` : ""}
        </p>
        <h1 className="mt-1 text-3xl leading-tight">{riva ? giornata.punto || giornata.localita : giornata.imbarcazione || giornata.localita}</h1>
        <div className="mt-4">
          <Tappe fase={fase} />
        </div>
        {prossimo ? (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-lagoon/40 bg-lagoon/10 px-4 py-3" role="status">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lagoon font-display text-lg text-ink">{prossimo.n}</span>
            <span className="min-w-0">
              <span className="block text-xs font-medium uppercase tracking-widest text-lagoon">{t("Adesso · passo {n} di 4", { n: prossimo.n })}</span>
              <span className="mt-0.5 block text-lg font-medium leading-tight">{prossimo.titolo}</span>
              <span className="mt-0.5 block text-sm text-mist">{prossimo.sotto}</span>
            </span>
          </div>
        ) : null}
        {!online ? (
          <p className="mt-4 rounded-2xl border border-warning px-4 py-3 text-sm text-warning">
            {coda ? t("Senza rete. Il registro è chiuso sul telefono: lo salvo nell'app appena torna il segnale.") : t("Senza rete. Puoi continuare: salvo tutto sul telefono.")}
          </p>
        ) : coda ? (
          <p className="mt-4 rounded-2xl border border-warning px-4 py-3 text-sm text-warning">{t("Salvo nell'app il registro chiuso senza rete…")}</p>
        ) : null}
        {!chiusaDopo && !modifica ? (
          <button
            type="button"
            className="mt-2 min-h-11 text-sm text-lagoon"
            onClick={() => {
              sessionStorage.setItem(`registro-modifica-${id}`, "1");
              setModifica(true);
            }}
          >
            {t("Modifica data, barca, località o ora")}
          </button>
        ) : null}
        {/* a registro aperto l'errore si legge nella barra fissa in basso, sopra il bottone: lì è sempre a schermo */}
        {error && fase === "chiusa" ? <Errore className="mt-3 text-sm">{error}</Errore> : null}
      </div>

      {modifica && !chiusaDopo ? (
        <form
          className="no-print mt-4 space-y-3 rounded-card border border-line bg-surface p-4"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setError(null);
            void aggiornaIntestazioneUscita({
              data: {
                id,
                data: testa.data,
                localita: testa.localita,
                punto: testa.punto,
                orarioInizio: testa.ora,
                daRiva: riva || testa.barca === "riva",
                imbarcazioneId: riva || testa.barca === "riva" ? 0 : Number(testa.barca),
              },
            })
              .then((next) => {
                load(next);
                sessionStorage.removeItem(`registro-modifica-${id}`);
                setModifica(false);
              })
              .catch((reason: unknown) => setError(messaggioErrore(reason, "Dati dell'uscita non salvati.")))
              .finally(() => setBusy(false));
          }}
        >
          <h2 className="text-xl">{t("Dati dell'uscita")}</h2>
          <label className="block text-sm">
            {t("Data")}
            <input type="date" required value={testa.data} onChange={(event) => setTesta({ ...testa, data: event.target.value })} className={inputClass} />
          </label>
          {riva ? null : (
            <label className="block text-sm">
              {t("Imbarcazione")}
              <select required value={testa.barca} onChange={(event) => setTesta({ ...testa, barca: event.target.value })} className={inputClass}>
                <option value="">{t("Scegli")}</option>
                <option value="riva">{t("Da riva")}</option>
                {barche.map((item) => (
                  <option key={item.id} value={item.id}>{item.nome}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-sm">
            {t("Località o porto di partenza")}
            <input required value={testa.localita} onChange={(event) => setTesta({ ...testa, localita: event.target.value })} className={inputClass} />
          </label>
          <label className="block text-sm">
            {t("Punto di immersione")}
            <input value={testa.punto} onChange={(event) => setTesta({ ...testa, punto: event.target.value })} className={inputClass} />
          </label>
          <label className="block text-sm">
            {t("Orario di inizio immersione")}
            <input type="time" required value={testa.ora} onChange={(event) => setTesta({ ...testa, ora: event.target.value })} className={inputClass} />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60">
              {busy ? t("Salvo…") : t("Salva i dati dell'uscita")}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line px-4 text-sm"
              onClick={() => {
                sessionStorage.removeItem(`registro-modifica-${id}`);
                setModifica(false);
              }}
            >
              {t("Annulla")}
            </button>
          </div>
        </form>
      ) : null}

      {fase === "prima" ? <ModuliPontile uscitaId={giornata.id} righe={giornata.righe} giorno={giornata.data.slice(0, 10)} oggi={frame.oggi} /> : null}

      {fase === "prima" ? (
        <div className="no-print mt-5 space-y-4">
          {pulsanteSkipper}
          {giornata.gruppi.map((gruppo) => {
            const quanti = gruppo.righe.length;
            const posti = Math.max(6, quanti);
            const libero = senzaLimite(gruppo);
            return (
              <section key={gruppo.id} className="space-y-3 rounded-card border border-line bg-deep p-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-tide text-sm font-medium text-foam">
                    {gruppo.passaggio ? "·" : iniziali(gruppo.guidaNome.split(" ").slice(1).join(" "), gruppo.guidaNome.split(" ")[0] ?? "")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg leading-tight">{nomeGruppo(gruppo)}</h2>
                    {gruppo.guidaDaCambiare ? (
                      <p className="text-xs font-medium text-danger">{t("Guida da cambiare: ora è staff a terra")}</p>
                    ) : null}
                    {gruppo.passaggio || gruppo.guidaDaCambiare ? null : (
                      <button
                        type="button"
                        className="-my-3 inline-flex min-h-11 items-center text-xs text-lagoon underline underline-offset-2"
                        onClick={() => {
                          setError(null);
                          setCambioGuida(gruppo.id);
                        }}
                      >
                        {t("Cambia guida")}
                      </button>
                    )}
                    <p className={`text-xs ${quanti > 6 && !libero ? "text-warning" : "text-mist"}`}>
                      {libero ? t("{n} a bordo · senza limite", { n: quanti }) : t("{n} di 6 posti", { n: quanti })}
                      {quanti > 6 && !libero ? ` · ${t("oltre il rapporto di sei")}` : ""}
                    </p>
                  </div>
                  {quanti === 0 && giornata.gruppi.length > 1 ? (
                    <button
                      type="button"
                      className="min-h-11 rounded-full border border-danger px-3 text-xs text-danger"
                      onClick={() => {
                        setBusy(true);
                        void togliGruppoUscita({ data: { id, gruppoId: gruppo.id } })
                          .then(load)
                          .catch((reason: unknown) => setError(messaggioErrore(reason, "Guida non tolta.")))
                          .finally(() => setBusy(false));
                      }}
                    >
                      {t("Togli questa guida")}
                    </button>
                  ) : null}
                </div>
                {gruppo.guidaDaCambiare ? (
                  <button
                    type="button"
                    className="min-h-11 w-full rounded-full border border-danger bg-danger/15 px-4 text-sm font-medium text-danger"
                    onClick={() => {
                      setError(null);
                      setCambioGuida(gruppo.id);
                    }}
                  >
                    {t("Cambia guida")}
                  </button>
                ) : null}
                {(riva && gruppo.passaggio) || libero ? null : (
                  <div className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: posti }, (_, i) => {
                      const row = gruppo.righe[i];
                      return row ? (
                        <span key={row.id} title={`${row.cognome} ${row.nome}`} className="grid aspect-square place-items-center rounded-xl bg-surface text-xs font-medium">
                          {iniziali(row.cognome, row.nome)}
                        </span>
                      ) : (
                        <button
                          key={`vuoto-${i}`}
                          type="button"
                          aria-label={t("Aggiungi a {nome}", { nome: nomeGruppo(gruppo) })}
                          className="grid aspect-square place-items-center rounded-xl border-[1.5px] border-dashed border-lagoon/50 text-lagoon"
                          onClick={() => {
                            setGruppoAperto(gruppo.id);
                            setModo("archivio");
                          }}
                        >
                          +
                        </button>
                      );
                    })}
                  </div>
                )}
                {quanti ? (
                  <ul className="space-y-1.5">
                    {gruppo.righe.map((row) => (
                      <li key={row.id} className="flex items-center gap-3 rounded-2xl border border-line bg-abyss px-3 py-2">
                        <Iniziali cognome={row.cognome} nome={row.nome} />
                        <span className="min-w-0 flex-1">
                          <span className="block">{row.cognome} {row.nome}</span>
                          <span className="block text-xs text-mist">
                            {rigaBrevetto(row, t)} · {testoMetriScheda(row.metriBrevetto, t)}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="grid size-11 shrink-0 place-items-center rounded-full text-lg text-mist"
                          aria-label={t("Togli {nome}", { nome: `${row.cognome} ${row.nome}` })}
                          onClick={async () => {
                            if (!(await chiedi({ testo: t("Togliere {nome} da questa uscita?", { nome: `${row.cognome} ${row.nome}` }), si: t("Togli"), grave: true }))) return;
                            setBusy(true);
                            void togliPartecipante({ data: { id, rigaId: row.id } })
                              .then(load)
                              .catch((reason: unknown) => setError(messaggioErrore(reason, "Non tolto.")))
                              .finally(() => setBusy(false));
                          }}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {quanti > 6 && !libero ? (
                  <label className="block rounded-2xl border border-warning p-3 text-sm text-warning">
                    {t("Oltre 6 subacquei per {guida}. Scrivi perché", { guida: gruppo.guidaNome })}
                    <textarea
                      value={motivi[gruppo.id] ?? ""}
                      onChange={(event) => setMotivi((current) => ({ ...current, [gruppo.id]: event.target.value }))}
                      className={`${inputClass} mt-2 py-2`}
                      rows={3}
                    />
                  </label>
                ) : null}
                <button
                  type="button"
                  className="min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-lagoon/60 text-sm font-medium text-lagoon"
                  onClick={() => {
                    setGruppoAperto(gruppo.id);
                    setModo("archivio");
                  }}
                >
                  {giornata.gruppi.length > 1 ? t("Aggiungi a {nome}", { nome: nomeGruppo(gruppo) }) : t("Aggiungi subacquei")}
                </button>
              </section>
            );
          })}
          <button type="button" className="min-h-12 w-full rounded-full border border-line px-4 text-sm" onClick={() => setAltraGuida(true)}>
            {t("+ Un'altra guida su questa uscita")}
          </button>
          <button type="button" className="min-h-11 w-full text-sm text-danger" onClick={() => setConferma(true)}>
            {t("Elimina questa uscita")}
          </button>
        </div>
      ) : null}

      {fase === "dopo" ? (
        <div className="no-print mt-5 space-y-4">
          {puoCondividere ? (
            <section className="space-y-3 rounded-card border border-warning bg-deep p-4">
              <p className="text-xs font-medium uppercase tracking-widest text-warning">{t("Prima di entrare in acqua")}</p>
              <p className="text-sm text-mist">{t("La lista per gruppi, con brevetto e profondità massima: lo skipper fa l'appello in barca.")}</p>
              {pulsanteSkipper}
            </section>
          ) : null}
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-lagoon">{t("Appello")}</p>
            <p className="text-sm text-mist">{t("Quando uno risale in barca, tocca il suo cerchio o scorri il nome verso destra.")}</p>
            <p className="text-sm text-mist">{t("Chi è rimasto a bordo: tocca il suo nome e scegli «Non si è immerso».")}</p>
            {giornata.gruppi.length > 1 ? <p className="text-xs text-mist">{t("L'appello si aggiorna da solo anche sui telefoni delle altre guide.")}</p> : null}
          </div>
          {giornata.gruppi.map((gruppo) => (
            <section key={gruppo.id} className="rounded-card border border-line bg-deep p-4">
              <h2 className="text-lg leading-tight">{nomeGruppo(gruppo)}</h2>
              <p className="text-xs text-mist">
                {t("{n} di {tot} risaliti", { n: gruppo.righe.filter((row) => appello[row.id] && !nonImmersi.includes(row.id)).length, tot: gruppo.righe.filter((row) => !nonImmersi.includes(row.id)).length })}
                {gruppo.righe.some((row) => nonImmersi.includes(row.id)) ? ` · ${t("{n} non immersi", { n: gruppo.righe.filter((row) => nonImmersi.includes(row.id)).length })}` : ""}
              </p>
              <ul className="mt-2">
                {gruppo.righe.map((row) => {
                  const fuori = nonImmersi.includes(row.id);
                  const su = fuori ? "" : appello[row.id];
                  const r = rientroDi(row.id);
                  const diverso = diversi.includes(row.id);
                  const segna = () => {
                    if (fuori) return;
                    const next = { ...appello };
                    if (next[row.id]) delete next[row.id];
                    else next[row.id] = oraAdesso();
                    setAppello(next);
                    const tutti = giornata.righe.every((item) => next[item.id] || nonImmersi.includes(item.id));
                    if (tutti && !comune.orarioFine) {
                      setComune((c) => ({ ...c, orarioFine: oraAdesso() }));
                      tocca(chiaveRiga(row.id), "comune");
                    } else tocca(chiaveRiga(row.id));
                  };
                  return (
                    <ScorriPerSegnare key={row.id} segnato={Boolean(su)} testo={su ? t("Di nuovo in acqua") : t("Risalito ✓")} onSegna={segna} className="border-t border-line">
                      <button
                        type="button"
                        disabled={fuori}
                        aria-pressed={Boolean(su)}
                        aria-label={fuori ? t("{nome} non si è immerso", { nome: `${row.cognome} ${row.nome}` }) : su ? t("{nome} risalito alle {ora}. Tocca per annullare", { nome: `${row.cognome} ${row.nome}`, ora: su }) : t("{nome} è risalito", { nome: `${row.cognome} ${row.nome}` })}
                        className={`grid size-11 shrink-0 place-items-center rounded-full border-2 font-bold ${fuori ? "border-line text-mist" : su ? "border-lagoon bg-lagoon text-ink" : "border-warning"}`}
                        onClick={segna}
                      >
                        {fuori ? "–" : su ? "✓" : ""}
                      </button>
                      <button
                        type="button"
                        className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-2 text-left"
                        onClick={() => {
                          const attuale = rientroDi(row.id);
                          setBozza({ orarioFine: attuale.orarioFine, profondita: attuale.profondita, autorespiratore: attuale.autorespiratore, ...leggiGas(attuale.miscela, attuale.percentualeO2) });
                          setPersona(row.id);
                        }}
                      >
                        <span className="min-w-0">
                          <span className={`block ${su || fuori ? "" : "font-medium text-warning"}`}>{row.cognome} {row.nome}</span>
                          <span className={`block text-xs ${su || fuori ? "text-mist" : "text-warning"}`}>{fuori ? t("non si è immerso") : su ? t("su alle {ora}", { ora: su }) : t("in acqua")}</span>
                        </span>
                        {fuori ? null : (
                          <span className={`shrink-0 text-right text-xs tabular-nums ${diverso ? "text-warning" : "text-mist"}`}>
                            {r.profondita ? `${r.profondita} m · ` : ""}
                            {testoGas(r, t)}
                            {diverso ? <span className="block">{t("diverso")}</span> : null}
                          </span>
                        )}
                      </button>
                    </ScorriPerSegnare>
                  );
                })}
              </ul>
            </section>
          ))}
          <section className="space-y-4 rounded-card border border-line bg-deep p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-lagoon">{t("Rientro · uguale per tutti")}</p>
              <p className="text-sm text-mist">{t("Lo scrivi una volta. Se una persona ha fatto diverso, tocca il suo nome nell'appello.")}</p>
            </div>
            <CampiRientro value={comune} onChange={aggiornaComune} prefisso="comune" />
          </section>
        </div>
      ) : null}

      {fase === "chiusa" ? (
        <div className="no-print mt-5 space-y-3">
          <section className="space-y-2 rounded-card border border-line bg-deep p-5 text-center">
            <Spunta className="mx-auto size-14" />
            <h2 className="font-display text-2xl">{t("Registro chiuso")}</h2>
            <p className="text-sm text-mist">{t("Registro chiuso il {quando}. Conservare almeno 6 mesi.", { quando: formatWhen(giornata.chiusaDopo) })}</p>
            {giornata.riapertoIl ? (
              <p className="text-xs text-mist">
                {t("Chiuso la prima volta il {quando}, riaperto da {chi} il {riaperto}.", { quando: (giornata.primaChiusura ?? "").replace("T", " "), chi: giornata.riapertoDa || "—", riaperto: giornata.riapertoIl.replace("T", " ") })}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <div className="rounded-2xl border border-line bg-abyss py-2">
                <p className="font-display text-2xl tabular-nums">{totale}</p>
                <p className="text-xs text-mist">{totale === 1 ? t("subacqueo") : t("subacquei")}</p>
              </div>
              <div className="rounded-2xl border border-line bg-abyss py-2">
                <p className="font-display text-2xl tabular-nums">{giornata.gruppi.length}</p>
                <p className="text-xs text-mist">{giornata.gruppi.length === 1 ? t("gruppo") : t("gruppi")}</p>
              </div>
            </div>
          </section>
          {mesiCompiuti(giornata.data, frame.oggi) ? (
            <p className="rounded-xl bg-amber px-3 py-3 text-sm text-warning">
              {t("Sei mesi compiuti. Puoi tenere questo registro o eliminare l'uscita.")}
            </p>
          ) : null}
          {riva ? null : (
            <button type="button" className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium text-ink" onClick={() => window.print()}>
              {t("Stampa il PDF del giorno")}
            </button>
          )}
          {verbale ? (
            verbale.puoModificare ? (
              <button
                type="button"
                className="min-h-12 w-full rounded-full border border-line px-4 text-sm"
                onClick={() => {
                  setCambiaVerbale(true);
                  setPasso("scheda");
                }}
              >
                {t("Modifica il verbale")}
              </button>
            ) : null
          ) : (
            <button type="button" className="min-h-12 w-full rounded-full border border-line px-4 text-sm" onClick={() => setPasso("scheda")}>
              {t("Aggiungi un verbale")}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            className="min-h-12 w-full rounded-full border border-line px-4 text-sm"
            onClick={() => setRiapri(true)}
          >
            {t("Riapri il registro")}
          </button>
          {frame.owner && !(giornata.viaggioId && !mesiCompiuti(giornata.data, frame.oggi)) ? (
            <button type="button" className="min-h-11 w-full text-sm text-danger" onClick={() => setConferma(true)}>
              {t("Elimina questa uscita")}
            </button>
          ) : null}
        </div>
      ) : null}

      <article className={`paper foglio-schermo mt-5 rounded-card border border-rule bg-paper p-5 text-ink ${chiusaDopo ? "" : "print-only"}`}>
        <TestataStampa
          cosa={t("Art. 12 · registro del centro")}
          titolo={giornata.imbarcazione || giornata.localita}
          sotto={[`${formatDay(giornata.data)} · ${giornata.localita}${giornata.punto ? ` · ${giornata.punto}` : ""} · ${t("uscita {ora}", { ora: giornata.orarioInizio })}`, giornata.guidaNome]}
          diving={frame.club}
        />
        <div className="no-print">
          <p className="text-xs font-medium uppercase tracking-widest text-lagoon">{t("Art. 12 · registro del centro")}</p>
          <h1 className="mt-1 text-3xl text-ink">{giornata.imbarcazione || giornata.localita}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {formatDay(giornata.data)} · {giornata.localita}
            {giornata.punto ? ` · ${giornata.punto}` : ""} · {t("uscita {ora}", { ora: giornata.orarioInizio })}
          </p>
          <p className="mt-1 text-sm text-ink-soft">{giornata.guidaNome}</p>
        </div>
        {giornata.responsabile ? <p className="mt-1 text-sm text-ink">{t("Responsabile dell'uscita: {nome}", { nome: giornata.responsabile })}</p> : null}
        {giornata.chiusaPrima ? <p className="mt-2 text-sm text-ink">{t("Verifica brevetti chiusa il {quando}.", { quando: giornata.chiusaPrima.replace("T", " ") })}</p> : null}
        {giornata.chiusaDopo ? <p className="mt-1 text-sm text-ink">{t("Registro chiuso il {quando}. Conservare almeno 6 mesi.", { quando: formatWhen(giornata.chiusaDopo) })}</p> : null}
        {giornata.riapertoIl ? (
          <p className="mt-1 text-sm text-ink">
            {t("Chiuso la prima volta il {quando}, riaperto da {chi} il {riaperto}.", { quando: (giornata.primaChiusura ?? "").replace("T", " "), chi: giornata.riapertoDa || "—", riaperto: giornata.riapertoIl.replace("T", " ") })}
          </p>
        ) : null}
        {verbale ? <VerbaleLetto verbale={verbale} /> : null}
        {giornata.gruppi.map((gruppo) => (
          <section key={gruppo.id} className="mt-5 border-t border-rule pt-4">
            <h2 className="text-xl text-ink">{nomeGruppo(gruppo)}</h2>
            <p className="text-xs text-ink-soft">
              {gruppo.righe.length === 1 ? t("{n} subacqueo", { n: gruppo.righe.length }) : t("{n} subacquei", { n: gruppo.righe.length })}
              {gruppo.passaggio && !riva ? ` · ${t("nessuna guida in acqua")}` : ""}
            </p>
            <div className="screen-cards mt-3 space-y-2">
              {gruppo.righe.map((row) => (
                <div key={row.id} className="rounded-xl border border-rule p-3">
                  <p className="text-sm font-medium">{row.cognome} {row.nome}</p>
                  <p className="mt-1 text-xs text-ink-soft">{rigaBrevetto(row, t)}</p>
                  <p className="mt-1 text-sm">
                    {row.nonImmerso ? t("Non si è immerso") : <>{t("Fine {ora}", { ora: row.orarioFine })} · {row.profondita} m · {row.autorespiratore ? t(row.autorespiratore) : ""} · {testoGas(row, t)}</>}
                  </p>
                </div>
              ))}
            </div>
            <table className={`${riva ? "hidden" : "print-only print-table"} mt-3 w-full border-collapse text-left text-xs`}>
              <thead>
                <tr>
                  <th className="border-b border-rule py-1">{t("Subacqueo")}</th>
                  <th className="border-b border-rule py-1">{t("Brevetto")}</th>
                  <th className="border-b border-rule py-1">{t("Fine")}</th>
                  <th className="border-b border-rule py-1">{t("Prof.")}</th>
                  <th className="border-b border-rule py-1">{t("ARA")}</th>
                  <th className="border-b border-rule py-1">{t("Miscela")}</th>
                </tr>
              </thead>
              <tbody>
                {gruppo.righe.map((row) => (
                  <tr key={row.id}>
                    <td className="border-b border-rule py-1">{row.cognome} {row.nome}</td>
                    <td className="border-b border-rule py-1">{rigaBrevetto(row, t)}</td>
                    {row.nonImmerso ? (
                      <td className="border-b border-rule py-1" colSpan={4}>{t("Non si è immerso")}</td>
                    ) : (
                      <>
                        <td className="border-b border-rule py-1">{row.orarioFine}</td>
                        <td className="border-b border-rule py-1">{row.profondita}</td>
                        <td className="border-b border-rule py-1">{row.autorespiratore ? t(row.autorespiratore) : ""}</td>
                        <td className="border-b border-rule py-1">{testoGas(row, t)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {gruppo.righe.length > 6 && !senzaLimite(gruppo) ? (
              <p className="mt-3 text-sm">
                {t("Oltre 6 subacquei per {guida}.", { guida: gruppo.guidaNome })}
                {gruppo.motivoRapporto ? ` ${t("Motivo: {motivo}", { motivo: gruppo.motivoRapporto })}` : ""}
              </p>
            ) : null}
          </section>
        ))}
      </article>

      {fase !== "chiusa" ? (
        <div className="no-print fixed inset-x-0 z-20 border-t border-line bg-deep/90 px-4 py-3 backdrop-blur-md bottom-[calc(5.4rem+env(safe-area-inset-bottom))] md:bottom-0">
          <div className="mx-auto max-w-3xl space-y-1.5">
            {error ? <Errore className="justify-center text-center text-sm">{error}</Errore> : null}
            {fase === "prima" ? (
              <>
                <p className="text-center text-xs text-mist">{t("{n} a bordo", { n: totale })}</p>
                <button
                  type="button"
                  disabled={busy || !totale}
                  className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium disabled:opacity-50"
                  onClick={() => {
                    setBusy(true);
                    setError(null);
                    void chiudiVerifica({
                      data: {
                        id,
                        motivi: giornata.gruppi.map((gruppo) => ({ gruppoId: gruppo.id, motivo: motivi[gruppo.id] ?? "" })),
                      },
                    })
                      .then((next) => {
                        load(next);
                        window.scrollTo(0, 0);
                      })
                      .catch((reason: unknown) => setError(messaggioErrore(reason, "Partenza non segnata.")))
                      .finally(() => setBusy(false));
                  }}
                >
                  {t("Tutti a bordo: si parte")}
                </button>
              </>
            ) : coda ? (
              <p className="py-3 text-center text-sm text-warning">{t("Registro chiuso sul telefono. Lo salvo nell'app appena torna la rete.")}</p>
            ) : (
              <>
                <p className={`text-center text-xs ${mancano.length ? "text-warning" : "text-mist"}`}>
                  {mancano.length
                    ? t("In acqua: {nomi}", { nomi: mancano.map((row) => `${row.cognome} ${row.nome}`).join(", ") })
                    : incompleti.length
                      ? t("Manca qualcosa nel rientro di {nomi}", { nomi: incompleti.map((row) => `${row.cognome} ${row.nome}`).join(", ") })
                      : t("Tutti su. Controlla e chiudi.")}
                </p>
                <button
                  type="button"
                  disabled={busy || mancano.length > 0 || incompleti.length > 0}
                  className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium disabled:opacity-50"
                  onClick={() => setPasso("domanda")}
                >
                  {mancano.length ? t("Mancano {n} all'appello", { n: mancano.length }) : t("Tutti risaliti: chiudi il registro")}
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {gruppoInAggiunta ? (
        <Foglio
          onChiudi={() => {
            setGruppoAperto(null);
            setCerca("");
            setScelti([]);
          }}
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-lagoon">
              {senzaLimite(gruppoInAggiunta) ? t("{n} a bordo · senza limite", { n: gruppoInAggiunta.righe.length }) : t("{n} di 6 posti", { n: gruppoInAggiunta.righe.length })}
            </p>
            <h2 className="mt-1 font-display text-2xl">{t("Chi sale a bordo?")}</h2>
          </div>
          {giornata.gruppi.length > 1 ? (
            <div>
              <p className="mb-1.5 text-xs text-mist">{t("Stai aggiungendo al gruppo di")}</p>
              <div className="flex flex-wrap gap-2">
                {giornata.gruppi.map((gruppo) => (
                  <button key={gruppo.id} type="button" className={chipClass(gruppo.id === gruppoInAggiunta.id)} aria-pressed={gruppo.id === gruppoInAggiunta.id} onClick={() => setGruppoAperto(gruppo.id)}>
                    {nomeGruppo(gruppo)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {gruppoInAggiunta.righe.length + scelti.length > 6 && !senzaLimite(gruppoInAggiunta) ? <p className="text-sm text-warning">{t("Oltre i 6 posti: si può, ma poi scrivi il motivo.")}</p> : null}
          {error ? <Errore className="text-sm">{error}</Errore> : null}
          {modo === "archivio" ? (
            <>
              {delGiorno.length ? (
                <div>
                  <p className="mb-1.5 text-sm">{t("Hanno mandato il modulo per oggi. Tocca i nomi:")}</p>
                  <ul className="grid gap-2">
                    {delGiorno.map((item) => (
                      <li key={item.userId}>
                        <RigaSpunta spuntato={scelti.includes(item.userId)} disabled={busy} onClick={() => spunta(item.userId)} nome={`${item.cognome} ${item.nome}`}>
                          <span className="mt-0.5 block text-xs text-mist">{testoBrevetto(item, t)}</span>
                          {item.periodoInizio && item.periodoFine ? (
                            <span className="mt-0.5 block text-xs text-mist">
                              {t("Periodo: dal {inizio} al {fine}", { inizio: formatDay(item.periodoInizio), fine: formatDay(item.periodoFine) })}
                            </span>
                          ) : null}
                        </RigaSpunta>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-mist">{t("Per oggi nessuno ha ancora mandato il modulo.")}</p>
              )}
              <label className="block text-sm">
                {t("Cerca per cognome")}
                <input value={cerca} onChange={(event) => setCerca(event.target.value)} placeholder={t("Scrivi almeno 2 lettere")} className={inputClass} />
              </label>
              {trovati.length ? (
                <ul className="grid gap-2">
                  {trovati.map((item) => (
                    <li key={item.userId}>
                      <RigaSpunta spuntato={scelti.includes(item.userId)} disabled={busy} onClick={() => spunta(item.userId)} nome={`${item.cognome} ${item.nome}`}>
                        <span className="mt-0.5 block text-xs text-mist">{testoBrevetto(item, t)}</span>
                      </RigaSpunta>
                    </li>
                  ))}
                </ul>
              ) : null}
              {cerca.trim().length >= 2 && trovati.length === 0 ? <p className="text-sm text-mist">{t("Nessuno con questo cognome nell'app.")}</p> : null}
              <button
                type="button"
                className={`min-h-12 w-full rounded-2xl border-[1.5px] border-dashed px-4 text-sm font-medium ${cerca.trim().length >= 2 && trovati.length === 0 ? "border-lagoon text-lagoon" : "border-line text-mist"}`}
                onClick={() => {
                  const parola = cerca.trim();
                  const cognome = parola ? parola.charAt(0).toUpperCase() + parola.slice(1) : "";
                  setManuale((m) => ({ ...m, cognome: m.cognome || cognome }));
                  setAllievo((a) => ({ ...a, cognome: a.cognome || cognome }));
                  setModo("brevetto");
                }}
              >
                {t("Non c'è? Aggiungilo a mano")}
              </button>
              <div className="sticky bottom-0 -mx-1 grid gap-2 bg-deep px-1 pt-2">
                <button
                  type="button"
                  disabled={busy || scelti.length === 0}
                  className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium disabled:opacity-40"
                  onClick={() => void aggiungiScelti(gruppoInAggiunta.id)}
                >
                  {busy
                    ? t("Aggiungo…")
                    : scelti.length === 0
                      ? t("Tocca i nomi da aggiungere")
                      : scelti.length === 1
                        ? t("Aggiungi 1 a {guida}", { guida: nomeGruppo(gruppoInAggiunta) })
                        : t("Aggiungi {n} a {guida}", { n: scelti.length, guida: nomeGruppo(gruppoInAggiunta) })}
                </button>
                <button
                  type="button"
                  className="min-h-11 w-full text-sm text-mist"
                  onClick={() => {
                    setGruppoAperto(null);
                    setCerca("");
                    setScelti([]);
                  }}
                >
                  {t("Chiudi")}
                </button>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="block min-h-11 text-sm text-lagoon" onClick={() => setModo("archivio")}>
                ‹ {t("Torna alla lista")}
              </button>
              <p className="text-sm">{t("Chi è?")}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={chipClass(modo === "brevetto")} aria-pressed={modo === "brevetto"} onClick={() => setModo("brevetto")}>
                  {t("Ha il brevetto")}
                </button>
                <button type="button" className={chipClass(modo === "allievo")} aria-pressed={modo === "allievo"} onClick={() => setModo("allievo")}>
                  {t("È un allievo")}
                </button>
              </div>
              {modo === "brevetto" ? (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <CampoNome nome={t("Cognome")}>
                      <input value={manuale.cognome} onChange={(event) => setManuale({ ...manuale, cognome: event.target.value })} className={inputClass} />
                    </CampoNome>
                    <CampoNome nome={t("Nome")}>
                      <input value={manuale.nome} onChange={(event) => setManuale({ ...manuale, nome: event.target.value })} className={inputClass} />
                    </CampoNome>
                    <CampoNome nome={t("Didattica")}>
                      <input value={manuale.didattica} onChange={(event) => setManuale({ ...manuale, didattica: event.target.value })} className={inputClass} />
                    </CampoNome>
                    <CampoNome nome={t("Livello")}>
                      <input value={manuale.livello} onChange={(event) => setManuale({ ...manuale, livello: event.target.value })} className={inputClass} />
                    </CampoNome>
                    <CampoNome nome={t("Numero brevetto")} className="sm:col-span-2">
                      <input value={manuale.numero} onChange={(event) => setManuale({ ...manuale, numero: event.target.value })} className={inputClass} />
                    </CampoNome>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium"
                    onClick={() => {
                      setBusy(true);
                      setError(null);
                      void aggiungiPartecipante({ data: { id, gruppoId: gruppoInAggiunta.id, userId: "", ...manuale, allievo: false } })
                        .then((next) => {
                          setManuale({ cognome: "", nome: "", didattica: "", livello: "", numero: "" });
                          setCerca("");
                          setModo("archivio");
                          load(next);
                          mostraConferma(t("Aggiunto"));
                        })
                        .catch((reason: unknown) => setError(messaggioErrore(reason, "Non aggiunto.")))
                        .finally(() => setBusy(false));
                    }}
                  >
                    {t("Aggiungi a {guida}", { guida: nomeGruppo(gruppoInAggiunta) })}
                  </button>
                </>
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <CampoNome nome={t("Cognome")}>
                      <input value={allievo.cognome} onChange={(event) => setAllievo({ ...allievo, cognome: event.target.value })} className={inputClass} />
                    </CampoNome>
                    <CampoNome nome={t("Nome")}>
                      <input value={allievo.nome} onChange={(event) => setAllievo({ ...allievo, nome: event.target.value })} className={inputClass} />
                    </CampoNome>
                    <CampoNome nome={t("Corso, se lo sai")} className="sm:col-span-2">
                      <input value={allievo.corso} onChange={(event) => setAllievo({ ...allievo, corso: event.target.value })} className={inputClass} />
                    </CampoNome>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium"
                    onClick={() => {
                      setBusy(true);
                      setError(null);
                      void aggiungiPartecipante({
                        data: { id, gruppoId: gruppoInAggiunta.id, userId: "", cognome: allievo.cognome, nome: allievo.nome, didattica: "", livello: allievo.corso, numero: "", allievo: true },
                      })
                        .then((next) => {
                          setAllievo({ cognome: "", nome: "", corso: "" });
                          setCerca("");
                          setModo("archivio");
                          load(next);
                          mostraConferma(t("Allievo aggiunto"));
                        })
                        .catch((reason: unknown) => setError(messaggioErrore(reason, "Allievo non aggiunto.")))
                        .finally(() => setBusy(false));
                    }}
                  >
                    {t("Aggiungi allievo a {guida}", { guida: nomeGruppo(gruppoInAggiunta) })}
                  </button>
                </>
              )}
            </>
          )}
        </Foglio>
      ) : null}

      {altraGuida ? (
        <Foglio onChiudi={() => setAltraGuida(false)}>
          <h2 className="font-display text-2xl">{t("Un'altra guida")}</h2>
          <div className="flex flex-wrap gap-2">
            {haPassaggio ? null : (
              <button type="button" className={chipClass(false)} disabled={busy} onClick={() => aggiungiGuida("passaggio")}>
                {riva ? t("Senza guida") : t("Supporto Logistico")}
              </button>
            )}
            {guide.filter((item) => !giaGuide.has(item.userId)).map((item) =>
              item.puoUscire ? (
                <button key={item.userId} type="button" className={chipClass(false)} disabled={busy} onClick={() => aggiungiGuida(item.userId)}>
                  {item.cognome} {item.nome}
                </button>
              ) : (
                <span key={item.userId} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm opacity-50">
                  {item.cognome} {item.nome} · {item.motivo.split(". ").map((piece) => t(piece)).join(". ")}
                </span>
              ),
            )}
          </div>
          {error ? <Errore className="text-sm">{error}</Errore> : null}
          <button type="button" className="min-h-12 w-full rounded-full border border-line px-4 text-sm" onClick={() => setAltraGuida(false)}>
            {t("Annulla")}
          </button>
        </Foglio>
      ) : null}

      {gruppoCambio ? (
        <Foglio onChiudi={() => setCambioGuida(null)}>
          <div>
            <h2 className="font-display text-2xl">{t("Cambia guida")}</h2>
            <p className="mt-1 text-sm text-mist">{t("I subacquei di {guida} restano nel gruppo: cambia solo la guida.", { guida: gruppoCambio.guidaNome })}</p>
          </div>
          {guideCambio.length ? (
            <div className="flex flex-wrap gap-2">
              {guideCambio.map((item) =>
                item.puoUscire ? (
                  <button key={item.userId} type="button" className={chipClass(false)} disabled={busy} onClick={() => cambiaGuida(gruppoCambio.id, item.userId)}>
                    {item.cognome} {item.nome}
                  </button>
                ) : (
                  <span key={item.userId} className="inline-flex min-h-11 flex-col justify-center rounded-2xl border border-danger/50 px-4 py-1.5 text-sm opacity-80">
                    <span className="line-through decoration-danger/60">{item.cognome} {item.nome}</span>
                    <span className="text-xs text-danger">{item.motivo.split(". ").map((piece) => t(piece)).join(". ")}</span>
                  </span>
                ),
              )}
            </div>
          ) : (
            <p className="text-sm text-mist">{t("Non ci sono altre guide libere su questa uscita.")}</p>
          )}
          {giaSuAltri ? <p className="text-xs text-mist">{t("Le guide che hanno già un gruppo su questa uscita non compaiono: sposta i subacquei nel loro gruppo.")}</p> : null}
          {error ? <Errore className="text-sm">{error}</Errore> : null}
          <button type="button" className="min-h-12 w-full rounded-full border border-line px-4 text-sm" onClick={() => setCambioGuida(null)}>
            {t("Annulla")}
          </button>
        </Foglio>
      ) : null}

      {rigaPersona ? (
        <Foglio onChiudi={() => setPersona(null)}>
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-lagoon">{t("Solo per questa persona")}</p>
            <h2 className="mt-1 font-display text-2xl">{rigaPersona.cognome} {rigaPersona.nome}</h2>
          </div>
          {nonImmersi.includes(rigaPersona.id) ? (
            <>
              <p className="text-sm text-mist">{t("Segnato come «non si è immerso»: nel registro resta a bordo, senza dati di rientro.")}</p>
              <button
                type="button"
                className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium"
                onClick={() => {
                  setNonImmersi((current) => current.filter((item) => item !== rigaPersona.id));
                  tocca(chiaveRiga(rigaPersona.id));
                  setPersona(null);
                }}
              >
                {t("Si è immerso")}
              </button>
              <button type="button" className="min-h-11 w-full text-sm text-mist" onClick={() => setPersona(null)}>
                {t("Annulla")}
              </button>
            </>
          ) : (
            <>
              <CampiRientro value={bozza} onChange={setBozza} prefisso="persona" />
              <button
                type="button"
                className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium"
                onClick={() => {
                  setRientri((current) => ({ ...current, [rigaPersona.id]: rientroDaComune(bozza) }));
                  setDiversi((current) => (current.includes(rigaPersona.id) ? current : [...current, rigaPersona.id]));
                  tocca(chiaveRiga(rigaPersona.id));
                  setPersona(null);
                }}
              >
                {t("Salva")}
              </button>
              {diversi.includes(rigaPersona.id) ? (
                <button
                  type="button"
                  className="min-h-12 w-full rounded-full border border-line px-4 text-sm"
                  onClick={() => {
                    setDiversi((current) => current.filter((item) => item !== rigaPersona.id));
                    tocca(chiaveRiga(rigaPersona.id));
                    setPersona(null);
                  }}
                >
                  {t("Come gli altri")}
                </button>
              ) : null}
              <button
                type="button"
                className="min-h-12 w-full rounded-full border border-line px-4 text-sm"
                onClick={() => {
                  setNonImmersi((current) => [...new Set([...current, rigaPersona.id])]);
                  setAppello((current) => {
                    const next = { ...current };
                    delete next[rigaPersona.id];
                    return next;
                  });
                  tocca(chiaveRiga(rigaPersona.id));
                  setPersona(null);
                }}
              >
                {t("Non si è immerso")}
              </button>
              <button type="button" className="min-h-11 w-full text-sm text-mist" onClick={() => setPersona(null)}>
                {t("Annulla")}
              </button>
            </>
          )}
        </Foglio>
      ) : null}

      {riapri ? (
        <Foglio onChiudi={() => setRiapri(false)}>
          <h2 className="font-display text-2xl">{t("Riaprire il registro chiuso alle {ora}?", { ora: oraDi(giornata.chiusaDopo) })}</h2>
          <p className="text-sm text-mist">{t("Resta scritto quando era stato chiuso e chi lo ha riaperto.")}</p>
          <button
            type="button"
            disabled={busy}
            className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium"
            onClick={() => {
              setBusy(true);
              setError(null);
              void riapriRegistro({ data: { id } })
                .then((next) => {
                  setRiapri(false);
                  load(next);
                  const su = Object.fromEntries(next.righe.map((row) => [row.id, row.orarioFine || oraAdesso()]));
                  setAppello(su);
                })
                .catch((reason: unknown) => setError(messaggioErrore(reason, "Registro non riaperto.")))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? t("Riapro…") : t("Sì, riapri")}
          </button>
          <button type="button" className="min-h-12 w-full rounded-full border border-line px-4 text-sm" onClick={() => setRiapri(false)}>
            {t("Annulla")}
          </button>
        </Foglio>
      ) : null}

      {conferma ? (
        <Foglio onChiudi={() => setConferma(false)}>
          <h2 className="font-display text-2xl">{t("Eliminare questa uscita? Non si recupera.")}</h2>
          <button type="button" disabled={busy} className="min-h-12 w-full rounded-full bg-danger px-4 font-medium text-ink" onClick={elimina}>
            {busy ? t("Elimino…") : t("Sì, elimina")}
          </button>
          <button type="button" className="min-h-12 w-full rounded-full border border-line px-4 text-sm" onClick={() => setConferma(false)}>
            {t("Annulla")}
          </button>
        </Foglio>
      ) : null}

      {passo ? (
        <VerbaleFoglio
          nomi={giornata.righe.map((row) => `${row.cognome} ${row.nome}`.trim())}
          soloSalva={chiusaDopo}
          busy={busy}
          iniziale={cambiaVerbale && verbale ? verbale : undefined}
          onAnnulla={() => {
            setPasso(null);
            setCambiaVerbale(false);
          }}
          onBene={() => chiudiConVerbale(null)}
          onProblema={() => setPasso("scheda")}
          onSalva={(dato) => chiudiConVerbale(dato)}
          passo={passo}
        />
      ) : null}

      {verbaleConflitto ? (
        <Foglio onChiudi={() => setVerbaleConflitto(null)}>
          <h2 className="font-display text-2xl">{t("C'è un verbale più nuovo")}</h2>
          <p className="text-sm text-mist">{t("Mentre questo telefono era senza rete, il verbale è stato cambiato. Quale tieni?")}</p>
          {verbale ? <VerbaleLetto verbale={verbale} /> : null}
          <button type="button" className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium text-ink" onClick={() => setVerbaleConflitto(null)}>
            {t("Tieni quello già salvato")}
          </button>
          <button
            type="button"
            disabled={busy}
            className="min-h-12 w-full rounded-full border border-line px-4 text-sm"
            onClick={() => {
              const mio = verbaleConflitto;
              setBusy(true);
              void salvaVerbale({ data: { id, ...mio, base: verbale?.aggiornato ?? "", forza: true } })
                .then((salvato) => {
                  setVerbale(salvato);
                  setVerbaleConflitto(null);
                })
                .catch((reason: unknown) => setError(messaggioErrore(reason, "Verbale non salvato.")))
                .finally(() => setBusy(false));
            }}
          >
            {t("Salva quello di questo telefono")}
          </button>
        </Foglio>
      ) : null}
    </div>
  );

  function cambiaGuida(gruppoId: number, guidaUserId: string) {
    setBusy(true);
    setError(null);
    void cambiaGuidaGruppo({ data: { id, gruppoId, guidaUserId } })
      .then((next) => {
        setCambioGuida(null);
        load(next);
        mostraConferma(t("Guida cambiata"));
      })
      .catch((reason: unknown) => setError(messaggioErrore(reason, "Guida non cambiata.")))
      .finally(() => setBusy(false));
  }

  function aggiungiGuida(guidaUserId: string) {
    setBusy(true);
    setError(null);
    void aggiungiGruppoUscita({ data: { id, guidaUserId } })
      .then((next) => {
        setAltraGuida(false);
        load(next);
      })
      .catch((reason: unknown) => setError(messaggioErrore(reason, "Guida non aggiunta.")))
      .finally(() => setBusy(false));
  }
}

const COSE = [
  ["difficolta", "Subacqueo in difficoltà"],
  ["separazione", "Separazione dal gruppo"],
  ["ossigeno", "Usato l'ossigeno"],
  ["altro", "Altro"],
] as const;

const FATTI = [
  ["osservato", "Osservato a bordo"],
  ["ossigeno", "Ossigeno"],
  ["118", "Chiamato il 118"],
  ["terra", "Accompagnato a terra"],
] as const;

function etichettaCosa(id: string): string {
  return COSE.find((voce) => voce[0] === id)?.[1] ?? id;
}

function VerbaleLetto({ verbale }: { verbale: VerbaleUscita }) {
  const t = useT();
  const fatti = verbale.fatto.split(",").filter(Boolean).map((id) => t(FATTI.find((voce) => voce[0] === id)?.[1] ?? id));
  return (
    <section className="mt-5 border-t border-rule pt-4 text-ink">
      <p className="text-xs font-medium uppercase tracking-widest text-lagoon">{t("Verbale")}</p>
      <h2 className="mt-1 text-xl">{t(etichettaCosa(verbale.cosa))}</h2>
      <p className="mt-2 whitespace-pre-wrap text-sm">{verbale.racconto}</p>
      <p className="mt-2 text-sm">{verbale.chi}</p>
      <p className="mt-1 text-sm">{fatti.join(" · ")} · {verbale.ora}</p>
      {verbale.firma ? <FirmaImmagine src={verbale.firma} alt={t("Firma della guida")} className="mt-3 h-24 rounded-xl border border-rule" /> : null}
    </section>
  );
}

function VerbaleFoglio({
  nomi,
  soloSalva,
  busy,
  passo,
  iniziale,
  onAnnulla,
  onBene,
  onProblema,
  onSalva,
}: {
  nomi: string[];
  soloSalva: boolean;
  busy: boolean;
  /** il verbale già salvato, quando lo si cambia */
  iniziale?: VerbaleUscita;
  passo: "domanda" | "scheda";
  onAnnulla: () => void;
  onBene: () => void;
  onProblema: () => void;
  onSalva: (dato: VerbaleUscita) => void;
}) {
  const t = useT();
  const giaChi = (iniziale?.chi ?? "").split(",").map((voce) => voce.trim()).filter(Boolean);
  const [cosa, setCosa] = useState(iniziale?.cosa ?? "");
  const [racconto, setRacconto] = useState(iniziale?.racconto ?? "");
  const [scelti, setScelti] = useState<string[]>(() => giaChi.filter((nome) => nomi.includes(nome)));
  const [extra, setExtra] = useState(() => giaChi.filter((nome) => !nomi.includes(nome)).join(", "));
  const [fatti, setFatti] = useState<string[]>(() => (iniziale?.fatto ?? "").split(",").filter(Boolean));
  const [ora, setOra] = useState(() => {
    if (iniziale?.ora) return iniziale.ora;
    const adesso = new Date();
    return `${String(adesso.getHours()).padStart(2, "0")}:${String(adesso.getMinutes()).padStart(2, "0")}`;
  });
  const [firma, setFirma] = useState(iniziale?.firma ?? "");
  if (passo === "domanda" && !iniziale) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:items-center">
        <div className="w-full max-w-md rounded-card bg-deep p-5">
          <h2 className="text-3xl leading-none">{t("È andato tutto bene?")}</h2>
          <button type="button" disabled={busy} className="mt-5 min-h-14 w-full rounded-full bg-lagoon px-4 text-base font-medium disabled:opacity-60" onClick={onBene}>
            {t("Sì, chiudi")}
          </button>
          <button type="button" disabled={busy} className="mt-3 min-h-14 w-full rounded-full border border-line px-4 text-base font-medium" onClick={onProblema}>
            {t("No, c'è stato un problema")}
          </button>
          <button type="button" className="mt-3 min-h-11 w-full text-sm text-mist" onClick={onAnnulla}>
            {t("Annulla")}
          </button>
        </div>
      </div>
    );
  }
  const chi = [...scelti, extra.trim()].filter(Boolean).join(", ");
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/80 p-3 pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <form
        className="mx-auto max-w-md space-y-4 rounded-card bg-deep p-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSalva({ cosa, racconto: racconto.trim(), chi, fatto: fatti.join(","), ora, firma });
        }}
      >
        <h2 className="text-2xl">{t("Cosa è successo")}</h2>
        <div className="grid grid-cols-2 gap-2">
          {COSE.map((voce) => (
            <button key={voce[0]} type="button" className={`min-h-16 rounded-2xl border px-3 text-left text-sm ${cosa === voce[0] ? "border-lagoon bg-surface font-medium text-foam" : "border-line"}`} onClick={() => setCosa(voce[0])}>
              {t(voce[1])}
            </button>
          ))}
        </div>
        {cosa ? (
          <label className="block text-sm">
            {t("Racconta in due righe")}
            <textarea required value={racconto} onChange={(event) => setRacconto(event.target.value)} className="mt-1 min-h-20 w-full rounded-xl border border-line bg-abyss px-3 py-2" />
          </label>
        ) : null}
        <div>
          <p className="text-sm">{t("Chi")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {nomi.map((nome) => {
              const acceso = scelti.includes(nome);
              return (
                <button key={nome} type="button" className={`min-h-11 rounded-full border px-3 text-sm ${acceso ? "border-lagoon bg-lagoon/15" : "border-line"}`} onClick={() => setScelti((lista) => (acceso ? lista.filter((item) => item !== nome) : [...lista, nome]))}>
                  {nome}
                </button>
              );
            })}
          </div>
          <input value={extra} onChange={(event) => setExtra(event.target.value)} aria-label={t("Aggiungi un nome")} placeholder={t("Aggiungi un nome")} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-abyss px-3" />
        </div>
        <div>
          <p className="text-sm">{t("Cosa avete fatto")}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {FATTI.map((voce) => {
              const acceso = fatti.includes(voce[0]);
              return (
                <button key={voce[0]} type="button" className={`min-h-14 rounded-2xl border px-3 text-left text-sm ${acceso ? "border-lagoon bg-lagoon/15" : "border-line"}`} onClick={() => setFatti((lista) => (acceso ? lista.filter((item) => item !== voce[0]) : [...lista, voce[0]]))}>
                  {t(voce[1])}
                </button>
              );
            })}
          </div>
        </div>
        <label className="block text-sm">
          {t("Ora")}
          <input type="time" required value={ora} onChange={(event) => setOra(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-abyss px-3" />
        </label>
        <FirmaGuida value={firma} onChange={setFirma} />
        <button type="submit" disabled={busy || !cosa || !firma} className="min-h-12 w-full rounded-full bg-lagoon px-4 font-medium disabled:opacity-60">
          {soloSalva ? t("Salva il verbale") : t("Salva e chiudi il registro")}
        </button>
        <button type="button" className="min-h-11 w-full text-sm text-mist" onClick={onAnnulla}>
          {t("Annulla")}
        </button>
      </form>
    </div>
  );
}

function FirmaGuida({ value, onChange }: { value: string; onChange: (firma: string) => void }) {
  const t = useT();
  const [nuova, setNuova] = useState(false);
  return (
    <div>
      {value && !nuova ? <FirmaImmagine src={value} alt={t("Firma della guida")} className="h-24 rounded-xl border border-line" /> : null}
      <TappetoFirmaDito
        etichetta={t("Firma della guida")}
        onChange={(data, tratti) => {
          setNuova(true);
          onChange(tratti > 0 ? data : "");
        }}
      />
    </div>
  );
}
