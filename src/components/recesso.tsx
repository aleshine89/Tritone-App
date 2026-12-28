import { useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { useFondale } from "@/components/app-frame";
import { Spunta } from "@/components/bello";
import { FoglioBasso } from "@/components/foglio-basso";
import { NotaTestoItaliano } from "@/components/nota-testo-italiano";
import { formatDay, formatWhen } from "@/lib/format";
import { messaggioErrore, useT } from "@/lib/i18n";
import { inviaRecesso, ordiniRecesso, type OrdineRecesso, type RicevutaRecesso } from "@/lib/pagamenti.functions";
import { euro } from "@/lib/prezzi";
import { emailValida } from "@/lib/recesso";

const CAMPO = "min-h-11 w-full rounded-xl border border-line bg-abyss/40 px-3 text-sm text-foam outline-none focus-visible:border-lagoon";

/**
 * Recesso online (26/12/2026, art. 54-bis del Codice del consumo): la riga «Recedi dal contratto qui»,
 * il foglio con la dichiarazione e la ricevuta. Si vede solo a chi ha comprato il Pro del subacqueo
 * ed è ancora nei giorni di recesso (o ha receduto da poco): altrimenti non mostra niente.
 * Legge da sola quello che le serve: basta metterla in una pagina dentro AppFrame.
 * `aggiorna` è un valore qualsiasi: quando cambia, rilegge gli ordini (per esempio dopo un pagamento).
 */
export function RecessoOnline({ aggiorna, className = "mt-4" }: { aggiorna?: unknown; className?: string }) {
  const t = useT();
  const [ordini, setOrdini] = useState<OrdineRecesso[]>([]);
  const [aperto, setAperto] = useState<OrdineRecesso | null>(null);

  useEffect(() => {
    let vivo = true;
    void ordiniRecesso()
      .then((righe) => {
        if (vivo) setOrdini(righe);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [aggiorna]);

  function ricevuta(arrivata: RicevutaRecesso) {
    setOrdini((prima) => prima.map((voce) => (voce.id === arrivata.ordine ? { ...voce, recesso: arrivata } : voce)));
    setAperto((prima) => (prima && prima.id === arrivata.ordine ? { ...prima, recesso: arrivata } : prima));
  }

  if (!ordini.length) return null;

  return (
    <section className={`rounded-2xl border border-line bg-deep p-4 text-sm ${className}`.trim()}>
      <h2 className="font-medium">{t("Diritto di recesso")}</h2>
      <ul className="mt-2 grid gap-4">
        {ordini.map((ordine) => (
          <li key={ordine.id}>
            <p>{t("Ordine n. {n} del {data}: {cosa}, {importo}.", { n: ordine.id, data: formatDay(ordine.giorno), cosa: t(ordine.cosa), importo: euro(ordine.importoCent) })}</p>
            {ordine.recesso ? (
              <>
                <p className="mt-1 text-mist">
                  {t("Hai receduto il {quando}.", { quando: formatWhen(ordine.recesso.inviatoIl) })}
                  {ordine.recesso.rimborsatoIl ? ` ${t("Rimborso fatto.")}` : ""}
                </p>
                <button type="button" className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setAperto(ordine)}>
                  {t("Vedi la ricevuta")}
                </button>
              </>
            ) : (
              <>
                <p className="mt-1 text-mist">{t("Puoi recedere fino al {data} compreso, senza dare motivazioni.", { data: formatDay(ordine.fino) })}</p>
                <button type="button" className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm font-medium" onClick={() => setAperto(ordine)}>
                  {t("Recedi dal contratto qui")}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <FoglioBasso aperto={aperto !== null} onChiudi={() => setAperto(null)} titolo={aperto?.recesso ? t("Ricevuta del recesso") : t("Recedi dal contratto")}>
        {aperto?.recesso ? <Ricevuta ricevuta={aperto.recesso} onChiudi={() => setAperto(null)} /> : aperto ? <Dichiarazione key={aperto.id} ordine={aperto} onFatto={ricevuta} /> : null}
      </FoglioBasso>
    </section>
  );
}

/** Il foglio da compilare: nome, contratto (solo da leggere), mail per la conferma e «Conferma recesso». */
function Dichiarazione({ ordine, onFatto }: { ordine: OrdineRecesso; onFatto: (ricevuta: RicevutaRecesso) => void }) {
  const t = useT();
  const frame = useFondale();
  const [nome, setNome] = useState([frame.profile?.nome, frame.profile?.cognome].filter(Boolean).join(" "));
  const [email, setEmail] = useState(frame.email ?? "");
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  function invia() {
    if (busy) return;
    if (nome.trim().length < 3) {
      setErrore(t("Scrivi nome e cognome."));
      return;
    }
    if (!emailValida(email.trim())) {
      setErrore(t("Scrivi una mail valida per la conferma."));
      return;
    }
    setBusy(true);
    setErrore(null);
    void inviaRecesso({ data: { id: ordine.id, nome, email } })
      .then(onFatto)
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Recesso non inviato. Riprova.")))
      .finally(() => setBusy(false));
  }

  return (
    <div className="grid gap-3 px-1 pb-2 text-sm">
      <label className="grid gap-1 text-xs text-mist">
        {t("Nome e cognome")}
        <input value={nome} onChange={(event) => setNome(event.target.value.slice(0, 120))} autoComplete="name" className={CAMPO} />
      </label>
      <div className="rounded-2xl border border-line p-3">
        <p className="text-xs text-mist">{t("Il contratto da cui recedi")}</p>
        <p className="mt-1 font-medium">{t(ordine.cosa)}</p>
        <p className="mt-1">{t("Ordine n. {n} del {data}", { n: ordine.id, data: formatDay(ordine.giorno) })}</p>
        <p className="mt-1">{t("Importo pagato: {importo}", { importo: euro(ordine.importoCent) })}</p>
      </div>
      <label className="grid gap-1 text-xs text-mist">
        {t("Mail a cui mandiamo la conferma")}
        <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value.slice(0, 160))} className={CAMPO} />
      </label>
      <p className="leading-relaxed text-mist">{t("Ti rimborsiamo entro 14 giorni da quando ce lo scrivi, con lo stesso mezzo di pagamento. Se avevi chiesto di far partire subito il Pro, può restare da pagare solo la parte già usata, nei casi previsti dalla legge.")}</p>
      <NotaTestoItaliano />
      {errore ? <Errore>{errore}</Errore> : null}
      <button type="button" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={invia}>
        {busy ? t("Invio…") : t("Conferma recesso")}
      </button>
    </div>
  );
}

/** La ricevuta: data e ora di trasmissione, il contenuto della dichiarazione e se la mail è partita. */
function Ricevuta({ ricevuta, onChiudi }: { ricevuta: RicevutaRecesso; onChiudi: () => void }) {
  const t = useT();
  return (
    <div className="grid gap-3 px-1 pb-2 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <Spunta className="size-5 shrink-0" />
        <span>{t("Abbiamo ricevuto il tuo recesso.")}</span>
      </p>
      <p>{t("Inviato il {quando}, ora italiana.", { quando: formatWhen(ricevuta.inviatoIl) })}</p>
      <div className="rounded-2xl border border-line p-3">
        <p className="text-xs text-mist">{t("La tua dichiarazione")}</p>
        <p className="mt-1 whitespace-pre-line break-words">{ricevuta.dichiarazione}</p>
      </div>
      {ricevuta.mailPartita ? (
        <p>{t("Ti abbiamo mandato la conferma per mail a {email}.", { email: ricevuta.email })}</p>
      ) : (
        <p className="text-warning">{t("La mail di conferma non è partita: conserva una foto di questa schermata.")}</p>
      )}
      {ricevuta.rimborsatoIl ? (
        <p className="leading-relaxed">{t("Rimborso fatto il {quando}, con lo stesso mezzo di pagamento.", { quando: formatWhen(ricevuta.rimborsatoIl) })}</p>
      ) : (
        <p className="leading-relaxed text-mist">{t("Ti rimborsiamo entro il {data}, con lo stesso mezzo di pagamento.", { data: formatDay(ricevuta.rimborsoEntro) })}</p>
      )}
      <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={onChiudi}>
        {t("Chiudi")}
      </button>
    </div>
  );
}
