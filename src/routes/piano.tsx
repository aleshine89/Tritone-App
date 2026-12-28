import { NotaTestoItaliano } from "@/components/nota-testo-italiano";
import { Errore } from "@/components/errore";
import { CLASSE_INDIETRO, FrecciaIndietro } from "@/components/indietro";
import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { avviaPagamento, confermaStripe, leggiFattura, type FatturaDati } from "@/lib/pagamenti.functions";
import { IBAN, INTESTATARIO, PREZZO_DIVING_CENT, PREZZO_POSTO_CENT, PREZZO_SCUOLA_CENT, PREZZO_SUB_CENT, euro } from "@/lib/prezzi";
import { ACQUISTO_AVVIO, ACQUISTO_CONDIZIONI } from "@/lib/legali";
import { ClausoleFirmate } from "@/components/clausole-firmate";
import { FotoPiena } from "@/components/foto-vista";
import { RecessoOnline } from "@/components/recesso";
import { Segmenti } from "@/components/segmenti";
import { messaggioErrore, useT } from "@/lib/i18n";

export const Route = createFileRoute("/piano")({
  validateSearch: (search: Record<string, unknown>) => ({
    esito: search.esito === "ok" || search.esito === "annullato" ? search.esito : undefined,
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
    tipo: search.tipo === "posto" || search.tipo === "struttura" ? search.tipo : undefined,
  }),
  component: Page,
});

const vuoti: FatturaDati = { nome: "", cognome: "", ragione: "", cf: "", piva: "", indirizzo: "", sdi: "", pec: "" };

function Page() {
  return (
    <AppFrame>
      <Piano />
    </AppFrame>
  );
}

function Piano() {
  const t = useT();
  const frame = useFondale();
  const search = Route.useSearch();
  const [fattura, setFattura] = useState(false);
  const [dati, setDati] = useState<FatturaDati>(vuoti);
  const [metodo, setMetodo] = useState<"stripe" | "bonifico">("stripe");
  const [errore, setErrore] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [condizioni, setCondizioni] = useState(false);
  const [avvio, setAvvio] = useState(false);
  const [documento, setDocumento] = useState(false);
  const sub = frame.abbonamento.ruolo === "sub" || (frame.profile?.role === "subacqueo" && !frame.owner);
  const struttura = search.tipo === "struttura" || (frame.owner && search.tipo !== "posto" && !sub);
  const posto = search.tipo === "posto";
  const tipo = posto ? "posto" : struttura ? (frame.club.mezzoNautico ? "diving" : "scuola") : "sub";
  const prezzoPiano = tipo === "posto" ? PREZZO_POSTO_CENT : tipo === "diving" ? PREZZO_DIVING_CENT : tipo === "scuola" ? PREZZO_SCUOLA_CENT : PREZZO_SUB_CENT;
  // Rinnovo del piano con i posti staff extra: quelli che aveva, o lo staff oltre i posti inclusi.
  const struttura2 = tipo === "scuola" || tipo === "diving";
  const postiProposti = struttura2 ? Math.max(frame.club.postiRinnovo, frame.club.postiStaff - frame.club.postiBase, 0) : 0;
  const [posti, setPosti] = useState<number | null>(null);
  const postiScelti = struttura2 ? (posti ?? postiProposti) : 0;
  const prezzo = prezzoPiano + postiScelti * PREZZO_POSTO_CENT;
  const scadenzaPiano = frame.club.attivoFino ? frame.club.attivoFino.split("-").reverse().join("/") : "";

  useEffect(() => {
    void leggiFattura().then(setDati).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (search.esito !== "ok" || !search.session_id) return;
    setBusy(true);
    void confermaStripe({ data: { session: search.session_id } })
      .then(async () => {
        await frame.refresh();
        setOk(tipo === "sub" || tipo === "posto" ? t("Pagamento riuscito. Il piano è attivo.") : t("Pagamento ricevuto. Il gestore attiva il piano entro 2 giorni lavorativi, dopo che hai caricato le clausole firmate."));
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Pagamento non confermato.")))
      .finally(() => setBusy(false));
  }, [search.esito, search.session_id]);

  function campo(chiave: keyof FatturaDati, etichetta: string) {
    return (
      <label className="block text-sm">
        <span className="mb-1 block text-mist">{t(etichetta)}</span>
        <input value={dati[chiave]} onChange={(event) => setDati({ ...dati, [chiave]: event.target.value })} className="min-h-11 w-full rounded-xl border border-line bg-deep px-3 outline-none" />
      </label>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link to="/profilo" search={{ scuola: false }} className={CLASSE_INDIETRO}><FrecciaIndietro />{t("Profilo")}</Link>
      <h1 className="mt-2 text-3xl leading-none">{struttura2 ? t(frame.club.piano === "active" ? "Rinnova il piano" : "Attiva il tuo diving") : t("Pagamento")}</h1>
      {struttura2 && frame.club.piano !== "active" ? <p className="mt-2 text-sm">{t("Paga il piano annuale con carta o bonifico. Dopo il pagamento il diving resta aperto finché il gestore lo attiva.")}</p> : null}
      <p className="mt-3 text-sm text-mist">
        {tipo === "sub"
          ? t("Subacqueo Pro, solo annuale: {prezzo}", { prezzo: euro(prezzo) })
          : tipo === "posto"
            ? t("Un posto Pro in più per lo staff: {prezzo}", { prezzo: euro(prezzo) })
            : t("Piano annuale della struttura: {prezzo}", { prezzo: euro(prezzoPiano) })}
      </p>
      {/* Recesso online (art. 54-bis del Codice del consumo): si vede per tutti i giorni di recesso, solo a chi ha comprato il Pro del subacqueo. */}
      <RecessoOnline aggiorna={ok} />
      <div className="mt-4 rounded-2xl border border-line bg-deep p-4 text-sm">
        <p className="font-medium">{t("Riepilogo")}</p>
        {struttura2 ? (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span>{t("Posti staff extra: {n} × {prezzo}", { n: postiScelti, prezzo: euro(PREZZO_POSTO_CENT) })}</span>
            <span className="flex gap-2">
              <button type="button" aria-label={t("Un posto in meno")} disabled={postiScelti === 0} className="size-11 rounded-full border border-line text-lg disabled:opacity-40" onClick={() => setPosti(Math.max(0, postiScelti - 1))}>−</button>
              <button type="button" aria-label={t("Un posto in più")} className="size-11 rounded-full border border-line text-lg" onClick={() => setPosti(Math.min(200, postiScelti + 1))}>+</button>
            </span>
          </div>
        ) : null}
        {struttura2 ? <p className="mt-1 text-xs text-mist">{t("Il piano include {n} account staff. I posti extra valgono fino alla scadenza del piano, insieme a lui.", { n: frame.club.postiBase })}</p> : null}
        <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3">
          <span className="text-mist">{t("Totale")}</span>
          <span className="font-display text-3xl leading-none">{euro(prezzo)}</span>
        </div>
        <p className="mt-3">{t("Prezzo totale: {prezzo}. IVA non applicata, regime forfettario.", { prezzo: euro(prezzo) })}</p>
        <p className="mt-1">{tipo === "posto" ? t("Durata: fino alla scadenza del piano della struttura ({data}). Non si rinnova da solo.", { data: scadenzaPiano }) : t("Durata: un anno. Non si rinnova da solo.")}</p>
        {tipo === "sub" ? <p className="mt-1 text-mist">{t("Hai 14 giorni per recedere e farti rimborsare: da questa pagina, con «Recedi dal contratto qui», oppure scrivendo a tritone.app@gmail.com. Se il Pro parte subito e poi recedi, ti rimborsiamo tutto tranne la parte già usata.")}</p> : null}
        {tipo === "scuola" || tipo === "diving" ? <p className="mt-1 text-mist">{t("Il gestore attiva il piano entro 2 giorni lavorativi dal pagamento e dalle clausole firmate (qui sotto). L'anno parte dall'attivazione.")}</p> : null}
      </div>
      {search.esito === "annullato" ? <p className="mt-3 text-sm text-warning">{t("Pagamento annullato.")}</p> : null}
      {ok ? <p className="mt-3 text-sm text-foam">{ok}</p> : null}
      {tipo === "sub" ? null : (
        <Segmenti
          className="mt-4"
          etichetta={t("Metodo di pagamento")}
          valore={metodo}
          onChange={(scelta) => { setMetodo(scelta); if (scelta === "bonifico") setFattura(true); }}
          voci={[
            { valore: "stripe", nome: t("Carta") },
            { valore: "bonifico", nome: t("Bonifico") },
          ]}
        />
      )}
      {tipo !== "sub" && metodo === "bonifico" ? (
        <div className="mt-3 rounded-2xl border border-line bg-deep p-4 text-sm">
          <p>{t("IBAN: {iban}", { iban: IBAN })}</p>
          <p>{t("Intestatario: {nome}", { nome: INTESTATARIO })}</p>
          <p className="mt-2 text-mist">{t("Causale: Tritone – {tipo}", { tipo })}</p>
          <p className="mt-2">{t("Il piano non si accende da solo. Il gestore lo attiva entro 2 giorni lavorativi da quando il bonifico arriva.")}</p>
        </div>
      ) : null}
      {/* Col bonifico la fattura c'è sempre: «Senza fattura» resta in vista ma spenta. */}
      <Segmenti
        className={tipo === "sub" ? "mt-4" : "mt-3"}
        etichetta={t("Fattura")}
        valore={fattura || metodo === "bonifico" ? "con" : "senza"}
        onChange={(scelta) => { if (scelta === "con") setFattura(true); else if (metodo !== "bonifico") setFattura(false); }}
        voci={[
          { valore: "senza", nome: t("Senza fattura"), spento: metodo === "bonifico" },
          { valore: "con", nome: t("Con fattura") },
        ]}
      />
      {fattura || metodo === "bonifico" ? (
        <div className="mt-3 grid gap-3">
          {campo("nome", "Nome")}
          {campo("cognome", "Cognome")}
          {campo("ragione", "Ragione sociale o nome")}
          {campo("cf", "Codice fiscale")}
          {campo("piva", "Partita IVA")}
          {campo("indirizzo", "Indirizzo")}
          {campo("sdi", "Codice SDI")}
          {campo("pec", "PEC")}
        </div>
      ) : null}
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1 size-5 shrink-0" checked={condizioni} onChange={(event) => setCondizioni(event.target.checked)} />
        <span>
          {t(ACQUISTO_CONDIZIONI)}{" "}
          <button type="button" className="-my-3 inline-flex min-h-11 items-center text-lagoon underline" onClick={() => setDocumento(true)}>{t("Leggi le Condizioni Economiche")}</button>
        </span>
      </label>
      {tipo === "sub" ? (
        <label className="mt-3 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-5 shrink-0" checked={avvio} onChange={(event) => setAvvio(event.target.checked)} />
          <span>{t(ACQUISTO_AVVIO)}</span>
        </label>
      ) : null}
      {/* Perché questa spunta serve per comprare: il Pro si vende con l'avvio subito, e la legge vuole la richiesta espressa (Cod. consumo artt. 50 e 51). */}
      {tipo === "sub" ? <p className="mt-1 pl-8 text-xs leading-snug text-mist">{t("Tritone Pro parte subito dopo il pagamento: per questo serve la tua richiesta. I 14 giorni per recedere restano.")}</p> : null}
      <NotaTestoItaliano className="mt-2 text-mist" />
      {errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null}
      <button
        type="button"
        disabled={busy || !condizioni || (tipo === "sub" && !avvio)}
        className={`mt-5 min-h-12 w-full rounded-full px-4 font-semibold ${busy || !condizioni || (tipo === "sub" && !avvio) ? "bg-surface text-mist" : "bg-brass text-ink"}`}
        onClick={() => {
          setBusy(true);
          setErrore(null);
          const conFattura = fattura || (tipo !== "sub" && metodo === "bonifico");
          if (conFattura && (!dati.nome.trim() || !dati.cognome.trim() || !dati.ragione.trim() || !dati.cf.trim() || !dati.piva.trim() || !dati.indirizzo.trim())) {
            setErrore(t("Per la fattura servono nome, cognome, ragione sociale, codice fiscale, partita IVA e indirizzo."));
            setBusy(false);
            return;
          }
          void avviaPagamento({
            data: { tipo, metodo: tipo === "sub" ? "stripe" : metodo, fattura: conFattura, dati, origine: window.location.origin, condizioni, avvio: tipo === "sub" ? avvio : false, posti: postiScelti },
          })
            .then(async (esito) => {
              if (esito.url) {
                window.location.href = esito.url;
                return;
              }
              await frame.refresh();
              setOk(t("Bonifico segnato. Il piano lo attiva il gestore quando arriva, con il codice."));
            })
            .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Pagamento non avviato.")))
            .finally(() => setBusy(false));
        }}
      >
        {busy ? t("Attendo…") : metodo === "bonifico" && tipo !== "sub" ? t("Ho effettuato il bonifico") : t("Paga {prezzo}", { prezzo: euro(prezzo) })}
      </button>
      {tipo === "scuola" || tipo === "diving" ? <ClausoleFirmate /> : null}
      {documento ? <FotoPiena src="/legali/condizioni-economiche.pdf" alt={t("Condizioni Economiche")} onClose={() => setDocumento(false)} /> : null}
    </div>
  );
}
