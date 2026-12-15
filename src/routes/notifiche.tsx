import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { NotaRichiesta } from "@/components/gestione";
import { listNotices, markAllNoticesRead, markNoticeRead, accettaCondivisione, rifiutaCondivisione, firmaConvalida, type Notice } from "@/lib/fondale.functions";
import { leggiPreferenzeAvvisi, pulisciAvvisiLetti, salvaPreferenzeAvvisi, type PreferenzeAvvisi } from "@/lib/avvisi.functions";
import { TIPI_AVVISO, iconaAvviso, tipoAvviso } from "@/lib/avvisi-tipi";
import { attivaNotificheTelefono, ascoltaNotificheTelefono, disattivaNotificheTelefono, notificheTelefonoAttive } from "@/lib/push-client";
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
    // La pagina si aggiorna da sola mentre è aperta (ogni 30 secondi, e quando torni sull'app).
    const ogni = window.setInterval(() => {
      if (document.visibilityState === "visible") void carica();
    }, 30_000);
    const torna = () => {
      if (document.visibilityState === "visible") void carica();
    };
    document.addEventListener("visibilitychange", torna);
    return () => {
      vivo.current = false;
      window.clearInterval(ogni);
      document.removeEventListener("visibilitychange", torna);
    };
  }, [carica, frame.profile?.userId]);

  async function markAll() {
    if (busy || !items?.some((item) => !item.read)) return;
    const snapshot = items;
    setBusy(true);
    setError(null);
    setItems(items.map((item) => ({ ...item, read: true })));
    try {
      await markAllNoticesRead({ data: { vista } });
      await frame.refresh();
    } catch (reason) {
      setItems(snapshot);
      setError(messaggioErrore(reason, "Non riesco a segnarli come letti."));
    } finally {
      setBusy(false);
    }
  }

  async function pulisci() {
    setBusy(true);
    setError(null);
    try {
      const { tolti } = await pulisciAvvisiLetti();
      setPulito(tolti ? t("Tolti {n} avvisi letti.", { n: tolti }) : t("Niente da togliere: gli avvisi letti hanno meno di 30 giorni."));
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
    if (item.link) {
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
    if (item.title === "Immersione validata" || item.title === "Immersione condivisa") {
      await navigate({ to: "/logbook", search: { nuova: undefined, condivisione: undefined } });
      return;
    }
    if (item.title === "Scadenza" || item.title === "Iscrizione socio in scadenza") {
      router.history.push("/personale");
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
        : "Immersioni condivise e da convalidare, schede lette, viaggi, comunicazioni del diving e scadenze.";
  const vuoto = vista === "gestore" ? "Nessuna richiesta e nessuna iscrizione." : vista === "scuola" ? "Nessuna registrazione nuova." : "Nessun avviso, per ora.";

  if (!allowed) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl">{t("Avvisi")}</h1>
        <p className="mt-3 text-sm text-mist">{t("Questi avvisi non sono i tuoi.")}</p>
      </div>
    );
  }

  const pending = items?.some((item) => !item.read) ?? false;
  const fare = (items ?? []).filter(daFare);
  const resto = (items ?? []).filter((item) => !daFare(item));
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
          <span className="shrink-0 text-[11px] text-mist">{orario(item, adesso)}</span>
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
                  setError(messaggioErrore(reason, "Non validata."));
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
                <button type="button" disabled={shareBusy === item.shareId} className="min-h-11 rounded-full bg-tide px-4 text-sm font-medium text-white disabled:opacity-60" onClick={() => void rispondi(item, "salva")}>{t("Salva")}</button>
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">{t("Avvisi")}</h1>
          <p className="mt-2 text-sm text-mist">{t(intro)}</p>
        </div>
        <button
          type="button"
          disabled={busy || !pending}
          className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-50"
          onClick={() => void markAll()}
        >
          {busy ? t("Segno…") : pending ? t("Segna letti") : t("Già letti")}
        </button>
      </div>
      {error ? <p className="mt-3 text-sm text-brass">{error}</p> : null}
      {items === null ? <p className="mt-6 text-sm text-mist">{t("Controllo gli avvisi…")}</p> : null}
      {items && items.length === 0 ? <p className="mt-6 text-sm text-mist">{t(vuoto)}</p> : null}

      {fare.length ? (
        <section className="mt-5 rounded-2xl border border-brass/50 bg-brass/5 px-3">
          <h2 className="pt-3 text-sm font-medium text-brass">{t("Da fare")} · {fare.length}</h2>
          <ul className="divide-y divide-line">{fare.map(riga)}</ul>
        </section>
      ) : null}

      {perGiorno.map((g) => (
        <section key={g.nome} className="mt-5">
          <h2 className="text-xs uppercase tracking-wide text-mist">{t(g.nome)}</h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">{g.voci.map(voce)}</ul>
        </section>
      ))}

      {items && items.length ? (
        <div className="mt-5">
          <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-50" onClick={() => void pulisci()}>
            {t("Pulisci letti")}
          </button>
          <p className="mt-1 text-xs text-mist">{pulito ?? t("Toglie dalla lista gli avvisi già letti più vecchi di 30 giorni.")}</p>
        </div>
      ) : null}

      <SulTelefono />
    </div>
  );
}

const ORE = Array.from({ length: 24 }, (_, h) => h);

/** Cosa fa suonare il telefono: per tipo, e le ore di silenzio. */
function SulTelefono() {
  const t = useT();
  const [acceso, setAcceso] = useState(false);
  const [pref, setPref] = useState<PreferenzeAvvisi | null>(null);
  const [busy, setBusy] = useState(false);
  const [nota, setNota] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setAcceso(notificheTelefonoAttive());
    sync();
    void leggiPreferenzeAvvisi().then(setPref).catch(() => undefined);
    return ascoltaNotificheTelefono(sync);
  }, []);

  async function salva(nuove: PreferenzeAvvisi) {
    const prima = pref;
    setPref(nuove);
    setNota(null);
    try {
      await salvaPreferenzeAvvisi({ data: nuove });
    } catch (reason) {
      setPref(prima);
      setNota(messaggioErrore(reason, "Scelta non salvata."));
    }
  }

  function telefono() {
    setBusy(true);
    setNota(null);
    const run = acceso ? disattivaNotificheTelefono().then(() => null) : attivaNotificheTelefono();
    void run
      .then((message) => {
        setAcceso(notificheTelefonoAttive());
        if (message) setNota(t(message));
      })
      .catch(() => setNota(t("Non riesco a cambiare le notifiche. Su iPhone l'app va aperta dalla Home.")))
      .finally(() => setBusy(false));
  }

  return (
    <details className="mt-8 rounded-2xl border border-line p-3">
      <summary className="min-h-11 cursor-pointer content-center text-base">{t("Sul telefono")}</summary>
      <button
        type="button"
        disabled={busy}
        className={`mt-2 min-h-11 rounded-full px-5 text-sm font-medium disabled:opacity-60 ${acceso ? "bg-lagoon text-ink" : "border border-line"}`}
        onClick={telefono}
      >
        {busy ? t("Attendo…") : acceso ? t("Notifiche accese") : t("Attiva le notifiche")}
      </button>
      {pref ? (
        <>
          <p className="mt-4 text-sm">{t("Cosa ti arriva")}</p>
          <ul className="mt-1 divide-y divide-line">
            {TIPI_AVVISO.map((tipo) => {
              const on = !pref.spenti.includes(tipo.id);
              return (
                <li key={tipo.id}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3">
                    <span aria-hidden className="text-lg">{tipo.icona}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">{t(tipo.nome)}</span>
                      <span className="block text-xs text-mist">{t(tipo.spiega)}</span>
                    </span>
                    <input
                      type="checkbox"
                      className="size-5 accent-lagoon"
                      checked={on}
                      onChange={() => void salva({ ...pref, spenti: on ? [...pref.spenti, tipo.id] : pref.spenti.filter((x) => x !== tipo.id) })}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
          <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3">
            <span aria-hidden className="text-lg">🌙</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm">{t("Ore di silenzio")}</span>
              <span className="block text-xs text-mist">{t("Il telefono non suona. Gli avvisi restano qui e li vedi dopo.")}</span>
            </span>
            <input type="checkbox" className="size-5 accent-lagoon" checked={pref.silenzio} onChange={() => void salva({ ...pref, silenzio: !pref.silenzio })} />
          </label>
          {pref.silenzio ? (
            <div className="flex items-center gap-2 pl-9 text-sm">
              <span>{t("dalle")}</span>
              <select aria-label={t("Inizio silenzio")} className="min-h-11 rounded-xl border border-line bg-surface px-2" value={pref.da} onChange={(e) => void salva({ ...pref, da: Number(e.target.value) })}>
                {ORE.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
              </select>
              <span>{t("alle")}</span>
              <select aria-label={t("Fine silenzio")} className="min-h-11 rounded-xl border border-line bg-surface px-2" value={pref.a} onChange={(e) => void salva({ ...pref, a: Number(e.target.value) })}>
                {ORE.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
              </select>
            </div>
          ) : null}
        </>
      ) : null}
      {nota ? <p className="mt-2 text-sm text-brass">{nota}</p> : null}
    </details>
  );
}

function FirmaConvalida({ item, busy, onFatta }: { item: Notice; busy: boolean; onFatta: (firma: string) => Promise<void> }) {
  const t = useT();
  const [firma, setFirma] = useState("");
  const [tratti, setTratti] = useState(0);
  const attesa = item.shareStato === "inviata" || item.shareStato === "";
  return (
    <div>
      <p className="mt-1 text-sm">{item.body}</p>
      {item.shareStato === "firmata" ? <p className="mt-2 text-sm text-lagoon">{t("Validata")}</p> : item.shareStato === "sostituita" ? <p className="mt-2 text-sm text-mist">{t("Questa richiesta non è più in attesa.")}</p> : attesa ? (
        <>
          <TappetoAvviso onChange={(data, n) => { setFirma(data); setTratti(n); }} />
          <button
            type="button"
            disabled={busy || tratti < 1}
            className="mt-3 min-h-12 w-full rounded-full bg-brass px-4 text-sm font-medium text-ink disabled:opacity-60"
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
  const t = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const tratti = useRef(0);
  const attivo = useRef(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * 2));
    canvas.height = Math.max(1, Math.floor(rect.height * 2));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(2, 2);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#f3efe4";
  }, []);

  function punto(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = ref.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function giu(event: PointerEvent<HTMLCanvasElement>) {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    attivo.current = true;
    const dove = punto(event);
    ctx.beginPath();
    ctx.moveTo(dove.x, dove.y);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function muovi(event: PointerEvent<HTMLCanvasElement>) {
    if (!attivo.current) return;
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const dove = punto(event);
    ctx.lineTo(dove.x, dove.y);
    ctx.stroke();
    tratti.current += 1;
  }

  function su() {
    if (!attivo.current || !ref.current) return;
    attivo.current = false;
    onChange(ref.current.toDataURL("image/png"), tratti.current);
  }

  return (
    <div className="mt-3">
      <p className="mb-1 text-sm text-mist">{t("Firma col dito")}</p>
      <canvas ref={ref} className="h-36 w-full touch-none rounded-xl border border-line bg-abyss" onPointerDown={giu} onPointerMove={muovi} onPointerUp={su} onPointerCancel={su} />
    </div>
  );
}
