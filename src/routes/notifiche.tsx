import { TappetoFirmaDito } from "@/components/firma-dito";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { FondaleVuoto, TiraGiu } from "@/components/bello";
import { NotaRichiesta } from "@/components/gestione";
import { listNotices, markNoticeRead, markNoticesSeen, type Notice } from "@/lib/fondale.functions";
import { accettaCondivisione, rifiutaCondivisione, firmaConvalida } from "@/lib/logbook.functions";
import { pulisciAvvisiLetti } from "@/lib/avvisi.functions";
import { iconaAvviso, tipoAvviso } from "@/lib/avvisi-tipi";
import { isStaff } from "@/lib/forms";
import { formatWhen, localeFormato } from "@/lib/format";
import { messaggioErrore, useT } from "@/lib/i18n";

export const Route = createFileRoute("/notifiche")({ component: Page });

function Page() {
  return (
    <AppFrame>
      <Notices />
    </AppFrame>
  );
}

/** 25/12/2026: gli avvisi dell'altra area non si perdono: «Hai 2 avvisi in Staff. Passa a Staff per aprirli?» */
function AltraArea() {
  const t = useT();
  const frame = useFondale();
  const vista = vistaDi(frame);
  const lato = frame.owner ? t("Titolare") : t("Staff");
  const altre: { n: number; nome: string; vai: () => void }[] = [];
  if (vista !== "scuola" && (frame.owner || isStaff(frame.profile?.role)) && frame.unread > 0) {
    altre.push({ n: frame.unread, nome: lato, vai: () => { frame.setComeCliente(false); frame.setVista("club"); } });
  }
  if (vista !== "sub" && (frame.owner || isStaff(frame.profile?.role) || frame.platform) && frame.unreadSub > 0) {
    altre.push({ n: frame.unreadSub, nome: t("Subacqueo"), vai: () => frame.setComeCliente(true) });
  }
  if (vista !== "gestore" && frame.platform && frame.unreadGestore > 0) {
    altre.push({ n: frame.unreadGestore, nome: t("Gestore"), vai: () => { frame.setComeCliente(false); frame.setVista("gestione"); } });
  }
  if (!altre.length) return null;
  return (
    <div className="mt-3 space-y-2">
      {altre.map((area) => (
        <div key={area.nome} className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-warning/60 px-4 py-3 text-sm">
          <span>{area.n === 1 ? t("Hai 1 avviso in «{area}».", { area: area.nome }) : t("Hai {n} avvisi in «{area}».", { n: area.n, area: area.nome })}</span>
          <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium" onClick={area.vai}>
            {t("Passa a {area}", { area: area.nome })}
          </button>
        </div>
      ))}
    </div>
  );
}

function vistaDi(frame: ReturnType<typeof useFondale>): "gestore" | "scuola" | "sub" {
  const comeCliente = (frame.owner || isStaff(frame.profile?.role) || frame.platform) && frame.comeCliente;
  const gestore = frame.platform && !comeCliente && frame.vista !== "club";
  const scuola = !comeCliente && frame.desk && !gestore;
  return gestore ? "gestore" : scuola ? "scuola" : "sub";
}

/* ---------- Avvisi migliori (sua scelta del 15/12/2026) ---------- */

const DA_GUARDARE = new Set(["Punto da controllare", "Foto candidata per il catalogo", "Richiesta mezzo nautico"]);

/** Le cose che aspettano una risposta: vanno in «Da fare», sopra a tutto. */
function daFare(item: Notice): boolean {
  if (item.kind === "convalida") return item.shareStato === "inviata" || item.shareStato === "";
  if (item.kind === "condivisione") return item.shareStato === "inviata";
  if (item.kind === "affiliazione") return true;
  if (item.title === "Invia moduli viaggio") return !item.read;
  return !item.read && DA_GUARDARE.has(item.title);
}

function quando(item: Notice): Date {
  return new Date(item.createdAt);
}

function giornoDi(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function gruppoGiorno(d: Date, adesso: Date): "Oggi" | "Ieri" | "Questa settimana" | "Prima" {
  const oggi = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate());
  const giorni = Math.round((oggi.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  return giorni <= 0 ? "Oggi" : giorni === 1 ? "Ieri" : giorni < 7 ? "Questa settimana" : "Prima";
}

/** Ora corta: oggi e ieri solo l'ora, in settimana il giorno, prima la data. */
function orario(item: Notice, adesso: Date): string {
  const d = quando(item);
  if (Number.isNaN(d.getTime())) return formatWhen(item.createdAt);
  const g = gruppoGiorno(d, adesso);
  const ora = d.toLocaleTimeString(localeFormato(), { hour: "2-digit", minute: "2-digit" });
  if (g === "Oggi" || g === "Ieri") return ora;
  if (g === "Questa settimana") return `${d.toLocaleDateString(localeFormato(), { weekday: "short" })} ${ora}`;
  return d.toLocaleDateString(localeFormato(), { day: "numeric", month: "short", year: d.getFullYear() === adesso.getFullYear() ? undefined : "numeric" });
}

type Voce = { tipo: "una"; item: Notice } | { tipo: "gruppo"; chiave: string; items: Notice[] };

/** Avvisi uguali arrivati a poca distanza (entro un'ora, stesso giorno) diventano una riga sola. */
function raggruppa(items: Notice[]): Voce[] {
  const voci: Voce[] = [];
  for (const item of items) {
    const unibile = item.kind !== "condivisione" && item.kind !== "convalida" && item.kind !== "affiliazione" && item.title !== "Comunicazione ai soci";
    const ultima = voci[voci.length - 1];
    const primo = ultima ? (ultima.tipo === "una" ? ultima.item : ultima.items[0]) : null;
    if (
      unibile &&
      primo &&
      primo.title === item.title &&
      primo.kind === item.kind &&
      giornoDi(quando(primo)) === giornoDi(quando(item)) &&
      quando(primo).getTime() - quando(item).getTime() <= 3600_000
    ) {
      if (ultima.tipo === "una") voci[voci.length - 1] = { tipo: "gruppo", chiave: `g${primo.id}`, items: [primo, item] };
      else ultima.items.push(item);
      continue;
    }
    voci.push({ tipo: "una", item });
  }
  return voci;
}

function Notices() {
  const t = useT();
  const frame = useFondale();
  const navigate = useNavigate();
  const router = useRouter();
  const vista = vistaDi(frame);
  const [items, setItems] = useState<Notice[] | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aperti, setAperti] = useState<Set<string>>(new Set());
  const [pulito, setPulito] = useState<string | null>(null);
  const vivo = useRef(true);

  const carica = useCallback(async () => {
    try {
      const result = await listNotices({ data: { vista } });
      if (!vivo.current) return;
      setAllowed(result.allowed);
      setItems(result.items);
    } catch {
      if (vivo.current) setItems((ora) => ora ?? []);
    }
  }, [vista]);

  useEffect(() => {
    vivo.current = true;
    void carica();
    // La pagina si aggiorna da sola mentre è aperta: ogni minuto, quando torni sull'app e subito quando sul telefono
    // arriva una notifica (il service worker avvisa la pagina).
    const ogni = window.setInterval(() => {
      if (document.visibilityState === "visible") void carica();
    }, 60_000);
    const torna = () => {
      if (document.visibilityState === "visible") void carica();
    };
    let coda = 0;
    const notifica = (event: MessageEvent) => {
      if ((event.data as { tipo?: unknown } | null)?.tipo !== "tritone-avviso") return;
      window.clearTimeout(coda);
      coda = window.setTimeout(torna, 1200);
    };
    document.addEventListener("visibilitychange", torna);
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", notifica);
    return () => {
      vivo.current = false;
      window.clearInterval(ogni);
      window.clearTimeout(coda);
      document.removeEventListener("visibilitychange", torna);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", notifica);
    };
  }, [carica, frame.profile?.userId]);

  // Avvisi visti (sua scelta del 15/12/2026): aperta la pagina, quelli nuovi si segnano letti da soli,
  // tranne quelli «Da fare». In questa visita restano col pallino, così si vede cosa era nuovo.
  const [nuoviOra, setNuoviOra] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (!items) return;
    const ids = items.filter((item) => !item.read && !daFare(item)).map((item) => item.id);
    if (!ids.length) return;
    const timer = window.setTimeout(() => {
      setNuoviOra((ora) => new Set([...ora, ...ids]));
      void markNoticesSeen({ data: { ids } })
        .then(() => frame.refresh())
        .catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pulisci() {
    setBusy(true);
    setError(null);
    try {
      const { tolti } = await pulisciAvvisiLetti();
      setPulito(tolti === 1 ? t("Cancellato 1 avviso vecchio.") : tolti ? t("Cancellati {n} avvisi vecchi.", { n: tolti }) : t("Niente da cancellare: gli avvisi letti hanno meno di 30 giorni."));
      await carica();
    } catch (reason) {
      setError(messaggioErrore(reason, "Non riesco a pulire gli avvisi."));
    } finally {
      setBusy(false);
    }
  }

  async function segnaLetto(item: Notice): Promise<boolean> {
    if (item.read) return true;
    setItems((current) => current?.map((row) => (row.id === item.id ? { ...row, read: true } : row)) ?? current);
    try {
      await markNoticeRead({ data: { id: item.id } });
      await frame.refresh();
      return true;
    } catch (reason) {
      setItems((current) => current?.map((row) => (row.id === item.id ? { ...row, read: false } : row)) ?? current);
      setError(messaggioErrore(reason, "Non riesco a segnarlo come letto."));
      return false;
    }
  }

  async function openNotice(item: Notice) {
    if (!(await segnaLetto(item))) return;
    if (item.title === "Comunicazione ai soci") {
      apriChiudi(`c${item.id}`);
      return;
    }
    // «Nuovo staff» porta alla lista dello staff, che vede solo il titolare (staff a terra, 20/12/2026)
    if (item.link && !(item.title === "Nuovo staff" && !frame.owner)) {
      router.history.push(item.link);
      return;
    }
    if (item.title === "Invia moduli viaggio" && item.shareId) {
      await navigate({ to: "/attivita-soci", search: { id: undefined, club: undefined, socio: false, viaggio: item.shareId, invio: true } });
      return;
    }
    if (item.kind === "scheda" && item.submissionId > 0) {
      await navigate({ to: "/scheda/$id", params: { id: String(item.submissionId) } });
      return;
    }
    if (item.title === "Punto da controllare") {
      await navigate({ to: "/punti-gestore", search: { punto: undefined } });
      return;
    }
    if (item.title === "Foto candidata per il catalogo") {
      await navigate({ to: "/catalogo-foto" });
      return;
    }
    if (item.title === "Immersione convalidata" || item.title === "Immersione validata" || item.title === "Immersione condivisa") {
      await navigate({ to: "/logbook", search: { nuova: undefined, condivisione: undefined } });
      return;
    }
    if (item.title === "Scadenza" || item.title === "Iscrizione socio in scadenza") {
      router.history.push("/personale");
      return;
    }
    // Pannello gestore: le notifiche del gestore aprono la linguetta giusta (19/12/2026).
    if (vista === "gestore" && (item.kind === "abbandono" || item.kind === "affiliazione" || item.title === "Richiesta mezzo nautico")) {
      await navigate({ to: "/", search: { sezione: "oggi" } });
      return;
    }
    if (vista === "gestore" && item.title === "Nuova iscrizione") {
      await navigate({ to: "/", search: { sezione: "persone" } });
      return;
    }
    if (item.kind === "abbandono" || item.kind === "affiliazione" || item.title === "Richiesta mezzo nautico" || item.title === "Nuovo staff") {
      await navigate({ to: "/" });
      return;
    }
    if (item.kind === "esito" && item.title === "Codice pronto") {
      await navigate({ to: "/profilo", search: { scuola: false } });
    }
  }

  function apriChiudi(chiave: string) {
    setAperti((ora) => {
      const nuovo = new Set(ora);
      if (nuovo.has(chiave)) nuovo.delete(chiave);
      else nuovo.add(chiave);
      return nuovo;
    });
  }

  async function rispondi(item: Notice, azione: "salva" | "modifica" | "rifiuta") {
    if (!item.shareId || shareBusy) return;
    if (azione === "modifica") {
      await navigate({ to: "/logbook", search: { nuova: undefined, condivisione: item.shareId } });
      return;
    }
    setShareBusy(item.shareId);
    setError(null);
    try {
      if (azione === "salva") await accettaCondivisione({ data: { id: item.shareId } });
      else await rifiutaCondivisione({ data: { id: item.shareId } });
      setItems((current) => current?.map((row) => (row.id === item.id ? { ...row, read: true, shareStato: azione === "salva" ? "salvata" : "rifiutata" } : row)) ?? current);
      await frame.refresh();
    } catch (reason) {
      setError(messaggioErrore(reason, azione === "salva" ? "Immersione non salvata." : "Non rifiutata."));
    } finally {
      setShareBusy(null);
    }
  }

  const intro =
    vista === "gestore"
      ? "Richieste di apertura diving, iscrizioni nuove, punti da controllare e foto candidate per il catalogo."
      : vista === "scuola"
        ? "Moduli nuovi, staff, iscrizioni alle attività e immersioni da convalidare."
        : "Immersioni condivise e da convalidare, moduli letti, viaggi, comunicazioni del diving e scadenze.";
  const vuoto = vista === "gestore" ? "Nessuna richiesta e nessuna iscrizione." : "Nessun avviso, per ora.";

  if (!allowed) {
    return (
      <div className="mx-auto max-w-3xl">
        <IndietroHome />
        <h1 className="mt-2 text-3xl leading-none">{t("Avvisi")}</h1>
        <p className="mt-3 text-sm text-mist">{t("Questi avvisi non sono i tuoi.")}</p>
      </div>
    );
  }

  const fare = (items ?? []).filter(daFare);
  const resto = (items ?? []).filter((item) => !daFare(item)).map((item) => (nuoviOra.has(item.id) ? { ...item, read: false } : item));
  const adesso = new Date();
  const GIORNI = ["Oggi", "Ieri", "Questa settimana", "Prima"] as const;
  const perGiorno = GIORNI.map((nome) => ({ nome, voci: raggruppa(resto.filter((item) => gruppoGiorno(quando(item), adesso) === nome)) })).filter((g) => g.voci.length);

  const testa = (item: Notice, extra?: ReactNode) => (
    <span className="flex items-start gap-3">
      <span aria-hidden className="relative mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-abyss text-lg">
        {iconaAvviso(tipoAvviso(item.title, item.link))}
        {!item.read ? <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-ink bg-lagoon" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`text-sm ${item.read ? "" : "font-medium"}`}>{extra ?? (item.title ? t(item.title) : "")}</span>
          <span className="shrink-0 text-xs text-mist">{orario(item, adesso)}</span>
        </span>
        {!item.read ? <span className="sr-only">{t("nuovo")}</span> : null}
      </span>
    </span>
  );

  const corpo = (item: Notice) => {
    if (item.kind === "affiliazione") return <p className="mt-1 text-sm">{item.persona}{item.divingNome ? ` · ${item.divingNome}` : ""}</p>;
    if (item.kind === "iscrizione" || item.kind === "abbandono") return <p className="mt-1 text-sm">{t(item.body)}</p>;
    if (item.title === "Comunicazione ai soci") {
      const [prima, ...altro] = item.body.split("\n");
      const aperto = aperti.has(`c${item.id}`);
      return (
        <>
          <p className="mt-1 text-sm">{prima}</p>
          {altro.length ? (
            aperto ? (
              <p className="mt-1 whitespace-pre-wrap text-sm text-mist">{altro.join("\n")}</p>
            ) : (
              <p className="mt-1 line-clamp-2 text-sm text-mist">{altro.join(" ")}</p>
            )
          ) : null}
          <span className="mt-1 block text-xs text-lagoon">{aperto ? t("Chiudi") : t("Leggi tutto")}</span>
        </>
      );
    }
    return (
      <>
        {item.divingNome ? <p className="mt-1 text-sm">{item.divingNome}</p> : null}
        {item.body ? <p className="mt-1 text-sm text-mist">{t(item.body)}</p> : null}
      </>
    );
  };

  const riga = (item: Notice) => (
    <li key={item.id} className="py-3">
      {item.kind === "convalida" ? (
        <div>
          {testa(item, t("Convalida immersione"))}
          <div className="pl-12">
            <FirmaConvalida
              item={item}
              busy={shareBusy === item.convalidaId}
              onFatta={async (firma) => {
                if (!item.convalidaId || shareBusy) return;
                setShareBusy(item.convalidaId);
                setError(null);
                try {
                  await firmaConvalida({ data: { id: item.convalidaId, firma } });
                  if (!item.read) await markNoticeRead({ data: { id: item.id } });
                  setItems((current) => current?.map((row) => (row.id === item.id ? { ...row, read: true, shareStato: "firmata" } : row)) ?? current);
                  await frame.refresh();
                } catch (reason) {
                  setError(messaggioErrore(reason, "Non convalidata."));
                } finally {
                  setShareBusy(null);
                }
              }}
            />
          </div>
        </div>
      ) : item.kind === "condivisione" ? (
        <div>
          {testa(item, t("Immersione condivisa"))}
          <div className="pl-12">
            <p className="mt-1 text-sm">{t("Hai ricevuto un'immersione da {nome}. Vuoi salvarla nel tuo Logbook?", { nome: item.persona })}</p>
            {item.shareStato === "inviata" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={shareBusy === item.shareId} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void rispondi(item, "salva")}>{t("Salva")}</button>
                <button type="button" disabled={shareBusy === item.shareId} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60" onClick={() => void rispondi(item, "modifica")}>{t("Modifica")}</button>
                <button type="button" disabled={shareBusy === item.shareId} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60" onClick={() => void rispondi(item, "rifiuta")}>{t("Rifiuta")}</button>
              </div>
            ) : item.shareStato === "salvata" ? <p className="mt-2 text-sm text-lagoon">{t("Salvata")}</p> : item.shareStato === "rifiutata" ? <p className="mt-2 text-sm text-mist">{t("Rifiutata")}</p> : null}
          </div>
        </div>
      ) : (
        <button type="button" className="block w-full text-left" onClick={() => void openNotice(item)}>
          {testa(item)}
          <span className="block pl-12">{corpo(item)}</span>
        </button>
      )}
      {item.kind === "affiliazione" ? (
        <div className="pl-12">{item.nota ? <NotaRichiesta nota={item.nota} /> : <p className="mt-1 text-sm text-mist">{t("Anagrafica non indicata.")}</p>}</div>
      ) : null}
    </li>
  );

  const voce = (v: Voce) => {
    if (v.tipo === "una") return riga(v.item);
    const primo = v.items[0];
    const aperto = aperti.has(v.chiave);
    const nonLetti = v.items.filter((i) => !i.read).length;
    return (
      <li key={v.chiave} className="py-3">
        <button type="button" aria-expanded={aperto} className="block w-full text-left" onClick={() => apriChiudi(v.chiave)}>
          {testa({ ...primo, read: nonLetti === 0 }, `${v.items.length} × ${t(primo.title)}`)}
          <span className="block pl-12 text-xs text-lagoon">{aperto ? t("Chiudi") : t("Vedi tutti")}</span>
        </button>
        {aperto ? <ul className="ml-12 mt-2 divide-y divide-line border-t border-line">{v.items.map(riga)}</ul> : null}
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl">
      <TiraGiu onAggiorna={carica} testi={{ tira: t("Tira giù per aggiornare"), lascia: t("Lascia per aggiornare"), aggiorno: t("Aggiorno…") }} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <IndietroHome />
          <h1 className="mt-2 text-3xl leading-none">{t("Avvisi")}</h1>
          <p className="mt-2 text-sm text-mist">{t(intro)}</p>
        </div>
      </div>
      <AltraArea />
      {/* in cima, così non si perdono in fondo alla lista (sua scelta del 15/12/2026) */}
      <div className="mt-3 flex items-center gap-2">
        {items && items.length ? (
          <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-50" onClick={() => void pulisci()}>
            {t("Cancella avvisi vecchi")}
          </button>
        ) : null}
        <Link
          to="/profilo"
          search={{ scuola: false, apri: "notifiche" }}
          aria-label={t("Impostazioni delle notifiche")}
          title={t("Impostazioni delle notifiche")}
          className="ml-auto grid size-11 shrink-0 place-items-center rounded-full border border-line text-lg"
        >
          <span aria-hidden>⚙</span>
        </Link>
      </div>
      {items && items.length ? <p className="mt-1 text-xs text-mist">{pulito ?? t("Toglie dalla lista gli avvisi già letti più vecchi di 30 giorni.")}</p> : null}
      {error ? <Errore className="mt-3 text-sm">{error}</Errore> : null}
      {items === null ? <p className="mt-6 text-sm text-mist">{t("Controllo gli avvisi…")}</p> : null}
      {items && items.length === 0 ? <FondaleVuoto className="mt-6" chi="conchiglia" titolo={t(vuoto)} /> : null}

      {fare.length ? (
        <section className="mt-5 rounded-2xl border border-warning/50 bg-warning/5 px-3">
          <h2 className="pt-3 text-sm font-medium text-warning">{t("Da fare")} · {fare.length}</h2>
          <ul className="divide-y divide-line">{fare.map(riga)}</ul>
        </section>
      ) : null}

      {perGiorno.map((g) => (
        <section key={g.nome} className="mt-5">
          <h2 className="text-xs uppercase tracking-wide text-mist">{t(g.nome)}</h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">{g.voci.map(voce)}</ul>
        </section>
      ))}


    </div>
  );
}

/** Cosa fa suonare il telefono: per tipo, e le ore di silenzio. */
function FirmaConvalida({ item, busy, onFatta }: { item: Notice; busy: boolean; onFatta: (firma: string) => Promise<void> }) {
  const t = useT();
  const [firma, setFirma] = useState("");
  const [tratti, setTratti] = useState(0);
  const attesa = item.shareStato === "inviata" || item.shareStato === "";
  return (
    <div>
      <p className="mt-1 text-sm">{item.body}</p>
      {item.shareStato === "firmata" ? <p className="mt-2 text-sm text-lagoon">{t("Convalidata")}</p> : item.shareStato === "sostituita" ? <p className="mt-2 text-sm text-mist">{t("Questa richiesta non è più in attesa.")}</p> : attesa ? (
        <>
          <TappetoAvviso onChange={(data, n) => { setFirma(data); setTratti(n); }} />
          <button
            type="button"
            disabled={busy || tratti < 1}
            className="mt-3 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60"
            onClick={() => void onFatta(firma)}
          >
            {busy ? t("Salvo…") : t("Conferma")}
          </button>
        </>
      ) : null}
    </div>
  );
}

function TappetoAvviso({ onChange }: { onChange: (data: string, tratti: number) => void }) {
  return <TappetoFirmaDito onChange={onChange} />;
}
