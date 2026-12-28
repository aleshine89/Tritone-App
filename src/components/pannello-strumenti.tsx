import { Errore } from "@/components/errore";
import { useEffect, useState } from "react";
import { contiIscritti, elencoIscritti, getTitolare, leggiDownloadManuale, leggiUsoPagine, salvaTitolare, updateCodiceGestore, type UsoPagina } from "@/lib/fondale.functions";
import { nomeUso } from "@/lib/uso-pagine";
import { decidiCorrezione, leggiCorrezioniComuni, type CorrezioneComune } from "@/lib/correzioni.functions";
import { messaggioErrore, useT } from "@/lib/i18n";
import { localeFormato } from "@/lib/format";
import { iscrizioniNonFinite, reinviaCodiceIscrizione, type IscrizioneNonFinita, type PassiIscrizione } from "@/lib/iscrizioni.functions";
import { leggiUsoGemini, leggiUsoMail, type UsoGemini, type UsoMail } from "@/lib/gemini-uso.functions";

/*
 * Pannello gestore (19/12/2026): i pezzi solo-gestore che prima stavano nel Profilo.
 * Il codice è lo stesso di prima, spostato qui; il Profilo del gestore ora tiene solo le cose personali.
 */

function Input({ label, value, onChange, hint, type }: { label: string; value: string; onChange: (value: string) => void; hint?: string; type?: string }) {
  const t = useT();
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-mist">{t(label)}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
      />
      {hint ? <span className="mt-1 block text-xs text-mist">{t(hint)}</span> : null}
    </label>
  );
}

/** Il codice per entrare come gestore da un account nuovo (prima in Profilo › Sicurezza e privacy › Gestione). */
export function CodiceGestore() {
  const t = useT();
  const [codice, setCodice] = useState("");
  const [busy, setBusy] = useState(false);
  const [nota, setNota] = useState<{ ok: boolean; testo: string } | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setNota(null);
        void updateCodiceGestore({ data: { codice } })
          .then(() => {
            setCodice("");
            setNota({ ok: true, testo: t("Codice gestore aggiornato.") });
          })
          .catch((reason: unknown) => setNota({ ok: false, testo: messaggioErrore(reason, "Non salvato.") }))
          .finally(() => setBusy(false));
      }}
    >
      <h3 className="text-xl">{t("Codice gestore")}</h3>
      <p className="text-sm text-mist">{t("Serve solo a te, per entrare come gestore da un account nuovo. Le scuole non lo vedono.")}</p>
      <Input label="Nuovo codice" value={codice} onChange={setCodice} hint="Almeno 8 caratteri." />
      <button type="submit" disabled={busy} className="min-h-11 rounded-full border border-line px-5 text-sm disabled:opacity-60">
        {busy ? t("Salvo…") : t("Salva codice")}
      </button>
      {nota ? <p role="status" className={`text-sm ${nota.ok ? "text-lagoon" : "text-danger"}`}>{nota.testo}</p> : null}
    </form>
  );
}

/** Quante volte è stato scaricato il manuale (lo stesso numero che il gestore vedeva sotto il manuale nel Profilo). */
export function DownloadManuale() {
  const t = useT();
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    leggiDownloadManuale()
      .then((value) => {
        if (live) setN(value);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="flex items-baseline gap-3 rounded-2xl border border-line bg-deep px-4 py-3">
      <p className="font-display text-3xl leading-none text-lagoon">{n ?? "…"}</p>
      <p className="text-sm text-mist">{t("download del manuale di istruzioni")}</p>
    </div>
  );
}

export function TitolareTrattamento() {
  const t = useT();
  const [nome, setNome] = useState("");
  const [sede, setSede] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    getTitolare()
      .then((item) => {
        if (!live) return;
        setNome(item.nome);
        setSede(item.sede);
        setEmail(item.email);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  return (
    <form
      className="mt-6 space-y-3 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setNote(null);
        void salvaTitolare({ data: { nome, sede, email } })
          .then(() => setNote("Salvato. Compare nell'informativa."))
          .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non salvato.")))
          .finally(() => setBusy(false));
      }}
    >
      <h3 className="text-xl">{t("Titolare del trattamento")}</h3>
      <p className="text-sm text-mist">{t("Nome e sede di chi gestisce l'app. Li legge chiunque apra l'informativa.")}</p>
      <Input label="Nome o ragione sociale" value={nome} onChange={setNome} />
      <Input label="Sede" value={sede} onChange={setSede} />
      <Input label="Email" value={email} onChange={setEmail} />
      <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60">
        {busy ? t("Salvo…") : t("Salva nell'informativa")}
      </button>
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </form>
  );
}

export function ContiIscritti() {
  const t = useT();
  const [conti, setConti] = useState<{ subacquei: number; staff: number; titolari: number } | null>(null);
  const [aperto, setAperto] = useState<"subacquei" | "staff" | "titolari" | null>(null);
  const [elenco, setElenco] = useState<{ nome: string; cognome: string }[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    contiIscritti()
      .then((value) => {
        if (live) setConti(value);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  function apri(quale: "subacquei" | "staff" | "titolari") {
    if (aperto === quale) {
      setAperto(null);
      setElenco(null);
      return;
    }
    setAperto(quale);
    setElenco(null);
    setErrore(null);
    const ruolo = quale === "subacquei" ? "subacqueo" : quale === "staff" ? "istruttore" : "scuola";
    elencoIscritti({ data: { ruolo } })
      .then(setElenco)
      .catch(() => setErrore("Elenco non disponibile."));
  }

  const titolo = aperto === "subacquei" ? t("Subacquei") : aperto === "staff" ? t("Staff") : t("Titolari");

  return (
    <section className="mt-8">
      <h2 className="text-2xl">{t("Iscritti")}</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Conto label="Subacquei" n={conti?.subacquei} aperto={aperto === "subacquei"} onClick={() => apri("subacquei")} />
        <Conto label="Staff" n={conti?.staff} aperto={aperto === "staff"} onClick={() => apri("staff")} />
        <Conto label="Titolari" n={conti?.titolari} aperto={aperto === "titolari"} onClick={() => apri("titolari")} />
      </div>
      {aperto ? (
        <div className="mt-3 rounded-card border border-line bg-surface p-3">
          <p className="text-sm text-mist">{titolo}</p>
          {errore ? <Errore className="mt-2 text-sm">{t(errore)}</Errore> : null}
          {!elenco && !errore ? <p className="mt-2 text-sm text-mist">{t("Carico…")}</p> : null}
          {elenco && elenco.length === 0 ? <p className="mt-2 text-sm">{t("Nessuno.")}</p> : null}
          {elenco && elenco.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {elenco.map((persona, index) => (
                <li key={`${persona.cognome}-${persona.nome}-${index}`} className="text-sm">
                  {persona.cognome} {persona.nome}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Conto({ label, n, aperto, onClick }: { label: string; n: number | undefined; aperto: boolean; onClick: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={aperto}
      className={`rounded-card border p-3 text-left ${aperto ? "border-lagoon bg-surface" : "border-line bg-surface"}`}
    >
      <p className="text-2xl leading-none">{n ?? "–"}</p>
      <p className="mt-2 text-xs text-mist">{t(label)}</p>
    </button>
  );
}

/** Solo per il gestore: quali pagine si aprono di più, in percentuale. Numeri anonimi, nessun nome. */
const PASSI_ISCRIZIONE: [string, string][] = [
  ["iscrizione:1-account", "Account creati con mail e password"],
  ["iscrizione:3-confermata", "Confermati col codice nell'app"],
  ["iscrizione:3-confermata-link", "Confermati col link della mail"],
  ["iscrizione:2-codice-di-nuovo", "Codici chiesti di nuovo"],
];

export function IscrizioniNonFinite() {
  const t = useT();
  const [dati, setDati] = useState<{ elenco: IscrizioneNonFinita[]; passi: PassiIscrizione } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [mandate, setMandate] = useState<Record<string, "invio" | "ok" | string>>({});

  useEffect(() => {
    let live = true;
    iscrizioniNonFinite()
      .then((value) => {
        if (live) setDati(value);
      })
      .catch(() => {
        if (live) setErrore("Elenco non disponibile.");
      });
    return () => {
      live = false;
    };
  }, []);

  function reinvia(email: string) {
    setMandate((prima) => ({ ...prima, [email]: "invio" }));
    reinviaCodiceIscrizione({ data: { email } })
      .then(() => setMandate((prima) => ({ ...prima, [email]: "ok" })))
      .catch((reason: unknown) => setMandate((prima) => ({ ...prima, [email]: reason instanceof Error ? reason.message : "La mail non è partita." })));
  }

  const passo = (chiave: string) => dati?.passi.find((p) => p.passo === chiave)?.n ?? 0;

  return (
    <div>
      <p className="text-sm text-mist">
        {t("Con «Invia di nuovo» gli arriva una mail nuova col codice. Puoi anche scrivergli tu per aiutarlo.")}
      </p>
      {dati ? (
        <div className="mt-4 rounded-card border border-line bg-surface p-3">
          <p className="text-sm text-mist">{t("Ultimi 30 giorni")}</p>
          <ul className="mt-2 space-y-1">
            {PASSI_ISCRIZIONE.map(([chiave, nome]) => (
              <li key={chiave} className="flex items-baseline justify-between gap-3 text-sm">
                <span>{t(nome)}</span>
                <span className="tabular-nums">{passo(chiave)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {errore ? <Errore className="mt-3 text-sm">{t(errore)}</Errore> : null}
      {!dati && !errore ? <p className="mt-3 text-sm text-mist">{t("Carico…")}</p> : null}
      {dati && dati.elenco.length === 0 ? <p className="mt-3 text-sm">{t("Nessuna iscrizione in sospeso.")}</p> : null}
      {dati && dati.elenco.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {dati.elenco.map((riga) => {
            const stato = mandate[riga.email];
            const creata = new Date(riga.creata);
            return (
              <li key={riga.email} className="rounded-2xl border border-line p-3">
                <p className="break-all text-sm font-medium">{riga.email}</p>
                <p className="mt-1 text-xs text-mist">
                  {t("Account creato il {data}", { data: creata.toLocaleDateString(localeFormato(), { day: "numeric", month: "short", year: "numeric" }) })}
                  {riga.codiceFino && new Date(riga.codiceFino) > new Date() ? ` · ${t("codice ancora valido")}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={stato === "invio" || stato === "ok"}
                    onClick={() => reinvia(riga.email)}
                    className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
                  >
                    {stato === "invio" ? t("Invio…") : stato === "ok" ? t("Mail inviata") : t("Invia di nuovo")}
                  </button>
                  <a href={`mailto:${riga.email}`} className="min-h-11 content-center rounded-full border border-line px-4 text-sm">
                    {t("Scrivigli")}
                  </a>
                </div>
                {stato && stato !== "invio" && stato !== "ok" ? <p className="mt-2 text-sm text-warning">{t(stato)}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

const VOCI_GEMINI: { tipo: string; nome: string }[] = [
  { tipo: "tutto", nome: "Richieste a Gemini" },
  { tipo: "ricerche-web", nome: "Ricerche in rete dei punti" },
  { tipo: "specie-foto", nome: "Foto di specie" },
  { tipo: "punti", nome: "Ricerche di punti (per persona)" },
  { tipo: "viaggi", nome: "Foto di moduli di viaggio" },
];

/** Gruppo 4: quante richieste a Gemini oggi e nel mese. I tetti stanno in gemini-limiti.ts. */
export function UsoGeminiGestore() {
  const t = useT();
  const [dati, setDati] = useState<UsoGemini | null>(null);
  const [errore, setErrore] = useState(false);
  useEffect(() => {
    let live = true;
    leggiUsoGemini()
      .then((value) => {
        if (live) setDati(value);
      })
      .catch(() => {
        if (live) setErrore(true);
      });
    return () => {
      live = false;
    };
  }, []);
  if (errore) return <Errore className="mt-3 text-sm">{t("Statistiche non disponibili.")}</Errore>;
  if (!dati) return <p className="mt-3 text-sm text-mist">{t("Carico…")}</p>;
  const oggiTutto = dati.oggi.tutto ?? 0;
  const quota = Math.min(100, (oggiTutto / Math.max(1, dati.tetto)) * 100);
  return (
    <div>
      <p className="text-sm text-mist">
        {t("Oggi {n} richieste su {tetto}. Al tetto le letture automatiche si fermano fino a mezzanotte.", { n: oggiTutto, tetto: dati.tetto })}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-abyss">
        <div className={`h-full rounded-full ${quota >= 80 ? "bg-warning-fill" : "bg-lagoon"}`} style={{ width: `${Math.max(quota, 1)}%` }} />
      </div>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-mist">
            <th className="py-1 font-normal">{t("Cosa")}</th>
            <th className="py-1 text-right font-normal">{t("Oggi")}</th>
            <th className="py-1 text-right font-normal">{t("Questo mese")}</th>
          </tr>
        </thead>
        <tbody>
          {VOCI_GEMINI.map((voce) => (
            <tr key={voce.tipo} className="border-t border-line">
              <td className="py-2">
                {t(voce.nome)}
                {voce.tipo === "ricerche-web" ? <span className="block text-xs text-mist">{t("Tetto: {n} al giorno per tutta l'app", { n: dati.tettoRicerche })}</span> : null}
              </td>
              <td className="py-2 text-right tabular-nums">{dati.oggi[voce.tipo] ?? 0}</td>
              <td className="py-2 text-right tabular-nums">{dati.mese[voce.tipo] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Pacchetto B (27/12/2026): quante mail sono partite oggi e nel mese. I tetti stanno in mail-tetto.ts. */
export function UsoMailGestore() {
  const t = useT();
  const [dati, setDati] = useState<UsoMail | null>(null);
  const [errore, setErrore] = useState(false);
  useEffect(() => {
    let live = true;
    leggiUsoMail()
      .then((value) => {
        if (live) setDati(value);
      })
      .catch(() => {
        if (live) setErrore(true);
      });
    return () => {
      live = false;
    };
  }, []);
  if (errore) return <Errore className="mt-3 text-sm">{t("Statistiche non disponibili.")}</Errore>;
  if (!dati) return <p className="mt-3 text-sm text-mist">{t("Carico…")}</p>;
  const quota = Math.min(100, (dati.oggi / Math.max(1, dati.tetto)) * 100);
  return (
    <div>
      <p className="text-sm text-mist">
        {t("Oggi {n} mail su {tetto}. Questo mese {mese}.", { n: dati.oggi, tetto: dati.tetto, mese: dati.mese })}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-abyss">
        <div className={`h-full rounded-full ${dati.oggi >= dati.riservaDa ? "bg-warning-fill" : "bg-lagoon"}`} style={{ width: `${Math.max(quota, 1)}%` }} />
      </div>
      <p className="mt-3 text-sm text-mist">
        {t("Da {n} mail in un giorno partono solo codici di accesso, ordini e recessi. I promemoria delle scadenze aspettano il giorno dopo.", { n: dati.riservaDa })}
      </p>
      {dati.rimandateOggi > 0 ? <p className="mt-2 text-sm text-warning">{t("Oggi ne sono state fermate {n}.", { n: dati.rimandateOggi })}</p> : null}
    </div>
  );
}

export function StatisticheUso() {
  const t = useT();
  const [giorni, setGiorni] = useState(30);
  const [dati, setDati] = useState<{ righe: UsoPagina[]; dal: string | null } | null>(null);
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    let live = true;
    setDati(null);
    setErrore(false);
    leggiUsoPagine({ data: { giorni } })
      .then((value) => {
        if (live) setDati(value);
      })
      .catch(() => {
        if (live) setErrore(true);
      });
    return () => {
      live = false;
    };
  }, [giorni]);

  const blocco = (tipo: "subacqueo" | "diving", titolo: string) => {
    const righe = (dati?.righe ?? []).filter((riga) => riga.tipo === tipo && !riga.pagina.startsWith("iscrizione:"));
    const totale = righe.reduce((somma, riga) => somma + riga.aperture, 0);
    return (
      <section className="mt-6">
        <h3 className="text-xl">{t(titolo)}</h3>
        <p className="text-xs text-mist">{t("{n} aperture in tutto", { n: totale })}</p>
        {righe.length === 0 ? (
          <p className="mt-2 text-sm text-mist">{t("Ancora nessun dato.")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {righe.map((riga) => {
              const quota = totale ? (riga.aperture / totale) * 100 : 0;
              return (
                <li key={riga.pagina}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">{t(nomeUso(riga.pagina))}</span>
                    <span className="shrink-0 tabular-nums text-mist">
                      {quota < 1 ? "<1" : Math.round(quota)}% · {riga.aperture}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-abyss">
                    <div className="h-full rounded-full bg-lagoon" style={{ width: `${Math.max(quota, 1)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div>
      <p className="text-sm text-mist">
        {t("Quante volte si apre ogni pagina, in percentuale. Sono numeri anonimi: non si salva chi l'ha aperta. Le tue aperture da gestore non contano.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[7, 30, 90, 365].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setGiorni(n)}
            className={`min-h-11 rounded-full px-4 text-sm ${giorni === n ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`}
          >
            {n === 365 ? t("1 anno") : t("{n} giorni", { n })}
          </button>
        ))}
      </div>
      {errore ? <Errore className="mt-3 text-sm">{t("Statistiche non disponibili.")}</Errore> : null}
      {!dati && !errore ? <p className="mt-3 text-sm text-mist">{t("Carico…")}</p> : null}
      {dati?.dal ? <p className="mt-3 text-xs text-mist">{t("Si conta dal {data}.", { data: new Date(`${dati.dal}T12:00:00`).toLocaleDateString(localeFormato(), { day: "numeric", month: "long", year: "numeric" }) })}</p> : null}
      {dati ? (
        <>
          {blocco("subacqueo", "Subacquei")}
          {blocco("diving", "Diving e staff")}
        </>
      ) : null}
    </div>
  );
}

/** Solo per il gestore: le correzioni del riconoscimento specie arrivate da più sub. Quelle tenute valgono per tutti. */
export function MemoriaSpecie() {
  const t = useT();
  const [dati, setDati] = useState<{ righe: CorrezioneComune[]; sottoSoglia: number } | null>(null);
  const [errore, setErrore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const carica = () => {
    setErrore(false);
    leggiCorrezioniComuni()
      .then(setDati)
      .catch(() => setErrore(true));
  };
  useEffect(carica, []);

  async function decidi(riga: CorrezioneComune, stato: CorrezioneComune["stato"]) {
    const chiave = `${riga.sbagliato}>${riga.giusto}`;
    setBusy(chiave);
    try {
      await decidiCorrezione({ data: { sbagliato: riga.sbagliato, giusto: riga.giusto, stato } });
      setDati((prima) =>
        prima ? { ...prima, righe: prima.righe.map((r) => (r.sbagliato === riga.sbagliato && r.giusto === riga.giusto ? { ...r, stato } : r)) } : prima,
      );
    } catch {
      setErrore(true);
    } finally {
      setBusy(null);
    }
  }

  const nome = (binomio: string) => binomio.charAt(0).toUpperCase() + binomio.slice(1);
  const gruppo = (stato: CorrezioneComune["stato"], titolo: string, vuoto: string) => {
    const righe = (dati?.righe ?? []).filter((riga) => riga.stato === stato);
    return (
      <section className="mt-6">
        <h3 className="text-xl">{t(titolo)}</h3>
        {righe.length === 0 ? (
          <p className="mt-2 text-sm text-mist">{t(vuoto)}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {righe.map((riga) => {
              const chiave = `${riga.sbagliato}>${riga.giusto}`;
              return (
                <li key={chiave} className="rounded-xl border border-line p-3">
                  <p className="text-sm">
                    <span className="italic text-mist line-through">{nome(riga.sbagliato)}</span>
                    {" → "}
                    <span className="italic">{nome(riga.giusto)}</span>
                  </p>
                  <p className="mt-1 text-xs text-mist">{t("{n} segnalazioni, l'ultima il {data}", { n: riga.segnalazioni, data: new Date(`${riga.ultimo}T12:00:00`).toLocaleDateString(localeFormato()) })}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {stato !== "scartata" ? (
                      <button type="button" disabled={busy === chiave} onClick={() => void decidi(riga, "scartata")} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60">
                        {t("Scartala")}
                      </button>
                    ) : (
                      <button type="button" disabled={busy === chiave} onClick={() => void decidi(riga, "approvata")} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60">
                        {t("Rimettila attiva")}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div>
      <p className="text-sm text-mist">
        {t("Quando un sub scarta uno o più nomi e poi tocca «È questa», la correzione arriva qui in forma anonima: solo i due nomi. Alla terza segnalazione entra da sola nel riconoscimento di tutti. Se una è sbagliata, scartala.")}
      </p>
      {errore ? <Errore className="mt-3 text-sm">{t("Correzioni non disponibili.")}</Errore> : null}
      {!dati && !errore ? <p className="mt-3 text-sm text-mist">{t("Carico…")}</p> : null}
      {dati ? (
        <>
          {dati.righe.some((riga) => riga.stato === "attesa") ? gruppo("attesa", "Da decidere", "Niente da decidere.") : null}
          {gruppo("approvata", "Attive", "Ancora nessuna.")}
          {dati.sottoSoglia ? <p className="mt-2 text-xs text-mist">{dati.sottoSoglia === 1 ? t("Un'altra correzione segnalata meno di 3 volte.") : t("Altre {n} correzioni segnalate meno di 3 volte.", { n: dati.sottoSoglia })}</p> : null}
          {gruppo("scartata", "Scartate", "Ancora nessuna.")}
        </>
      ) : null}
    </div>
  );
}
