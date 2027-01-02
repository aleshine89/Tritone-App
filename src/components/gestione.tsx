import { Errore } from "@/components/errore";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useFondale } from "@/components/app-frame";
import { AccountGestore, PianoScuola } from "@/components/account-gestore";
import { ClubLogo } from "@/components/club-logo";
import { inviaCodiceAffiliazione, listAffiliazioni, contaCollegati, type Affiliazione, type ScuolaAffiliata } from "@/lib/fondale.functions";
import { listChiusure, listRichiesteMezzo, listScuole, openOwnDiving, scaricaDatabaseGestore, caricaDatabaseGestore, setScuolaStato, eliminaScuola, tieniScuola, confermaMezzoNautico, elencoAbbonamenti, confrontaModuliUtente, ripristinaModuliUtente, type ChiusuraScuola, type RichiestaMezzo, type DivingPiano, type AccountGestore as AccountRiga, type ModuloMancante } from "@/lib/gestore.functions";
import { formByKey } from "@/lib/forms";
import { formatDay } from "@/lib/format";
import { messaggioErrore, useT, type Traduci } from "@/lib/i18n";
import { RegistroPagamenti } from "@/components/registro-pagamenti";
import { RecessiGestore } from "@/components/recessi-gestore";
import { impostaPostiStaff } from "@/lib/pagamenti.functions";
import { tettoStaff } from "@/lib/prezzi";
import type { NotaAnagrafica } from "@/lib/anagrafica";
import { CodiceGestore, ContiIscritti, DownloadManuale, IscrizioniNonFinite, MemoriaSpecie, StatisticheUso, TitolareTrattamento, UsoMailGestore, UsoGeminiGestore } from "@/components/pannello-strumenti";
import { impostaDaFareGestore, sezioneValida, type SezionePannello } from "@/lib/pannello";
import { riepilogoPannello, type RiepilogoPannello } from "@/lib/pannello.functions";

/**
 * Pannello gestore (19/12/2026, sua scelta): una pagina sola.
 * In cima la ricerca e quattro numeri; sotto le linguette Oggi · Persone · Soldi · Contenuti · Numeri;
 * in fondo, a parte, «Impostazioni e sicurezza». La linguetta sta nell'indirizzo (?sezione=), così il tasto indietro ci torna.
 */
export function Gestione() {
  const t = useT();
  const frame = useFondale();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { sezione?: unknown };
  const schermo: SezionePannello = sezioneValida(search.sezione) ?? "oggi";
  const [rows, setRows] = useState<ScuolaAffiliata[] | null>(null);
  const [richieste, setRichieste] = useState<Affiliazione[] | null>(null);
  const [chiusure, setChiusure] = useState<ChiusuraScuola[] | null>(null);
  const [mezzi, setMezzi] = useState<RichiestaMezzo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const [sede, setSede] = useState("");
  const [opening, setOpening] = useState(false);
  const [cerca, setCerca] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [database, setDatabase] = useState(false);
  const [carico, setCarico] = useState(false);
  const [copiaNota, setCopiaNota] = useState<string | null>(null);
  const [schedaId, setSchedaId] = useState<number | null>(null);
  const [pianoId, setPianoId] = useState<number | null>(null);
  const [piani, setPiani] = useState<DivingPiano[] | null>(null);
  const [caricaAperto, setCaricaAperto] = useState(false);
  const [parolaCarica, setParolaCarica] = useState("");
  const [riepilogo, setRiepilogo] = useState<RiepilogoPannello | null>(null);
  const [aperta, setAperta] = useState<"affiliazioni" | "mezzo" | "chiusure" | null>(null);
  const [apri, setApri] = useState<"iscrizioni" | "specie" | null>(null);
  const [tipo, setTipo] = useState<"tutti" | "sub" | "diving" | "scuole">("tutti");

  function vai(sezione: SezionePannello) {
    void navigate({ to: "/", search: { sezione } });
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  function leggiRiepilogo() {
    return riepilogoPannello()
      .then((value) => {
        setRiepilogo(value);
        impostaDaFareGestore(value.daFare.totale);
      })
      .catch(() => undefined);
  }

  async function load() {
    const [scuole, domande, chiusureAperte, richiesteMezzo] = await Promise.all([listScuole(), listAffiliazioni(), listChiusure(), listRichiesteMezzo()]);
    setRows(scuole);
    setRichieste(domande);
    setChiusure(chiusureAperte);
    setMezzi(richiesteMezzo);
    setPiani((await elencoAbbonamenti()).diving);
    await leggiRiepilogo();
  }

  useEffect(() => {
    let live = true;
    elencoAbbonamenti()
      .then((dati) => {
        if (live) setPiani(dati.diving);
      })
      .catch(() => undefined);
    Promise.all([listScuole(), listAffiliazioni(), listChiusure(), listRichiesteMezzo()])
      .then(([items, domande, chiusureAperte, richiesteMezzo]) => {
        if (!live) return;
        setRows(items);
        setRichieste(domande);
        setChiusure(chiusureAperte);
        setMezzi(richiesteMezzo);
      })
      .catch((reason: unknown) => {
        if (live) setError(messaggioErrore(reason, "Non riesco a leggere le scuole."));
      });
    return () => {
      live = false;
    };
  }, []);

  // I numeri si rileggono quando arriva una notifica nuova per il gestore: stesso ritmo del controllo che c'è già, nessuna lettura in più.
  useEffect(() => {
    void leggiRiepilogo();
  }, [frame.unreadGestore]);

  const attive = (rows ?? []).filter((row) => row.stato === "attiva").length;
  const mine = frame.club.id;
  const pianoDi = (id: number) => piani?.find((item) => item.id === id) ?? null;
  const ago = cerca.trim().toLowerCase();
  const visibili = (rows ?? []).filter((row) => {
    if (tipo === "diving" && !row.mezzoNautico) return false;
    if (tipo === "scuole" && row.mezzoNautico) return false;
    if (!ago) return true;
    return `${row.nome} ${row.sede} ${row.email}`.toLowerCase().includes(ago);
  });

  const conti = riepilogo?.daFare;
  const nAff = richieste ? richieste.length : (conti?.affiliazioni ?? 0);
  const nMezzi = mezzi ? mezzi.length : (conti?.mezzo ?? 0);
  const nChiu = chiusure ? chiusure.length : (conti?.chiusure ?? 0);
  const daFare: { chiave: string; etichetta: string; sotto: string; n: number; azione: () => void; aperta?: boolean }[] = [
    { chiave: "affiliazioni", etichetta: t("Richieste di affiliazione"), sotto: t("Manda il codice a chi apre un diving"), n: nAff, aperta: aperta === "affiliazioni", azione: () => setAperta(aperta === "affiliazioni" ? null : "affiliazioni") },
    { chiave: "mezzo", etichetta: t("Passaggio a mezzo nautico"), sotto: t("Sblocca barche, guide e foglio barca"), n: nMezzi, aperta: aperta === "mezzo", azione: () => setAperta(aperta === "mezzo" ? null : "mezzo") },
    { chiave: "chiusure", etichetta: t("Richieste di chiusura"), sotto: t("Un titolare vuole chiudere la scuola"), n: nChiu, aperta: aperta === "chiusure", azione: () => setAperta(aperta === "chiusure" ? null : "chiusure") },
    { chiave: "pagamenti", etichetta: t("Pagamenti da incassare"), sotto: t("Bonifici in attesa, nella linguetta Soldi"), n: conti?.pagamenti ?? 0, azione: () => vai("soldi") },
    { chiave: "iscrizioni", etichetta: t("Iscrizioni non finite"), sotto: t("Chi non ha confermato l'email: puoi rimandare il codice"), n: conti?.iscrizioni ?? 0, azione: () => { setApri("iscrizioni"); vai("persone"); } },
    { chiave: "punti", etichetta: t("Segnalazioni dei punti"), sotto: t("Punti da controllare e proposte dei diving"), n: conti?.punti ?? 0, azione: () => void navigate({ to: "/punti-gestore", search: { punto: undefined } }) },
    { chiave: "foto", etichetta: t("Foto per il catalogo"), sotto: t("Foto candidate dai sub, da tenere o scartare"), n: conti?.foto ?? 0, azione: () => void navigate({ to: "/catalogo-foto" }) },
    { chiave: "specie", etichetta: t("Correzioni delle specie"), sotto: t("Nomi corretti da più sub, da decidere"), n: conti?.specie ?? 0, azione: () => { setApri("specie"); vai("contenuti"); } },
  ].filter((voce) => voce.n > 0);
  const totaleDaFare = daFare.reduce((somma, voce) => somma + voce.n, 0);
  const pronto = Boolean(riepilogo && richieste && mezzi && chiusure);
  const contenutiDaFare = (conti?.punti ?? 0) + (conti?.foto ?? 0) + (conti?.specie ?? 0);
  const gemini = riepilogo?.gemini;
  const geminiAlto = Boolean(gemini && gemini.oggi >= gemini.avviso);

  const linguetta = (chiave: SezionePannello, etichetta: string, conto?: number) => (
    <button
      type="button"
      aria-pressed={schermo === chiave}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm ${schermo === chiave ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`}
      onClick={() => vai(chiave)}
    >
      {etichetta}
      {conto ? <span className="ml-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-warning-fill px-1 text-xs font-semibold text-ink">{conto}</span> : null}
    </button>
  );

  const filtroTipo = (chiave: typeof tipo, etichetta: string) => (
    <button
      type="button"
      aria-pressed={tipo === chiave}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm ${tipo === chiave ? "bg-surface font-medium text-foam ring-1 ring-lagoon" : "border border-line text-mist"}`}
      onClick={() => setTipo(chiave)}
    >
      {etichetta}
    </button>
  );

  const numero = (valore: ReactNode, etichetta: string, alto = false) => (
    <div className="min-w-0 rounded-2xl border border-line bg-deep px-2.5 py-2.5">
      <div className={`font-display text-2xl leading-none ${alto ? "text-warning" : "text-lagoon"}`}>{valore}</div>
      <p className="mt-1 text-xs leading-tight text-mist">{etichetta}</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl leading-none">{t("Pannello gestore")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Vedi le scuole, non i loro moduli. Ogni diving ha un titolare.")}</p>

      <label className="mt-4 block">
        <span className="sr-only">{t("Cerca una persona o un diving")}</span>
        <input
          type="search"
          value={cerca}
          onChange={(event) => {
            setCerca(event.target.value);
            if (event.target.value.trim() && schermo !== "persone") vai("persone");
          }}
          placeholder={t("Cerca nome, email o diving")}
          className="min-h-12 w-full rounded-full border border-line bg-abyss px-5 outline-none focus-visible:border-lagoon"
        />
      </label>

      <div className="mt-3 grid grid-cols-4 gap-2">
        {numero(rows ? attive : "…", rows ? t("scuole attive su {n}", { n: rows.length }) : t("scuole attive"))}
        <div className="min-w-0 rounded-2xl border border-line bg-deep px-2.5 py-2.5">
          <CollegatiOra />
          <p className="mt-1 text-xs leading-tight text-mist">{t("collegati ora")}</p>
        </div>
        {numero(riepilogo ? riepilogo.iscritti : "…", t("iscritti"))}
        {numero(
          gemini ? (
            <span aria-label={t("Gemini oggi: {n} su {tetto}", { n: gemini.oggi, tetto: gemini.tetto })}>
              {gemini.oggi}
              <span className="text-sm text-mist">/{gemini.tetto}</span>
            </span>
          ) : (
            "…"
          ),
          t("Gemini oggi"),
          geminiAlto,
        )}
      </div>

      {error ? <Errore className="mt-4 text-sm">{error}</Errore> : null}

      <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t("Sezioni")}>
        {linguetta("oggi", t("Oggi"), totaleDaFare)}
        {linguetta("persone", t("Persone"))}
        {linguetta("soldi", t("Soldi"), conti?.pagamenti)}
        {linguetta("contenuti", t("Contenuti"), contenutiDaFare)}
        {linguetta("numeri", t("Numeri"))}
      </div>

      {schermo === "oggi" ? (
        <div className="mt-5">
          {pronto && daFare.length === 0 ? (
            <p className="flex items-center gap-2.5 rounded-2xl border border-line bg-deep px-4 py-3.5 text-sm text-mist">
              <span className="size-2.5 shrink-0 rounded-full bg-lagoon" aria-hidden />
              {t("Tutto in ordine.")}
            </p>
          ) : null}
          {!pronto && daFare.length === 0 ? <p className="text-sm text-mist">{t("Guardo cosa c'è da fare…")}</p> : null}
          <ul className="space-y-2">
            {daFare.map((voce) => (
              <li key={voce.chiave}>
                <button
                  type="button"
                  aria-expanded={voce.aperta === undefined ? undefined : voce.aperta}
                  className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-3 text-left"
                  onClick={voce.azione}
                >
                  <span className="grid h-9 min-w-9 shrink-0 place-items-center rounded-full bg-warning-fill px-2 text-sm font-semibold text-ink">{voce.n}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium">{voce.etichetta}</span>
                    <span className="block text-xs text-mist">{voce.sotto}</span>
                  </span>
                  <span aria-hidden className={`shrink-0 text-xl text-mist transition-transform ${voce.aperta ? "rotate-90" : ""}`}>›</span>
                </button>
                {voce.chiave === "affiliazioni" && voce.aperta ? (
                  <>
      {(richieste ?? []).length > 0 ? (
        <section className="mt-6">
          <h2 className="text-2xl">{t("Richieste di affiliazione")}</h2>
          <ul className="mt-3 space-y-3">
            {(richieste ?? []).map((row) => (
              <li key={row.id} className="rounded-card border border-line bg-surface p-4">
                <p className="text-xs text-warning">{row.stato === "codice-inviato" ? t("Codice pronto") : t("Nuova richiesta")}</p>
                <p className="mt-1 text-xl">{row.divingNome}</p>
                <p className="mt-2 text-sm">
                  {row.cognome} {row.nome}
                </p>
                <p className="mt-1 text-sm text-mist">
                  {row.telefono} · {row.email}
                </p>
                <NotaRichiesta nota={row.anagraficaNota} />
                <p className="mt-2 text-sm text-mist">
                  {row.sede}
                  {row.codiceFiscale ? ` · ${row.codiceFiscale}` : ""}
                </p>
                {row.mezzoNautico != null ? <p className="mt-2 text-sm">{row.mezzoNautico ? t("Diving con mezzo nautico") : t("Scuola/Club senza mezzo nautico")}</p> : null}
                {row.codice ? <p className="mt-3 break-all text-2xl">{row.codice}</p> : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60"
                    onClick={() => {
                      setBusyId(row.id);
                      setError(null);
                      void inviaCodiceAffiliazione({ data: { id: row.id } })
                        .then((item) => {
                          setRichieste((current) => current?.map((entry) => (entry.id === item.id ? item : entry)) ?? [item]);
                        })
                        .catch((reason: unknown) => setError(messaggioErrore(reason, "Codice non creato.")))
                        .finally(() => setBusyId(null));
                    }}
                  >
                    {busyId === row.id ? t("Preparo…") : row.codice ? t("Codice già pronto") : t("Invia codice")}
                  </button>
                  {row.codice ? (
                    <button
                      type="button"
                      className="min-h-11 rounded-full border border-line px-4 text-sm"
                      onClick={() => {
                        void navigator.clipboard.writeText(row.codice ?? "").then(() => {
                          setCopiedId(row.id);
                          window.setTimeout(() => setCopiedId(null), 1600);
                        });
                      }}
                    >
                      {copiedId === row.id ? t("Copiato") : t("Copia codice")}
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-mist">{t("Mandalo al richiedente. Lo inserisce nel profilo e diventa titolare. Dal {data}.", { data: formatDay(row.creato) })}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}


                  </>
                ) : null}
                {voce.chiave === "mezzo" && voce.aperta ? (
                  <>
      {(mezzi ?? []).length > 0 ? (
        <section className="mt-6">
          <h2 className="text-2xl">{t("Passaggio a mezzo nautico")}</h2>
          <ul className="mt-3 space-y-3">
            {(mezzi ?? []).map((row) => (
              <li key={row.id} className="rounded-card border border-line bg-surface p-4">
                <p className="text-xl">{row.nome}</p>
                {row.sede ? <p className="mt-1 text-sm text-mist">{row.sede}</p> : null}
                <p className="mt-2 text-sm text-mist">{t("Scuola/Club senza mezzo nautico. Solo il gestore può sbloccare barche, guide e foglio barca.")}</p>
                <button
                  type="button"
                  disabled={busyId === row.id}
                  className="mt-3 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60"
                  onClick={() => {
                    setBusyId(row.id);
                    setError(null);
                    void confermaMezzoNautico({ data: { id: row.id } })
                      .then(() => load())
                      .catch((reason: unknown) => setError(messaggioErrore(reason, "Non sbloccato.")))
                      .finally(() => setBusyId(null));
                  }}
                >
                  {busyId === row.id ? t("Sblocco…") : t("Sblocca il mezzo nautico")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}


                  </>
                ) : null}
                {voce.chiave === "chiusure" && voce.aperta ? (
                  <>
      {(chiusure ?? []).length > 0 ? (
        <section className="mt-6">
          <h2 className="text-2xl">{t("Richieste di chiusura")}</h2>
          <ul className="mt-3 space-y-3">
            {(chiusure ?? []).map((row) => (
              <li key={row.id} className="rounded-card border border-line bg-surface p-4">
                <p className="text-xs text-warning">{t("Il titolare vuole chiudere la scuola")}</p>
                <p className="mt-1 text-xl">{row.scuola}</p>
                <p className="mt-2 text-sm">
                  {row.cognome} {row.nome}
                </p>
                <p className="mt-1 text-sm text-mist">
                  {[row.telefono, row.email].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === row.clubId}
                    className="min-h-11 rounded-full border border-danger px-4 text-sm text-danger disabled:opacity-60"
                    onClick={() => {
                      if (!confermaEliminaDiving(t, row.scuola, `${row.nome} ${row.cognome}`)) return;
                      setBusyId(row.clubId);
                      setError(null);
                      void eliminaScuola({ data: { id: row.clubId } })
                        .then(async () => {
                          if (row.clubId === mine) {
                            frame.setVista("gestione");
                            await frame.refresh();
                          }
                          await load();
                        })
                        .catch((reason: unknown) => setError(messaggioErrore(reason, "Non eliminata.")))
                        .finally(() => setBusyId(null));
                    }}
                  >
                    {busyId === row.clubId ? t("Elimino…") : t("Elimina scuola")}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === row.clubId}
                    className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
                    onClick={() => {
                      setBusyId(row.clubId);
                      setError(null);
                      void tieniScuola({ data: { id: row.clubId } })
                        .then(() => load())
                        .catch((reason: unknown) => setError(messaggioErrore(reason, "Non salvato.")))
                        .finally(() => setBusyId(null));
                    }}
                  >
                    {t("Lascia il diving")}
                  </button>
                </div>
                <p className="mt-2 text-xs text-mist">{t("Solo se non ha staff. Dal {data}.", { data: formatDay(row.creato) })}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {schermo === "persone" ? (
        <div className="mt-5">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t("Filtra")}>
            {filtroTipo("tutti", t("Tutti"))}
            {filtroTipo("sub", t("Sub"))}
            {filtroTipo("diving", t("Diving"))}
            {filtroTipo("scuole", t("Scuole"))}
          </div>
          {ago ? <p className="mt-2 text-sm text-mist">{t("Risultati per «{testo}»", { testo: cerca.trim() })}</p> : null}
          {tipo !== "sub" ? (
            <section className="mt-4">
              <h2 className="text-2xl">{tipo === "diving" ? t("Diving") : tipo === "scuole" ? t("Scuole e club") : t("Diving e scuole")}</h2>
      <ul className="mt-4 space-y-2">
        {visibili.map((row) => {
          const aperta = schedaId === row.id;
          return (
          <li key={row.id} className="rounded-card border border-line bg-deep">
            <button type="button" aria-expanded={aperta} className="flex w-full items-center gap-3 px-3 py-3 text-left" onClick={() => setSchedaId(aperta ? null : row.id)}>
              <ClubLogo id={row.id} hasLogo={row.hasLogo} name={row.nome} className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium">{row.nome}</span>
                <span className="block truncate text-xs text-mist">
                  {[row.sede || t("Sede non indicata"), row.allievi === 1 ? t("{n} subacqueo", { n: row.allievi }) : t("{n} subacquei", { n: row.allievi })].join(" · ")}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-mist">
                <span className={`size-2.5 rounded-full ${row.stato === "attiva" ? "bg-lagoon" : "bg-warning-fill"}`} aria-hidden="true" />
                {row.stato === "attiva" ? t("Attiva") : t("Sospesa")}
              </span>
              <span className={`shrink-0 text-xl text-mist transition-transform ${aperta ? "rotate-90" : ""}`} aria-hidden>›</span>
            </button>
            {aperta ? (
            <div className="border-t border-line px-4 pb-4 pt-2">
              <p className="text-sm text-mist">
                {[row.email, row.telefono].filter(Boolean).join(" · ")}
              </p>
              <p className="mt-1 text-sm text-mist">
                {t("{n} moduli inviati", { n: row.schede })}
                {row.creato ? ` · ${t("dal {data}", { data: formatDay(row.creato) })}` : ""}
              </p>
              <button
                type="button"
                className="mt-3 flex min-h-11 w-full items-center justify-between rounded-2xl border border-line px-4 text-left text-sm"
                onClick={() => {
                  setPianoId(row.id);
                  vai("soldi");
                }}
              >
                <span>{t("Piano e posti staff")}{pianoDi(row.id)?.piano ? ` · ${pianoDi(row.id)?.piano}` : ""}</span>
                <span aria-hidden className="text-mist">›</span>
              </button>
              <div className="mt-4 rounded-2xl border border-danger/50 p-3">
                <p className="text-xs uppercase tracking-widest text-danger">{t("Zona delicata")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyId === row.id}
                className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
                onClick={() => {
                  setBusyId(row.id);
                  setError(null);
                  void setScuolaStato({ data: { id: row.id, stato: row.stato === "attiva" ? "sospesa" : "attiva" } })
                    .then(load)
                    .catch((reason: unknown) => {
                      setError(messaggioErrore(reason, "Non aggiornata."));
                    })
                    .finally(() => setBusyId(null));
                }}
              >
                {busyId === row.id ? t("Salvo…") : row.stato === "attiva" ? t("Sospendi") : t("Riattiva")}
              </button>
              {row.senzaTitolare && row.staff === 0 ? (
                <button
                  type="button"
                  disabled={busyId === row.id}
                  className="min-h-11 rounded-full border border-danger px-4 text-sm text-danger disabled:opacity-60"
                  onClick={() => {
                    if (!confermaEliminaDiving(t, row.nome, "")) return;
                    setBusyId(row.id);
                    setError(null);
                    void eliminaScuola({ data: { id: row.id } })
                      .then(async () => {
                        if (row.id === mine) {
                          frame.setVista("gestione");
                          await frame.refresh();
                        }
                        await load();
                      })
                      .catch((reason: unknown) => setError(messaggioErrore(reason, "Non eliminata.")))
                      .finally(() => setBusyId(null));
                  }}
                >
                  {busyId === row.id ? t("Elimino…") : t("Elimina")}
                </button>
              ) : null}
                </div>
              </div>
            </div>
            ) : null}
          </li>
          );
        })}
      </ul>

              {rows && visibili.length === 0 ? (
                <p className="mt-3 text-sm text-mist">{rows.length === 0 ? t("Nessuna scuola ancora. Quando una scuola crea il suo account, compare qui.") : t("Nessuna scuola trovata.")}</p>
              ) : null}
            </section>
          ) : null}
          {tipo === "tutti" || tipo === "sub" ? (
            <div className="mt-6">
              <AccountGestore cerca={cerca} soloSub={tipo === "sub"} />
            </div>
          ) : null}
          <section className="mt-8">
            <h2 className="text-2xl">{t("Iscritti")}</h2>
            <details className="porta" open={apri === "iscrizioni" ? true : undefined}>
              <summary>
                <span className="flex flex-col py-2">
                  <span>{t("Iscrizioni non finite")}{conti?.iscrizioni ? ` · ${conti.iscrizioni}` : ""}</span>
                  <span className="text-xs font-normal text-mist">{t("Chi non ha confermato l'email: puoi rimandare il codice")}</span>
                </span>
              </summary>
              <div className="porta-dentro">
                <IscrizioniNonFinite />
              </div>
            </details>
            <ContiIscritti />
          </section>
        </div>
      ) : null}

      {schermo === "soldi" ? (
        <div className="mt-5">
          <RegistroPagamenti />
          <RecessiGestore />
          <section className="mt-8">
            <h2 className="text-2xl">{t("Piani e posti staff")}</h2>
            <p className="mt-1 text-sm text-mist">{t("Piano, prova, mezzo nautico e posti staff di ogni diving.")}</p>
            <ul className="mt-3 space-y-2">
              {(rows ?? []).map((row) => {
                const aperto = pianoId === row.id;
                const piano = pianoDi(row.id);
                return (
                  <li key={row.id} className="rounded-card border border-line bg-deep">
                    <button type="button" aria-expanded={aperto} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left" onClick={() => setPianoId(aperto ? null : row.id)}>
                      <ClubLogo id={row.id} hasLogo={row.hasLogo} name={row.nome} className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-medium">{row.nome}</span>
                        <span className="block truncate text-xs text-mist">
                          {[piano?.piano || "", t("Staff {n} di {totale}", { n: row.staff, totale: tettoStaff(row.mezzoNautico, row.postiLimite, row.postiExtra) })].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className={`shrink-0 text-xl text-mist transition-transform ${aperto ? "rotate-90" : ""}`} aria-hidden>›</span>
                    </button>
                    {aperto ? (
                      <div className="border-t border-line px-4 pb-4 pt-2">
                        <PostiStaff row={row} onSalvato={load} />
                        {piano ? <PianoScuola key={`${piano.id}-${piano.mezzoNautico}-${piano.piano}-${piano.provaFino}`} row={piano} onSalvato={load} /> : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      ) : null}

      {schermo === "contenuti" ? (
        <div className="mt-5 space-y-2">
          <Link to="/punti-gestore" search={{ punto: undefined }} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-base font-medium">{t("Punti d'immersione")}</span>
              <span className="block text-xs text-mist">{t("Segnalazioni, proposte dei diving, storico e numeri")}</span>
            </span>
            {conti?.punti ? <span className="grid h-7 min-w-7 place-items-center rounded-full bg-warning-fill px-2 text-xs font-semibold text-ink">{conti.punti}</span> : null}
            <span aria-hidden className="text-xl text-mist">›</span>
          </Link>
          <Link to="/catalogo-foto" className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-base font-medium">{t("Foto per il catalogo")}</span>
              <span className="block text-xs text-mist">{t("Le foto candidate dai sub, da mettere nel catalogo o scartare")}</span>
            </span>
            {conti?.foto ? <span className="grid h-7 min-w-7 place-items-center rounded-full bg-warning-fill px-2 text-xs font-semibold text-ink">{conti.foto}</span> : null}
            <span aria-hidden className="text-xl text-mist">›</span>
          </Link>
          <details className="porta" open={apri === "specie" ? true : undefined}>
            <summary>
              <span className="flex flex-col py-2">
                <span>{t("Memoria delle specie")}{conti?.specie ? ` · ${conti.specie}` : ""}</span>
                <span className="text-xs font-normal text-mist">{t("Correzioni dei nomi segnalate dai sub")}</span>
              </span>
            </summary>
            <div className="porta-dentro">
              <MemoriaSpecie />
            </div>
          </details>
        </div>
      ) : null}

      {schermo === "numeri" ? (
        <div className="mt-5 space-y-6">
          <DownloadManuale />
          <section>
            <h2 className="text-2xl">{t("Statistiche d'uso")}</h2>
            <StatisticheUso />
          </section>
          <section>
            <h2 className="text-2xl">{t("Uso di Gemini")}</h2>
            <UsoGeminiGestore />
          </section>
          <section>
            <h2 className="text-2xl">{t("Mail partite")}</h2>
            <UsoMailGestore />
          </section>
        </div>
      ) : null}

      {schermo === "impostazioni" ? (
        <div className="mt-5 space-y-3">
          <h2 className="text-2xl">{t("Impostazioni e sicurezza")}</h2>
          <section className="rounded-card border border-line bg-deep p-4">
            <CodiceGestore />
            <TitolareTrattamento />
          </section>
          <Link to="/accettazioni" className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-base font-medium">{t("Accettazioni legali")}</span>
              <span className="block text-xs text-mist">{t("Chi ha accettato cosa, e quando")}</span>
            </span>
            <span aria-hidden className="text-xl text-mist">›</span>
          </Link>
        <section className="rounded-card border border-line bg-deep p-4">
          <h2 className="text-lg">{t("Scarica backup")}</h2>
          <p className="mt-1 text-sm text-mist">{t("Tutto il database in un file: account, moduli, logbook, foto. Tienilo al sicuro. Serve anche per ripristinare i moduli di una persona.")}</p>
      <button
        type="button"
        disabled={database}
        className="mt-3 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60"
        onClick={() => {
          setDatabase(true);
          setCopiaNota(null);
          setError(null);
          void (async () => {
            const indice = await scaricaDatabaseGestore({ data: { tabella: "", da: 0 } });
            if (indice.tipo !== "indice") throw new Error("Database non scaricato.");
            const tabelle: Record<string, { [key: string]: string | number | boolean | null }[]> = {};
            const conteggi: Record<string, number> = {};
            for (const nome of indice.tabelle) {
              setCopiaNota(t("Preparo {tabella}…", { tabella: nome }));
              const righe: { [key: string]: string | number | boolean | null }[] = [];
              let da = 0;
              for (;;) {
                const pezzo = await scaricaDatabaseGestore({ data: { tabella: nome, da } });
                if (pezzo.tipo !== "pezzo") throw new Error("Database non scaricato.");
                righe.push(...pezzo.righe);
                if (pezzo.finito) break;
                da = pezzo.prossimo;
              }
              tabelle[nome] = righe;
              conteggi[nome] = righe.length;
            }
            const data = { esportatoIl: indice.esportatoIl, conteggi, tabelle };
            const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "tritone-backup.json";
            link.click();
            URL.revokeObjectURL(url);
            setCopiaNota(t("{logbook} immersioni e {foto} foto. Non include la password di Google.", { logbook: conteggi.logbook_entries ?? 0, foto: conteggi.logbook_photos ?? 0 }));
          })()
            .catch((reason: unknown) => setError(messaggioErrore(reason, "Database non scaricato.")))
            .finally(() => setDatabase(false));
        }}
      >
        {database ? t("Preparo il database…") : t("Scarica backup")}
      </button>
          {copiaNota ? <p className="mt-2 text-sm text-mist">{copiaNota}</p> : null}
        </section>
        <section className="rounded-card border border-line bg-deep p-4">
          <h2 className="text-lg">{t("Ripristina moduli di un utente")}</h2>
          <p className="mt-1 text-sm text-mist">{t("Se a qualcuno mancano dei moduli, li riprendi dal file del backup.")}</p>
          <RipristinoModuli />
        </section>
      {mine ? null : (
        <form
          className="mt-6 space-y-3 rounded-card border border-line bg-surface p-4"
          onSubmit={(event) => {
            event.preventDefault();
            setOpening(true);
            setError(null);
            void openOwnDiving({ data: { nome, sede } })
              .then(async () => {
                await frame.refresh();
                frame.setVista("club");
              })
              .catch((reason: unknown) => {
                setError(messaggioErrore(reason, "Non riesco ad aprire il diving."));
              })
              .finally(() => setOpening(false));
          }}
        >
          <h2 className="text-2xl">{t("Apri il tuo diving")}</h2>
          <p className="text-sm text-mist">{t("Resti gestore. In più hai una scuola tua, con i suoi moduli dei subacquei.")}</p>
          <label className="block text-sm">
            {t("Nome del diving")}
            <input
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-abyss px-3"
              required
            />
          </label>
          <label className="block text-sm">
            {t("Sede")}
            <input
              value={sede}
              onChange={(event) => setSede(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-abyss px-3"
            />
          </label>
          <button type="submit" disabled={opening} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60">
            {opening ? t("Apro…") : t("Apri e entra")}
          </button>
        </form>
      )}
        <section className="rounded-card border border-danger/60 bg-deep p-4">
          <h2 className="text-lg text-danger">{t("Carica database completo")}</h2>
          <p className="mt-1 text-sm text-mist">{t("Scrive nel database vero. Usalo solo per rimettere a posto tutto da un backup.")}</p>
          {caricaAperto ? (
            <div className="mt-3">
              <label className="block text-sm text-danger">
                {t("Per continuare scrivi CARICA")}
                <input value={parolaCarica} onChange={(event) => setParolaCarica(event.target.value)} autoComplete="off" className="mt-1 min-h-11 w-full rounded-xl border border-danger bg-transparent px-3 text-foam" />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                {parolaCarica.trim().toUpperCase() === "CARICA" ? (
                  <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border border-danger px-4 text-sm font-medium text-danger ${carico ? "opacity-60" : ""}`}>
                    {carico ? t("Carico il database…") : t("Scegli il file e carica")}
        <input
          type="file"
          accept="application/json,.json"
          className="hidden"
          disabled={carico}
          onChange={(event) => {
            const scelto = event.target.files?.[0];
            event.target.value = "";
            if (!scelto) return;
            // seconda conferma (pannello gestore, 19/12/2026): dopo «CARICA», prima di scrivere davvero
            if (!window.confirm(t("Ultima conferma: il file {nome} riscrive il database vero. Continuo?", { nome: scelto.name }))) return;
            setCarico(true);
            setCopiaNota(null);
            setError(null);
            void scelto
              .text()
              .then(async (testo) => {
                const json = JSON.parse(testo) as { tabelle?: Record<string, Record<string, unknown>[]> };
                const tabelle = json.tabelle;
                if (!tabelle || typeof tabelle !== "object") throw new Error("Questo non è il file del database completo.");
                const utenti = (tabelle.user ?? []).map((row) => ({ id: String(row.id ?? ""), email: String(row.email ?? "") }));
                const ordine = [
                  "user", "account", "profiles", "club", "submissions", "notifications", "notification_reads",
                  "brevetti", "kit_personale", "documenti_personali", "logbook_entries", "logbook_photos", "logbook_voice",
                  "logbook_specie", "logbook_condivisioni", "scubadex_viste", "scubadex_proprie", "platform", "staff_membri",
                  "affiliazioni", "uscite", "uscita_righe", "uscita_gruppi", "imbarcazioni", "privacy_accettazioni",
                  "scheda_aperture", "scheda_modifiche", "guida_accettazioni", "responsabilita_accettazioni",
                  "accettazioni_legali", "titolare_trattamento", "chiusure_scuola", "avvisi_push", "soci",
                  "soci_attivita", "soci_attivita_iscrizioni", "soci_documenti", "soci_comunicazioni",
                  "soci_comunicazioni_destinatari", "soci_comunicazioni_file", "tool_files", "checklist_voci",
                ];
                let saltate = 0;
                const invia = async (tabella: string, righe: Record<string, unknown>[]) => {
                  if (!righe.length) return;
                  if (righe.length > 1 && JSON.stringify(righe).length > 2_500_000) {
                    const meta = Math.ceil(righe.length / 2);
                    await invia(tabella, righe.slice(0, meta));
                    await invia(tabella, righe.slice(meta));
                    return;
                  }
                  setCopiaNota(t("Carico {tabella}…", { tabella }));
                  try {
                    await caricaDatabaseGestore({ data: { tabella, righe, utenti } });
                  } catch (reason) {
                    const message = reason instanceof Error ? reason.message : "";
                    if (righe.length > 1) {
                      for (const riga of righe) await invia(tabella, [riga]);
                      return;
                    }
                    if (/payload|too large|entity|function|troppo/i.test(message) || !message) {
                      saltate += 1;
                      return;
                    }
                    throw reason;
                  }
                };
                for (const tabella of ordine) await invia(tabella, tabelle[tabella] ?? []);
                return {
                  account: tabelle.user?.length ?? tabelle.profiles?.length ?? 0,
                  immersioni: tabelle.logbook_entries?.length ?? 0,
                  foto: Math.max(0, (tabelle.logbook_photos?.length ?? 0) - saltate),
                  saltate,
                };
              })
              .then((esito) => {
                setCopiaNota(esito.saltate
                  ? t("Caricati {account} account, {immersioni} immersioni e {foto} foto. {saltate} schede non sono entrate.", esito)
                  : t("Caricati {account} account, {immersioni} immersioni e {foto} foto.", esito));
              })
              .catch((reason: unknown) => setError(messaggioErrore(reason, "Database non caricato.")))
              .finally(() => setCarico(false));
          }}
        />
                  </label>
                ) : null}
                <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => { setCaricaAperto(false); setParolaCarica(""); }}>
                  {t("Annulla")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="mt-3 min-h-11 rounded-full border border-danger px-4 text-sm text-danger" onClick={() => setCaricaAperto(true)}>
              {t("Carica database…")}
            </button>
          )}
        </section>

        </div>
      ) : (
        <button
          type="button"
          className="mt-10 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left"
          onClick={() => vai("impostazioni")}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">{t("Impostazioni e sicurezza")}</span>
            <span className="block text-xs text-mist">{t("Codice gestore, titolare del trattamento, accettazioni, backup")}</span>
          </span>
          <span aria-hidden className="text-xl text-mist">›</span>
        </button>
      )}
    </div>
  );
}

function CollegatiOra() {
  const t = useT();
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    const leggi = () => {
      void contaCollegati()
        .then((value) => {
          if (live) setN(value);
        })
        .catch(() => undefined);
    };
    leggi();
    // Solo con la pagina in vista, così il database può spegnersi.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") leggi();
    }, 60000);
    const tornata = () => {
      if (document.visibilityState === "visible") leggi();
    };
    document.addEventListener("visibilitychange", tornata);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tornata);
    };
  }, []);

  return <p className="font-display text-3xl leading-none text-lagoon" aria-label={t("Collegati ora: {n}", { n: n ?? "…" })}>{n ?? "…"}</p>;
}

function PostiStaff({ row, onSalvato }: { row: ScuolaAffiliata; onSalvato: () => Promise<void> }) {
  const t = useT();
  const tetto = tettoStaff(row.mezzoNautico, row.postiLimite, row.postiExtra);
  const [valore, setValore] = useState(String(tetto));
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    setValore(String(tetto));
  }, [tetto]);

  return (
    <div className="mt-3">
      <p className="text-sm">{t("Staff {n} di {totale}", { n: row.staff, totale: tetto })}</p>
      {row.postiExtra > 0 ? <p className="mt-1 text-xs text-mist">{t("di cui {n} posti extra", { n: row.postiExtra })}</p> : null}
      {row.inProva ? <p className="mt-1 text-xs text-mist">{t("In prova: i posti staff extra sono gratis fino alla fine della prova.")}</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="text-sm text-mist">
          {t("Posti totali")}
          <input
            inputMode="numeric"
            value={valore}
            onChange={(event) => setValore(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
            className="ml-2 min-h-11 w-20 rounded-xl border border-line bg-abyss px-3 text-foam"
          />
        </label>
        <button
          type="button"
          disabled={busy}
          className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
          onClick={() => {
            setBusy(true);
            setErrore(null);
            void impostaPostiStaff({ data: { clubId: row.id, totale: Number(valore || 0) } })
              .then(() => onSalvato())
              .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Limite non salvato.")))
              .finally(() => setBusy(false));
          }}
        >
          {busy ? t("Salvo…") : t("Salva")}
        </button>
      </div>
      {errore ? <p className="mt-1 text-sm text-danger">{errore}</p> : null}
    </div>
  );
}

function valoreAnagrafica(voce: { chiave: string; valore: string }, t: Traduci): string {
  if (voce.chiave === "data_nascita") return formatDay(voce.valore);
  if (voce.chiave === "sesso" && voce.valore === "X") return t("Altro / non indicato");
  if (voce.chiave === "tipo_documento") return t(voce.valore);
  return voce.valore;
}

function RipristinoModuli() {
  const t = useT();
  const [aperto, setAperto] = useState(false);
  const [account, setAccount] = useState<AccountRiga[] | null>(null);
  const [cerca, setCerca] = useState("");
  const [scelto, setScelto] = useState<AccountRiga | null>(null);
  const [file, setFile] = useState("");
  const [candidati, setCandidati] = useState<Record<string, unknown>[]>([]);
  const [mancanti, setMancanti] = useState<ModuloMancante[] | null>(null);
  const [scelti, setScelti] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);

  function apri() {
    setAperto((value) => !value);
    setErrore(null);
    if (account) return;
    void elencoAbbonamenti()
      .then((data) => setAccount(data.account))
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco a leggere gli account.")));
  }

  function confronta(persona: AccountRiga, righe: Record<string, unknown>[], origineId: string) {
    setBusy(true);
    setErrore(null);
    setNota(null);
    setMancanti(null);
    void confrontaModuliUtente({ data: { userId: persona.id, origineId, moduli: righe } })
      .then((lista) => {
        setMancanti(lista);
        setScelti(lista.map((item) => item.chiave));
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Confronto non riuscito.")))
      .finally(() => setBusy(false));
  }

  function leggiFile(persona: AccountRiga, testo: string, nomeFile: string) {
    type Copia = { account?: { id?: string; email?: string; nome?: string; cognome?: string }[]; moduli?: unknown; tabelle?: Record<string, Record<string, unknown>[]> };
    let copia: Copia | null = null;
    try {
      copia = JSON.parse(testo) as Copia;
    } catch {
      copia = null;
    }
    // Il backup (database completo) ha le tabelle: ne ricavo account e moduli come nella vecchia copia.
    if (copia && !Array.isArray(copia.moduli) && copia.tabelle && Array.isArray(copia.tabelle.submissions)) {
      const profili = new Map((copia.tabelle.profiles ?? []).map((row) => [String(row.user_id ?? ""), row]));
      copia = {
        account: (copia.tabelle.user ?? []).map((row) => {
          const profilo = profili.get(String(row.id ?? ""));
          return { id: String(row.id ?? ""), email: String(row.email ?? ""), nome: String(profilo?.nome ?? ""), cognome: String(profilo?.cognome ?? "") };
        }),
        moduli: copia.tabelle.submissions,
      };
    }
    if (!copia || !Array.isArray(copia.moduli)) {
      setErrore(t("Questo non è il file del backup."));
      setCandidati([]);
      setMancanti(null);
      return;
    }
    const origineId = origineExport(copia.account ?? [], persona);
    const righe = (copia.moduli as unknown[]).flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      if (origineId && String(row.user_id ?? "") !== origineId) return [];
      return [row];
    });
    setFile(nomeFile);
    setCandidati(righe);
    setErrore(origineId ? null : t("Nel file non ci sono moduli di questo account."));
    if (!origineId) {
      setMancanti(null);
      return;
    }
    confronta(persona, righe, origineId);
  }

  function ripristina() {
    if (!scelto || !mancanti) return;
    const sceltiSet = new Set(scelti);
    const moduli = mancanti.flatMap((item) => {
      if (!sceltiSet.has(item.chiave)) return [];
      const row = candidati[Number(item.chiave)];
      return row ? [row] : [];
    });
    if (!moduli.length) {
      setErrore(t("Seleziona almeno un modulo."));
      return;
    }
    setBusy(true);
    setErrore(null);
    setNota(null);
    void ripristinaModuliUtente({ data: { userId: scelto.id, moduli } })
      .then((esito) => {
        setNota(esito.ripristinati === 1 ? t("Ripristinato 1 modulo.") : t("Ripristinati {n} moduli.", { n: esito.ripristinati }));
        setMancanti((lista) => (lista ?? []).filter((item) => !sceltiSet.has(item.chiave)));
        setScelti([]);
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Ripristino non riuscito.")))
      .finally(() => setBusy(false));
  }

  const filtro = cerca.trim().toLowerCase();
  const trovati = (account ?? []).filter((row) => {
    if (!filtro) return false;
    return `${row.nome} ${row.cognome} ${row.email}`.toLowerCase().includes(filtro) || `${row.cognome} ${row.nome}`.toLowerCase().includes(filtro);
  }).slice(0, 8);
  const tutti = mancanti != null && mancanti.length > 0 && scelti.length === mancanti.length;

  return (
    <section className="mt-3">
      <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={apri}>
        {t("Ripristina moduli utente")}
      </button>
      {aperto ? (
        <div className="mt-3 rounded-2xl border border-line bg-deep px-4 py-4">
          <label className="block text-sm">
            {t("Cerca per nome, cognome o email")}
            <input value={cerca} onChange={(event) => setCerca(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-deep px-3" />
          </label>
          {filtro && account && trovati.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessun account trovato.")}</p> : null}
          {trovati.length > 0 ? (
            <ul className="mt-2">
              {trovati.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className={`flex min-h-11 w-full items-center text-left text-sm ${scelto?.id === row.id ? "font-medium text-foam" : ""}`}
                    onClick={() => {
                      setScelto(row);
                      setFile("");
                      setCandidati([]);
                      setMancanti(null);
                      setScelti([]);
                      setNota(null);
                      setErrore(null);
                    }}
                  >
                    {row.cognome} {row.nome} <span className="ml-2 text-mist">{row.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {scelto ? <p className="mt-3 text-sm font-medium">{scelto.cognome} {scelto.nome}</p> : null}
          {scelto ? (
            <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-full bg-lagoon px-4 text-sm font-medium text-ink">
              {t("Carica il file del backup")}
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const sceltoFile = event.target.files?.[0];
                  event.target.value = "";
                  if (!sceltoFile || !scelto) return;
                  void sceltoFile.text().then((testo) => leggiFile(scelto, testo, sceltoFile.name));
                }}
              />
            </label>
          ) : null}
          {file ? <p className="mt-2 text-xs text-mist">{file}</p> : null}
          {busy ? <p className="mt-3 text-sm text-mist">{mancanti ? t("Ripristino…") : t("Confronto…")}</p> : null}
          {errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null}
          {nota ? <p className="mt-3 text-sm text-foam">{nota}</p> : null}
          {mancanti && mancanti.length === 0 ? <p className="mt-3 text-sm text-mist">{t("Nessun modulo mancante.")}</p> : null}
          {mancanti && mancanti.length > 0 ? (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-medium">{t("Moduli mancanti")}</h2>
                <button
                  type="button"
                  className="-my-3 inline-flex min-h-11 items-center text-sm text-lagoon"
                  onClick={() => setScelti(tutti ? [] : mancanti.map((item) => item.chiave))}
                >
                  {t("Seleziona tutti")}
                </button>
              </div>
              <ul className="mt-2">
                {mancanti.map((item) => (
                  <li key={item.chiave} className="border-b border-line/70 py-2">
                    <label className="flex items-start gap-3 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1 size-4"
                        checked={scelti.includes(item.chiave)}
                        onChange={() => setScelti((lista) => (lista.includes(item.chiave) ? lista.filter((chiave) => chiave !== item.chiave) : [...lista, item.chiave]))}
                      />
                      <span>
                        <span className="block font-medium">{t(formByKey(item.formKey)?.title ?? item.formKey)}</span>
                        <span className="mt-0.5 block text-xs text-mist">
                          {[item.data ? formatDay(item.data) : "", item.autore, item.soggetto].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <button type="button" disabled={busy} className="mt-3 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={ripristina}>
                {t("Ripristina selezionati")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function origineExport(account: { id?: string; email?: string; nome?: string; cognome?: string }[], persona: AccountRiga): string {
  if (account.some((row) => row.id === persona.id)) return persona.id;
  const email = persona.email.trim().toLowerCase();
  const perMail = email ? account.filter((row) => (row.email ?? "").trim().toLowerCase() === email) : [];
  if (perMail.length === 1 && perMail[0]?.id) return perMail[0].id;
  const nome = `${persona.cognome} ${persona.nome}`.trim().toLowerCase();
  const perNome = nome ? account.filter((row) => `${row.cognome ?? ""} ${row.nome ?? ""}`.trim().toLowerCase() === nome) : [];
  if (perNome.length === 1 && perNome[0]?.id) return perNome[0].id;
  return "";
}

export function NotaRichiesta({ nota }: { nota: NotaAnagrafica | null }) {
  const t = useT();
  if (!nota) return null;
  if (nota.completa) {
    return (
      <div className="mt-3 text-sm">
        <p className="text-xs text-lagoon">{t("Anagrafica completa")}</p>
        <ul className="mt-1 space-y-1">
          {nota.dati.map((voce) => (
            <li key={voce.chiave}>
              <span className="text-mist">{t(voce.etichetta)}: </span>
              {valoreAnagrafica(voce, t)}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <p className="mt-3 text-sm">
      <span className="text-warning">{t("Anagrafica incompleta")}</span>
      {nota.mancanti.length ? (
        <span className="text-mist"> · {t("Manca: {campo}", { campo: nota.mancanti.map((campo) => t(campo)).join(", ") })}</span>
      ) : null}
    </p>
  );
}

/** «Elimina diving» (25/12/2026): dice cosa si cancella davvero e chiede di scrivere il nome del diving. */
function confermaEliminaDiving(t: Traduci, scuola: string, titolare: string): boolean {
  const testo = [
    t("Eliminare {scuola}?", { scuola }),
    t("Si cancellano anche i moduli ricevuti, le uscite, le barche, lo staff e gli avvisi del diving."),
    titolare ? t("{nome} resta subacqueo.", { nome: titolare }) : "",
    t("Tutto resta nel cestino del gestore per 30 giorni e si può ripristinare."),
    t("Per confermare scrivi il nome del diving:"),
  ].filter(Boolean).join("\n\n");
  const scritto = window.prompt(testo, "");
  if (scritto == null) return false;
  if (scritto.trim().toLowerCase() !== scuola.trim().toLowerCase()) {
    window.alert(t("Il nome non corrisponde: non ho eliminato niente."));
    return false;
  }
  return true;
}
