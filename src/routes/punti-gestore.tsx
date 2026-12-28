import { Errore } from "@/components/errore";
import { useCallback, useEffect, useState } from "react";
import { CLASSE_INDIETRO, FrecciaIndietro } from "@/components/indietro";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { Sagome } from "@/components/bello";
import { formatWhen } from "@/lib/format";
import { messaggioErrore, useT } from "@/lib/i18n";
import {
  annullaModifica,
  decidiProposta,
  decidiSegnalazione,
  paginaGestore,
  segnaDiversi,
  unisciPunti,
  type PaginaGestore,
  type VoceStorico,
} from "@/lib/punti.functions";

// Pagina del gestore per i punti d'immersione (passo 3): cosa decidere, storico con «Annulla», numeri.
export const Route = createFileRoute("/punti-gestore")({
  validateSearch: (search: Record<string, unknown>): { punto?: number } => {
    const n = Number(search.punto);
    return { punto: Number.isInteger(n) && n > 0 ? n : undefined };
  },
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <Gestore />
    </AppFrame>
  );
}

const AZIONI: Record<string, string> = {
  crea: "Creato",
  modifica: "Corretto",
  sposta: "Spostato",
  elimina: "Eliminato",
  conferma: "Confermato da un diving",
  nascondi: "Nascosto ai sub",
  mostra: "Mostrato ai sub",
  unisci: "Unito a un altro",
  annulla: "Annullamento",
};

function Gestore() {
  const t = useT();
  const frame = useFondale();
  const { punto } = Route.useSearch();
  const [dati, setDati] = useState<PaginaGestore | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [occupato, setOccupato] = useState(false);
  const [tuttoStorico, setTuttoStorico] = useState(false);

  const carica = useCallback(async () => {
    try {
      setDati(await paginaGestore());
      setErrore(null);
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non riesco a caricare i punti adesso."));
    }
  }, []);

  useEffect(() => {
    void carica();
  }, [carica]);

  async function fai(azione: () => Promise<unknown>, messaggio: string) {
    if (occupato) return;
    setOccupato(true);
    try {
      await azione();
      setAvviso(messaggio);
      window.setTimeout(() => setAvviso((ora) => (ora === messaggio ? null : ora)), 3000);
      await carica();
    } catch (reason) {
      setAvviso(messaggioErrore(reason, "Non salvato. Riprova."));
    } finally {
      setOccupato(false);
    }
  }

  if (!frame.platform) {
    return <p className="mx-auto max-w-xl text-sm text-mist">{t("Solo il gestore della piattaforma può farlo.")}</p>;
  }

  const storico = dati ? dati.storico.filter((v) => !punto || v.puntoId === punto) : [];
  const storicoVisto = tuttoStorico || punto ? storico : storico.slice(0, 25);
  const sezione = "mt-6 text-xs uppercase tracking-wide text-mist";
  const carta = "rounded-2xl border border-line bg-deep p-3";
  const bottone = "min-h-11 flex-1 rounded-full border border-line px-3 text-sm disabled:opacity-50";
  const bottonePieno = "min-h-11 flex-1 rounded-full bg-lagoon px-3 text-sm font-semibold text-ink disabled:opacity-50";

  return (
    <div className="mx-auto max-w-xl pb-10">
      <Link to="/" search={{ sezione: "contenuti" }} className={CLASSE_INDIETRO}><FrecciaIndietro />{t("Pannello gestore")}</Link>
      <h1 className="mt-2 text-3xl leading-none">{t("Punti d'immersione")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Cosa decidere, chi ha cambiato cosa e i numeri. Lo vedi solo tu.")}</p>
      <Link to="/punti" search={{ apri: undefined }} className="mt-4 flex min-h-11 items-center justify-center rounded-full border border-line bg-deep text-sm font-medium">
        {t("Apri la mappa dei punti")}
      </Link>

      {errore ? <Errore className="mt-4 text-sm">{errore}</Errore> : null}
      {!dati && !errore ? <Sagome righe={5} /> : null}

      {dati && !punto ? (
        <>
          <p className={sezione}>{t("Da decidere")} · {dati.daDecidere.length + dati.proposte.length + dati.doppioni.length}</p>
          {dati.daDecidere.length + dati.proposte.length + dati.doppioni.length === 0 ? (
            <p className={`mt-2 ${carta} text-sm text-mist`}>{t("Niente da decidere: nessuna segnalazione aperta.")}</p>
          ) : null}

          <div className="mt-2 grid gap-2">
            {dati.daDecidere.map((d) => (
              <div key={d.id} className={carta}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{d.nome}<span className="block text-xs font-normal text-mist">{d.zona}{d.visibile ? "" : ` · ${t("nascosto")}`}</span></p>
                  <Link to="/punti" search={{ apri: d.id }} className="-my-3 inline-flex min-h-11 shrink-0 items-center text-xs text-lagoon">{t("Apri")}</Link>
                </div>
                {d.nonEsiste > 0 ? (
                  <div className="mt-3">
                    <p className="text-sm text-warning">{t("{n} sub dicono che non esiste", { n: d.nonEsiste })}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={occupato} className={bottone} onClick={() => void fai(() => decidiSegnalazione({ data: { puntoId: d.id, azione: "lascia" } }), t("Lasciato com'è."))}>{t("Lascia")}</button>
                      <button type="button" disabled={occupato} className="min-h-11 flex-1 rounded-full bg-danger px-3 text-sm font-medium text-white disabled:opacity-50" onClick={() => void fai(() => decidiSegnalazione({ data: { puntoId: d.id, azione: "elimina" } }), t("Punto eliminato."))}>{t("Elimina")}</button>
                    </div>
                  </div>
                ) : null}
                {d.posizioni.length ? (
                  <div className="mt-3">
                    <p className="text-sm">{t("Posizione sbagliata secondo {n} sub", { n: d.posizioni.length })}</p>
                    {d.posizioni.slice(0, 3).map((s) => (
                      <div key={s.id} className="mt-2 flex items-center gap-2">
                        <span className="flex-1 text-xs text-mist">{t("a {m} m da dove è ora", { m: s.metri })}</span>
                        <button type="button" disabled={occupato} className="min-h-11 rounded-full bg-lagoon px-3 text-xs font-semibold text-ink disabled:opacity-50" onClick={() => void fai(() => decidiSegnalazione({ data: { puntoId: d.id, azione: "usa_posizione", segnalazioneId: s.id } }), t("Posizione salvata."))}>{t("Usa questa")}</button>
                      </div>
                    ))}
                    <button type="button" disabled={occupato} className="mt-2 min-h-11 text-xs text-mist underline underline-offset-4" onClick={() => void fai(() => decidiSegnalazione({ data: { puntoId: d.id, azione: "chiudi_posizione" } }), t("Segnalazioni chiuse."))}>{t("La posizione va bene così")}</button>
                  </div>
                ) : null}
                {d.profondita.length ? (
                  <div className="mt-3">
                    <p className="text-sm">{t("Profondità sbagliate secondo {n} sub", { n: d.profondita.length })}</p>
                    <p className="mt-1 text-xs text-mist">{t("Ora: {p}", { p: d.profondita[0].attuale })} · {t("I sub dicono:")} {d.profondita.map((s) => s.nota).join(", ")}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={occupato} className={bottone} onClick={() => void fai(() => decidiSegnalazione({ data: { puntoId: d.id, azione: "chiudi_profondita" } }), t("Segnalazioni chiuse."))}>{t("Vanno bene così")}</button>
                      <Link to="/punti" search={{ apri: d.id }} className={`${bottonePieno} flex items-center justify-center`}>{t("Correggi sulla mappa")}</Link>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}

            {dati.proposte.map((r) => (
              <div key={r.id} className={carta}>
                <p className="text-sm font-medium">{r.nome}<span className="block text-xs font-normal text-mist">{t("{diving} propone di spostarlo di {m} m", { diving: r.diving, m: r.metri })}{r.gps ? ` · ${t("col GPS")}` : ""} · {formatWhen(r.quando)}</span></p>
                <p className="mt-1 text-xs text-mist">{t("Lo usa anche un altro diving: per questo decidi tu.")}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={occupato} className={bottone} onClick={() => void fai(() => decidiProposta({ data: { id: r.id, accetta: false } }), t("Proposta rifiutata."))}>{t("Rifiuta")}</button>
                  <button type="button" disabled={occupato} className={bottonePieno} onClick={() => void fai(() => decidiProposta({ data: { id: r.id, accetta: true } }), t("Posizione salvata."))}>{t("Accetta")}</button>
                </div>
              </div>
            ))}

            {dati.doppioni.map((d) => (
              <div key={`${d.a.id}-${d.b.id}`} className={carta}>
                <p className="text-sm font-medium">{t("Forse sono lo stesso punto")}<span className="block text-xs font-normal text-mist">{t("«{a}» e «{b}», a {m} m", { a: d.a.nome, b: d.b.nome, m: d.metri })}</span></p>
                <div className="mt-2 grid gap-1.5">
                  <button type="button" disabled={occupato} className="min-h-11 rounded-full border border-line px-3 text-left text-sm disabled:opacity-50" onClick={() => void fai(() => unisciPunti({ data: { tieni: d.a.id, togli: d.b.id } }), t("Punti uniti."))}>{t("Tieni «{nome}»", { nome: d.a.nome })}</button>
                  <button type="button" disabled={occupato} className="min-h-11 rounded-full border border-line px-3 text-left text-sm disabled:opacity-50" onClick={() => void fai(() => unisciPunti({ data: { tieni: d.b.id, togli: d.a.id } }), t("Punti uniti."))}>{t("Tieni «{nome}»", { nome: d.b.nome })}</button>
                  <button type="button" disabled={occupato} className="min-h-11 rounded-full bg-lagoon/15 px-3 text-sm text-lagoon disabled:opacity-50" onClick={() => void fai(() => segnaDiversi({ data: { a: d.a.id, b: d.b.id } }), t("Ok, restano due punti."))}>{t("Sono due punti diversi")}</button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {dati ? (
        <>
          <p className={sezione}>{punto ? t("Storico di «{nome}»", { nome: storico[0]?.nomePunto ?? "" }) : t("Storico")}</p>
          {punto ? <Link to="/punti-gestore" search={{ punto: undefined }} className="flex min-h-11 items-center text-xs text-lagoon">{t("Tutto lo storico")}</Link> : null}
          {storico.length === 0 ? <p className={`mt-2 ${carta} text-sm text-mist`}>{t("Nessun cambiamento ancora.")}</p> : null}
          <div className="mt-2 grid gap-2">
            {storicoVisto.map((v) => (
              <Voce key={v.id} v={v} occupato={occupato} onAnnulla={() => void fai(() => annullaModifica({ data: { id: v.id } }), t("Annullato: il punto è tornato com'era."))} />
            ))}
          </div>
          {!punto && !tuttoStorico && storico.length > 25 ? (
            <button type="button" className="mt-2 min-h-11 w-full rounded-full border border-line text-sm" onClick={() => setTuttoStorico(true)}>{t("Mostra tutto ({n})", { n: storico.length })}</button>
          ) : null}
        </>
      ) : null}

      {dati && !punto ? (
        <>
          <p className={sezione}>{t("Numeri")}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              [dati.numeri.visibili, t("visibili ai sub")],
              [dati.numeri.nascosti, t("nascosti")],
              [dati.numeri.conDiving, t("con un diving")],
              [dati.numeri.diving, t("diving che li usano")],
              [dati.numeri.preferiti, t("stelle dei sub")],
              [dati.numeri.nessuno, t("senza nessuno")],
            ].map(([n, nome]) => (
              <div key={String(nome)} className={carta}>
                <strong className="block text-xl">{n}</strong>
                <span className="text-xs text-mist">{nome}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 px-1 text-sm">{t("I più scelti")}</p>
          {dati.numeri.piuScelti.length ? (
            <div className="mt-1 grid gap-1.5">
              {dati.numeri.piuScelti.map((p) => (
                <Link key={p.id} to="/punti" search={{ apri: p.id }} className="flex min-h-11 items-center gap-2 rounded-2xl border border-line px-3 text-sm">
                  <span className="flex-1">{p.nome}<span className="block text-xs text-mist">{p.zona}</span></span>
                  <span className="text-xs text-mist">{t("{d} diving · {s} stelle", { d: p.diving, s: p.preferiti })}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className={`mt-1 ${carta} text-sm text-mist`}>{t("Ancora nessun punto scelto da diving o sub.")}</p>
          )}
          <p className="mt-4 px-1 text-sm">{t("Dove non va nessuno: {n}", { n: dati.numeri.nessuno })}</p>
          <p className="mt-1 px-1 text-xs text-mist">{dati.numeri.nessunoEsempi.map((p) => p.nome).join(", ")}{dati.numeri.nessuno > dati.numeri.nessunoEsempi.length ? "…" : ""}</p>
          <p className="mt-2 px-1 text-xs text-mist">{t("Per ora conto diving e stelle. Le immersioni del logbook si aggiungono quando il logbook sarà collegato ai punti.")}</p>
          <p className="mt-4 px-1 text-sm">{t("Per regione")}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {dati.numeri.regioni.map((r) => (
              <span key={r.regione} className="rounded-full border border-line px-2.5 py-1 text-xs">{r.regione} · {r.n}</span>
            ))}
          </div>

          <p className={sezione}>{t("Ricerche «Cerca info in rete»")}</p>
          {dati.ricerche.length === 0 ? <p className={`mt-2 ${carta} text-sm text-mist`}>{t("Nessuna ricerca ancora.")}</p> : null}
          <div className="mt-2 grid gap-2">
            {dati.ricerche.map((r) => (
              <div key={r.id} className={carta}>
                <p className="text-sm">{r.nome}<span className="block text-xs text-mist">{r.diving} · {formatWhen(r.quando)} · {r.trovato ? t("trovato") : t("niente trovato")}</span></p>
                {r.fonti.length ? (
                  <ul className="mt-1 grid gap-0.5">
                    {r.fonti.map((f) => (
                      <li key={f.uri} className="truncate text-xs">
                        <a href={f.uri} target="_blank" rel="noreferrer" className="text-lagoon underline underline-offset-2">{f.titolo || f.uri}</a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : null}

      {avviso ? <p className="pointer-events-none fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl border border-line bg-deep px-4 py-3 text-center text-sm shadow-2xl">{avviso}</p> : null}
    </div>
  );
}

function Voce({ v, occupato, onAnnulla }: { v: VoceStorico; occupato: boolean; onAnnulla: () => void }) {
  const t = useT();
  const [conferma, setConferma] = useState(false);
  const chi = [v.chi, v.diving].filter(Boolean).join(" · ") || t("Gestore");
  return (
    <div className={`rounded-2xl border border-line bg-deep p-3 ${v.annullata ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm">
          <span className="font-medium">{t(AZIONI[v.azione] ?? v.azione)}</span> · {v.esiste ? <Link to="/punti" search={{ apri: v.puntoId }} className="text-lagoon">{v.nomePunto}</Link> : v.nomePunto}
          <span className="block text-xs text-mist">{chi} · {formatWhen(v.quando)}</span>
        </p>
        {v.annullata ? <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-mist">{t("annullata")}</span> : null}
      </div>
      {v.cosa.filter(Boolean).length ? <p className="mt-1 text-xs text-mist">{v.cosa.filter(Boolean).join(" · ")}</p> : null}
      {!v.annullata && v.azione !== "annulla" ? (
        conferma ? (
          <div className="mt-2 flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-full border border-line text-xs" onClick={() => setConferma(false)}>{t("No")}</button>
            <button type="button" disabled={occupato} className="min-h-11 flex-1 rounded-full bg-lagoon text-xs font-semibold text-ink disabled:opacity-50" onClick={onAnnulla}>
              {v.azione === "elimina" || v.azione === "unisci" ? t("Sì, rimettilo") : v.azione === "crea" ? t("Sì, toglilo") : t("Sì, torna com'era")}
            </button>
          </div>
        ) : (
          <button type="button" className="mt-2 min-h-11 text-xs text-lagoon underline underline-offset-4" onClick={() => setConferma(true)}>
            {v.azione === "elimina" || v.azione === "unisci" ? t("Rimetti il punto") : t("Annulla")}
          </button>
        )
      ) : null}
    </div>
  );
}
