import { useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { FondaleVuoto, Sagome } from "@/components/bello";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppFrame } from "@/components/app-frame";
import { FotoPiena } from "@/components/foto-vista";
import { NuovoViaggio, SchedaViaggio, giorniViaggio, viaggiVisibili } from "@/components/viaggio-pannello";
import {
  aggiornaAttivitaSoci,
  creaAttivitaSoci,
  eliminaAttivitaSoci,
  immagineAttivitaSoci,
  iscrivitiAttivitaSoci,
  listaAttivitaSoci,
  riduciImmagineAttivita,
  type AttivitaSoci,
  type PaginaAttivitaSoci } from "@/lib/fondale.functions";
import { listaViaggi, type ViaggioBreve } from "@/lib/viaggi.functions";
import { formatDay, oggiRoma } from "@/lib/format";
import { linguaAttuale, messaggioErrore, useT } from "@/lib/i18n";
import { chiedi } from "@/components/chiedi";
import { immagineEMiniatura, immagineEMiniaturaDa } from "@/lib/prepare-file";

export const Route = createFileRoute("/attivita-soci")({
  validateSearch: (search: Record<string, unknown>) => {
    const id = Number(search.id);
    const club = Number(search.club);
    const socio = search.socio === true || search.socio === "true" || search.socio === 1 || search.socio === "1";
    const viaggio = Number(search.viaggio);
    const invio = search.invio === true || search.invio === "true" || search.invio === 1 || search.invio === "1";
    return {
      id: Number.isInteger(id) && id > 0 ? id : undefined,
      club: Number.isInteger(club) && club > 0 ? club : undefined,
      socio,
      viaggio: Number.isInteger(viaggio) && viaggio > 0 ? viaggio : undefined,
      invio,
    };
  },
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <Attivita />
    </AppFrame>
  );
}

function Attivita() {
  const t = useT();
  const navigate = useNavigate();
  const ricerca = Route.useSearch();
  const cercata = ricerca.id;
  const soloSocio = ricerca.socio;
  const [dato, setDato] = useState<PaginaAttivitaSoci | null>(null);
  const [viaggi, setViaggi] = useState<ViaggioBreve[]>([]);
  const [viaggiPronti, setViaggiPronti] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [titolo, setTitolo] = useState("");
  const [giorno, setGiorno] = useState("");
  const [orario, setOrario] = useState("");
  const [descrizione, setDescrizione] = useState("");
  const [immagine, setImmagine] = useState("");
  const [miniatura, setMiniatura] = useState("");
  const [iscrizione, setIscrizione] = useState(false);
  // Gruppo 4: le passate arrivano solo a richiesta, a pezzi; i mesi passati del calendario uno per volta.
  const [passate, setPassate] = useState<{ voci: AttivitaSoci[]; ancora: boolean; aperte: boolean }>({ voci: [], ancora: true, aperte: false });
  const [mesi, setMesi] = useState<Record<string, AttivitaSoci[] | null>>({});
  const [caricoPassate, setCaricoPassate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [vista, setVista] = useState<"calendario" | "lista">(soloSocio ? "calendario" : vistaSalvata);
  const [mese, setMese] = useState(() => oggiRoma().slice(0, 7));
  const [giornoScelto, setGiornoScelto] = useState(oggiRoma);
  const [composizione, setComposizione] = useState<"attivita" | "viaggio" | null>(null);
  const oggi = oggiRoma();
  const elenco = unisci(dato?.attivita ?? [], Object.values(mesi).flatMap((voci) => voci ?? []), passate.voci).filter((voce) => !ricerca.club || voce.clubId === ricerca.club);
  const mieiViaggi = viaggiVisibili(viaggi).filter((item) => !ricerca.club || item.mio === "partecipo" || item.mio === "organizzo");
  const giorniOttone = mieiViaggi.flatMap((item) => giorniViaggio(item.dal, item.al));
  const evidenziata = elenco.find((voce) => voce.id === cercata) ?? null;

  function apriViaggio(id: number) {
    void navigate({ to: "/attivita-soci", search: { ...ricerca, viaggio: id, invio: false } });
  }

  function chiudiViaggio() {
    void navigate({ to: "/attivita-soci", search: { id: ricerca.id, club: ricerca.club, socio: ricerca.socio, viaggio: undefined, invio: false } });
  }

  useEffect(() => {
    if (!evidenziata) return;
    setMese(evidenziata.giorno.slice(0, 7));
    setGiornoScelto(evidenziata.giorno);
  }, [evidenziata]);

  function carica() {
    // dopo un cambio si rilegge quello che c'è sullo schermo: le prossime, i mesi visti, le passate aperte
    setMesi({});
    const quante = passate.aperte ? Math.max(20, passate.voci.length) : 0;
    return Promise.all([
      listaAttivitaSoci({ data: { id: cercata } }),
      quante ? listaAttivitaSoci({ data: { passate: true, salta: 0, limite: quante } }) : Promise.resolve(null),
    ])
      .then(([prossime, vecchie]) => {
        setDato(prossime);
        if (vecchie) setPassate({ voci: vecchie.attivita, ancora: vecchie.ancora, aperte: true });
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco a leggere le attività.")));
  }

  function mostraPassate() {
    if (caricoPassate) return;
    setCaricoPassate(true);
    listaAttivitaSoci({ data: { passate: true, salta: passate.voci.length, limite: 20 } })
      .then((pagina) => setPassate((prima) => ({ voci: [...prima.voci, ...pagina.attivita], ancora: pagina.ancora, aperte: true })))
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco a leggere le attività.")))
      .finally(() => setCaricoPassate(false));
  }

  // Calendario su un mese che ha giorni passati: si chiede solo quel mese.
  useEffect(() => {
    if (!dato?.passate || vista !== "calendario" || ricerca.viaggio) return;
    if (mese > oggi.slice(0, 7) || mese in mesi) return;
    setMesi((prima) => ({ ...prima, [mese]: null }));
    listaAttivitaSoci({ data: { mese } })
      .then((pagina) => setMesi((prima) => ({ ...prima, [mese]: pagina.attivita })))
      .catch(() => setMesi((prima) => {
        const resto = { ...prima };
        delete resto[mese];
        return resto;
      }));
  }, [dato, vista, mese, mesi, oggi, ricerca.viaggio]);

  // Immagini caricate prima delle miniature: il telefono dello staff le rimpicciolisce una volta sola.
  const senzaMiniatura = elenco.filter((voce) => voce.gestita && voce.haImmagine && !voce.miniatura).map((voce) => voce.id).join(",");
  useEffect(() => {
    if (!dato?.puoCreare) return;
    const daFare = elenco.filter((voce) => voce.gestita && voce.haImmagine && !voce.miniatura).slice(0, 5);
    if (!daFare.length) return;
    let live = true;
    void (async () => {
      for (const voce of daFare) {
        try {
          const { immagine: intera } = await immagineAttivitaSoci({ data: { id: voce.id } });
          if (!live || !intera.startsWith("data:image/")) continue;
          const due = await immagineEMiniaturaDa(intera);
          await riduciImmagineAttivita({ data: { id: voce.id, immagine: due.immagine, miniatura: due.miniatura } });
          if (!live) return;
          const metti = (voci: AttivitaSoci[]) => voci.map((item) => (item.id === voce.id ? { ...item, miniatura: due.miniatura } : item));
          setDato((prima) => (prima ? { ...prima, attivita: metti(prima.attivita) } : prima));
          setPassate((prima) => ({ ...prima, voci: metti(prima.voci) }));
          setMesi((prima) => Object.fromEntries(Object.entries(prima).map(([chiave, voci]) => [chiave, voci ? metti(voci) : voci])));
        } catch {
          /* resta com'è: si riprova alla prossima apertura */
        }
      }
    })();
    return () => {
      live = false;
    };
    // si riparte solo quando cambia l'elenco delle immagini da ridurre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dato?.puoCreare, senzaMiniatura]);

  useEffect(() => {
    let live = true;
    listaAttivitaSoci({ data: { id: cercata } })
      .then((value) => {
        if (live) setDato(value);
      })
      .catch((reason: unknown) => {
        if (live) setErrore(messaggioErrore(reason, "Non riesco a leggere le attività."));
      });
    listaViaggi()
      .then((value) => {
        if (live) setViaggi(value);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setViaggi([]);
        setErrore(messaggioErrore(reason, "Non riesco a leggere i viaggi."));
      })
      .finally(() => {
        if (live) setViaggiPronti(true);
      });
    return () => {
      live = false;
    };
    // una volta all'apertura (l'attività cercata, anche se passata, arriva con le prossime)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scegliVista(next: "calendario" | "lista") {
    setVista(next);
    try {
      localStorage.setItem(CHIAVE_VISTA, next);
    } catch {
      /* la vista resta per questa sessione */
    }
  }

  async function crea() {
    if (busy) return;
    setBusy(true);
    setErrore(null);
    try {
      await creaAttivitaSoci({ data: { titolo, giorno, orario, descrizione, immagine, miniatura, iscrizione } });
      setTitolo("");
      setGiorno("");
      setOrario("");
      setDescrizione("");
      setImmagine("");
      setMiniatura("");
      setIscrizione(false);
      await carica();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non riesco a salvare l'attività."));
    } finally {
      setBusy(false);
    }
  }

  async function iscriviti(id: number, azione: "iscriviti" | "disiscriviti") {
    if (busy) return;
    setBusy(true);
    setErrore(null);
    try {
      await iscrivitiAttivitaSoci({ data: { id, azione } });
      await carica();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non riesco a salvare l'iscrizione."));
    } finally {
      setBusy(false);
    }
  }

  async function modifica(
    id: number,
    campi: { titolo: string; giorno: string; orario: string; descrizione: string; iscrizione: boolean },
  ) {
    if (busy) return;
    setBusy(true);
    setErrore(null);
    try {
      await aggiornaAttivitaSoci({ data: { id, ...campi } });
      await carica();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non riesco a salvare l'attività."));
    } finally {
      setBusy(false);
    }
  }

  async function elimina(id: number) {
    if (busy) return;
    if (!(await chiedi({ testo: t("Eliminare questa attività?"), si: t("Elimina"), grave: true }))) return;
    setBusy(true);
    setErrore(null);
    try {
      await eliminaAttivitaSoci({ data: { id } });
      await carica();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non riesco a eliminare l'attività."));
    } finally {
      setBusy(false);
    }
  }

  if (ricerca.invio && ricerca.viaggio) {
    return (
      <div className="mx-auto max-w-3xl">
        <SchedaViaggio
          id={ricerca.viaggio}
          soloInvio
          onChiudi={() => void navigate({ to: "/" })}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{t("Attività")}</h1>
      {errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null}
      {!ricerca.viaggio && (mieiViaggi.length > 0 || (viaggiPronti && dato?.puoCreare)) ? (
        <section className="mt-4">
          <h2 className="text-lg leading-none">{t("Viaggi aperti")}</h2>
          <p className="mt-1 text-sm text-mist">{t("Apri per aggiungere persone o inviare.")}</p>
          {mieiViaggi.length === 0 ? (
            <p className="mt-3 text-sm text-mist">{t("Nessun viaggio aperto.")}</p>
          ) : (
            <ul className="mt-3 grid gap-3">
              {mieiViaggi.map((item) => (
                <li key={`aperto-${item.id}`}>
                  <SchedaViaggioAperta item={item} acceso={item.dal <= giornoScelto && item.al >= giornoScelto} onApri={() => apriViaggio(item.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      {ricerca.viaggio ? <SchedaViaggio id={ricerca.viaggio} onChiudi={chiudiViaggio} /> : null}
      {!dato && !ricerca.viaggio ? <Sagome className="mt-4" /> : null}
      {dato?.puoCreare && !soloSocio && !ricerca.viaggio ? (
        <div className="mt-4 flex gap-2">
          <button type="button" className={`min-h-11 flex-1 rounded-full px-4 text-sm ${composizione === "attivita" ? "bg-lagoon font-medium text-ink" : "border border-line"}`} onClick={() => setComposizione((value) => (value === "attivita" ? null : "attivita"))}>
            {t("Nuova attività")}
          </button>
          <button type="button" className={`min-h-11 flex-1 rounded-full px-4 text-sm ${composizione === "viaggio" ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`} onClick={() => setComposizione((value) => (value === "viaggio" ? null : "viaggio"))}>
            {t("Nuovo viaggio")}
          </button>
        </div>
      ) : null}
      {composizione === "viaggio" && !ricerca.viaggio ? <NuovoViaggio onAnnulla={() => setComposizione(null)} onCreato={apriViaggio} /> : null}
      {dato?.puoCreare && !soloSocio && composizione === "attivita" && !ricerca.viaggio ? (
        <div className="mt-4 rounded-2xl border border-line bg-deep px-4 py-4">
          <p className="text-sm font-medium">{t("Nuova attività")}</p>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-mist">{t("Titolo")}</span>
            <input value={titolo} onChange={(event) => setTitolo(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon" />
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-mist">{t("Data")}</span>
              <input type="date" value={giorno} onChange={(event) => setGiorno(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-mist">{t("Orario")}</span>
              <input type="time" value={orario} onChange={(event) => setOrario(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon" />
            </label>
          </div>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-mist">{t("Descrizione")}</span>
            <textarea value={descrizione} onChange={(event) => setDescrizione(event.target.value)} rows={4} className="w-full rounded-xl border border-line bg-abyss px-3 py-2 outline-none focus-visible:border-lagoon" />
          </label>
          <div className="mt-3">
            <p className="mb-2 text-sm text-mist">{t("Immagine, facoltativa")}</p>
            <label className="relative inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm">
              {t("Scegli file")}
              <input
                type="file"
                accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif"
                className="absolute inset-0 cursor-pointer opacity-0"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  // ridotta qui sul telefono: intera per aprirla, miniatura per gli elenchi
                  void immagineEMiniatura(file)
                    .then((pronta) => {
                      setImmagine(pronta.immagine);
                      setMiniatura(pronta.miniatura);
                    })
                    .catch(() => setErrore(t("Questa foto non si legge. Scegline una JPG dalla galleria.")));
                }}
              />
            </label>
            {immagine ? (
              <div className="mt-2 flex items-center gap-3">
                <img src={miniatura || immagine} alt="" className="h-16 w-16 rounded-lg object-cover" />
                <button type="button" className="min-h-11 text-sm text-danger" onClick={() => {
                  setImmagine("");
                  setMiniatura("");
                }}>{t("Togli")}</button>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={iscrizione}
            className="mt-4 flex min-h-11 w-full items-center justify-between rounded-full border border-line px-4 text-sm"
            onClick={() => setIscrizione((value) => !value)}
          >
            <span>{t("I soci possono iscriversi")}</span>
            <span className={`rounded-full px-3 py-1 ${iscrizione ? "bg-lagoon text-ink" : "border border-line"}`}>{iscrizione ? t("acceso") : t("spento")}</span>
          </button>
          <button type="button" disabled={busy || !titolo.trim() || !giorno} className="mt-4 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void crea()}>
            {t("Pubblica")}
          </button>
        </div>
      ) : null}
      {evidenziata ? (
        <div className="mt-4">
          <SchedaAttivita voce={evidenziata} busy={busy} solaLettura={soloSocio} onIscriviti={iscriviti} onModifica={modifica} onElimina={elimina} />
        </div>
      ) : null}
      {dato && elenco.length === 0 && mieiViaggi.length === 0 && !ricerca.viaggio ? <FondaleVuoto className="mt-4" chi="medusa" titolo={dato.passate ? t("Nessuna attività in programma.") : t("Nessuna attività.")} /> : null}
      {dato && (elenco.length > 0 || mieiViaggi.length > 0 || dato.passate) && !ricerca.viaggio ? (
        <div className="mt-4 flex rounded-full border border-line p-1" role="group" aria-label={t("Attività")}>
          <button
            type="button"
            className={`min-h-11 flex-1 rounded-full text-sm ${vista === "calendario" ? "bg-surface font-medium text-foam ring-1 ring-lagoon" : "text-mist"}`}
            aria-pressed={vista === "calendario"}
            onClick={() => scegliVista("calendario")}
          >
            {t("Calendario")}
          </button>
          <button
            type="button"
            className={`min-h-11 flex-1 rounded-full text-sm ${vista === "lista" ? "bg-surface font-medium text-foam ring-1 ring-lagoon" : "text-mist"}`}
            aria-pressed={vista === "lista"}
            onClick={() => scegliVista("lista")}
          >
            {t("Lista")}
          </button>
        </div>
      ) : null}
      {dato && vista === "calendario" && !ricerca.viaggio ? (
        <>
          <CalendarioAttivita mese={mese} oggi={oggi} scelto={giornoScelto} giorni={elenco.map((voce) => voce.giorno)} giorniViaggio={giorniOttone} onMese={setMese} onGiorno={(giorno) => {
            setGiornoScelto(giorno);
            const aperto = mieiViaggi.find((item) => item.dal <= giorno && item.al >= giorno);
            if (!aperto) return;
            document.getElementById(`viaggio-${aperto.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }} />
          {elenco.filter((voce) => voce.giorno === giornoScelto && voce.id !== cercata).length === 0 ? (
            evidenziata?.giorno === giornoScelto || mieiViaggi.some((item) => item.dal <= giornoScelto && item.al >= giornoScelto) ? null : <p className="mt-3 text-sm text-mist">{t("Nessuna attività in questo giorno.")}</p>
          ) : (
            <ul className="mt-3 grid gap-3">
              {elenco.filter((voce) => voce.giorno === giornoScelto && voce.id !== cercata).map((voce) => (
                <SchedaAttivita key={voce.id} voce={voce} busy={busy} solaLettura={soloSocio} onIscriviti={iscriviti} onModifica={modifica} onElimina={elimina} />
              ))}
            </ul>
          )}
        </>
      ) : null}
      {dato && vista === "lista" && !ricerca.viaggio ? (
        <ul className="mt-3 grid gap-3">
          {inOrdine(elenco, oggi).map((voce) => (
            <li key={voce.id} className="rounded-2xl border border-line bg-deep px-4 py-3">
              <p className="text-sm text-mist">{formatDay(voce.giorno)}{voce.orario ? ` · ${voce.orario}` : ""}</p>
              <p className="mt-1 text-sm font-medium">{voce.titolo}</p>
              <p className={`mt-1 text-sm ${voce.iscritto ? "text-lagoon" : "text-mist"}`}>{t(statoIscrizione(voce))}</p>
              <SchedaAttivita voce={voce} busy={busy} solaLettura={soloSocio} onIscriviti={iscriviti} onModifica={modifica} onElimina={elimina} compatta />
            </li>
          ))}
        </ul>
      ) : null}
      {dato?.passate && vista === "lista" && !ricerca.viaggio && (!passate.aperte || passate.ancora) ? (
        <button type="button" disabled={caricoPassate} className="mt-3 min-h-11 w-full rounded-full border border-line text-sm disabled:opacity-60" onClick={mostraPassate}>
          {caricoPassate ? t("Carico…") : passate.aperte ? t("Mostra altre passate") : t("Mostra le passate")}
        </button>
      ) : null}
    </div>
  );
}

function statoViaggio(stato: string): string {
  if (stato === "inviato") return "Inviato";
  if (stato === "accettato") return "Accettato";
  return "Bozza";
}

const MESI_CORTI = ["", "Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

function SchedaViaggioAperta({ item, acceso, onApri }: { item: ViaggioBreve; acceso: boolean; onApri: () => void }) {
  const t = useT();
  const giorni = giorniViaggio(item.dal, item.al);
  const manca = Math.max(0, item.totale - item.pronti);
  let azione = t("Apri il viaggio");
  if (item.stato === "bozza" && item.totale === 0) azione = t("Aggiungi persone");
  else if (item.stato === "bozza" && manca > 0) azione = t("Mancano {n} persone", { n: manca });
  else if (item.stato === "bozza") azione = item.suTritone ? t("Invia al diving") : t("Prepara fascicolo");
  const largo = item.totale ? Math.round((item.pronti / item.totale) * 100) : 0;
  return (
    <button id={`viaggio-${item.id}`} type="button" onClick={onApri} className={`w-full rounded-3xl border bg-deep px-4 py-4 text-left ${acceso ? "border-lagoon ring-2 ring-lagoon/60" : "border-line"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-wide text-lagoon">{t(statoViaggio(item.stato))}</p>
        <p className="min-w-0 truncate text-xs text-mist">{item.ospite || item.club}</p>
      </div>
      <p className="mt-1 text-xl leading-tight">{item.titolo}</p>
      <div className="mt-3 flex gap-1 overflow-x-auto">
        {giorni.map((giorno) => (
          <span key={giorno} className="flex w-10 shrink-0 flex-col items-center rounded-xl bg-abyss px-1 py-1.5">
            <span className="text-xs uppercase text-lagoon">{t(MESI_CORTI[Number(giorno.slice(5, 7))] ?? "")}</span>
            <span className="text-base leading-none">{Number(giorno.slice(8))}</span>
          </span>
        ))}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-abyss">
        <div className="h-full rounded-full bg-lagoon" style={{ width: `${largo}%` }} />
      </div>
      <p className="mt-1 text-xs text-mist">{t("{n} persone pronte su {totale}.", { n: item.pronti, totale: item.totale })}</p>
      <span className="mt-3 inline-flex min-h-11 items-center rounded-full bg-lagoon px-4 text-sm font-medium text-ink">{azione}</span>
    </button>
  );
}

const CHIAVE_VISTA = "tritone-vista-attivita";

function vistaSalvata(): "calendario" | "lista" {
  try {
    return localStorage.getItem(CHIAVE_VISTA) === "lista" ? "lista" : "calendario";
  } catch {
    return "calendario";
  }
}

function statoIscrizione(voce: AttivitaSoci): string {
  if (!voce.iscrizione) return "Annuncio";
  if (voce.iscritto) return "Iscritto";
  return voce.possoIscrivermi ? "Non iscritto" : "Iscrizione aperta";
}

function inOrdine(voci: AttivitaSoci[], oggi: string): AttivitaSoci[] {
  return [...voci].sort((a, b) => {
    const aFutura = a.giorno >= oggi;
    const bFutura = b.giorno >= oggi;
    if (aFutura !== bFutura) return aFutura ? -1 : 1;
    if (aFutura) return a.giorno.localeCompare(b.giorno) || a.orario.localeCompare(b.orario) || a.id - b.id;
    return b.giorno.localeCompare(a.giorno) || b.orario.localeCompare(a.orario) || a.id - b.id;
  });
}

/** Nell'elenco la miniatura; l'immagine intera si scarica solo quando la tocchi (gruppo 4). */
function AllegatoAttivita({ voce, compatta }: { voce: AttivitaSoci; compatta: boolean }) {
  const t = useT();
  const [intera, setIntera] = useState<string | null>(null);
  const [carico, setCarico] = useState(false);
  const [errore, setErrore] = useState(false);
  function apri() {
    if (carico) return;
    setCarico(true);
    setErrore(false);
    void immagineAttivitaSoci({ data: { id: voce.id } })
      .then((risposta) => {
        if (risposta.immagine) setIntera(risposta.immagine);
        else setErrore(true);
      })
      .catch(() => setErrore(true))
      .finally(() => setCarico(false));
  }
  return (
    <>
      <button
        type="button"
        className={compatta ? "mt-2 flex w-full items-center gap-3 text-left" : "mb-3 block w-full text-left"}
        onClick={apri}
      >
        {voce.miniatura ? (
          <img src={voce.miniatura} alt="" loading="lazy" className={compatta ? "h-14 w-14 shrink-0 rounded-lg object-cover" : "max-h-48 w-full rounded-xl object-cover"} />
        ) : null}
        <span className={`text-sm text-lagoon ${compatta ? "" : "mt-2 inline-flex min-h-11 items-center"}`}>
          {carico ? t("Apro…") : errore ? t("Non si apre. Riprova") : t("Apri allegato")}
        </span>
      </button>
      {intera ? <FotoPiena src={intera} alt={voce.titolo} onClose={() => setIntera(null)} /> : null}
    </>
  );
}

/** Attività caricate a pezzi (prossime, mesi del calendario, passate): una volta sola ciascuna. */
function unisci(...gruppi: AttivitaSoci[][]): AttivitaSoci[] {
  const viste = new Map<number, AttivitaSoci>();
  for (const gruppo of gruppi) for (const voce of gruppo) if (!viste.has(voce.id)) viste.set(voce.id, voce);
  return [...viste.values()].sort((a, b) => a.giorno.localeCompare(b.giorno) || a.orario.localeCompare(b.orario) || a.id - b.id);
}

function SchedaAttivita({
  voce,
  busy,
  compatta = false,
  solaLettura = false,
  onIscriviti,
  onModifica,
  onElimina,
}: {
  voce: AttivitaSoci;
  busy: boolean;
  compatta?: boolean;
  solaLettura?: boolean;
  onIscriviti: (id: number, azione: "iscriviti" | "disiscriviti") => void;
  onModifica: (id: number, campi: { titolo: string; giorno: string; orario: string; descrizione: string; iscrizione: boolean }) => Promise<void>;
  onElimina: (id: number) => void;
}) {
  const t = useT();
  const [aperta, setAperta] = useState(false);
  const [titolo, setTitolo] = useState(voce.titolo);
  const [giorno, setGiorno] = useState(voce.giorno);
  const [orario, setOrario] = useState(voce.orario);
  const [descrizione, setDescrizione] = useState(voce.descrizione);
  const [iscrizione, setIscrizione] = useState(voce.iscrizione);

  useEffect(() => {
    setAperta(false);
    setTitolo(voce.titolo);
    setGiorno(voce.giorno);
    setOrario(voce.orario);
    setDescrizione(voce.descrizione);
    setIscrizione(voce.iscrizione);
  }, [voce.id, voce.titolo, voce.giorno, voce.orario, voce.descrizione, voce.iscrizione]);

  return (
    <div className={compatta ? "mt-2" : "rounded-2xl border border-line bg-deep px-4 py-3"}>
      {voce.haImmagine && (solaLettura || !voce.gestita || !compatta) ? <AllegatoAttivita voce={voce} compatta={compatta} /> : null}
      {compatta ? null : <p className="text-sm font-medium">{voce.titolo}</p>}
      {compatta ? null : (
        <p className="mt-1 text-xs text-mist">
          {formatDay(voce.giorno)}{voce.orario ? ` · ${voce.orario}` : ""} · {voce.club}
        </p>
      )}
      {compatta || !voce.descrizione ? null : <p className="mt-2 whitespace-pre-wrap text-sm">{voce.descrizione}</p>}
      {compatta || voce.iscrizione ? null : <p className="mt-2 text-xs uppercase tracking-wide text-lagoon">{t("Annuncio")}</p>}
      {voce.iscrizione && voce.possoIscrivermi ? (
        <button
          type="button"
          disabled={busy}
          className="mt-3 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60"
          onClick={() => onIscriviti(voce.id, voce.iscritto ? "disiscriviti" : "iscriviti")}
        >
          {voce.iscritto ? t("Disiscriviti") : t("Iscriviti")}
        </button>
      ) : null}
      {voce.gestita && !solaLettura ? (
        <div className="mt-3 border-t border-line pt-3">
          {voce.iscrizione ? (
            <>
              <p className="text-xs uppercase tracking-wide text-mist">{t("Partecipanti")}</p>
              {voce.partecipanti.length === 0 ? <p className="mt-1 text-sm text-mist">{t("Nessun iscritto.")}</p> : (
                <ul className="mt-1">
                  {voce.partecipanti.map((persona) => (
                    <li key={`${persona.cognome}-${persona.nome}`} className="text-sm">{persona.cognome} {persona.nome}</li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
          {aperta ? (
            <div className="mt-3">
              <label className="block text-sm">
                <span className="mb-1 block text-mist">{t("Titolo")}</span>
                <input value={titolo} onChange={(event) => setTitolo(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon" />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block text-mist">{t("Data")}</span>
                  <input type="date" value={giorno} onChange={(event) => setGiorno(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon" />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-mist">{t("Orario")}</span>
                  <input type="time" value={orario} onChange={(event) => setOrario(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon" />
                </label>
              </div>
              <label className="mt-3 block text-sm">
                <span className="mb-1 block text-mist">{t("Descrizione")}</span>
                <textarea value={descrizione} onChange={(event) => setDescrizione(event.target.value)} rows={3} className="w-full rounded-xl border border-line bg-abyss px-3 py-2 outline-none focus-visible:border-lagoon" />
              </label>
              <button
                type="button"
                role="switch"
                aria-checked={iscrizione}
                className="mt-3 flex min-h-11 w-full items-center justify-between rounded-full border border-line px-4 text-sm"
                onClick={() => setIscrizione((value) => !value)}
              >
                <span>{t("I soci possono iscriversi")}</span>
                <span className={`rounded-full px-3 py-1 ${iscrizione ? "bg-lagoon text-ink" : "border border-line"}`}>{iscrizione ? t("acceso") : t("spento")}</span>
              </button>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || !titolo.trim() || !giorno}
                  className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60"
                  onClick={() => void onModifica(voce.id, { titolo, giorno, orario, descrizione, iscrizione })}
                >
                  {t("Salva modifica")}
                </button>
                <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setAperta(false)}>
                  {t("Annulla")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" disabled={busy} className="mt-2 min-h-11 text-sm text-lagoon disabled:opacity-60" onClick={() => setAperta(true)}>
              {t("Modifica")}
            </button>
          )}
          <button type="button" disabled={busy} className="mt-2 block min-h-11 text-sm text-danger disabled:opacity-60" onClick={() => onElimina(voce.id)}>
            {t("Elimina")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CalendarioAttivita({
  mese,
  oggi,
  scelto,
  giorni,
  giorniViaggio = [],
  onMese,
  onGiorno,
}: {
  mese: string;
  oggi: string;
  scelto: string;
  giorni: string[];
  giorniViaggio?: string[];
  onMese: (mese: string) => void;
  onGiorno: (giorno: string) => void;
}) {
  const t = useT();
  const [anno, numero] = mese.split("-").map(Number);
  const titolo = new Intl.DateTimeFormat(linguaAttuale() === "en" ? "en-GB" : "it-IT", { month: "long", year: "numeric" }).format(new Date(anno, (numero || 1) - 1, 1));
  const inizio = new Date(anno, (numero || 1) - 1, 1);
  const vuoti = (inizio.getDay() + 6) % 7;
  const quanti = new Date(anno, numero || 1, 0).getDate();
  const celle: (string | null)[] = Array.from({ length: vuoti }, () => null);
  for (let giorno = 1; giorno <= quanti; giorno += 1) celle.push(`${mese}-${String(giorno).padStart(2, "0")}`);
  const presenti = new Set(giorni);
  const ottone = new Set(giorniViaggio);
  const nomi = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
  function sposta(delta: number) {
    const data = new Date(anno, (numero || 1) - 1 + delta, 1);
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
          const segnato = presenti.has(data);
          const viaggio = ottone.has(data);
          return (
            <button
              key={data}
              type="button"
              onClick={() => onGiorno(data)}
              className={`min-h-11 rounded-lg border text-sm ${data === scelto ? "border-lagoon bg-lagoon/15" : "border-line"} ${data === oggi ? "text-lagoon" : ""}`}
            >
              {Number(data.slice(8))}
              {segnato || viaggio ? (
                <span className="mt-0.5 flex justify-center gap-0.5 text-xs leading-none">
                  {segnato ? <span className="text-lagoon">•</span> : null}
                  {viaggio ? <span className="text-warning">•</span> : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
