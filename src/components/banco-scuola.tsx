import { useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { Link, useNavigate } from "@tanstack/react-router";
import { BarChart3, CalendarDays, ChevronRight, ClipboardList, MapPinned, Phone, Plane, ShieldCheck, Users, Waves, Wrench } from "lucide-react";
import { daRinnovare, useFondale } from "@/components/app-frame";
import { ScuolaChiusa } from "@/components/lucchetto";
import { reportControlli, type ReportControlli, type ScadenzaDiving } from "@/lib/fondale.functions";
import { type ModuliDiOggi } from "@/lib/uscite.functions";
import { ModuliOggiHome } from "@/components/moduli-pontile";
import { PreparaDiving } from "@/components/prepara-diving";
import { insieme } from "@/lib/insieme";
import { formatDay } from "@/lib/format";
import { scriviPdfReport } from "@/lib/foglio-pdf";
import { useLogoPdf } from "@/lib/logo-pdf";
import { linguaAttuale, messaggioErrore, useT } from "@/lib/i18n";
import { ConvalideInAttesa } from "@/components/convalida-log";
import { accettaViaggio, type ViaggioBreve } from "@/lib/viaggi.functions";
import { Conta, FondaleVuoto, Onda, Sagome, TiraGiu } from "@/components/bello";

type UscitaHome = Awaited<ReturnType<typeof insieme.listUscite>>[number];

/** «Sabato 5 dicembre», nella lingua dell'app. */
function giornoLungo(iso: string): string {
  const data = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(data.getTime())) return iso;
  return new Intl.DateTimeFormat(linguaAttuale() === "en" ? "en-GB" : "it-IT", { weekday: "long", day: "numeric", month: "long" }).format(data);
}

/** Le tre tappe dell'uscita (imbarco, in acqua, chiuso), come nel registro. */
function TappeHome({ fase }: { fase: UscitaHome["fase"] }) {
  const t = useT();
  const indice = fase === "prima" ? 0 : fase === "dopo" ? 1 : 2;
  const nomi = [t("Imbarco"), t("In acqua"), t("Chiuso")];
  const stato = (i: number) => (fase === "chiusa" || i < indice ? "fatta" : i === indice ? "ora" : "dopo");
  return (
    <span className="block" aria-label={nomi[indice]}>
      <span className="grid grid-cols-3 gap-1">
        {nomi.map((nome, i) => (
          <span key={nome} className={`h-1.5 rounded-full ${stato(i) === "fatta" ? "bg-lagoon" : stato(i) === "ora" ? "bg-warning-fill" : "bg-surface"}`} />
        ))}
      </span>
      <span className="mt-1 grid grid-cols-3 gap-1 text-xs">
        {nomi.map((nome, i) => (
          <span key={nome} className={stato(i) === "fatta" ? "text-lagoon" : stato(i) === "ora" ? "font-medium text-warning" : "text-mist"}>
            {nome}
          </span>
        ))}
      </span>
    </span>
  );
}

export function BancoScuola() {
  const frame = useFondale();
  const t = useT();
  const navigate = useNavigate();
  const [daLeggereN, setDaLeggereN] = useState<number | null>(null);
  const [scadenze, setScadenze] = useState<ScadenzaDiving[]>([]);
  const [aperte, setAperte] = useState<UscitaHome[]>([]);
  const [chiuseOggi, setChiuseOggi] = useState<UscitaHome[]>([]);
  const [arrivi, setArrivi] = useState<ViaggioBreve[]>([]);
  const [inAttesa, setInAttesa] = useState<string[]>([]);
  const [scuolaAperta, setScuolaAperta] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [moduliOggi, setModuliOggi] = useState<ModuliDiOggi | null>(null);

  function carica() {
    // 27/12/2026: le cinque domande viaggiano in una richiesta sola (insieme.ts)
    return Promise.all([
      insieme.contaModuliDaLeggere(),
      // le scadenze le conta il database (prima si scaricavano fino a 1000 moduli)
      insieme.scadenzeDelDiving(),
      insieme.listUscite(),
      insieme.listaViaggi(),
      insieme.listaSoci(),
      // «Moduli di oggi»: se non arriva, la Home si apre lo stesso senza quella riga
      insieme.moduliDiOggi().catch(() => null),
    ]).then(([daLeggere, inScadenza, uscite, viaggi, soci, moduliGiorno]) => {
      setDaLeggereN(daLeggere);
      setScadenze(inScadenza);
      setAperte(uscite.filter((item) => item.fase !== "chiusa"));
      setChiuseOggi(uscite.filter((item) => item.fase === "chiusa" && item.data.slice(0, 10) === frame.oggi));
      setArrivi(viaggi.filter((item) => item.mio === "ospito" && item.stato === "inviato"));
      setInAttesa(soci.inAttesa.map((socio) => `${socio.nome} ${socio.cognome}`.trim()));
      setModuliOggi(moduliGiorno);
    });
  }

  useEffect(() => {
    if (!frame.abbonamento.scuolaAperta) return;
    let live = true;
    carica().catch(() => {
      if (!live) return;
      setDaLeggereN(0);
    });
    return () => {
      live = false;
    };
  }, [frame.profile?.userId, frame.abbonamento.scuolaAperta, frame.oggi]);

  if (!frame.abbonamento.scuolaAperta) return <ScuolaChiusa />;

  const moduli = daLeggereN ?? 0;
  const barca = frame.club.mezzoNautico;
  const diOggi = aperte.concat(chiuseOggi).filter((item) => item.data.slice(0, 10) === frame.oggi).sort((a, b) => (a.orarioInizio || "99").localeCompare(b.orarioInizio || "99") || a.id - b.id);
  const indietro = aperte.filter((item) => item.data.slice(0, 10) < frame.oggi);
  const aBordo = diOggi.reduce((somma, item) => somma + item.persone, 0);

  function accetta(id: number) {
    if (busy) return;
    setBusy(true);
    setErrore(null);
    void accettaViaggio({ data: { id } })
      .then(() => carica())
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco ad accettare.")))
      .finally(() => setBusy(false));
  }

  const cose: { chiave: string; n: number; tono: "rosso" | "oro" | "verde"; titolo: string; dettaglio: string; vai: () => void }[] = [];
  if (indietro.length) {
    const prima = indietro[0];
    cose.push({
      chiave: "registri",
      n: indietro.length,
      tono: "rosso",
      titolo: indietro.length === 1 ? t("Registro da chiudere") : t("{n} registri da chiudere", { n: indietro.length }),
      dettaglio: indietro
        .slice(0, 2)
        .map((item) => [formatDay(item.data), barca ? item.imbarcazione : "", item.localita].filter(Boolean).join(" · "))
        .join(" · "),
      vai: () => void navigate({ to: "/uscite", search: { id: indietro.length === 1 ? prima.id : undefined } }),
    });
  }
  if (moduli > 0) {
    cose.push({
      chiave: "moduli",
      n: moduli,
      tono: "oro",
      titolo: moduli === 1 ? t("1 modulo da leggere") : t("{n} moduli da leggere", { n: moduli }),
      dettaglio: t("Sono in «Moduli»."),
      vai: () => void navigate({ to: "/moduli" }),
    });
  }
  if (scadenze.length) {
    const nomi = scadenze.slice(0, 2).map((row) => `${row.subjectName} · ${formatDay(row.scadenza)}`);
    cose.push({
      chiave: "scadenze",
      n: scadenze.length,
      tono: "oro",
      titolo: scadenze.length === 1 ? t("1 documento in scadenza") : t("{n} documenti in scadenza", { n: scadenze.length }),
      dettaglio: nomi.join(" · ") + (scadenze.length > 2 ? " …" : ""),
      vai: () =>
        scadenze.every((row) => row.formKey === "registro-attrezzatura")
          ? void navigate({ to: "/attrezzatura" })
          : scadenze.length === 1
            ? void navigate({ to: "/scheda/$id", params: { id: String(scadenze[0].id) } })
            : void navigate({ to: "/moduli" }),
    });
  }
  if (inAttesa.length) {
    cose.push({
      chiave: "soci",
      n: inAttesa.length,
      tono: "verde",
      titolo: inAttesa.length === 1 ? t("1 richiesta di iscrizione") : t("{n} richieste di iscrizione", { n: inAttesa.length }),
      dettaglio: inAttesa.slice(0, 3).join(", ") + (inAttesa.length > 3 ? " …" : ""),
      vai: () => void navigate({ to: "/soci" }),
    });
  }
  const daSistemare = cose.length + arrivi.length;
  const riassunto = [
    diOggi.length === 0 ? t("Nessuna uscita in programma") : diOggi.length === 1 ? t("1 uscita") : t("{n} uscite", { n: diOggi.length }),
    aBordo ? (aBordo === 1 ? t("1 persona") : t("{n} persone", { n: aBordo })) : "",
    daSistemare === 0 ? t("niente in sospeso") : daSistemare === 1 ? t("1 cosa da sistemare") : t("{n} cose da sistemare", { n: daSistemare }),
  ]
    .filter(Boolean)
    .join(", ");
  const tono = { rosso: "bg-danger/15 text-danger", oro: "bg-warning/15 text-warning", verde: "bg-lagoon/15 text-lagoon" } as const;
  const riquadro = "relative flex min-h-24 flex-col items-start justify-between gap-3 rounded-2xl border border-line bg-deep p-4 text-left transition-transform duration-100 active:scale-[0.98]";
  // riga larga (due colonne): icona, testo e freccia sulla stessa linea, alta quanto il suo testo
  const rigaLarga = "relative col-span-2 flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-deep p-4 text-left transition-transform duration-100 active:scale-[0.98]";
  // «Emergenze» ha il bordo giallo, come nella Home del subacqueo: si deve trovare al volo
  const rigaEmergenze = "relative col-span-2 flex min-h-14 items-center gap-3 rounded-2xl border-2 border-warning bg-deep p-4 text-left transition-transform duration-100 active:scale-[0.98]";
  const pronta = daLeggereN !== null;
  const numero = "rounded-2xl border border-line bg-deep px-3 py-2.5";

  return (
    <div className="entra mx-auto max-w-3xl">
      <TiraGiu onAggiorna={carica} testi={{ tira: t("Tira giù per aggiornare"), lascia: t("Lascia per aggiornare"), aggiorno: t("Aggiorno…") }} />
      <ConvalideInAttesa />
      <PreparaDiving />
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-lagoon">{t("Oggi")}</p>
        <h1 className="senza-onda mt-1 text-3xl leading-tight first-letter:uppercase">{giornoLungo(frame.oggi)}</h1>
        <Onda className="-mx-4 mt-1" />
        {pronta ? (
          <div className="mt-2 grid grid-cols-3 gap-2" aria-label={riassunto}>
            {/* I numeri portano dove sono le cose (sua scelta del 15/12/2026): con una sola uscita oggi si apre quella. */}
            <Link to="/uscite" search={{ id: diOggi.length === 1 ? diOggi[0].id : undefined }} className={`${numero} block active:scale-[0.97]`}>
              <p className="font-display text-3xl leading-none text-lagoon"><Conta n={diOggi.length} /></p>
              <p className="mt-1 text-xs text-mist">{diOggi.length === 1 ? t("uscita oggi") : t("uscite oggi")}{"\u00a0›"}</p>
            </Link>
            <Link to="/uscite" search={{ id: diOggi.length === 1 ? diOggi[0].id : undefined }} className={`${numero} block active:scale-[0.97]`}>
              <p className="font-display text-3xl leading-none text-lagoon"><Conta n={aBordo} /></p>
              <p className="mt-1 text-xs text-mist">{aBordo === 1 ? t("persona") : t("persone")}{"\u00a0›"}</p>
            </Link>
            <button type="button" className={`${numero} text-left active:scale-[0.97]`} onClick={() => document.getElementById("da-sistemare")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              <p className={`font-display text-3xl leading-none ${daSistemare ? "text-warning" : "text-lagoon"}`}><Conta n={daSistemare} /></p>
              <p className="mt-1 text-xs text-mist">{t("da sistemare")}{"\u00a0›"}</p>
            </button>
          </div>
        ) : (
          <p className="mt-1 text-sm text-mist">{riassunto}</p>
        )}
      </div>

      {pronta ? <ModuliOggiHome dati={moduliOggi} onAggiorna={setModuliOggi} /> : null}

      {!pronta ? <Sagome className="mt-6" righe={3} /> : null}

      <section className={pronta ? "mt-6" : "hidden"}>
        <h2 className="mb-3 text-xl">{t("Uscite di oggi")}</h2>
        <div className="grid gap-3">
          {diOggi.map((item) => {
            const guide = item.guidaNome ? item.guidaNome.split(", ").filter(Boolean) : [];
            return (
              <Link
                key={item.id}
                to="/uscite"
                search={{ id: item.id }}
                className={`grid gap-3 rounded-3xl border bg-deep p-4 transition-transform duration-100 active:scale-[0.98] ${item.fase === "dopo" ? "border-warning" : "border-line"}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-2xl leading-tight">{(barca && item.imbarcazione) || item.localita || t("Uscita")}</span>
                  {item.orarioInizio ? <span className="font-semibold tabular-nums text-lagoon">{item.orarioInizio.slice(0, 5)}</span> : null}
                </span>
                {barca && item.imbarcazione && item.localita ? <span className="-mt-2 text-sm text-mist">{item.localita}</span> : null}
                <TappeHome fase={item.fase} />
                <span className="flex flex-wrap gap-1.5">
                  <span className={`rounded-full border px-2.5 py-1 text-xs ${item.fase === "dopo" ? "border-warning text-warning" : "border-line text-mist"}`}>
                    {barca ? t("{n} a bordo", { n: item.persone }) : item.persone === 1 ? t("1 persona") : t("{n} persone", { n: item.persone })}
                  </span>
                  {guide.map((nome) => (
                    <span key={nome} className="rounded-full border border-line px-2.5 py-1 text-xs text-mist">
                      {t(nome)}
                    </span>
                  ))}
                </span>
              </Link>
            );
          })}
          {diOggi.length ? (
            <Link to="/uscite" search={{ id: undefined, nuova: 1 }} className="flex min-h-14 items-center justify-center rounded-2xl border-[1.5px] border-dashed border-lagoon/50 text-sm font-semibold text-lagoon">
              {t("+ Nuova uscita")}
            </Link>
          ) : (
            <FondaleVuoto titolo={t("Oggi non c'è ancora nessuna uscita.")}>
              <Link to="/uscite" search={{ id: undefined, nuova: 1 }} className="mt-2 flex min-h-12 w-full items-center justify-center rounded-full bg-lagoon text-sm font-semibold text-ink">
                {t("+ Nuova uscita")}
              </Link>
            </FondaleVuoto>
          )}
        </div>
      </section>

      <section id="da-sistemare" className={pronta ? "mt-6 scroll-mt-24" : "hidden"}>
        <h2 className="mb-3 text-xl">{t("Da sistemare")}</h2>
        {errore ? <Errore className="mb-2 text-sm">{errore}</Errore> : null}
        <div className="grid gap-2.5">
          {cose.map((cosa) => (
            <button key={cosa.chiave} type="button" onClick={cosa.vai} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-deep px-3.5 py-3 text-left transition-transform duration-100 active:scale-[0.98]">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl text-sm font-semibold tabular-nums ${tono[cosa.tono]}`}><Conta n={cosa.n} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{cosa.titolo}</span>
                {cosa.dettaglio ? <span className="mt-0.5 block text-xs text-mist">{cosa.dettaglio}</span> : null}
              </span>
              <ChevronRight className="size-5 shrink-0 text-mist" aria-hidden />
            </button>
          ))}
          {arrivi.map((viaggio) => (
            <div key={viaggio.id} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-deep px-3.5 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lagoon/15 text-lagoon">
                <Plane className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t("È arrivato un viaggio")}</span>
                <span className="mt-0.5 block text-xs text-mist">{`${viaggio.titolo} · ${viaggio.club}`}</span>
              </span>
              <button type="button" disabled={busy} onClick={() => accetta(viaggio.id)} className="min-h-11 shrink-0 rounded-full bg-lagoon px-4 text-sm font-semibold text-ink disabled:opacity-60">
                {busy ? t("Accetto…") : t("Accetta")}
              </button>
            </div>
          ))}
          {daSistemare === 0 && daLeggereN !== null ? (
            <p className="flex items-center gap-2.5 rounded-2xl border border-line bg-deep px-4 py-3.5 text-sm text-mist">
              <span className="size-2.5 shrink-0 rounded-full bg-lagoon" aria-hidden />
              {t("Tutto in ordine: niente registri aperti, moduli o scadenze.")}
            </p>
          ) : null}
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <Link to="/soci" className={riquadro}>
          <Users className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="text-sm font-medium">{t("Soci")}</span>
          {inAttesa.length ? <span className="absolute right-3 top-3 rounded-full bg-warning-fill px-2 text-xs font-semibold text-ink">{inAttesa.length}</span> : null}
        </Link>
        <Link to="/attivita-soci" search={{ id: undefined, club: undefined, socio: false, viaggio: undefined, invio: false }} className={riquadro}>
          <CalendarDays className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="text-sm font-medium">{t("Attività e viaggi")}</span>
        </Link>
        <Link to="/grafici" className={riquadro}>
          <BarChart3 className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="text-sm font-medium">{t("Statistiche")}</span>
        </Link>
        <Link to="/condizioni" className={riquadro}>
          <Waves className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="text-sm font-medium">{t("Condizioni marine")}</span>
        </Link>
        <Link to="/punti" className={rigaLarga}>
          <MapPinned className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-medium">{t("Punti d'immersione")}</span>
            <span className="block text-xs text-mist">{t("Scegliete i vostri, spostateli, createne di nuovi")}</span>
          </span>
          <ChevronRight className="size-4 text-mist" aria-hidden />
        </Link>
        <Link to="/attrezzatura" className={rigaLarga}>
          <Wrench className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-medium">{t("Registro attrezzatura")}</span>
            <span className="block text-xs text-mist">{t("Collaudi, manutenzioni e scadenze, pezzo per pezzo")}</span>
          </span>
          <ChevronRight className="size-4 text-mist" aria-hidden />
        </Link>
        {/* «Sei in regola?» (1/1/2027): il semaforo del titolare, una pagina sola per quello che era sparso. */}
        {frame.owner ? (
          <Link to="/in-regola" className={rigaLarga}>
            <ShieldCheck className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
            <span className="flex-1">
              <span className="block text-sm font-medium">{t("Sei in regola?")}</span>
              <span className="block text-xs text-mist">{t("Registri, staff, polizze, primo soccorso e attrezzatura, col semaforo")}</span>
            </span>
            <ChevronRight className="size-4 text-mist" aria-hidden />
          </Link>
        ) : null}
        {/* «Emergenze» anche dal lato del diving (1/1/2027, sua richiesta): prima stava solo nella Home del subacqueo.
            Apre la stessa pagina: numeri, cartello da appendere e camera iperbarica. Col bordo giallo, come di là. */}
        <Link to="/personale" search={{ voce: "emergenze" }} className={rigaEmergenze}>
          <Phone className="size-6 text-lagoon" strokeWidth={1.6} aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-medium">{t("Emergenze")}</span>
            <span className="block text-xs text-mist">{t("Numeri utili, cartello da appendere e camera iperbarica")}</span>
          </span>
          <ChevronRight className="size-4 text-mist" aria-hidden />
        </Link>
      </div>
      {frame.owner ? (
        <section className="mt-4">
          <button type="button" className="flex min-h-14 w-full items-center rounded-2xl border border-line px-4 text-left text-base font-medium" onClick={() => setScuolaAperta((value) => !value)}>
            <span className="flex-1">{t("Amministrazione")}</span>
            {!frame.club.hasChiave || daRinnovare(frame) ? <span className="text-sm text-warning">{t("Da vedere")}</span> : null}
          </button>
          {scuolaAperta ? (
            <div className="mt-3 grid gap-3">
              {daRinnovare(frame) ? (
                <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "struttura" }} className="block rounded-2xl border border-brass bg-brass/15 px-4 py-3 text-sm font-medium text-brass">
                  <span className="block">{t("Rinnova piano")}</span>
                  <span className="mt-1 block text-xs font-normal">{rigaPiano(frame.club, frame.oggi, t)}</span>
                </Link>
              ) : (
                <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "struttura" }} className="block rounded-2xl border border-line bg-deep px-4 py-3 text-sm">
                  <span className="block">{t("Piano e rinnovo")}</span>
                  <span className="mt-1 block text-xs text-mist">{rigaPiano(frame.club, frame.oggi, t)}</span>
                </Link>
              )}
              {/* I dati del diving in quattro porte (27/12/2026): ogni riga apre la sua, nella pagina «Dati del diving». */}
              <Link to="/profilo" search={{ scuola: true }} hash="dati-diving" className="block rounded-2xl border border-line bg-deep px-4 py-3 text-sm">
                {t("Dati e logo")}
                <span className="mt-1 block text-xs text-mist">{t("Nome, indirizzo, contatti, tessera dei soci, cartello col QR")}</span>
              </Link>
              <Link to="/profilo" search={{ scuola: true }} hash="imbarcazioni" className="block rounded-2xl border border-line bg-deep px-4 py-3 text-sm">
                {t("Barche")}
                <span className="mt-1 block text-xs text-mist">{t(frame.club.mezzoNautico ? "Le barche che usi per le uscite" : "Il tuo club non ha un mezzo nautico")}</span>
              </Link>
              <Link to="/profilo" search={{ scuola: true }} hash="staff" className="block rounded-2xl border border-line bg-deep px-4 py-3 text-sm">
                {t("Staff e codice")}
                <span className="mt-1 block text-xs text-mist">{t("Codice per lo staff, guide e istruttori, secondo titolare")}</span>
              </Link>
              <Link to="/profilo" search={{ scuola: true }} hash="chiave-diving" className="block rounded-2xl border border-line bg-deep px-4 py-3 text-sm">
                {t("Chiave e sicurezza")}
                <span className="mt-1 block text-xs text-mist">{t("Chiave del diving, moduli in arrivo, cessione, clausole, scarica i dati")}</span>
                {!frame.club.hasChiave ? <span className="mt-1 block text-xs text-warning">{t("Senza la chiave, i moduli sanitari non si aprono.")}</span> : null}
              </Link>
              <ReportControlli compatto />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function rigaPiano(
  club: { piano: "" | "trial" | "active" | "sospeso"; provaFino: string; attivoFino: string; mezzoNautico: boolean },
  oggi: string,
  t: (testo: string, valori?: Record<string, string | number>) => string,
): string {
  if (club.piano === "sospeso") return t("Piano sospeso");
  if (club.piano !== "trial" && club.piano !== "active") return t("Nessun piano attivo");
  const fino = (club.piano === "trial" ? club.provaFino : club.attivoFino).slice(0, 10);
  const scaduto = Boolean(fino) && fino < oggi;
  if (club.piano === "trial") {
    return fino ? t(scaduto ? "Prova scaduta il {data}" : "Prova, fino al {data}", { data: formatDay(fino) }) : t("Prova");
  }
  const diving = club.mezzoNautico;
  if (!fino) return t(diving ? "Diving, attivo" : "Scuola, attivo");
  if (scaduto) return t(diving ? "Diving scaduto il {data}" : "Scuola scaduta il {data}", { data: formatDay(fino) });
  return t(diving ? "Diving, fino al {data}" : "Scuola, fino al {data}", { data: formatDay(fino) });
}

function ReportControlli({ compatto = false }: { compatto?: boolean }) {
  const frame = useFondale();
  const logoPdf = useLogoPdf(frame.club?.hasLogo ? frame.club.id : null);
  const t = useT();
  const [aperto, setAperto] = useState(false);
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  const [scelta, setScelta] = useState<"" | "settimana" | "mese">("");
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  if (!frame.owner) return null;

  function applica(kind: "settimana" | "mese") {
    const fine = new Date();
    const inizio = new Date();
    if (kind === "settimana") inizio.setDate(fine.getDate() - 6);
    else inizio.setMonth(fine.getMonth() - 1);
    setDal(isoLocale(inizio));
    setAl(isoLocale(fine));
    setScelta(kind);
    setErrore(null);
  }

  function scarica() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dal) || !/^\d{4}-\d{2}-\d{2}$/.test(al) || al < dal) {
      setErrore(t("Periodo non valido."));
      return;
    }
    setBusy(true);
    setErrore(null);
    void reportControlli({ data: { dal, al } })
      .then((report) => {
        const bytes = scriviPdfReport({ ...pdfReport(report, t), logo: logoPdf });
        const binario = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(binario).set(bytes);
        const file = new File([binario], `report-controlli-${dal}-${al}.pdf`, { type: "application/pdf" });
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(url);
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "PDF non creato.")))
      .finally(() => setBusy(false));
  }

  return (
    <section className={compatto ? "mt-4" : "mt-3"}>
      <button type="button" className={`flex w-full items-center rounded-2xl border border-line bg-deep font-medium text-foam ${compatto ? "min-h-11 justify-start gap-3 px-3 text-sm" : "min-h-12 justify-center px-4 text-sm"}`} onClick={() => setAperto((value) => !value)}>
        {compatto ? <ClipboardList className="size-5 shrink-0 text-lagoon" aria-hidden /> : null}
        {t("Report controlli")}
      </button>
      {aperto ? (
        <div className="mt-3 rounded-2xl border border-line bg-deep px-4 py-4">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`min-h-11 rounded-full px-3 text-sm ${scelta === "settimana" ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`} onClick={() => applica("settimana")}>
              {t("Ultima settimana")}
            </button>
            <button type="button" className={`min-h-11 rounded-full px-3 text-sm ${scelta === "mese" ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`} onClick={() => applica("mese")}>
              {t("Ultimo mese")}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-sm">
              {t("Data inizio")}
              <input type="date" value={dal} onChange={(event) => { setDal(event.target.value); setScelta(""); }} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-deep px-2" />
            </label>
            <label className="text-sm">
              {t("Data fine")}
              <input type="date" value={al} onChange={(event) => { setAl(event.target.value); setScelta(""); }} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-deep px-2" />
            </label>
          </div>
          {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
          <button type="button" disabled={busy} className="mt-3 min-h-11 w-full rounded-full bg-lagoon text-sm font-medium text-ink disabled:opacity-60" onClick={scarica}>
            {busy ? t("Genero il PDF…") : t("Scarica PDF")}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function isoLocale(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function pdfReport(report: ReportControlli, t: (testo: string, valori?: Record<string, string | number>) => string) {
  const periodo = report.dal === report.al ? formatDay(report.dal) : `${formatDay(report.dal)} – ${formatDay(report.al)}`;
  const cella = (value: string) => value.trim() || "—";
  return {
    titolo: t("Report controlli"),
    centro: report.centro,
    periodo: `${t("Periodo")}: ${periodo}`,
    generato: t("Generato il {data}", { data: formatDay(report.oggi) }),
    vuoto: t("Nessuna immersione nel periodo."),
    senzaSub: t("Nessun subacqueo segnato."),
    guida: t("Guida"),
    colonneSub: [t("Nome"), t("Brevetto"), t("N. brevetto"), t("Prof. max"), t("Autorespiratore"), t("Miscela"), t("Prof. raggiunta")],
    colonneStaff: [t("Nome"), t("Ruolo"), t("Brevetto"), t("Certificato medico"), t("Assicurazione")],
    immersioni: report.uscite.map((uscita) => {
      const sito = [uscita.localita, uscita.punto].filter(Boolean).join(", ") || t("non indicato");
      const fini = uscita.gruppi.flatMap((gruppo) => gruppo.persone.map((persona) => persona.orarioFine)).filter(Boolean);
      const fine = fini.length && fini.every((ora) => ora === fini[0]) ? fini[0] : fini.length ? t("per subacqueo") : t("non indicato");
      const inizio = uscita.orarioInizio || t("non indicato");
      return {
        titolo: `${formatDay(uscita.data)}   ${inizio} – ${fine}   ${sito}`,
        guide: uscita.gruppi.map((gruppo) => ({
          nome: [
            gruppo.logistico ? t("Supporto Logistico") : gruppo.passaggio || !gruppo.guida ? t("Solo passaggio, senza guida in acqua") : gruppo.guida,
            // il responsabile dell'uscita senza guida (legge 70, art. 12 c.3)
            gruppo.passaggio && gruppo.guida.startsWith("Responsabile: ") ? gruppo.guida : "",
          ].filter(Boolean).join(" · "),
          righe: gruppo.persone.map((persona) => [
            cella(`${persona.cognome} ${persona.nome}`.trim()),
            cella(persona.allievo ? (persona.livello ? t("Allievo · {livello}", { livello: persona.livello }) : t("Allievo")) : [persona.didattica, persona.livello].filter(Boolean).join(" ")),
            cella(persona.allievo ? "" : persona.numero),
            cella(persona.profonditaBrevetto ? `${persona.profonditaBrevetto} m` : ""),
            cella(persona.autorespiratore),
            cella(persona.miscela),
            cella(persona.profondita ? `${persona.profondita} m` : ""),
          ]),
        })),
      };
    }),
    staffTitolo: t("Documenti staff"),
    staffVuoto: t("Nessuno staff, per ora. Il codice si dà dal Profilo."),
    staff: report.staff.map((persona) => [
      cella(`${persona.cognome} ${persona.nome}`.trim()),
      persona.titolare ? t("Titolare") : t("Staff"),
      statoReport(persona.brevetto, t),
      statoReport(persona.medico, t),
      statoReport(persona.assicurazione, t),
    ]),
  };
}

function statoReport(
  codice: "ok" | "assente" | "scaduto",
  t: (testo: string, valori?: Record<string, string | number>) => string,
): string {
  if (codice === "assente") return t("mancante");
  if (codice === "scaduto") return t("scaduto");
  return t("valido");
}
