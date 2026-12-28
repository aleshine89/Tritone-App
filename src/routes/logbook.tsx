import { FirmaImmagine, TappetoFirmaDito } from "@/components/firma-dito";
import { Errore } from "@/components/errore";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Ellipsis, FileDown, FileUp, Plus, Printer } from "lucide-react";
import { FoglioBasso } from "@/components/foglio-basso";
import { TestataStampa } from "@/components/testata-stampa";
import { chiedi } from "@/components/chiedi";
import { AppFrame, useFondale } from "@/components/app-frame";
import { DiveAtlas, DiveMap } from "@/components/dive-map";
import { FotoPiena } from "@/components/foto-vista";
import { miniaturaFoto } from "@/lib/foto-mini";
import { conferma, Conta, FondaleVuoto } from "@/components/bello";
import { aggiungiInCoda, leggiCoda, leggiElencoLocale, nuovoCodice, salvaElencoLocale, senzaRete, svuotaCoda, togliDallaCoda, type ImmersioneInCoda } from "@/lib/logbook-offline";
import { Lucchetto } from "@/components/lucchetto";
import { SegnoPro } from "@/components/segno-pro";
import { ScambioLogbook } from "@/components/logbook-uddf";
import { addLogPhoto, deleteLogPhoto, deleteLogVoice, deleteLogbook, getLogPhoto, getLogVoice, listLogPhotos, listLogbook, primaFotoLog, salvaMiniFotoLog, pezziPesantiImmersione, salvaMiniProfilo, riepilogoLogbook, PAGINA_LOGBOOK, saveLogVoice, saveLogbook, accettaCondivisione, cercaCompagni, cercaDivingGuida, guideDelDiving, condividiImmersione, chiediConvalida, correggiImmersioneFirmata, leggiCondivisione, listBrevetti, type CompagnoLogbook, type LogEntry } from "@/lib/fondale.functions";
import { ScadenzaField } from "@/components/scadenza-field";
import { formatDay, formatWhen } from "@/lib/format";
import type { LetturaComputer } from "@/lib/leggi-computer";
import { haFirma, leggiPesantiLocali, miniaturaProfilo, salvaPesantiLocali, unisciPesanti, type PezziPesanti } from "@/lib/logbook-pesanti";
import { cercaNelLogbook } from "@/lib/logbook-cerca";
import { CHIAVE_PIANO_LOGBOOK } from "@/lib/piano-logbook";
import { linguaAttuale, messaggioErrore, useT } from "@/lib/i18n";
import { useLavoroAperto } from "@/lib/lavoro-aperto";
import { annunciaCestino } from "@/components/cestino";
import { isStaff } from "@/lib/forms";
import { prepareFile } from "@/lib/prepare-file";
import { SpecieLogbook } from "@/components/specie-sezione";
import { CartolinaImmersione } from "@/components/cartolina-immersione";
import { salvaSpecieImmersione } from "@/lib/scubadex.functions";
import { leggiLogbook } from "@/lib/fit";
import type { UddfRiga } from "@/lib/uddf";
import { EriQui, ScegliPuntoLogbook } from "@/components/punto-logbook";
import { RiconosciImmersione } from "@/components/riconosci-immersione";
import { AvvisoIA } from "@/components/riconosci";
import { CandidaFoto } from "@/components/candida-foto";
import { RitoccaFoto } from "@/components/ritocca-foto";
import { inJpegLogbook, leggiFoto } from "@/lib/ritocco";
import { puntiPerNome, puntiVicini, type PuntoVicino } from "@/lib/visti.functions";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/logbook")({
  validateSearch: (search: Record<string, unknown>): { nuova: 1 | undefined; condivisione: number | undefined; apri?: number } => ({
    nuova: search.nuova === 1 || search.nuova === "1" ? 1 : undefined,
    condivisione: Number.isInteger(Number(search.condivisione)) && Number(search.condivisione) > 0 ? Number(search.condivisione) : undefined,
    // Dagli Avvisi (es. «Immersione convalidata»): apre quell'immersione.
    ...(Number.isInteger(Number(search.apri)) && Number(search.apri) > 0 ? { apri: Number(search.apri) } : {}),
  }),
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <LogbookGate />
    </AppFrame>
  );
}

function LogbookGate() {
  const t = useT();
  const frame = useFondale();
  const nelDiving = Boolean(frame.profile) && !frame.comeCliente && frame.profile?.role !== "subacqueo" && (frame.owner || isStaff(frame.profile?.role) || frame.desk);
  if (!nelDiving) return <Logbook />;
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl leading-none">{t("Logbook")}</h1>
      <p className="mt-3 text-sm text-mist">{t("È nel tuo account da subacqueo, non nella gestione del diving.")}</p>
      <button type="button" className="mt-4 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium" onClick={() => frame.setComeCliente(true)}>
        {t("Subacqueo")}
      </button>
    </div>
  );
}

const empty = {
  id: 0,
  data: "",
  localita: "",
  punto: "",
  profondita: "",
  minuti: "",
  buddy: "",
  miscela: "Aria",
  ossigeno: "",
  temperatura: "",
  visibilita: "",
  note: "",
  lat: "",
  lng: "",
  ora: "",
  foto: 0,
  voce: 0,
  condivisaDa: "",
  decompressione: "" as "" | "si" | "no",
  profilo: [] as LogEntry["profilo"],
  profiloFoto: "",
  oraFine: "",
  centro: "",
  guidaNome: "",
  guidaFirma: "",
  profonditaPrevista: "",
  autorespiratore: "",
  brevetto: "",
  media: "",
  acqua: "" as "" | "dolce" | "salata",
  muta: "",
  sottomuta: "",
  pesi: "",
  viaggioGruppoId: null as number | null,
  convalidaGuida: "",
  firmaTipo: "" as LogEntry["firmaTipo"],
  firmaIl: "",
  correttaIl: "",
  puntoId: null as number | null,
  puntoNome: "",
  // Elenco leggero (27/12/2026): la firma e la foto del profilo arrivano quando si apre l'immersione.
  firmata: false as boolean | undefined,
  profiloConFoto: false as boolean | undefined,
  profiloMini: "" as string | undefined,
  leggera: false as boolean | undefined,
};

/**
 * La miniatura della foto del profilo che manca ancora: il telefono legge la foto, la rimpicciolisce
 * e la lascia al database. Una alla volta, e solo con la rete.
 */
let codaMiniature: Promise<unknown> = Promise.resolve();
const miniatureInCorso = new Map<number, Promise<string>>();
function preparaMiniatura(id: number): Promise<string> {
  const gia = miniatureInCorso.get(id);
  if (gia) return gia;
  const lavoro = codaMiniature
    .then(async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return "";
      const pezzi = await pezziPesantiImmersione({ data: { id } });
      const mini = pezzi.profiloFoto ? await miniaturaProfilo(pezzi.profiloFoto) : "";
      if (mini) await salvaMiniProfilo({ data: { id, mini } });
      return mini;
    })
    .catch(() => "");
  codaMiniature = lavoro;
  miniatureInCorso.set(id, lavoro);
  void lavoro.then((mini) => {
    if (!mini) miniatureInCorso.delete(id);
  });
  return lavoro;
}

/** Una foto dell'immersione. Con `leggera` in `data` c'è la miniatura: la foto intera sta sul server e si chiede quando serve. */
type Shot = { key: string; id: number; name: string; type: string; data: string; leggera?: boolean };
type VoiceClip = { type: string; data: string; fresh: boolean };

function leggiPianoLogbook(): { profondita: string; minuti: string; miscela: "Aria" | "Nitrox" | "Trimix"; ossigeno: string; note: string } | null {
  try {
    const raw = sessionStorage.getItem(CHIAVE_PIANO_LOGBOOK);
    if (!raw) return null;
    const data = JSON.parse(raw) as { profondita?: unknown; minuti?: unknown; miscela?: unknown; ossigeno?: unknown; note?: unknown };
    const miscela = data.miscela === "Nitrox" || data.miscela === "Trimix" ? data.miscela : "Aria";
    window.setTimeout(() => sessionStorage.removeItem(CHIAVE_PIANO_LOGBOOK), 800);
    return {
      profondita: typeof data.profondita === "string" ? data.profondita.slice(0, 12) : "",
      minuti: typeof data.minuti === "string" ? data.minuti.slice(0, 12) : "",
      miscela,
      ossigeno: typeof data.ossigeno === "string" ? data.ossigeno.slice(0, 12) : "",
      note: typeof data.note === "string" ? data.note.slice(0, 2000) : "",
    };
  } catch {
    return null;
  }
}

function unisciPagine(base: LetturaComputer, aggiunta: LetturaComputer): LetturaComputer {
  const tieni = (prima: string, dopo: string) => prima || dopo;
  return {
    data: tieni(base.data, aggiunta.data),
    ora: tieni(base.ora, aggiunta.ora),
    oraFine: tieni(base.oraFine, aggiunta.oraFine),
    minuti: tieni(base.minuti, aggiunta.minuti),
    profondita: tieni(base.profondita, aggiunta.profondita),
    media: tieni(base.media, aggiunta.media),
    temperatura: tieni(base.temperatura, aggiunta.temperatura),
    ossigeno: tieni(base.ossigeno, aggiunta.ossigeno),
    profilo: base.grafico ? [] : base.profilo.length > 1 ? base.profilo : aggiunta.profilo,
    grafico: base.grafico || aggiunta.grafico,
    testo: base.testo || aggiunta.testo,
    letto: true,
  };
}

function Logbook() {
  const t = useT();
  const frame = useFondale();
  const [items, setItems] = useState<LogEntry[] | null>(null);
  const [draft, setDraft] = useState(empty);
  const [shots, setShots] = useState<Shot[]>([]);
  const [drop, setDrop] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // Senza rete (sua scelta del 15/12/2026): elenco dal telefono e immersioni nuove in coda.
  const [senzaSegnale, setSenzaSegnale] = useState(false);
  const [coda, setCoda] = useState<ImmersioneInCoda[]>([]);
  const invioCoda = useRef(false);
  // Immersione nuova (gruppo 2, 18/12/2026): il codice unico va al server a ogni tentativo, così non si raddoppia;
  // dopo il primo salvataggio riuscito, un nuovo «Salva» aggiorna quella (idSalvato) invece di crearne un'altra.
  const idSalvato = useRef(0);
  const codiceNuova = useRef("");
  // Immersione aperta da «Da sistemare»: se si salva, esce dalla coda.
  const daCoda = useRef("");
  const [riprova, setRiprova] = useState(false);
  // Numeri contati dal server su tutto il logbook (anche oltre le prime 500).
  const [riepilogo, setRiepilogo] = useState<{ immersioni: number; minuti: number; massima: number } | null>(null);
  const [cartolina, setCartolina] = useState<{ localita: string; punto: string; profondita: string; minuti: string; foto: string | null } | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // «Cerca posto o compagno»: stringe l'elenco a schermo; numeri, conti e stampa restano quelli di tutto il logbook
  const [cerca, setCerca] = useState("");
  const [modifica, setModifica] = useState(false);
  // L'immersione che si sta scrivendo resta sul telefono ogni pochi secondi: se l'app si chiude si riprende (25/12/2026).
  const chiaveBozza = frame.profile?.userId ? `tritone-logbook-bozza-${frame.profile.userId}` : "";
  const baseBozza = useRef("");
  const [bozzaSospesa, setBozzaSospesa] = useState<{ draft: typeof empty; quando: number } | null>(null);
  // immersione nuova o in modifica sullo schermo: l'aggiornamento dell'app aspetta il salvataggio
  useLavoroAperto("logbook", open && (!draft.id || modifica));
  const [seen, setSeen] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // «Ritocca» su una foto dell'immersione: nel logbook resta solo la foto corretta (sua scelta del 13/12/2026).
  const [ritocco, setRitocco] = useState<{ key: string; img: ImageData } | null>(null);
  const [clip, setClip] = useState<VoiceClip | null>(null);
  const [hadVoice, setHadVoice] = useState(false);
  const [recording, setRecording] = useState(false);
  const [scambio, setScambio] = useState<null | "importa" | "esporta">(null);
  // «Altro»: stampa, importa, esporta e ritocca una foto stanno in un foglio solo (27/12/2026)
  const [altro, setAltro] = useState(false);
  // «Altri dati» (i facoltativi): chiuso per un'immersione nuova, aperto quando se ne modifica una o dopo «Scansiona»
  const [altriDati, setAltriDati] = useState(false);
  const [condividi, setCondividi] = useState<LogEntry | null>(null);
  const [shareId, setShareId] = useState<number | null>(null);
  const [shareNome, setShareNome] = useState("");
  const [specieIds, setSpecieIds] = useState<string[]>([]);
  const [speciePronte, setSpeciePronte] = useState(true);
  const [fileScelte, setFileScelte] = useState<UddfRiga[] | null>(null);
  const [eriQui, setEriQui] = useState<PuntoVicino[] | null>(null);
  const eriChiesto = useRef(false);
  const [cosE, setCosE] = useState<{ data: string; id: number } | null>(null);
  const [brevetti, setBrevetti] = useState<string[]>([]);
  const [scanAperto, setScanAperto] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  // L'immersione aperta di cui firma e foto del profilo non sono arrivate (niente rete, niente copia sul telefono).
  const [pesantiMancano, setPesantiMancano] = useState(0);
  const scanCamera = useRef<HTMLInputElement>(null);
  const scanGalleria = useRef<HTMLInputElement>(null);
  const scanFile = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const voiceReq = useRef(0);
  // Le foto dell'immersione aperta (27/12/2026): nell'elenco arriva la miniatura, quella intera si chiede la prima volta che serve.
  const fotoReq = useRef(0);
  const intere = useRef(new Map<number, Promise<string>>());
  const [aprendoFoto, setAprendoFoto] = useState<string | null>(null);
  const openedNew = useRef(false);
  const openedShare = useRef(0);
  const openedApri = useRef(0);
  const search = Route.useSearch();
  const navigate = useNavigate();

  function nuoviRiferimenti(codice: string) {
    idSalvato.current = 0;
    codiceNuova.current = codice;
    daCoda.current = "";
    setRiprova(false);
  }

  function beginNew(last?: LogEntry) {
    const piano = leggiPianoLogbook();
    nuoviRiferimenti(nuovoCodice());
    setDraft({
      ...empty,
      data: frame.oggi,
      localita: last?.localita ?? "",
      punto: last?.punto ?? "",
      miscela: piano?.miscela ?? (last?.miscela === "Nitrox" || last?.miscela === "Trimix" ? last.miscela : "Aria"),
      ossigeno: piano?.ossigeno ?? last?.ossigeno ?? "",
      profondita: piano?.profondita ?? "",
      minuti: piano?.minuti ?? "",
      note: piano?.note ?? "",
    });
    setShots([]);
    setDrop([]);
    setPreview(null);
    setClip(null);
    setHadVoice(false);
    setModifica(true);
    setOpen(true);
    setError(null);
    setSaved(null);
    setScanAperto(false);
    setScanMsg(null);
    setSpecieIds([]);
    setSpeciePronte(true);
  }

  async function scansionaComputer(lista: File[]) {
    const files = lista.filter((file) => !file.type || file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(file.name)).slice(0, 6);
    if (!files.length) {
      setScanMsg(t("Non ho letto lo schermo. Tieni la foto dritta e riprova."));
      return;
    }
    setBusy(true);
    setScanMsg(t("Leggo la foto {n} di {totale}.", { n: 1, totale: files.length }));
    setError(null);
    try {
      // Il lettore del computer subacqueo si scarica al primo uso, non all'apertura del logbook.
      const { leggiComputer } = await import("@/lib/leggi-computer");
      let unito: Awaited<ReturnType<typeof leggiComputer>> | null = null;
      let lette = 0;
      let visto = "";
      for (let i = 0; i < files.length; i += 1) {
        if (files.length > 1) setScanMsg(t("Leggo la foto {n} di {totale}.", { n: i + 1, totale: files.length }));
        const foto = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Foto non letta."));
          reader.readAsDataURL(files[i]);
        });
        const letto = await leggiComputer(foto);
        if (letto.testo.trim()) visto = letto.testo.replace(/\s+/g, " ").trim().slice(0, 80);
        if (!letto.letto) continue;
        lette += 1;
        unito = unito ? unisciPagine(unito, letto) : letto;
      }
      if (!unito || !lette) {
        setScanMsg(visto ? t("Ho visto «{testo}» ma non sono i dati dello schermo.", { testo: visto }) : t("Non ho letto lo schermo. Tieni la foto dritta e riprova."));
        return;
      }
      const miniNuova = unito.grafico ? await miniaturaProfilo(unito.grafico).catch(() => "") : "";
      // i dati letti dallo schermo finiscono anche tra i facoltativi: si aprono, così si controllano
      setAltriDati(true);
      setDraft((current) => ({
        ...current,
        profiloMini: unito.grafico ? miniNuova : current.profiloMini,
        profiloConFoto: unito.grafico ? true : current.profiloConFoto,
        data: unito.data || current.data,
        ora: unito.ora || current.ora,
        oraFine: unito.oraFine || current.oraFine,
        minuti: unito.minuti || current.minuti,
        profondita: unito.profondita || current.profondita,
        media: unito.media || current.media,
        temperatura: unito.temperatura || current.temperatura,
        ossigeno: unito.ossigeno || current.ossigeno,
        profilo: unito.grafico ? [] : unito.profilo.length > 1 ? unito.profilo : current.profilo,
        profiloFoto: unito.grafico || current.profiloFoto,
      }));
      const pezzi = [
        unito.data ? t("data") : "",
        unito.ora ? t("ora di inizio") : "",
        unito.oraFine ? t("ora di fine") : "",
        unito.minuti ? t("tempo") : "",
        unito.profondita ? t("massima") : "",
        unito.media ? t("media") : "",
        unito.temperatura ? t("temperatura") : "",
        unito.ossigeno ? t("ossigeno") : "",
        unito.grafico || unito.profilo.length > 1 ? t("profilo") : "",
      ].filter(Boolean);
      setScanMsg(
        files.length > 1
          ? t("Ho letto {n} foto su {totale}: {cose}. Controlla prima di salvare.", { n: lette, totale: files.length, cose: pezzi.join(", ") })
          : t("Ho letto {cose}. Controlla prima di salvare.", { cose: pezzi.join(", ") }),
      );
    } catch (reason) {
      setScanMsg(messaggioErrore(reason, "Non ho letto lo schermo."));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (search.nuova !== 1 || items === null || openedNew.current) return;
    openedNew.current = true;
    beginNew(items[0]);
  }, [search.nuova, items]);

  useEffect(() => {
    const id = search.apri;
    if (!id || items === null || openedApri.current === id) return;
    openedApri.current = id;
    const entry = items.find((row) => row.id === id);
    if (entry) edit(entry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.apri, items]);

  useEffect(() => {
    const id = search.condivisione;
    if (!id || openedShare.current === id) return;
    openedShare.current = id;
    void leggiCondivisione({ data: { id } })
      .then((dive) => {
        setShareId(id);
        setShareNome(dive.da);
        setDraft({
          ...empty,
          data: dive.data,
          localita: dive.localita,
          punto: dive.punto,
          profondita: dive.profondita,
          minuti: dive.minuti,
          buddy: dive.buddy,
          miscela: dive.miscela,
          ossigeno: dive.ossigeno,
          temperatura: dive.temperatura,
          visibilita: dive.visibilita,
          note: dive.note,
          lat: dive.lat,
          lng: dive.lng,
          ora: dive.ora,
          condivisaDa: dive.da,
          decompressione: dive.decompressione,
        });
        setShots([]);
        setDrop([]);
        setPreview(null);
        setClip(null);
        setHadVoice(false);
        setModifica(true);
        setOpen(true);
        setError(null);
        setSpecieIds([]);
        setSpeciePronte(true);
      })
      .catch((reason: unknown) => setError(messaggioErrore(reason, "Questa immersione non è più in attesa.")));
  }, [search.condivisione]);

  function point(lat: string, lng: string) {
    setDraft((current) => ({ ...current, lat, lng }));
  }

  function applicaFile(riga: UddfRiga) {
    setDraft((current) => ({
      ...current,
      ora: riga.ora || current.ora,
      oraFine: fineDaMinuti(riga.ora || current.ora, riga.minuti) || current.oraFine,
      profondita: riga.profondita || current.profondita,
      minuti: riga.minuti || current.minuti,
      miscela: riga.miscela === "Nitrox" || riga.miscela === "Trimix" ? riga.miscela : current.miscela,
      ossigeno: riga.ossigeno || current.ossigeno,
      profilo: riga.profilo.length > 1 ? riga.profilo : current.profilo,
    }));
    setFileScelte(null);
    setError(null);
  }

  async function unisciFile(file: File) {
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const esito = leggiLogbook(bytes);
      if (!esito.uddf && !esito.immersioni.length) throw new Error("Il file non è un .fit o un UDDF.");
      if (!esito.immersioni.length) throw new Error("In questo file non trovo un'immersione.");
      const delGiorno = esito.immersioni.filter((riga) => riga.data === draft.data);
      const scelte = delGiorno.length ? delGiorno : esito.immersioni;
      if (!delGiorno.length && esito.immersioni.length > 1) {
        setFileScelte(esito.immersioni);
        setError(t("In questo file non c'è un'immersione in questa data. Scegline una."));
        return;
      }
      if (scelte.length === 1) applicaFile(scelte[0]);
      else setFileScelte(scelte);
    } catch (reason) {
      setError(messaggioErrore(reason, "Non riesco a leggere il file."));
    }
  }

  function fromPhone() {
    if (!navigator.geolocation) {
      setError(t("Questo telefono non dà la posizione. Tocca la mappa per metterla."));
      return;
    }
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => point(position.coords.latitude.toFixed(6), position.coords.longitude.toFixed(6)),
      () => setError(t("Posizione non disponibile. Attiva il permesso del telefono, oppure tocca la mappa.")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  useEffect(() => {
    if (!open || (draft.id && !modifica)) return;
    const entryId = draft.id;
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDraft((current) => {
          if (current.id !== entryId || (current.lat && current.lng)) return current;
          return {
            ...current,
            lat: position.coords.latitude.toFixed(6),
            lng: position.coords.longitude.toFixed(6),
          };
        });
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 },
    );
  }, [open, draft.id, modifica]);

  /** Tutto il logbook, a pezzi di 500: oltre le 500 immersioni non si perde niente. */
  async function tutteLeImmersioni(): Promise<LogEntry[]> {
    let tutte: LogEntry[] = [];
    for (let da = 0; da < 100000; da += PAGINA_LOGBOOK) {
      const pezzo = await listLogbook({ data: { da, leggero: true } });
      tutte = [...tutte, ...pezzo];
      if (pezzo.length < PAGINA_LOGBOOK) break;
    }
    return tutte;
  }

  function aggiornaRiepilogo() {
    void riepilogoLogbook({ data: { anno: Number(frame.oggi.slice(0, 4)) } })
      .then((numeri) => setRiepilogo(numeri))
      .catch(() => undefined);
  }

  async function load() {
    const rows = await tutteLeImmersioni();
    setItems(rows);
    setSenzaSegnale(false);
    aggiornaRiepilogo();
    if (frame.profile?.userId) salvaElencoLocale(frame.profile.userId, rows);
  }

  useEffect(() => {
    let live = true;
    const uid = frame.profile?.userId;
    if (uid) setCoda(leggiCoda(uid));
    aggiornaRiepilogo();
    tutteLeImmersioni()
      .then((rows) => {
        if (!live) return;
        setItems(rows);
        if (uid) salvaElencoLocale(uid, rows);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        const locale = uid ? leggiElencoLocale(uid) : null;
        if (locale && senzaRete(reason)) {
          setItems(locale);
          setSenzaSegnale(true);
          return;
        }
        setError(messaggioErrore(reason, "Logbook non aperto. Controlla la rete e riapri la pagina."));
        setItems([]);
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame.profile?.userId]);

  // Quando torna il segnale, le immersioni salvate sul telefono partono da sole.
  async function inviaCoda() {
    const uid = frame.profile?.userId;
    if (!uid || invioCoda.current || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    if (!leggiCoda(uid).some((voce) => !voce.errore)) return;
    invioCoda.current = true;
    let esito = { inviate: 0, daSistemare: 0, allegatiPersi: 0 };
    try {
      esito = await svuotaCoda(uid, {
        salva: (bozza, codice) => saveLogbook({ data: { ...bozza, id: 0, codice } }),
        specie: (entryId, ids, giorno) => salvaSpecieImmersione({ data: { entryId, ids, giorno } }),
        foto: async (entryId, file) => addLogPhoto({ data: { entryId, file, mini: await miniaturaFoto(file.data).catch(() => "") } }),
        voce: (entryId, file) => saveLogVoice({ data: { entryId, file } }),
        messaggio: (reason) => messaggioErrore(reason, "Non salvata."),
      });
    } catch {
      // Errore inatteso: la coda resta com'è, si riprova al prossimo ritorno del segnale.
    } finally {
      invioCoda.current = false;
      setCoda(leggiCoda(uid));
      if (esito.inviate) await load().catch(() => undefined);
      const pezzi = [
        esito.inviate ? (esito.inviate === 1 ? t("Immersione salvata sul telefono inviata") : t("{n} immersioni salvate sul telefono inviate", { n: esito.inviate })) : "",
        esito.allegatiPersi ? (esito.allegatiPersi === 1 ? t("1 foto o nota non è partita") : t("{n} foto o note non sono partite", { n: esito.allegatiPersi })) : "",
        esito.daSistemare ? (esito.daSistemare === 1 ? t("1 immersione da sistemare") : t("{n} immersioni da sistemare", { n: esito.daSistemare })) : "",
      ].filter(Boolean);
      if (pezzi.length) conferma(pezzi.join(" · "));
    }
  }

  useEffect(() => {
    void inviaCoda();
    const torna = () => {
      setSenzaSegnale(false);
      void inviaCoda();
    };
    const va = () => setSenzaSegnale(true);
    window.addEventListener("online", torna);
    window.addEventListener("offline", va);
    return () => {
      window.removeEventListener("online", torna);
      window.removeEventListener("offline", va);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame.profile?.userId]);

  /** Senza rete: l'immersione nuova resta sul telefono e parte appena c'è segnale. */
  function mettiInCoda(bozza: LogEntry) {
    const uid = frame.profile?.userId;
    if (!uid) throw new Error("Senza rete. Riprova quando torna il segnale.");
    const foto = speciePro ? shots.filter((item) => item.id === 0).map((s) => ({ name: s.name, type: s.type, data: s.data })) : [];
    const voce = speciePro && clip?.fresh ? { type: clip.type, data: clip.data } : null;
    // Da «Da sistemare»: la voce vecchia lascia il posto a questa.
    if (daCoda.current) togliDallaCoda(uid, daCoda.current);
    const { conFoto } = aggiungiInCoda(uid, { tmp: codiceNuova.current || undefined, bozza: { ...bozza, oraFine: bozza.oraFine || fineDaMinuti(bozza.ora, bozza.minuti) }, specieIds: speciePro ? specieIds : [], foto, voce });
    setCoda(leggiCoda(uid));
    setSenzaSegnale(true);
    close();
    setSaved(t("Salvata sul telefono"));
    conferma(conFoto ? t("Salvata sul telefono: la mando appena torna la rete") : t("Salvata sul telefono senza foto: non ci stanno. Aggiungile quando torna la rete"));
  }

  useEffect(() => {
    let live = true;
    void listBrevetti()
      .then((carte) => {
        if (!live) return;
        const voci = carte.map((carta) => [carta.livello || carta.titolo, carta.ente].filter(Boolean).join(" · ")).filter(Boolean);
        setBrevetti([...new Set(voci)]);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [frame.profile?.userId]);

  /** «Modifica» su un'immersione in «Da sistemare»: si apre come nuova, con foto, specie e nota che aveva. */
  function sistema(voce: ImmersioneInCoda) {
    nuoviRiferimenti(voce.tmp);
    daCoda.current = voce.tmp;
    setDraft({ ...empty, ...voce.bozza, id: 0 });
    setShots(voce.foto.map((foto) => ({ key: nuovoCodice(), id: 0, ...foto })));
    setDrop([]);
    setPreview(null);
    setClip(voce.voce ? { type: voce.voce.type, data: voce.voce.data, fresh: true } : null);
    setHadVoice(false);
    setModifica(true);
    setOpen(true);
    setError(voce.errore ?? null);
    setSaved(null);
    setSpecieIds(voce.specieIds);
    setSpeciePronte(true);
  }

  async function eliminaDaCoda(voce: ImmersioneInCoda) {
    const uid = frame.profile?.userId;
    if (!uid || !(await chiedi({ testo: t("Eliminare questa immersione salvata sul telefono?"), si: t("Elimina"), grave: true }))) return;
    togliDallaCoda(uid, voce.tmp);
    setCoda(leggiCoda(uid));
  }

  /** Firma della guida e foto del profilo: l'elenco non le porta, arrivano qui quando si apre l'immersione. */
  async function caricaPesanti(entry: LogEntry) {
    const uid = frame.profile?.userId;
    const metti = (pezzi: PezziPesanti, copia: PezziPesanti | null) => {
      setDraft((current) => (current.id === entry.id ? unisciPesanti(current, pezzi, copia) : current));
      setItems((rows) => rows?.map((row) => (row.id === entry.id ? unisciPesanti(row, pezzi, copia) : row)) ?? null);
    };
    // Subito la copia sul telefono, se c'è; poi quella vera.
    const copia = uid ? leggiPesantiLocali(uid, entry.id) : null;
    if (copia) metti(copia, null);
    try {
      const pezzi = await pezziPesantiImmersione({ data: { id: entry.id } });
      metti(pezzi, copia);
      if (uid) salvaPesantiLocali(uid, entry.id, pezzi);
      if (pezzi.profiloFoto && !entry.profiloMini) {
        const mini = await miniaturaProfilo(pezzi.profiloFoto);
        if (mini) {
          await salvaMiniProfilo({ data: { id: entry.id, mini } });
          mettiMiniatura(entry.id, mini);
        }
      }
    } catch {
      // Senza rete e senza copia sul telefono: la scheda dice che si vedono quando torna il segnale.
      if (!copia) setPesantiMancano(entry.id);
    }
  }

  /** La firma è appena cambiata (messa o tolta): la copia sul telefono la segue, se di quell'immersione c'è una copia. */
  function aggiornaFirmaLocale(id: number, firma: string) {
    const uid = frame.profile?.userId;
    if (!uid || !id) return;
    const copia = leggiPesantiLocali(uid, id);
    if (copia) salvaPesantiLocali(uid, id, { guidaFirma: firma, profiloFoto: copia.profiloFoto });
  }

  function mettiMiniatura(id: number, mini: string) {
    setItems((rows) => rows?.map((row) => (row.id === id && !row.profiloMini ? { ...row, profiloMini: mini } : row)) ?? null);
    setDraft((current) => (current.id === id && !current.profiloMini ? { ...current, profiloMini: mini } : current));
  }

  /** La foto intera di uno scatto. Se in memoria c'è solo la miniatura la chiede al server, una volta sola, e la tiene. */
  function fotoIntera(shot: Pick<Shot, "id" | "data" | "leggera">): Promise<string> {
    if (!shot.leggera || !shot.id) return Promise.resolve(shot.data);
    const id = shot.id;
    const mappa = intere.current;
    let attesa = mappa.get(id);
    if (!attesa) {
      attesa = getLogPhoto({ data: { id } }).then((foto) => {
        if (mappa === intere.current) setShots((current) => current.map((item) => (item.id === id && item.leggera ? { ...item, data: foto, leggera: false } : item)));
        return foto;
      });
      attesa.catch(() => mappa.delete(id));
      mappa.set(id, attesa);
    }
    return attesa;
  }

  /** Anteprima a tutto schermo: subito quello che c'è (anche la miniatura), poi la foto intera appena arriva. */
  function apriFoto(shot: Shot) {
    setPreview(shot.data);
    if (!shot.leggera) return;
    const mini = shot.data;
    void fotoIntera(shot)
      .then((foto) => setPreview((current) => (current === mini ? foto : current)))
      .catch(() => undefined);
  }

  /** Ritocco, «Cos'è questa?» e candidatura lavorano sulla foto intera: se c'è solo la miniatura, prima la si scarica. */
  async function conFotoIntera(shot: Shot, fai: (foto: string) => void | Promise<void>) {
    if (!shot.leggera) {
      await fai(shot.data);
      return;
    }
    setAprendoFoto(shot.key);
    let foto = "";
    try {
      foto = await fotoIntera(shot);
    } catch (reason) {
      setError(messaggioErrore(reason, "Foto non aperta. Tocca di nuovo l'immersione."));
      return;
    } finally {
      setAprendoFoto((current) => (current === shot.key ? null : current));
    }
    await fai(foto);
  }

  function edit(entry: LogEntry) {
    nuoviRiferimenti("");
    setDraft({ ...entry, firmata: entry.firmata, profiloConFoto: entry.profiloConFoto, profiloMini: entry.profiloMini, leggera: entry.leggera });
    setPesantiMancano(0);
    if (entry.leggera) void caricaPesanti(entry);
    setModifica(false);
    setOpen(true);
    setError(null);
    setDrop([]);
    setPreview(null);
    setShots([]);
    setClip(null);
    setHadVoice(false);
    setFileScelte(null);
    setSpecieIds([]);
    setSpeciePronte(false);
    const req = ++voiceReq.current;
    const giro = ++fotoReq.current;
    intere.current = new Map();
    setAprendoFoto(null);
    void listLogPhotos({ data: { id: entry.id, leggere: true } })
      .then((rows) => {
        // se intanto è stata aperta un'altra immersione, queste foto non sono più le sue
        if (giro !== fotoReq.current) return;
        setShots(rows.map((row) => ({ key: `s-${row.id}`, id: row.id, name: row.name, type: "image/jpeg", data: row.data, leggera: row.mini === true })));
        // Le foto caricate prima delle miniature arrivano intere: il telefono prepara la miniatura e la lascia al server per la prossima volta.
        void (async () => {
          for (const row of rows) {
            if (row.mini || giro !== fotoReq.current) continue;
            const mini = await miniaturaFoto(row.data).catch(() => "");
            if (mini) await salvaMiniFotoLog({ data: { id: row.id, mini } }).catch(() => undefined);
          }
        })();
      })
      .catch((reason: unknown) => {
        setError(messaggioErrore(reason, "Foto non aperta. Tocca di nuovo l'immersione."));
      });
    void getLogVoice({ data: { id: entry.id } })
      .then((voice) => {
        if (req !== voiceReq.current || !voice) return;
        setClip({ type: voice.type, data: voice.data, fresh: false });
        setHadVoice(true);
      })
      .catch((reason: unknown) => {
        setError(messaggioErrore(reason, "Nota vocale non aperta. Tocca di nuovo l'immersione."));
      });
  }

  async function addPhotos(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    try {
      const next: Shot[] = [];
      for (const file of Array.from(list)) {
        const prepared = await prepareFile(file, "guarda");
        if (!prepared.type.startsWith("image/")) throw new Error("Qui si aggiungono solo foto.");
        next.push({ key: crypto.randomUUID(), id: 0, ...prepared });
      }
      setShots((current) => {
        const merged = [...current, ...next];
        if (merged.length > 12) setError(t("Puoi aggiungere fino a 12 foto per immersione."));
        return merged.slice(0, 12);
      });
    } catch (reason) {
      setError(messaggioErrore(reason, "Foto non aggiunta. Scegline una JPG e tocca di nuovo."));
    }
  }

  function close() {
    if (chiaveBozza) {
      try {
        localStorage.removeItem(chiaveBozza);
      } catch {
        // niente spazio sul telefono: pazienza
      }
    }
    setDraft(empty);
    setShots([]);
    setDrop([]);
    setPreview(null);
    setClip(null);
    setHadVoice(false);
    setRecording(false);
    setModifica(false);
    setShareId(null);
    setShareNome("");
    setFileScelte(null);
    setSpecieIds([]);
    setSpeciePronte(true);
    nuoviRiferimenti("");
    eriChiesto.current = false;
    setEriQui(null);
    voiceReq.current += 1;
    fotoReq.current += 1;
    intere.current = new Map();
    setAprendoFoto(null);
    setOpen(false);
    setError(null);
  }

  const cambiaSpecie = useCallback((ids: string[]) => {
    setSpecieIds(ids);
    setSpeciePronte(true);
  }, []);
  const speciePro = frame.abbonamento.proAperto || frame.abbonamento.ruolo === "staff" || frame.abbonamento.ruolo === "titolare";

  async function save(extra?: Partial<typeof draft>) {
    const bozza = extra ? { ...draft, ...extra } : draft;
    setBusy(true);
    setError(null);
    try {
      if (!bozza.data) throw new Error("Manca la data. Sceglila e tocca Salva.");
      // lo chiede anche il server: dirlo subito evita la domanda «Eri qui?» a vuoto e un'immersione in coda che poi non passa
      if (bozza.decompressione !== "si" && bozza.decompressione !== "no") throw new Error("Scegli se c'è stata decompressione.");
      if (!(await numeriDaConfermare(bozza))) {
        setError(t("Controlla i dati e tocca di nuovo Salva."));
        return;
      }
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      if (offline && (bozza.id !== 0 || shareId || idSalvato.current)) throw new Error("Senza rete puoi segnare solo immersioni nuove. Le modifiche, quando torna il segnale.");
      if (offline) {
        mettiInCoda(bozza);
        return;
      }
      // «Eri alla …?»: se c'è il GPS ma non il punto della mappa, lo chiede una volta sola.
      // Senza GPS (o senza punti vicini) prova col nome scritto in «Punto» o «Località».
      if (!shareId && !bozza.puntoId && !eriChiesto.current) {
        eriChiesto.current = true;
        let vicini: PuntoVicino[] = bozza.lat && bozza.lng ? await puntiVicini({ data: { lat: bozza.lat, lng: bozza.lng } }).catch(() => [] as PuntoVicino[]) : [];
        if (!vicini.length && (bozza.punto.trim() || bozza.localita.trim())) {
          vicini = await puntiPerNome({ data: { punto: bozza.punto, localita: bozza.localita } }).catch(() => [] as PuntoVicino[]);
        }
        if (vicini.length) {
          setEriQui(vicini);
          return;
        }
      }
      if (shareId) {
        const accepted = await accettaCondivisione({
          data: {
            id: shareId,
            immersione: {
              data: bozza.data,
              localita: bozza.localita,
              punto: bozza.punto,
              profondita: bozza.profondita,
              minuti: bozza.minuti,
              buddy: bozza.buddy,
              miscela: bozza.miscela,
              ossigeno: bozza.ossigeno,
              temperatura: bozza.temperatura,
              visibilita: bozza.visibilita,
              note: bozza.note,
              lat: bozza.lat,
              lng: bozza.lng,
              ora: bozza.ora,
              decompressione: bozza.decompressione,
            },
          },
        });
        if (speciePro && specieIds.length) {
          await salvaSpecieImmersione({ data: { entryId: accepted.id, ids: specieIds, giorno: bozza.data } });
        }
        await load();
        await frame.refresh();
        close();
        setSaved(t("Salvata"));
        conferma(t("Immersione salvata"), { bolle: true });
        void navigate({ to: "/logbook", search: { nuova: undefined, condivisione: undefined } });
        return;
      }
      const nuova = bozza.id === 0 && !idSalvato.current;
      const daSalvare = {
        ...bozza,
        id: bozza.id || idSalvato.current,
        codice: nuova ? codiceNuova.current : "",
        oraFine: bozza.oraFine || fineDaMinuti(bozza.ora, bozza.minuti),
      };
      let savedEntry: Awaited<ReturnType<typeof saveLogbook>>;
      try {
        savedEntry = await saveLogbook({ data: daSalvare });
      } catch (reason) {
        if (nuova && senzaRete(reason)) {
          mettiInCoda(bozza);
          return;
        }
        throw reason;
      }
      // Da qui l'immersione c'è: un altro «Salva» la aggiorna, non ne crea una seconda.
      if (bozza.id === 0) idSalvato.current = savedEntry.id;
      const uid = frame.profile?.userId;
      // Una foto del profilo nuova (da «Scansiona») va anche nella copia sul telefono, al posto di quella vecchia.
      if (uid && bozza.profiloFoto) {
        const copia = leggiPesantiLocali(uid, savedEntry.id);
        if (copia && copia.profiloFoto !== bozza.profiloFoto) salvaPesantiLocali(uid, savedEntry.id, { guidaFirma: copia.guidaFirma, profiloFoto: bozza.profiloFoto });
      }
      if (daCoda.current && uid) {
        togliDallaCoda(uid, daCoda.current);
        daCoda.current = "";
        setCoda(leggiCoda(uid));
      }
      // Foto, specie e nota vocale: ognuna per conto suo. Quelle partite non si rimandano;
      // quelle che non partono restano qui con «Riprova».
      const nonPartite: string[] = [];
      let ultimoErrore: unknown = null;
      const prova = async (cosa: string, fare: () => Promise<unknown>): Promise<boolean> => {
        try {
          await fare();
          return true;
        } catch (reason) {
          ultimoErrore = reason;
          nonPartite.push(cosa);
          return false;
        }
      };
      if (speciePro && (bozza.id === 0 || speciePronte)) {
        await prova(t("le specie"), () => salvaSpecieImmersione({ data: { entryId: savedEntry.id, ids: specieIds, giorno: bozza.data } }));
      }
      if (speciePro) {
        for (const id of drop) {
          if (await prova(t("una foto da togliere"), () => deleteLogPhoto({ data: { id } }))) setDrop((current) => current.filter((item) => item !== id));
        }
        let fotoFallite = 0;
        for (const shot of shots.filter((item) => item.id === 0)) {
          try {
            const mini = await miniaturaFoto(shot.data).catch(() => "");
            const caricata = await addLogPhoto({ data: { entryId: savedEntry.id, file: { name: shot.name, type: shot.type, data: shot.data }, mini } });
            const nuovoId = Number(caricata?.id) || 0;
            if (!nuovoId) throw new Error("Foto non salvata.");
            setShots((current) => current.map((item) => (item.key === shot.key ? { ...item, id: nuovoId } : item)));
          } catch (reason) {
            ultimoErrore = reason;
            fotoFallite += 1;
          }
        }
        if (fotoFallite) nonPartite.push(fotoFallite === 1 ? t("1 foto") : t("{n} foto", { n: fotoFallite }));
        if (clip?.fresh) {
          const nota = clip;
          if (await prova(t("la nota vocale"), () => saveLogVoice({ data: { entryId: savedEntry.id, file: { type: nota.type, data: nota.data } } }))) {
            setClip({ ...nota, fresh: false });
            setHadVoice(true);
          }
        } else if (!clip && hadVoice) {
          if (await prova(t("la nota vocale da togliere"), () => deleteLogVoice({ data: { id: savedEntry.id } }))) setHadVoice(false);
        }
      }
      if (nonPartite.length) {
        await load().catch(() => undefined);
        setRiprova(true);
        setError(
          t("Immersione salvata, ma non sono partite: {cose}. Tocca «Riprova».", { cose: nonPartite.join(", ") }) +
            (ultimoErrore && !senzaRete(ultimoErrore) ? ` (${messaggioErrore(ultimoErrore, "")})` : ""),
        );
        return;
      }
      await load();
      const prima = shots[0];
      setCartolina({
        localita: bozza.localita,
        punto: bozza.punto,
        profondita: bozza.profondita,
        minuti: bozza.minuti,
        foto: prima?.data ?? null,
      });
      // Lo sfondo del saluto è la prima foto: se in memoria c'è solo la miniatura, quella intera la sostituisce appena arriva.
      if (prima?.leggera && prima.id) {
        const mini = prima.data;
        void getLogPhoto({ data: { id: prima.id } })
          .then((foto) => setCartolina((current) => (current && current.foto === mini ? { ...current, foto } : current)))
          .catch(() => undefined);
      }
      close();
      setSaved(t("Salvata"));
      conferma(t("Immersione salvata"), { bolle: true });
    } catch (reason) {
      setError(messaggioErrore(reason, "Non salvata. Controlla data e località, poi tocca Salva."));
    } finally {
      setBusy(false);
    }
  }

  const firmataDallaGuida = Boolean(draft.id && haFirma(draft));

  // Controlli di buon senso prima di salvare (25/12/2026): non bloccano, chiedono conferma una volta.
  const confermati = useRef("");
  async function numeriDaConfermare(bozza: typeof draft): Promise<boolean> {
    const dubbi: string[] = [];
    const metri = Number(bozza.profondita.replace(",", "."));
    if (bozza.data.slice(0, 10) > frame.oggi) dubbi.push(t("la data è nel futuro ({giorno})", { giorno: bozza.data.slice(0, 10).split("-").reverse().join("/") }));
    if (Number.isFinite(metri) && metri > 40) dubbi.push(t("la profondità è {n} m", { n: bozza.profondita }));
    if (Number(bozza.minuti.replace(",", ".")) > 180) dubbi.push(t("il tempo è {n} minuti", { n: bozza.minuti }));
    if (bozza.ora && bozza.oraFine && bozza.oraFine < bozza.ora) dubbi.push(t("l'ora di fine viene prima dell'inizio"));
    if (!dubbi.length) return true;
    const chiave = JSON.stringify([bozza.data, bozza.profondita, bozza.minuti, bozza.ora, bozza.oraFine]);
    if (confermati.current === chiave) return true;
    if (!(await chiedi({ testo: t("Controlla: {dubbi}. È giusto?", { dubbi: dubbi.join("; ") }), si: t("Sì"), no: t("No") }))) return false;
    confermati.current = chiave;
    return true;
  }

  useEffect(() => {
    baseBozza.current = open && modifica ? JSON.stringify(draft) : "";
  }, [open, modifica]);
  const cambiata = open && modifica && baseBozza.current !== "" && JSON.stringify(draft) !== baseBozza.current;
  useEffect(() => {
    if (!chiaveBozza || !cambiata) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(chiaveBozza, JSON.stringify({ draft, quando: Date.now() }));
      } catch {
        // niente spazio sul telefono: pazienza
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [draft, cambiata, chiaveBozza]);
  useEffect(() => {
    if (!chiaveBozza) return;
    try {
      const raw = localStorage.getItem(chiaveBozza);
      if (!raw) return;
      const letta = JSON.parse(raw) as { draft?: typeof empty; quando?: number };
      if (!letta?.draft || typeof letta.quando !== "number" || Date.now() - letta.quando > 7 * 24 * 60 * 60 * 1000) {
        localStorage.removeItem(chiaveBozza);
        return;
      }
      setBozzaSospesa({ draft: letta.draft, quando: letta.quando });
    } catch {
      // copia rovinata: si ignora
    }
  }, [chiaveBozza]);

  function riprendiBozza() {
    if (!bozzaSospesa) return;
    nuoviRiferimenti("");
    setDraft({ ...empty, ...bozzaSospesa.draft });
    setShots([]);
    setDrop([]);
    setPreview(null);
    setClip(null);
    setHadVoice(false);
    setModifica(true);
    setOpen(true);
    setError(null);
    setSaved(null);
    setBozzaSospesa(null);
  }

  async function scartaBozza() {
    if (!(await chiedi({ testo: t("Buttare l'immersione non salvata?"), si: t("Butta"), grave: true }))) return;
    try {
      if (chiaveBozza) localStorage.removeItem(chiaveBozza);
    } catch {
      // niente
    }
    setBozzaSospesa(null);
  }

  async function chiudiChiedendo() {
    if (cambiata && !(await chiedi({ testo: t("Uscire senza salvare? Le modifiche si perdono."), si: t("Esci senza salvare"), no: t("Resta"), grave: true }))) return;
    close();
  }

  /** «Correggi»: la firma della guida si toglie (resta nel registro come superata) e i dati del libretto si sbloccano. */
  async function correggiFirmata() {
    if (!draft.id || !(await chiedi({ testo: t("Togliere la firma della guida per correggere? Poi serve una firma nuova."), si: t("Togli la firma"), grave: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await correggiImmersioneFirmata({ data: { id: draft.id } });
      const tolta = { guidaNome: "", guidaFirma: "", firmata: false, firmaTipo: "" as const, firmaIl: "", correttaIl: new Date().toISOString(), convalidaGuida: "" };
      setDraft((current) => ({ ...current, ...tolta }));
      setItems((rows) => rows?.map((row) => (row.id === draft.id ? { ...row, ...tolta } : row)) ?? null);
      aggiornaFirmaLocale(draft.id, "");
      conferma(t("Firma tolta: ora puoi correggere. Poi falla firmare di nuovo."));
    } catch (reason) {
      setError(messaggioErrore(reason, "Non riuscito. Tocca Correggi di nuovo."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!draft.id) return;
    const giorno = draft.data ? draft.data.slice(0, 10).split("-").reverse().join("/") : "";
    const domanda = firmataDallaGuida
      ? t("Questa immersione è firmata dalla guida: eliminandola togli anche la firma. Eliminare l'immersione del {giorno}?", { giorno })
      : t("Eliminare l'immersione del {giorno}?", { giorno });
    if (!(await chiedi({ testo: `${domanda}\n\n${t("Resta nel cestino del Profilo per 30 giorni.")}`, si: t("Elimina"), grave: true }))) return;
    setBusy(true);
    setError(null);
    try {
      const via = await deleteLogbook({ data: { id: draft.id } });
      await load();
      close();
      annunciaCestino(via.cestino, t("L'immersione del {giorno}", { giorno }), () => void load());
    } catch (reason) {
      setError(messaggioErrore(reason, "Non tolta. Tocca Elimina di nuovo."));
    } finally {
      setBusy(false);
    }
  }

  const rows = items ?? [];
  const trovate = cercaNelLogbook(rows, cerca);
  const gruppi = gruppiAnno(trovate);
  const numeri = numeriLogbook(rows);
  // Offline o prima che il server risponda: si conta dall'elenco del telefono.
  const totale = riepilogo && !senzaSegnale ? riepilogo.immersioni : rows.length;
  const minutes = riepilogo && !senzaSegnale ? riepilogo.minuti : rows.reduce((sum, row) => sum + (Number(row.minuti) || 0), 0);
  const deepest = riepilogo && !senzaSegnale ? riepilogo.massima : rows.reduce((max, row) => Math.max(max, Number(row.profondita) || 0), 0);
  const spots = rows.filter((row) => row.lat && row.lng).map((row) => ({ lat: row.lat, lng: row.lng, label: row.localita }));
  const first = rows[0];

  useEffect(() => {
    if (!first?.foto) {
      setCover(null);
      return;
    }
    let live = true;
    // solo la prima foto, intera: prima si scaricavano tutte le foto dell'immersione per mostrarne una
    primaFotoLog({ data: { id: first.id } })
      .then((foto) => {
        if (live) setCover(foto);
      })
      .catch(() => {
        if (live) setCover(null);
      });
    return () => {
      live = false;
    };
  }, [first?.id, first?.foto]);

  // in modifica «Altri dati» è aperto; in una nuova è chiuso, a meno che arrivi già con tempo o note (dal piano dell'immersione)
  const arrivaConDati = Boolean(draft.minuti || draft.note.trim());
  useEffect(() => {
    if (open) setAltriDati(Boolean(draft.id) || arrivaConDati);
    // si decide solo all'apertura: mentre scrivi non si apre e non si chiude da solo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draft.id]);
  // con Nitrox o Trimix la percentuale di ossigeno sta in vista sotto la miscela; con l'aria resta tra i facoltativi
  const ossigenoInVista = draft.miscela !== "Aria";
  const campoOssigeno = (
    <Field label={t("Ossigeno %")}>
      <input inputMode="decimal" value={draft.ossigeno} onChange={(event) => setDraft({ ...draft, ossigeno: event.target.value })} className={inputClass} />
    </Field>
  );
  // quello che c'è già scritto tra i facoltativi si legge nella riga di «Altri dati», anche da chiusa
  const altriScritti = [
    draft.buddy.trim(),
    draft.minuti ? draft.minuti + " min" : "",
    draft.ossigeno && !ossigenoInVista ? "O₂ " + draft.ossigeno + "%" : "",
    draft.temperatura ? draft.temperatura + " °C" : "",
    draft.muta.trim(),
    draft.pesi ? draft.pesi + " kg" : "",
    draft.note.trim() ? t("note") : "",
  ].filter(Boolean);
  // le righe del foglio «Altro»: prima erano tre bottoni accanto al titolo, più «Ritocca una foto» che stava in Home
  const rigaAltro ="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-deep px-4 text-left text-sm";
  // «Altro» da solo in inglese è «Other» (le categorie dei moduli): qui è un menu e deve dire «More». La parte tra graffe è vuota e serve solo a distinguerli.
  const etichettaAltro = t("Altro{menu}", { menu: "" });

  return (
    <div className="mx-auto max-w-3xl">
      {/* a schermo i numeri si leggono una volta sola, nei tre riquadri qui sotto; sulla carta stanno nella testata */}
      <TestataStampa
        cosa={t("Immersioni")}
        titolo={t("Logbook")}
        sotto={[
          frame.profile ? `${frame.profile.nome} ${frame.profile.cognome}`.trim() : null,
          items === null ? null : totale === 1 ? t("1 immersione · {minuti} minuti", { minuti: minutes }) : t("{n} immersioni · {minuti} minuti", { n: totale, minuti: minutes }),
        ]}
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="no-print text-3xl leading-none">{t("Logbook")}</h1>
        </div>
        <button type="button" aria-haspopup="dialog" className="no-print inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm" onClick={() => setAltro(true)}>
          <Ellipsis className="size-4" aria-hidden />
          {etichettaAltro}
        </button>
      </div>
      <FoglioBasso aperto={altro} onChiudi={() => setAltro(false)} titolo={etichettaAltro}>
        <div className="grid gap-2">
          <button
            type="button"
            className={rigaAltro}
            onClick={() => {
              setAltro(false);
              // la stampa parte quando il foglio si è chiuso, così sulla carta non finisce lui
              window.setTimeout(() => window.print(), 350);
            }}
          >
            <Printer className="size-5 shrink-0 text-lagoon" strokeWidth={1.75} aria-hidden />
            {t("Stampa")}
          </button>
          <button
            type="button"
            className={rigaAltro}
            onClick={() => {
              setAltro(false);
              setScambio("importa");
            }}
          >
            <FileDown className="size-5 shrink-0 text-lagoon" strokeWidth={1.75} aria-hidden />
            <span>
              {t("Importa logbook")}
              <SegnoPro />
            </span>
          </button>
          <button
            type="button"
            className={rigaAltro}
            onClick={() => {
              setAltro(false);
              setScambio("esporta");
            }}
          >
            <FileUp className="size-5 shrink-0 text-lagoon" strokeWidth={1.75} aria-hidden />
            {t("Esporta logbook")}
          </button>
        </div>
      </FoglioBasso>

      <dl className="mt-6 grid grid-cols-3 gap-2">
        <Stat label={t("Immersioni")} value={items === null ? "…" : <Conta n={totale} />} />
        <Stat label={t("Minuti")} value={items === null ? "…" : <Conta n={minutes} />} />
        <Stat label={t("Max metri")} value={items === null ? "…" : deepest ? <Conta n={deepest} decimali={Math.min(2, (String(deepest).split(".")[1] ?? "").length)} /> : "—"} />
      </dl>

      {scambio === "importa" && !frame.abbonamento.proAperto ? <div className="no-print mt-4"><Lucchetto chiusura={frame.abbonamento.chiusura} /></div> : null}
      {scambio && (scambio === "esporta" || frame.abbonamento.proAperto) ? (
        <ScambioLogbook
          modo={scambio}
          righe={rows}
          onChiudi={() => setScambio(null)}
          onImportate={load}
        />
      ) : null}

      {bozzaSospesa && !open ? (
        <div className="no-print mt-4 rounded-2xl border border-warning/60 px-4 py-3 text-sm">
          <p>
            {t("Hai un'immersione non salvata del {giorno}{dove}. Le foto e la nota vocale vanno aggiunte di nuovo.", {
              giorno: new Date(bozzaSospesa.quando).toLocaleDateString(linguaAttuale() === "en" ? "en-GB" : "it-IT"),
              dove: bozzaSospesa.draft.localita ? ` · ${bozzaSospesa.draft.localita}` : "",
            })}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 font-medium" onClick={() => riprendiBozza()}>
              {t("Riprendi")}
            </button>
            <button type="button" className="min-h-11 rounded-full border border-line px-4" onClick={() => void scartaBozza()}>
              {t("Butta")}
            </button>
          </div>
        </div>
      ) : null}

      <EriQui
        vicini={eriQui}
        onRisposta={(p) => {
          setEriQui(null);
          const extra = p ? { puntoId: p.id, puntoNome: p.nome, punto: draft.punto.trim() ? draft.punto : p.nome } : {};
          if (p) setDraft((current) => ({ ...current, ...extra }));
          void save(extra);
        }}
      />
      <div
        className={open && draft.id ? "no-print fixed inset-0 z-40 flex items-end justify-center bg-ink/75 p-3 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:items-center" : "no-print mt-6"}
        role={open && draft.id ? "dialog" : undefined}
        aria-modal={open && draft.id ? true : undefined}
        aria-labelledby={open && draft.id ? "logbook-finestra" : undefined}
        onClick={() => {
          if (open && draft.id && !modifica) close();
        }}
      >
        {open && draft.id && !modifica ? (
          <div className="max-h-[calc(100vh-8rem)] w-full max-w-3xl overflow-y-auto" onClick={(event) => event.stopPropagation()}>
            <VistaImmersione
              pesantiMancano={pesantiMancano === draft.id && draft.id > 0}
              draft={draft}
              shots={shots}
              onApriFoto={apriFoto}
              conFotoIntera={conFotoIntera}
              fotoIntera={fotoIntera}
              aprendoFoto={aprendoFoto}
              clip={clip}
              onModifica={() => setModifica(true)}
              onCondividi={() => setCondividi(draft)}
              onChiudi={close}
              onValidata={(nome, firma) => {
                const firmata = { guidaNome: nome, guidaFirma: firma, firmata: true, convalidaGuida: "", firmaTipo: "sul_posto" as const, firmaIl: new Date().toISOString() };
                setDraft((current) => ({ ...current, ...firmata }));
                setItems((rows) => rows?.map((row) => (row.id === draft.id ? { ...row, ...firmata } : row)) ?? null);
                aggiornaFirmaLocale(draft.id, firma);
                setSaved(t("Immersione convalidata"));
              }}
              onRichiesta={(nome) => {
                setDraft((current) => ({ ...current, convalidaGuida: nome }));
                setItems((rows) => rows?.map((row) => (row.id === draft.id ? { ...row, convalidaGuida: nome } : row)) ?? null);
                setSaved(t("Richiesta inviata. La guida firma dal suo Tritone."));
              }}
              onPreview={setPreview}
              preview={preview}
              specie={{ entryId: draft.id, pro: speciePro, giorno: draft.data, ids: specieIds, onChange: cambiaSpecie }}
              numero={numeri.get(draft.id) ?? null}
              onCosE={setCosE}
            />
            {cosE ? (
              <RiconosciImmersione
                aperto
                foto={cosE.data}
                fotoId={cosE.id}
                entryId={draft.id}
                giorno={draft.data}
                ids={specieIds}
                onChange={cambiaSpecie}
                onChiudi={() => setCosE(null)}
              />
            ) : null}
          </div>
        ) : open ? (
          <form
            className={`rounded-card border border-line bg-surface p-4 ${draft.id ? "max-h-[calc(100vh-8rem)] w-full max-w-3xl overflow-y-auto" : ""}`}
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <h2 id={draft.id ? "logbook-finestra" : undefined} className="text-2xl">{shareId ? t("Modifica immersione") : draft.id ? t("Modifica immersione") : t("Nuova immersione")}</h2>
            {frame.profile ? <p className="mt-1 text-sm text-mist">{`${frame.profile.nome} ${frame.profile.cognome}`.trim()}</p> : null}
            {shareNome ? <p className="mt-1 text-xs text-lagoon">{t("condivisa da {nome}", { nome: shareNome })}</p> : null}
            {!draft.id ? (
              <div className="mt-4">
                <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium" onClick={() => setScanAperto((aperto) => !aperto)}>
                  {t("Scansiona")}
                </button>
                {scanAperto ? (
                  <div className="mt-2">
                    <p className="mb-2 text-xs text-mist">{t("Se il computer ha più pagine, scegline più di una. Con la fotocamera scatta una pagina e poi l'altra.")}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <button type="button" className="min-h-11 rounded-xl border border-line px-2 text-sm" onClick={() => scanCamera.current?.click()}>{t("Scatta foto")}</button>
                      <button type="button" className="min-h-11 rounded-xl border border-line px-2 text-sm" onClick={() => scanGalleria.current?.click()}>{t("Foto dal telefono")}</button>
                      <button type="button" className="min-h-11 rounded-xl border border-line px-2 text-sm" onClick={() => scanFile.current?.click()}>{t("Scegli un file")}</button>
                      <input ref={scanCamera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; void scansionaComputer(files); }} />
                      <input ref={scanGalleria} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; void scansionaComputer(files); }} />
                      <input ref={scanFile} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple className="sr-only" onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; void scansionaComputer(files); }} />
                    </div>
                  </div>
                ) : null}
                {scanMsg ? <p className="mt-2 text-sm text-mist">{scanMsg}</p> : null}
                {draft.profiloFoto || draft.profiloMini || draft.profilo.length > 1 ? <GraficoProfilo foto={draft.profiloFoto || draft.profiloMini || ""} punti={draft.profilo} metri={draft.profondita} minuti={draft.minuti} /> : null}
              </div>
            ) : null}
            <h3 className="mt-5 text-sm font-medium uppercase tracking-wide text-lagoon">{t("Obbligatori")}</h3>
            <p className="mt-1 text-xs text-mist">{t("Quelli del libretto.")}</p>
            {firmataDallaGuida ? (
              <div className="mt-3 rounded-xl border border-line p-3">
                <p className="text-sm">{t("Firmati dalla guida: non si cambiano.")}</p>
                <p className="mt-1 text-xs text-mist">{t("Per correggerli tocca «Correggi»: la firma si toglie, resta traccia della correzione e poi la guida firma di nuovo.")}</p>
                <button type="button" disabled={busy} className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => void correggiFirmata()}>
                  {t("Correggi")}
                </button>
              </div>
            ) : null}
            <fieldset disabled={firmataDallaGuida} className="min-w-0 disabled:opacity-60">
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label={t("Data")}>
                <ScadenzaField value={draft.data} onChange={(data) => setDraft({ ...draft, data })} />
              </Field>
              <Field label={t("Località")}>
                <input required value={draft.localita} onChange={(event) => setDraft({ ...draft, localita: event.target.value })} className={inputClass} placeholder={t("Passetto, Conero")} />
              </Field>
              <Field label={t("Ora di inizio")}>
                <input type="time" value={draft.ora} onChange={(event) => setDraft({ ...draft, ora: event.target.value.slice(0, 5) })} className={inputClass} />
              </Field>
              <Field label={t("Ora di fine")}>
                <input type="time" value={draft.oraFine} onChange={(event) => setDraft({ ...draft, oraFine: event.target.value.slice(0, 5) })} className={inputClass} />
              </Field>
              <Field label={t("Profondità max (m)")}>
                <input inputMode="decimal" value={draft.profondita} onChange={(event) => setDraft({ ...draft, profondita: event.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Profondità programmata (m)")}>
                <input inputMode="decimal" value={draft.profonditaPrevista} onChange={(event) => setDraft({ ...draft, profonditaPrevista: event.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Tipo di autorespiratore")}>
                <select value={draft.autorespiratore} onChange={(event) => setDraft({ ...draft, autorespiratore: event.target.value })} className={inputClass}>
                  <option value="">—</option>
                  <option value="Circuito aperto">{t("Circuito aperto")}</option>
                  <option value="Rebreather">Rebreather</option>
                  <option value="Aria di superficie">{t("Aria di superficie")}</option>
                </select>
              </Field>
              <Field label={t("Miscela")}>
                <select value={draft.miscela} onChange={(event) => setDraft({ ...draft, miscela: event.target.value })} className={inputClass}>
                  <option value="Aria">{t("Aria")}</option>
                  <option value="Nitrox">Nitrox</option>
                  <option value="Trimix">Trimix</option>
                </select>
              </Field>
              <Field label={t("Tipo di brevetto")}>
                <input value={draft.brevetto} onChange={(event) => setDraft({ ...draft, brevetto: event.target.value })} className={inputClass} list="brevetti-log" />
                <datalist id="brevetti-log">
                  {brevetti.map((voce) => <option key={voce} value={voce} />)}
                </datalist>
              </Field>
              <Field label={t("Centro")}>
                <input value={draft.centro} onChange={(event) => setDraft({ ...draft, centro: event.target.value })} className={inputClass} />
              </Field>
            </div>
            </fieldset>
            {/* «Punto» parte già scritto con quello dell'ultima immersione: resta in vista, così se cambi posto lo vedi e lo correggi (27/12/2026). */}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label={t("Punto")}>
                <input value={draft.punto} onChange={(event) => setDraft({ ...draft, punto: event.target.value })} className={inputClass} />
              </Field>
              {ossigenoInVista ? campoOssigeno : null}
            </div>
            {/* «Decompressione» serve per salvare (il server la chiede): resta sempre in vista, fuori da «Altri dati» (27/12/2026). */}
              <fieldset className="mt-3">
                <legend className="mb-1 text-sm text-mist">{t("Decompressione")}</legend>
                <div className="flex gap-2">
                  <button type="button" className={`min-h-11 flex-1 rounded-full px-4 text-sm ${draft.decompressione === "si" ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`} onClick={() => setDraft({ ...draft, decompressione: "si" })}>{t("Sì")}</button>
                  <button type="button" className={`min-h-11 flex-1 rounded-full px-4 text-sm ${draft.decompressione === "no" ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`} onClick={() => setDraft({ ...draft, decompressione: "no" })}>{t("No")}</button>
                </div>
              </fieldset>
            {/* I dati facoltativi stanno chiusi in «Altri dati»: per salvare basta la parte sopra (27/12/2026). */}
            <details className="group mt-5 rounded-xl border border-line" open={altriDati} onToggle={(event) => setAltriDati(event.currentTarget.open)}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <span className="block text-sm font-medium uppercase tracking-wide text-lagoon">{t("Altri dati")}</span>
                  <span className="block truncate text-xs text-mist">{altriScritti.length ? altriScritti.join(" · ") : t("Compagno, tempo, temperatura, muta, pesi, note")}</span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-mist transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="border-t border-line px-3 pb-3">
            <p className="mt-3 text-xs text-mist">{t("Il resto. La foto del computer non li inventa.")}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <ScegliPuntoLogbook
                puntoId={draft.puntoId}
                puntoNome={draft.puntoNome}
                lat={draft.lat}
                lng={draft.lng}
                onScegli={(p) => setDraft((current) => ({ ...current, puntoId: p?.id ?? null, puntoNome: p?.nome ?? "", punto: p && !current.punto.trim() ? p.nome : current.punto }))}
              />
              <Field label={t("Compagno")}>
                <input value={draft.buddy} onChange={(event) => setDraft({ ...draft, buddy: event.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Tempo (minuti)")}>
                <input inputMode="numeric" value={draft.minuti} onChange={(event) => setDraft({ ...draft, minuti: event.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Media (m)")}>
                <input inputMode="decimal" value={draft.media} onChange={(event) => setDraft({ ...draft, media: event.target.value })} className={inputClass} />
              </Field>
              {ossigenoInVista ? null : campoOssigeno}
              <Field label={t("Temperatura (°C)")}>
                <input inputMode="decimal" value={draft.temperatura} onChange={(event) => setDraft({ ...draft, temperatura: event.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Visibilità (m)")}>
                <input inputMode="decimal" value={draft.visibilita} onChange={(event) => setDraft({ ...draft, visibilita: event.target.value })} className={inputClass} />
              </Field>
              <fieldset className="sm:col-span-2">
                <legend className="mb-1 text-sm text-mist">{t("Acqua")}</legend>
                <div className="flex gap-2">
                  <button type="button" className={`min-h-11 flex-1 rounded-full px-4 text-sm ${draft.acqua === "salata" ? "bg-lagoon font-medium text-ink" : "border border-line"}`} onClick={() => setDraft({ ...draft, acqua: draft.acqua === "salata" ? "" : "salata" })}>{t("Salata")}</button>
                  <button type="button" className={`min-h-11 flex-1 rounded-full px-4 text-sm ${draft.acqua === "dolce" ? "bg-lagoon font-medium text-ink" : "border border-line"}`} onClick={() => setDraft({ ...draft, acqua: draft.acqua === "dolce" ? "" : "dolce" })}>{t("Dolce")}</button>
                </div>
              </fieldset>
              <Field label={t("Muta")}>
                <input value={draft.muta} onChange={(event) => setDraft({ ...draft, muta: event.target.value })} className={inputClass} placeholder={t("5 mm")} />
              </Field>
              <Field label={t("Sottomuta")}>
                <input value={draft.sottomuta} onChange={(event) => setDraft({ ...draft, sottomuta: event.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Pesi (kg)")}>
                <input inputMode="decimal" value={draft.pesi} onChange={(event) => setDraft({ ...draft, pesi: event.target.value })} className={inputClass} />
              </Field>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block text-mist">{t("Note")}</span>
                <textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} className={`${inputClass} min-h-24 py-2`} />
              </label>
              {draft.id ? (
                <div className="sm:col-span-2">
                  <p className="mb-1 text-sm text-mist">{t("Aggiungi file del computer")}</p>
                  <p className="mb-2 text-xs text-mist">{t("Un file .fit o UDDF di questa immersione sistema ora di ingresso, ora di uscita e, se ci sono, profondità, durata e grafico. Il resto non si cancella.")}</p>
                  <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm">
                    {t("Scegli file")}
                    <input
                      type="file"
                      accept=".fit,.xml,.uddf,application/xml,text/xml"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void unisciFile(file);
                      }}
                    />
                  </label>
                  {draft.profiloFoto || draft.profiloMini || draft.profilo.length > 1 ? <GraficoProfilo foto={draft.profiloFoto || draft.profiloMini || ""} punti={draft.profilo} metri={draft.profondita} minuti={draft.minuti} /> : null}
                  {fileScelte ? (
                    <ul className="mt-3 grid gap-2">
                      {fileScelte.map((riga, index) => (
                        <li key={`${riga.data}-${riga.ora}-${index}`}>
                          <button type="button" className="min-h-11 w-full rounded-xl border border-line px-3 text-left text-sm" onClick={() => applicaFile(riga)}>
                            {formatDay(riga.data)} {riga.ora} · {riga.localita || t("Senza località")} · {riga.profondita ? `${riga.profondita} m` : ""}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
              </div>
            </details>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <p className="mb-1 text-sm text-mist">{t("Punto GPS")}</p>
                <p className="mb-2 text-xs text-mist">{t("La mappa si apre sul punto del telefono. Puoi spostarlo toccando o trascinando.")}</p>
                <DiveMap lat={draft.lat} lng={draft.lng} onPick={point} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={fromPhone}>
                    {t("Posizione del telefono")}
                  </button>
                  {draft.lat ? (
                    <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => point("", "")}>
                      {t("Togli punto")}
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-mist">{draft.lat && draft.lng ? `${draft.lat}, ${draft.lng}` : t("Cerco la posizione del telefono…")}</p>
              </div>
              <SpecieLogbook entryId={draft.id} pro={speciePro} giorno={draft.data} ids={specieIds} onChange={cambiaSpecie} />
              <div className="sm:col-span-2">
                <p className="mb-1 text-sm text-mist">{t("Foto dell'immersione")}</p>
                {speciePro ? (
                  <>
                    <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => photoRef.current?.click()}>
                      {t("Aggiungi foto")}<SegnoPro />
                    </button>
                    <input
                      ref={photoRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(event) => {
                        void addPhotos(event.target.files);
                        event.target.value = "";
                      }}
                    />
                    {shots.length ? (
                      <ul className="mt-3 grid grid-cols-3 gap-2">
                        {shots.map((shot) => (
                          <li key={shot.key} className="overflow-hidden rounded-xl border border-line">
                            <button type="button" className="block w-full" onClick={() => apriFoto(shot)}>
                              <img src={shot.data} alt={shot.name} className="aspect-square w-full object-cover" />
                            </button>
                            <div className="grid grid-cols-2">
                              <button type="button" className="min-h-11 text-xs text-lagoon disabled:opacity-60" disabled={aprendoFoto === shot.key} onClick={() => {
                                void conFotoIntera(shot, (foto) =>
                                  leggiFoto(foto, 2000)
                                    .then((img) => setRitocco({ key: shot.key, img }))
                                    .catch(() => setError(t("Questa foto non si legge. Scegline un'altra."))),
                                );
                              }}>
                                {t("Ritocca")}
                              </button>
                              <button type="button" className="min-h-11 text-xs text-danger-soft" onClick={() => {
                                setShots((current) => current.filter((item) => item.key !== shot.key));
                                if (shot.id) setDrop((current) => [...current, shot.id]);
                              }}>
                                {t("Togli")}
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-mist">{t("Nessuna foto ancora. Puoi scattarle o prenderle dalla galleria.")}</p>
                    )}
                    {preview ? <FotoPiena src={preview} alt={t("Foto dell'immersione")} onClose={() => setPreview(null)} /> : null}
                    {ritocco ? (
                      <RitoccaFoto
                        sorgente={ritocco.img}
                        onAnnulla={() => setRitocco(null)}
                        onSalva={(img) => {
                          const data = inJpegLogbook(img);
                          const vecchia = shots.find((item) => item.key === ritocco.key);
                          setShots((current) => current.map((item) => (item.key === ritocco.key ? { key: crypto.randomUUID(), id: 0, name: item.name, type: "image/jpeg", data } : item)));
                          if (vecchia?.id) setDrop((current) => [...current, vecchia.id]);
                          setRitocco(null);
                        }}
                      />
                    ) : null}
                  </>
                ) : (
                  <>
                    <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm text-mist" disabled>
                      {t("Aggiungi foto")}<SegnoPro />
                    </button>
                    <p className="mt-2 text-xs text-brass">{t("Disponibile con Pro")}</p>
                  </>
                )}
              </div>
              <div className="sm:col-span-2">
                <NotaVocaleField
                  key={draft.id}
                  pro={speciePro}
                  clip={clip}
                  onClip={(next) => {
                    voiceReq.current += 1;
                    setClip(next);
                    if (next) setHadVoice(true);
                  }}
                  onRecording={setRecording}
                />
              </div>
            </div>
            {/* «Salva» resta sempre a portata: la barra segue lo schermo mentre si scorre, e l'errore si legge lì sopra (27/12/2026). */}
            <div className={draft.id ? "sticky -bottom-4 z-10 -mx-4 -mb-4 mt-4 rounded-b-card border-t border-line bg-surface px-4 py-3" : "sticky bottom-[calc(3.9rem+max(0.6rem,env(safe-area-inset-bottom)))] z-10 -mx-4 -mb-4 mt-4 border-t border-line bg-surface px-4 py-3 md:bottom-0"}>
            {error ? <Errore className="mb-2 text-sm">{error}</Errore> : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className="min-h-12 flex-1 rounded-full bg-lagoon px-4 text-sm font-semibold text-ink disabled:opacity-60">
                {busy ? t("Salvo…") : riprova ? t("Riprova") : t("Salva nel logbook")}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-line px-4 text-sm"
                onClick={() => void chiudiChiedendo()}
              >
                {t("Chiudi")}
              </button>
              {draft.id ? (
                <button type="button" disabled={busy} className="min-h-11 rounded-full border border-danger px-4 text-sm text-danger-soft" onClick={() => void remove()}>
                  {t("Elimina")}
                </button>
              ) : null}
            </div>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-lagoon px-4 text-base font-semibold text-ink shadow-[0_0_22px_rgba(94,234,212,0.25)] transition-transform duration-100 ease-out active:scale-[0.97]"
            onClick={() => beginNew(items?.[0])}
          >
            <Plus className="size-5" strokeWidth={2.4} aria-hidden />
            {t("Nuova immersione")}
          </button>
        )}
      </div>

      {spots.length ? (
        <div className="no-print mt-6">
          <p className="mb-2 text-sm text-mist">{t("I tuoi punti")}</p>
          <DiveAtlas points={spots} />
        </div>
      ) : null}

      {saved && !open ? <p className="mt-4 text-sm text-foam">{saved === t("Salvata sul telefono") ? saved : t("Salvata")}</p> : null}
      {senzaSegnale ? (
        <p className="mt-4 rounded-2xl border border-warning px-4 py-3 text-sm text-warning">
          {t("Senza rete. Vedi le immersioni salvate sul telefono e puoi segnarne di nuove: partono da sole quando torna il segnale.")}
        </p>
      ) : null}
      {coda.some((voce) => voce.errore) ? (
        <div className="mt-4 rounded-2xl border border-danger px-4 py-3">
          <p className="text-sm font-medium">{t("Da sistemare ({n})", { n: coda.filter((voce) => voce.errore).length })}</p>
          <p className="mt-1 text-xs text-mist">{t("L'app non le ha accettate. Correggile e salvale di nuovo: le altre partono lo stesso.")}</p>
          <ul className="mt-2 grid gap-3">
            {coda
              .filter((voce) => voce.errore)
              .map((voce) => (
                <li key={voce.tmp} className="text-sm">
                  <span className="block">
                    {formatDay(voce.bozza.data)} · {[voce.bozza.localita, voce.bozza.punto].filter(Boolean).join(" · ") || "—"}
                  </span>
                  <span className="block text-danger">{voce.errore}</span>
                  <span className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => sistema(voce)}>
                      {t("Modifica")}
                    </button>
                    <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => void eliminaDaCoda(voce)}>
                      {t("Elimina")}
                    </button>
                  </span>
                </li>
              ))}
          </ul>
        </div>
      ) : null}
      {coda.some((voce) => !voce.errore) ? (
        <div className="mt-4 rounded-2xl border border-line px-4 py-3">
          <p className="text-sm font-medium">{t("Da inviare appena torna la rete ({n})", { n: coda.filter((voce) => !voce.errore).length })}</p>
          <ul className="mt-1 text-sm text-mist">
            {coda
              .filter((voce) => !voce.errore)
              .map((voce) => (
                <li key={voce.tmp}>
                  {formatDay(voce.bozza.data)} · {[voce.bozza.localita, voce.bozza.punto].filter(Boolean).join(" · ") || "—"}
                  {voce.entryId ? ` · ${t("arrivata, mancano gli allegati")}` : ""}
                  {voce.foto.length ? ` · 📷 ${voce.foto.length}` : ""}
                  {voce.voce ? " · 🎙" : ""}
                </li>
              ))}
          </ul>
        </div>
      ) : null}
      {error && !open ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      {items === null ? <p className="mt-6 text-sm text-mist">{t("Apro il logbook…")}</p> : null}
      {items && items.length === 0 ? <FondaleVuoto className="mt-6" titolo={t("Nessuna immersione ancora. La prima la scrivi tu.")} /> : null}
      {rows.length >= 5 ? (
        <div className="no-print mt-4">
          <input
            type="search"
            value={cerca}
            onChange={(event) => setCerca(event.target.value)}
            aria-label={t("Cerca posto o compagno")}
            placeholder={t("Cerca posto o compagno")}
            enterKeyHint="search"
            className="min-h-11 w-full rounded-full border border-line bg-deep px-4 text-foam outline-none focus-visible:border-lagoon"
          />
          {cerca.trim() ? (
            <p className="mt-2 flex items-center justify-between gap-3 text-sm text-mist" aria-live="polite">
              <span>{trovate.length === 0 ? t("Nessuna immersione trovata.") : trovate.length === 1 ? t("1 immersione trovata") : t("{n} immersioni trovate", { n: trovate.length })}</span>
              <button type="button" className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm text-foam" onClick={() => setCerca("")}>
                {t("Togli la ricerca")}
              </button>
            </p>
          ) : null}
        </div>
      ) : null}

      <ul className="no-print mt-4 space-y-6">
        {gruppi.map((gruppo) => (
          <li key={gruppo.anno}>
            <p className="text-sm text-mist">
              <span className="text-xl text-foam">{gruppo.anno}</span>
              {" · "}
              {gruppo.righe.length === 1 ? t("1 immersione") : t("{n} immersioni", { n: gruppo.righe.length })}
            </p>
            <ul className="mt-2 grid gap-2">
              {gruppo.righe.map((row) => {
                const deco = eDeco(row);
                return (
                  <li key={row.id}>
                    <button type="button" className="flex min-h-20 w-full overflow-hidden rounded-2xl border border-line bg-deep text-left text-foam" onClick={() => edit(row)}>
                      <span className={`flex w-16 shrink-0 flex-col items-center justify-center text-sm font-medium leading-tight ${deco ? "border-r border-warning text-warning" : "bg-lagoon text-ink"}`}>
                        <span>#{numeri.get(row.id)}</span>
                        <span>{deco ? "DECO" : "REC"}</span>
                      </span>
                      <span className="relative flex min-w-0 flex-1 flex-col justify-center px-3">
                        <FotoProfiloRiga row={row} onMini={mettiMiniatura} />
                        <span className="relative truncate text-sm font-medium">{row.punto || nomeSito(row.localita, t)}</span>
                        <span className="relative text-sm text-mist">{formatDay(row.data)}{row.ora ? ` ${row.ora}` : ""}</span>
                        {haFirma(row) ? <span className="relative text-xs text-lagoon">{row.firmaTipo === "verificata" ? t("Firma verificata") : t("Firma sul posto")}</span> : null}
                      </span>
                      <span className="flex shrink-0 flex-col items-end justify-center px-3 text-sm">
                        <span>{row.profondita ? `${row.profondita} m` : "—"}</span>
                        <span className="text-mist">{row.minuti ? `${row.minuti} min` : "—"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>

      <table className="print-only print-table mt-4 w-full text-sm">
        <thead>
          <tr>
            <th className="border-b py-1 pr-3 text-left">{t("Data")}</th>
            <th className="border-b py-1 pr-3 text-left">{t("Luogo")}</th>
            <th className="border-b py-1 pr-3 text-left">m</th>
            <th className="border-b py-1 pr-3 text-left">min</th>
            <th className="border-b py-1 pr-3 text-left">{t("Compagno")}</th>
            <th className="border-b py-1 pr-3 text-left">GPS</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="border-b py-1 pr-3">{formatDay(row.data)}{row.ora ? ` ${row.ora}` : ""}</td>
              <td className="border-b py-1 pr-3">{nomeSito(row.localita, t)}{row.punto ? ` · ${row.punto}` : ""}</td>
              <td className="border-b py-1 pr-3">{row.profondita}</td>
              <td className="border-b py-1 pr-3">{row.minuti}</td>
              <td className="border-b py-1 pr-3">{row.buddy}</td>
              <td className="border-b py-1 pr-3">{row.lat && row.lng ? `${row.lat}, ${row.lng}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {cartolina ? (
        <button type="button" className="sempre-scuro fixed inset-0 z-50 flex flex-col justify-end overflow-hidden bg-ink text-left" onClick={() => setCartolina(null)}>
          {cartolina.foto ? <img src={cartolina.foto} alt="" className="smile-in absolute inset-0 h-full w-full object-cover" /> : null}
          <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
          {/* le bollicine che salgono una volta, quando l'immersione è appena salvata: dove partono (%), quanto sono grandi (px), dopo quanto (ms) */}
          <span className="cartolina-bolle" aria-hidden>
            {[[8, 10, 0], [19, 6, 500], [31, 14, 200], [44, 7, 900], [55, 11, 350], [66, 5, 1200], [75, 13, 650], [86, 8, 150], [93, 6, 1000]].map(([da, lato, dopo], i) => (
              <i key={i} style={{ left: `${da}%`, width: lato, height: lato, animationDelay: `${dopo}ms` }} />
            ))}
          </span>
          <span className="smile-up relative px-6 pb-16">
            <span className="block text-7xl leading-none">{cartolina.profondita ? `${cartolina.profondita}` : cartolina.localita}{cartolina.profondita ? <span className="text-3xl"> m</span> : null}</span>
            <span className="mt-3 block text-3xl leading-tight">{nomeSito(cartolina.localita, t)}{cartolina.punto ? ` · ${cartolina.punto}` : ""}</span>
            {cartolina.minuti ? <span className="mt-2 block text-lg text-foam">{cartolina.minuti} min</span> : null}
            <span className="mt-8 block text-sm text-mist">{t("Tocca per chiudere")}</span>
          </span>
        </button>
      ) : null}
      {condividi ? (
        <CondividiCompagni
          onChiudi={() => setCondividi(null)}
          onInviata={(testo) => {
            setCondividi(null);
            setSaved(testo);
          }}
          entryId={condividi.id}
        />
      ) : null}
    </div>
  );
}

const inputClass = "min-h-11 w-full rounded-xl border border-line bg-deep px-3 text-foam outline-none focus-visible:border-lagoon";

function ValidaImmersione({ entry, onFatta, onRichiesta }: { entry: LogEntry; onFatta: (nome: string, firma: string) => void; onRichiesta: (nome: string) => void }) {
  const t = useT();
  const [aperta, setAperta] = useState(false);
  const [mano, setMano] = useState(false);
  const [q, setQ] = useState("");
  const [diving, setDiving] = useState<{ id: number; nome: string; sede: string } | null>(null);
  const [divingTrovati, setDivingTrovati] = useState<{ id: number; nome: string; sede: string }[] | null>(null);
  const [guide, setGuide] = useState<CompagnoLogbook[] | null>(null);
  const [nome, setNome] = useState("");
  const [cognome, setCognome] = useState("");
  const [scelta, setScelta] = useState<CompagnoLogbook | null>(null);
  const [firma, setFirma] = useState("");
  const [tratti, setTratti] = useState(0);
  const [errore, setErrore] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mano || diving) return;
    const testo = q.trim();
    if (testo.length < 2) {
      setDivingTrovati(null);
      return;
    }
    let live = true;
    const timer = window.setTimeout(() => {
      void cercaDivingGuida({ data: { q: testo } })
        .then((lista) => {
          if (live) setDivingTrovati(lista);
        })
        .catch(() => {
          if (live) setDivingTrovati([]);
        });
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [q, mano, diving]);

  useEffect(() => {
    if (!diving) {
      setGuide(null);
      return;
    }
    let live = true;
    void guideDelDiving({ data: { clubId: diving.id } })
      .then((lista) => {
        if (live) setGuide(lista);
      })
      .catch(() => {
        if (live) setGuide([]);
      });
    return () => {
      live = false;
    };
  }, [diving]);

  if (haFirma(entry)) return null;
  if (entry.convalidaGuida && !aperta) {
    return (
      <div>
        <p className="text-sm text-warning">{t("In attesa della firma di {nome}", { nome: entry.convalidaGuida })}</p>
        <button type="button" className="mt-2 min-h-11 text-sm text-lagoon" onClick={() => setAperta(true)}>{t("Chiedi a un'altra guida")}</button>
      </div>
    );
  }

  const guidaMano = `${cognome} ${nome}`.trim();

  async function chiedi() {
    if (!scelta) {
      setErrore(t("Scegli la guida."));
      return;
    }
    setBusy(true);
    setErrore(null);
    try {
      const esito = await chiediConvalida({ data: { entryId: entry.id, guidaUserId: scelta.userId } });
      onRichiesta(esito.guida);
      setAperta(false);
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Richiesta non inviata."));
    } finally {
      setBusy(false);
    }
  }

  async function conferma() {
    if (!guidaMano) {
      setErrore(t("Scrivi nome e cognome."));
      return;
    }
    if (tratti < 1 || !firma.startsWith("data:image/png;base64,")) {
      setErrore(t("Fai firmare la guida col dito"));
      return;
    }
    setBusy(true);
    setErrore(null);
    try {
      await saveLogbook({ data: { ...entry, guidaNome: guidaMano, guidaFirma: firma } });
      onFatta(guidaMano, firma);
      setAperta(false);
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non convalidata."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {aperta ? null : (
        <button type="button" className="min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => setAperta(true)}>
          {t("Convalida immersione")}
        </button>
      )}
      {aperta ? (
        <div className="rounded-2xl border border-line bg-deep px-4 py-4">
          <p className="text-sm font-medium">{t("Convalida immersione")}</p>
          {mano ? (
            <>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block text-mist">{t("Cognome")}</span>
                  <input value={cognome} onChange={(event) => setCognome(event.target.value)} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-mist">{t("Nome")}</span>
                  <input value={nome} onChange={(event) => setNome(event.target.value)} className={inputClass} />
                </label>
              </div>
              <button type="button" className="mt-3 min-h-11 text-sm text-lagoon" onClick={() => setMano(false)}>{t("È su Tritone")}</button>
              {guidaMano ? <TappetoFirmaLog onChange={(data, n) => { setFirma(data); setTratti(n); }} /> : null}
            </>
          ) : (
            <>
              <label className="mt-3 block text-sm">
                <span className="mb-1 block text-mist">{t("Cerca il diving")}</span>
                <input value={diving ? diving.nome : q} onChange={(event) => { setDiving(null); setScelta(null); setGuide(null); setQ(event.target.value); }} className={inputClass} />
              </label>
              {diving ? (
                <>
                  {diving.sede ? <p className="mt-1 text-xs text-mist">{diving.sede}</p> : null}
                  <button type="button" className="mt-1 min-h-11 text-sm text-lagoon" onClick={() => { setDiving(null); setScelta(null); setQ(""); }}>{t("Cambia diving")}</button>
                  <p className="mt-3 text-sm text-mist">{t("Guide del diving")}</p>
                  {scelta ? <p className="mt-1 text-sm text-lagoon">{`${scelta.cognome} ${scelta.nome}`.trim()}</p> : null}
                  {guide && guide.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessuna guida in questo diving.")}</p> : null}
                  <ul className="mt-1">
                    {(guide ?? []).map((persona) => {
                      const etichetta = `${persona.cognome} ${persona.nome}`.trim();
                      const sceltaQuesta = scelta?.userId === persona.userId;
                      return (
                        <li key={persona.userId}>
                          <button type="button" className={`min-h-11 w-full text-left text-sm ${sceltaQuesta ? "text-lagoon" : ""}`} onClick={() => setScelta(persona)}>
                            {etichetta}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : (
                <>
                  {q.trim().length >= 2 && divingTrovati && divingTrovati.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessun diving con questo nome.")}</p> : null}
                  <ul className="mt-2">
                    {(divingTrovati ?? []).map((centro) => (
                      <li key={centro.id}>
                        <button type="button" className="min-h-11 w-full text-left text-sm" onClick={() => { setDiving(centro); setQ(""); setDivingTrovati(null); setScelta(null); }}>
                          {centro.nome}
                          {centro.sede ? <span className="block text-xs text-mist">{centro.sede}</span> : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="mt-2 text-xs text-mist">{t("La guida riceve l'avviso e firma dal suo Tritone.")}</p>
              <button type="button" className="mt-1 min-h-11 text-sm text-lagoon" onClick={() => setMano(true)}>{t("Non è su Tritone")}</button>
            </>
          )}
          {errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null}
          <button type="button" disabled={busy || (mano ? !guidaMano : !scelta)} className="mt-3 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void (mano ? conferma() : chiedi())}>
            {busy ? t("Salvo…") : mano ? t("Firma e convalida") : t("Chiedi la firma")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function TappetoFirmaLog({ onChange }: { onChange: (data: string, tratti: number) => void }) {
  const t = useT();
  return <TappetoFirmaDito onChange={onChange} etichetta={t("Fai firmare la guida col dito")} />;
}

function CondividiCompagni({
  entryId,
  onChiudi,
  onInviata,
}: {
  entryId: number;
  onChiudi: () => void;
  onInviata: (testo: string) => void;
}) {
  const t = useT();
  const [q, setQ] = useState("");
  const [righe, setRighe] = useState<CompagnoLogbook[] | null>(null);
  const [scelti, setScelti] = useState<CompagnoLogbook[]>([]);
  const [anteprima, setAnteprima] = useState<CompagnoLogbook | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const testo = q.trim();
    if (testo.length < 3) {
      setRighe(null);
      return;
    }
    let live = true;
    const timer = window.setTimeout(() => {
      void cercaCompagni({ data: { q: testo } })
        .then((lista) => {
          if (live) setRighe(lista);
        })
        .catch((reason: unknown) => {
          if (live) setErrore(messaggioErrore(reason, "Nessun utente con questo nome."));
        });
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [q]);

  function scelto(userId: string) {
    return scelti.some((item) => item.userId === userId);
  }

  function conferma(persona: CompagnoLogbook) {
    setScelti((lista) => (lista.some((item) => item.userId === persona.userId) ? lista.filter((item) => item.userId !== persona.userId) : [...lista, persona].slice(0, 12)));
    setAnteprima(null);
  }

  function invia() {
    if (!scelti.length) {
      setErrore(t("Seleziona almeno un compagno."));
      return;
    }
    setBusy(true);
    setErrore(null);
    void condividiImmersione({ data: { entryId, userIds: scelti.map((item) => item.userId) } })
      .then((esito) => {
        onInviata(esito.inviati === 1 ? t("Inviata a 1 compagno.") : t("Inviata a {n} compagni.", { n: esito.inviati }));
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non inviata.")))
      .finally(() => setBusy(false));
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-abyss px-4 py-6">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl">{t("Condividi con compagni")}</h2>
          <button type="button" className="min-h-11 text-sm text-mist" onClick={onChiudi}>{t("Chiudi")}</button>
        </div>
        <label className="mt-4 block text-sm">
          {t("Cerca per nome")}
          <input value={q} onChange={(event) => setQ(event.target.value)} className={`${inputClass} mt-1`} />
        </label>
        {errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null}
        {q.trim().length >= 3 && righe && righe.length === 0 ? <p className="mt-4 text-sm text-mist">{t("Nessuno con questo nome tra chi conosci su Tritone (stesso diving o uscite fatte insieme).")}</p> : null}
        <ul className="mt-4 grid gap-3">
          {(righe ?? []).map((persona) => {
            const attivo = scelto(persona.userId);
            const nome = `${persona.cognome} ${persona.nome}`.trim();
            return (
              <li key={persona.userId}>
                <div className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${attivo ? "border-lagoon bg-lagoon/15" : "border-line bg-deep"}`}>
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setAnteprima(persona)}>
                    <FotoCompagno foto={persona.foto} nome={nome} />
                    <span className="text-lg leading-tight">{nome}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={attivo}
                    aria-label={nome}
                    className="-mr-2 grid size-11 shrink-0 place-items-center"
                    onClick={() => conferma(persona)}
                  >
                    <span className={`grid size-7 place-items-center rounded-full border-2 border-lagoon ${attivo ? "bg-lagoon" : ""}`}>
                      {attivo ? <span className="size-2.5 rounded-full bg-deep" /> : null}
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" disabled={busy || scelti.length === 0} className="mt-6 min-h-12 w-full rounded-full bg-lagoon text-sm font-medium text-ink disabled:opacity-60" onClick={invia}>
          {busy ? t("Invio…") : t("Invia")}
        </button>
      </div>
      {anteprima ? (
        <div className="sempre-scuro fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink/80 px-6">
          <FotoCompagno foto={anteprima.foto} nome={`${anteprima.cognome} ${anteprima.nome}`.trim()} grande />
          <p className="mt-4 text-center text-3xl">{`${anteprima.cognome} ${anteprima.nome}`.trim()}</p>
          <div className="mt-6 flex gap-3">
            <button type="button" className="min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium text-ink" onClick={() => conferma(anteprima)}>
              {scelto(anteprima.userId) ? t("Togli") : t("Conferma")}
            </button>
            <button type="button" className="min-h-11 rounded-full border border-line px-5 text-sm" onClick={() => setAnteprima(null)}>
              {t("Chiudi")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FotoCompagno({ foto, nome, grande = false }: { foto: string; nome: string; grande?: boolean }) {
  const classe = grande ? "size-40 text-4xl" : "size-12 text-lg";
  if (foto) return <img src={foto} alt="" className={`${classe} shrink-0 rounded-full object-cover`} />;
  return <span className={`${classe} grid shrink-0 place-items-center rounded-full bg-surface font-medium`}>{nome.slice(0, 1) || "?"}</span>;
}

function nomeSito(nome: string, t: (it: string, vars?: Record<string, string | number>) => string): string {
  return nome === "Sito non indicato" ? t(nome) : nome;
}

function VistaImmersione({
  draft,
  shots,
  onApriFoto,
  conFotoIntera,
  fotoIntera,
  aprendoFoto,
  clip,
  preview,
  onModifica,
  onCondividi,
  onChiudi,
  onValidata,
  onRichiesta,
  onPreview,
  specie,
  numero,
  onCosE,
  pesantiMancano,
}: {
  /** Firma e foto del profilo non sono arrivate: niente rete e niente copia sul telefono. */
  pesantiMancano: boolean;
  draft: {
    id: number;
    viaggioGruppoId: number | null;
    data: string;
    ora: string;
    localita: string;
    punto: string;
    profondita: string;
    minuti: string;
    buddy: string;
    miscela: string;
    ossigeno: string;
    temperatura: string;
    visibilita: string;
    note: string;
    decompressione: "" | "si" | "no";
    profilo: LogEntry["profilo"];
    profiloFoto: string;
    oraFine: string;
    centro: string;
    guidaNome: string;
    guidaFirma: string;
    firmata?: boolean;
    profiloMini?: string;
    profonditaPrevista: string;
    autorespiratore: string;
    brevetto: string;
    media: string;
    acqua: "" | "dolce" | "salata";
    muta: string;
    sottomuta: string;
    pesi: string;
    lat: string;
    lng: string;
    foto: number;
    voce: number;
    convalidaGuida: string;
    firmaTipo: LogEntry["firmaTipo"];
    firmaIl: string;
    correttaIl: string;
    puntoId: number | null;
    puntoNome: string;
  };
  shots: Shot[];
  /** Apre l'anteprima: subito la miniatura, poi la foto intera. */
  onApriFoto: (shot: Shot) => void;
  /** Fa una cosa con la foto intera, scaricandola se in memoria c'è solo la miniatura. */
  conFotoIntera: (shot: Shot, fai: (foto: string) => void | Promise<void>) => Promise<void>;
  fotoIntera: (shot: Shot) => Promise<string>;
  /** La foto che si sta scaricando intera: i suoi tasti aspettano. */
  aprendoFoto: string | null;
  clip: { data: string } | null;
  preview: string | null;
  onModifica: () => void;
  onCondividi: () => void;
  onChiudi: () => void;
  onValidata: (nome: string, firma: string) => void;
  onRichiesta: (nome: string) => void;
  onPreview: (src: string | null) => void;
  specie: { entryId: number; pro: boolean; giorno: string; ids: string[]; onChange: (ids: string[]) => void };
  numero: number | null;
  onCosE: (foto: { data: string; id: number }) => void;
}) {
  const t = useT();
  const frame = useFondale();
  const [candida, setCandida] = useState<{ data: string; id: number } | null>(null);
  const sito = nomeSito(draft.localita, t);
  const chi = frame.profile ? `${frame.profile.nome} ${frame.profile.cognome}`.trim() : "";
  const righe: { etichetta: string; valore: string }[] = [
    { etichetta: t("Subacqueo"), valore: chi || "—" },
    { etichetta: t("Tipo di brevetto"), valore: draft.brevetto || "—" },
    { etichetta: t("Data"), valore: `${formatDay(draft.data)}${draft.ora ? ` ${draft.ora}` : ""}` },
    { etichetta: t("Località"), valore: sito },
  ];
  if (draft.punto) righe.push({ etichetta: t("Punto"), valore: draft.punto });
  righe.push(
    { etichetta: t("Ora di inizio"), valore: draft.ora || "—" },
    { etichetta: t("Ora di fine"), valore: draft.oraFine || "—" },
    { etichetta: t("Profondità programmata (m)"), valore: draft.profonditaPrevista ? `${draft.profonditaPrevista} m` : "—" },
    { etichetta: t("Profondità max (m)"), valore: draft.profondita ? `${draft.profondita} m` : "—" },
    { etichetta: t("Tipo di autorespiratore"), valore: draft.autorespiratore ? t(draft.autorespiratore) : "—" },
    { etichetta: t("Miscela"), valore: draft.miscela === "Aria" ? t("Aria") : draft.miscela || "—" },
    { etichetta: t("Centro"), valore: draft.centro || "—" },
    { etichetta: t("Tempo (minuti)"), valore: draft.minuti ? `${draft.minuti} min` : "—" },
  );
  if (draft.guidaNome) righe.push({ etichetta: t("Guida"), valore: draft.guidaNome });
  if (draft.buddy) righe.push({ etichetta: t("Compagno"), valore: draft.buddy });
  if (draft.ossigeno) righe.push({ etichetta: t("Ossigeno %"), valore: draft.ossigeno });
  if (draft.temperatura) righe.push({ etichetta: t("Temperatura (°C)"), valore: draft.temperatura });
  if (draft.visibilita) righe.push({ etichetta: t("Visibilità (m)"), valore: draft.visibilita });
  if (draft.media) righe.push({ etichetta: t("Media (m)"), valore: `${draft.media} m` });
  if (draft.acqua) righe.push({ etichetta: t("Acqua"), valore: draft.acqua === "dolce" ? t("Dolce") : t("Salata") });
  if (draft.muta) righe.push({ etichetta: t("Muta"), valore: draft.muta });
  if (draft.sottomuta) righe.push({ etichetta: t("Sottomuta"), valore: draft.sottomuta });
  if (draft.pesi) righe.push({ etichetta: t("Pesi (kg)"), valore: draft.pesi });
  righe.push({ etichetta: t("Decompressione"), valore: eDeco(draft) ? t("Sì") : t("No") });

  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h2 id="logbook-finestra" className="text-2xl">{sito}</h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {righe.map((riga) => (
          <div key={riga.etichetta}>
            <dt className="text-xs text-mist">{riga.etichetta}</dt>
            <dd className="mt-1 text-sm">{riga.valore}</dd>
          </div>
        ))}
        {draft.note ? (
          <div className="sm:col-span-2">
            <dt className="text-xs text-mist">{t("Note")}</dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm">{draft.note}</dd>
          </div>
        ) : null}
      </dl>
      {draft.puntoId ? (
        <Link to="/punti" search={{ apri: draft.puntoId }} className="mt-4 flex min-h-12 items-center justify-between gap-3 rounded-xl border border-lagoon/50 px-3 text-sm">
          <span>
            <span className="block text-xs text-mist">{t("Punto d'immersione")}</span>
            <span className="block">{draft.puntoNome || t("Punto della mappa")}</span>
          </span>
          <span className="text-xs text-lagoon">{t("Visti qui e scheda")} ›</span>
        </Link>
      ) : null}
      {draft.profiloFoto || draft.profiloMini || draft.profilo.length > 1 ? <GraficoProfilo foto={draft.profiloFoto || draft.profiloMini || ""} punti={draft.profilo} metri={draft.profondita} minuti={draft.minuti} /> : null}
      {haFirma(draft) ? (
        <div className="mt-4">
          <p className="text-xs text-lagoon">
            {draft.firmaTipo === "verificata" ? t("Firma verificata · {nome}", { nome: draft.guidaNome || t("la guida") }) : t("Firma sul posto · {nome}", { nome: draft.guidaNome || t("la guida") })}
          </p>
          <p className="mb-1 text-xs text-mist">
            {draft.firmaTipo === "verificata" ? t("La guida ha firmato dal suo account Tritone.") : t("La guida ha firmato col dito sul telefono del sub.")}
            {draft.firmaIl ? ` ${t("Firmata il {quando}.", { quando: formatWhen(draft.firmaIl) })}` : ""}
          </p>
          {draft.guidaFirma ? (
            <FirmaImmagine src={draft.guidaFirma} alt={t("Firma della guida")} className="h-24 rounded-xl border border-line" />
          ) : (
            <p className="flex h-24 items-center justify-center rounded-xl border border-line px-3 text-center text-xs text-mist">
              {pesantiMancano ? t("La firma si vede quando torna la rete.") : t("Carico la firma…")}
            </p>
          )}
        </div>
      ) : !draft.viaggioGruppoId ? (
        <div className="mt-4">
          <ValidaImmersione entry={{ ...draft, condivisaDa: "" }} onFatta={onValidata} onRichiesta={onRichiesta} />
        </div>
      ) : null}
      {draft.correttaIl ? <p className="mt-2 text-xs text-mist">{t("Corretta dopo una firma il {quando}.", { quando: formatWhen(draft.correttaIl) })}</p> : null}
      {draft.lat && draft.lng ? (
        <div className="mt-4">
          <p className="mb-1 text-xs text-mist">{t("Punto GPS")}</p>
          <DiveMap lat={draft.lat} lng={draft.lng} />
          <p className="mt-2 text-xs text-mist">{draft.lat}, {draft.lng}</p>
        </div>
      ) : null}
      {specie.pro && (draft.foto || shots.length) ? (
        <div className="mt-4">
          <p className="mb-1 text-xs text-mist">{t("Foto dell'immersione")}</p>
          {shots.length ? (
            <ul className="grid grid-cols-3 gap-2">
              {shots.map((shot) => (
                <li key={shot.key}>
                  <button type="button" className="block w-full overflow-hidden rounded-xl border border-line" onClick={() => onApriFoto(shot)}>
                    <img src={shot.data} alt={shot.name || t("Foto dell'immersione")} className="aspect-square w-full object-cover" />
                  </button>
                  <button type="button" className="mt-1 min-h-11 w-full rounded-full border border-line text-xs disabled:opacity-60" disabled={aprendoFoto === shot.key} onClick={() => void conFotoIntera(shot, (data) => onCosE({ data, id: shot.id }))}>
                    {t("Cos'è questa?")}
                  </button>
                  {shot.id > 0 ? (
                    <button type="button" className="mt-1 min-h-11 w-full rounded-full border border-line text-xs disabled:opacity-60" disabled={aprendoFoto === shot.key} onClick={() => void conFotoIntera(shot, (data) => setCandida({ data, id: shot.id }))}>
                      {t("Candida per il catalogo")}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-mist">{t("Apro le foto…")}</p>
          )}
          {/* L'avviso sta qui, accanto ai tasti «Cos'è questa?»: la foto parte al tocco, senza un passaggio in più. */}
          {shots.length ? <AvvisoIA /> : null}
          {preview ? <FotoPiena src={preview} alt={t("Foto dell'immersione")} onClose={() => onPreview(null)} /> : null}
          {candida ? <CandidaFoto aperto fotoId={candida.id} foto={candida.data} specieIds={specie.ids} onChiudi={() => setCandida(null)} /> : null}
        </div>
      ) : null}
      {specie.pro && (draft.voce || clip) ? (
        <div className="mt-4">
          <p className="mb-1 text-xs text-mist">{t("Nota vocale")}</p>
          {clip ? <Lettore src={clip.data} /> : <p className="text-xs text-mist">{t("Apro la nota…")}</p>}
        </div>
      ) : null}
      <div className="mt-4">
        <SpecieLogbook entryId={specie.entryId} pro={specie.pro} giorno={specie.giorno} ids={specie.ids} onChange={specie.onChange} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium" onClick={onModifica}>
          {t("Modifica")}
        </button>
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={onCondividi}>
          {t("Condividi con compagni")}
        </button>
        <CartolinaImmersione
          specieIds={specie.ids}
          dati={{
            numero,
            data: draft.data,
            punto: draft.punto,
            luogo: nomeSito(draft.localita, t),
            centro: draft.centro,
            profondita: Number(draft.profondita.replace(",", ".")) || null,
            minuti: Number(draft.minuti.replace(",", ".")) || null,
            temperatura: draft.temperatura.trim() && Number.isFinite(Number(draft.temperatura.replace(",", "."))) ? Number(draft.temperatura.replace(",", ".")) : null,
            profilo: draft.profilo,
            nome: frame.profile ? `${frame.profile.nome} ${frame.profile.cognome}`.trim() : "",
            foto: shots[0]?.data ?? "",
          }}
          fotoPiena={shots[0]?.leggera ? () => fotoIntera(shots[0]) : undefined}
        />
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={onChiudi}>
          {t("Chiudi")}
        </button>
      </div>
    </section>
  );
}

function fineDaMinuti(ora: string, minuti: string): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(ora)) return "";
  const n = Number(minuti);
  if (!Number.isFinite(n) || n <= 0) return "";
  const [ore, minutiOra] = ora.split(":").map(Number);
  const totale = ore * 60 + minutiOra + Math.round(n);
  return `${String(Math.floor(totale / 60) % 24).padStart(2, "0")}:${String(totale % 60).padStart(2, "0")}`;
}

function eDeco(row: { decompressione: "" | "si" | "no"; profilo: LogEntry["profilo"] }): boolean {
  if (row.decompressione === "si") return true;
  if (row.decompressione === "no") return false;
  const punti = [...row.profilo].sort((a, b) => a.t - b.t);
  if (punti.length < 4) return false;
  const max = punti.reduce((alto, punto) => Math.max(alto, punto.d), 0);
  if (max < 10) return false;
  let vistoFondo = false;
  let inizio = punti[0];
  for (const punto of punti) {
    if (punto.d >= max - 1.5) vistoFondo = true;
    const fermo = Math.abs(punto.d - inizio.d) <= 1.2 && punto.d >= 6 && punto.d <= max - 3;
    if (!vistoFondo || !fermo) {
      inizio = punto;
      continue;
    }
    if (punto.t - inizio.t >= 60) return true;
  }
  return false;
}

/** Il numero di ogni immersione: quello del server (contato su tutto il logbook); dal telefono offline, contato qui. */
function numeriLogbook(rows: LogEntry[]): Map<number, number> {
  const ordine = [...rows].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    if (a.ora !== b.ora) return a.ora < b.ora ? -1 : 1;
    return a.id - b.id;
  });
  return new Map(ordine.map((row, index) => [row.id, row.numero ?? index + 1]));
}

function gruppiAnno(rows: LogEntry[]): { anno: string; righe: LogEntry[] }[] {
  const ordine: string[] = [];
  const mappa = new Map<string, LogEntry[]>();
  for (const row of rows) {
    const anno = /^\d{4}/.test(row.data) ? row.data.slice(0, 4) : "—";
    const lista = mappa.get(anno);
    if (lista) lista.push(row);
    else {
      mappa.set(anno, [row]);
      ordine.push(anno);
    }
  }
  return ordine.map((anno) => ({ anno, righe: mappa.get(anno) ?? [] }));
}

function GraficoProfilo({ foto, punti, metri, minuti }: { foto?: string; punti: LogEntry["profilo"]; metri: string; minuti: string }) {
  const t = useT();
  const haPunti = punti.length > 1;
  if (!haPunti && !foto) return null;
  return (
    <div className="mt-3 rounded-2xl border border-line bg-deep p-3">
      {haPunti ? <QuadroProfilo punti={punti} metri={metri} minuti={minuti} /> : null}
      {foto ? (
        <figure className={haPunti ? "mt-3 border-t border-line pt-3" : ""}>
          <figcaption className="mb-2 text-xs uppercase tracking-wide text-mist">
            {haPunti ? t("Come sullo schermo") : t("Schermo del computer")}
          </figcaption>
          {!haPunti && (metri || minuti) ? (
            <p className="mb-2 text-sm text-foam">
              {metri ? `${metri} m` : ""}
              {metri && minuti ? " · " : ""}
              {minuti ? t("{n} min", { n: minuti }) : ""}
            </p>
          ) : null}
          <img src={foto} alt={t("Profilo dell'immersione")} className="mx-auto block max-h-72 w-full rounded-xl bg-black object-contain" />
        </figure>
      ) : null}
    </div>
  );
}

function QuadroProfilo({ punti, metri, minuti }: { punti: LogEntry["profilo"]; metri: string; minuti: string }) {
  const t = useT();
  const [mediaAccesa, setMediaAccesa] = useState(true);
  const serie = useMemo(() => serieProfilo(punti), [punti]);
  if (!serie) return null;
  const { disegnati, liscia, t0, durata, media, maxD, sulFondo, scala, tempi } = serie;
  const W = 360;
  const H = 208;
  const L = 34;
  const R = 10;
  const T = 14;
  const B = 26;
  const x = (tempo: number) => L + ((tempo - t0) / durata) * (W - L - R);
  const y = (profondita: number) => T + (profondita / scala) * (H - T - B);
  const traccia = lineaProfilo(disegnati, x, y);
  const morbida = lineaProfilo(liscia, x, y);
  const area = `${traccia} L${x(disegnati[disegnati.length - 1].t).toFixed(1)},${y(0).toFixed(1)} L${x(disegnati[0].t).toFixed(1)},${y(0).toFixed(1)} Z`;
  const profonditaAsse = passiProfondita(maxD);
  const minutiTotali = Math.max(1, Math.round((Number(minuti) || durata / 60)));
  const fondoMin = Math.round(sulFondo / 60);
  const frase = maxD >= 6 && sulFondo / durata >= 0.35
    ? t("Sul fondo {n} min, intorno a {m} m.", { n: fondoMin, m: metriIt(maxD) })
    : t("Media nel tempo {m} m, su {n} min.", { m: metriIt(media), n: minutiTotali });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs uppercase tracking-wide text-mist">{t("Profondità nel tempo")}</p>
        <span className="inline-flex items-center gap-1 rounded-full bg-abyss px-2 py-1 text-xs text-foam">
          <span className="size-1.5 rounded-full bg-lagoon" />
          {t("Profondità")}
        </span>
        <button
          type="button"
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${mediaAccesa ? "bg-amber text-brass" : "border border-line text-mist"}`}
          onClick={() => setMediaAccesa((accesa) => !accesa)}
          aria-pressed={mediaAccesa}
        >
          <span className="size-1.5 rounded-full bg-brass" />
          {t("Media nel tempo")}
        </button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-56 w-full text-foam" role="img" aria-label={t("Profilo dell'immersione")}>
        {profonditaAsse.map((tick) => (
          <g key={tick}>
            <line x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" />
            <text x={L - 6} y={y(tick) + 3} textAnchor="end" className="fill-mist" fontSize="10">{tick}</text>
          </g>
        ))}
        {tempi.map((tempo) => (
          <g key={tempo}>
            <line x1={x(tempo)} x2={x(tempo)} y1={T} y2={H - B} stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" />
            <text x={x(tempo)} y={H - 8} textAnchor="middle" className="fill-mist" fontSize="10">{etichettaMinuto(tempo - t0)}</text>
          </g>
        ))}
        <path d={area} className="fill-lagoon" opacity="0.16" />
        <path d={traccia} fill="none" className="stroke-lagoon" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {mediaAccesa ? (
          <>
            <path d={morbida} fill="none" className="stroke-brass" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
            <line x1={x(t0)} x2={x(t0 + durata)} y1={y(media)} y2={y(media)} className="stroke-brass" strokeWidth="1" strokeDasharray="4 3" />
            <text x={W - R - 2} y={Math.min(H - B - 4, Math.max(T + 12, y(media) - 4))} textAnchor="end" className="fill-brass" fontSize="10">
              {t("media {m} m", { m: metriIt(media) })}
            </text>
          </>
        ) : null}
      </svg>
      <p className="text-sm text-foam">{frase}</p>
      <p className="mt-1 text-xs text-mist">
        {t("Massima {max} m", { max: metri ? metriIt(Number(String(metri).replace(",", "."))) || metri : metriIt(maxD) })}
        {" · "}
        {t("{n} min", { n: minuti || String(minutiTotali) })}
      </p>
    </div>
  );
}

function serieProfilo(punti: LogEntry["profilo"]) {
  const ordinati = [...punti].filter((punto) => Number.isFinite(punto.t) && Number.isFinite(punto.d) && punto.d >= 0).sort((a, b) => a.t - b.t);
  if (ordinati.length < 2) return null;
  const t0 = ordinati[0].t;
  const t1 = ordinati[ordinati.length - 1].t;
  const durata = Math.max(1, t1 - t0);
  let areaTempo = 0;
  let sulFondo = 0;
  const maxD = ordinati.reduce((alto, punto) => Math.max(alto, punto.d), 0);
  const sogliaFondo = Math.max(0, maxD - 1.5);
  for (let i = 1; i < ordinati.length; i += 1) {
    const dt = Math.max(0, ordinati[i].t - ordinati[i - 1].t);
    const medio = (ordinati[i].d + ordinati[i - 1].d) / 2;
    areaTempo += dt * medio;
    if (maxD >= 6 && medio >= sogliaFondo) sulFondo += dt;
  }
  const disegnati = campionaProfilo(ordinati, 320);
  const finestra = Math.max(20, durata * 0.07);
  const liscia = disegnati.map((punto) => {
    let peso = 0;
    let somma = 0;
    for (const altro of disegnati) {
      const dist = Math.abs(altro.t - punto.t);
      if (dist > finestra) continue;
      const w = 1 - dist / finestra;
      peso += w;
      somma += w * altro.d;
    }
    return { t: punto.t, d: peso ? somma / peso : punto.d };
  });
  const scalaTick = passiProfondita(maxD);
  return {
    disegnati,
    liscia,
    t0,
    durata,
    media: areaTempo / durata,
    maxD,
    sulFondo,
    scala: scalaTick[scalaTick.length - 1] || 10,
    tempi: passiTempo(t0, durata),
  };
}

function campionaProfilo(punti: LogEntry["profilo"], n: number): LogEntry["profilo"] {
  if (punti.length <= n) return punti;
  const t0 = punti[0].t;
  const span = punti[punti.length - 1].t - t0 || 1;
  const out: LogEntry["profilo"] = [];
  let j = 0;
  for (let i = 0; i < n; i += 1) {
    const target = t0 + (span * i) / (n - 1);
    while (j < punti.length - 2 && punti[j + 1].t < target) j += 1;
    const a = punti[j];
    const b = punti[Math.min(j + 1, punti.length - 1)];
    const u = b.t === a.t ? 0 : Math.min(1, Math.max(0, (target - a.t) / (b.t - a.t)));
    out.push({ t: target, d: a.d + (b.d - a.d) * u });
  }
  const fondo = punti.reduce((migliore, punto) => (punto.d > migliore.d ? punto : migliore), punti[0]);
  out.push(fondo);
  out.sort((a, b) => a.t - b.t);
  return out;
}

function passiProfondita(max: number): number[] {
  const lordo = max <= 0 ? 10 : max * 1.12;
  const step = lordo <= 8 ? 2 : lordo <= 18 ? 3 : lordo <= 30 ? 5 : lordo <= 60 ? 10 : 20;
  const top = Math.max(step, Math.ceil(lordo / step) * step);
  const ticks: number[] = [];
  for (let valore = 0; valore <= top + 0.01; valore += step) ticks.push(Math.round(valore));
  return ticks;
}

function passiTempo(t0: number, durata: number): number[] {
  const minuti = durata / 60;
  const step = minuti <= 20 ? 5 : minuti <= 45 ? 10 : minuti <= 90 ? 15 : 30;
  const out = [t0];
  for (let minuto = step; minuto < minuti - step * 0.35; minuto += step) out.push(t0 + minuto * 60);
  out.push(t0 + durata);
  return out;
}

function lineaProfilo(punti: { t: number; d: number }[], x: (t: number) => number, y: (d: number) => number): string {
  return punti.map((punto, index) => `${index ? "L" : "M"}${x(punto.t).toFixed(1)},${y(punto.d).toFixed(1)}`).join(" ");
}

function etichettaMinuto(secondi: number): string {
  return `${Math.max(0, Math.round(secondi / 60))}'`;
}

function metriIt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const valore = Math.round(n * 10) / 10;
  return String(valore).replace(".", ",");
}

/**
 * Nell'elenco: la foto del profilo in piccolo. Se la miniatura manca ancora (immersioni di prima del 27/12/2026),
 * il telefono la prepara quando la riga entra nello schermo; intanto si vede la curva, se ci sono i punti.
 */
function FotoProfiloRiga({ row, onMini }: { row: LogEntry; onMini: (id: number, mini: string) => void }) {
  const src = row.profiloFoto || row.profiloMini || "";
  const manca = !src && Boolean(row.profiloConFoto);
  const segno = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = segno.current;
    if (!manca || !el) return;
    let live = true;
    const parti = () => {
      void preparaMiniatura(row.id).then((mini) => {
        if (live && mini) onMini(row.id, mini);
      });
    };
    if (typeof IntersectionObserver === "undefined") {
      parti();
      return () => {
        live = false;
      };
    }
    const occhio = new IntersectionObserver(
      (voci) => {
        if (!voci.some((voce) => voce.isIntersecting)) return;
        occhio.disconnect();
        parti();
      },
      { rootMargin: "200px" },
    );
    occhio.observe(el);
    return () => {
      live = false;
      occhio.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manca, row.id]);
  if (src) return <img src={src} alt="" className="pointer-events-none absolute inset-y-1 right-16 w-24 object-contain" />;
  return (
    <>
      {manca ? <span ref={segno} aria-hidden className="pointer-events-none absolute inset-y-1 right-16 w-24" /> : null}
      {row.profilo.length > 1 ? <CurvaProfilo punti={row.profilo} /> : null}
    </>
  );
}

function CurvaProfilo({ punti }: { punti: LogEntry["profilo"] }) {
  const ordinati = [...punti].sort((a, b) => a.t - b.t);
  const minT = ordinati[0]?.t ?? 0;
  const maxT = ordinati[ordinati.length - 1]?.t ?? 1;
  const maxD = ordinati.reduce((alto, punto) => Math.max(alto, punto.d), 1);
  const traccia = ordinati
    .map((punto) => {
      const x = ((punto.t - minT) / (maxT - minT || 1)) * 100;
      const y = 4 + (punto.d / maxD) * 32;
      return `${x},${y}`;
    })
    .join(" ");
  const area = [`0,36`, ...ordinati.map((punto) => {
    const x = ((punto.t - minT) / (maxT - minT || 1)) * 100;
    const y = 4 + (punto.d / maxD) * 32;
    return `${x},${y}`;
  }), `100,36`].join(" ");
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full text-lagoon" aria-hidden>
      <polygon points={area} fill="currentColor" opacity="0.16" />
      <polyline points={traccia} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function vediLabel(row: LogEntry): string {
  const bits = [
    row.lat && row.lng ? "mappa" : "",
    row.foto ? "foto" : "",
    row.voce ? "nota" : "",
  ].filter(Boolean);
  if (bits.length === 1) {
    if (bits[0] === "mappa") return "Vedi sulla mappa";
    if (bits[0] === "foto") return "Vedi le foto";
    return "Ascolta la nota";
  }
  const last = bits[bits.length - 1];
  return `Vedi ${bits.slice(0, -1).join(", ")} e ${last}`;
}

function blobToData(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("nota"));
    reader.readAsDataURL(blob);
  });
}

async function clipFromBlob(blob: Blob): Promise<VoiceClip> {
  if (!blob.size) throw new Error("corta");
  const data = await blobToData(blob);
  if (!data.startsWith("data:audio/") || data.length > 2_800_000) throw new Error("lunga");
  return { type: (blob.type || "audio/webm").split(";")[0], data, fresh: true };
}

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function Lettore({ src }: { src: string }) {
  const t = useT();
  const ref = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);

  useEffect(() => () => ref.current?.pause(), []);

  return (
    <div>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => {
          setOn(false);
          setAt(0);
        }}
        onTimeUpdate={() => setAt(ref.current?.currentTime ?? 0)}
      />
      <button
        type="button"
        className="min-h-11 rounded-full border border-line px-4 text-sm"
        onClick={() => {
          const audio = ref.current;
          if (!audio) return;
          if (audio.paused) void audio.play();
          else audio.pause();
        }}
      >
        {on ? t("Pausa · {tempo}", { tempo: clock(at * 1000) }) : at > 0 ? t("Ascolta · {tempo}", { tempo: clock(at * 1000) }) : t("Ascolta")}
      </button>
    </div>
  );
}

function NotaVocaleField({
  clip,
  pro,
  onClip,
  onRecording,
}: {
  clip: VoiceClip | null;
  pro: boolean;
  onClip: (next: VoiceClip | null) => void;
  onRecording: (on: boolean) => void;
}) {
  const t = useT();
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef(0);
  const liveRef = useRef(true);

  function releaseMic() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  function halt() {
    window.clearInterval(timerRef.current);
    const recorder = recRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    else releaseMic();
  }

  useEffect(() => {
    liveRef.current = true;
    return () => {
      liveRef.current = false;
      window.clearInterval(timerRef.current);
      const recorder = recRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      releaseMic();
      onRecording(false);
    };
  }, [onRecording]);

  async function start() {
    setLocalError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setLocalError(t("Questo telefono non registra da qui. Apri l'app con Safari o Chrome."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const opzioni: MediaRecorderOptions = { audioBitsPerSecond: 32_000 };
      if (mime) opzioni.mimeType = mime;
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, opzioni);
      } catch {
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      }
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mime || "audio/webm" });
        chunksRef.current = [];
        releaseMic();
        setRecording(false);
        onRecording(false);
        if (!liveRef.current) return;
        void clipFromBlob(blob)
          .then(onClip)
          .catch(() => setLocalError(t("Nota troppo corta o troppo lunga. Massimo 2 minuti.")));
      };
      recorder.start();
      recRef.current = recorder;
      setElapsed(0);
      setRecording(true);
      onRecording(true);
      const started = Date.now();
      timerRef.current = window.setInterval(() => {
        const ms = Date.now() - started;
        setElapsed(ms);
        if (ms >= 120_000) halt();
      }, 250);
    } catch {
      releaseMic();
      setRecording(false);
      onRecording(false);
      setLocalError(t("Microfono non disponibile. Controlla il permesso del telefono."));
    }
  }

  return (
    <div>
      <p className="mb-1 text-sm text-mist">{t("Nota vocale")}</p>
      {pro ? (
        <>
          <p className="mb-2 text-xs text-mist">{t("Si ascolta qui dentro, senza scaricarla sul telefono. Massimo 2 minuti.")}</p>
          {clip ? <Lettore src={clip.data} /> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            {recording ? (
              <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium" onClick={halt}>
                {t("Ferma · {tempo}", { tempo: clock(elapsed) })}
              </button>
            ) : (
              <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => void start()}>
                {clip ? t("Registra di nuovo") : t("Registra nota")}<SegnoPro />
              </button>
            )}
            {clip && !recording ? (
              <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm text-danger-soft" onClick={() => onClip(null)}>
                {t("Togli nota")}
              </button>
            ) : null}
          </div>
          {localError ? <Errore className="mt-2 text-xs">{localError}</Errore> : null}
        </>
      ) : (
        <>
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm text-mist" disabled>
            {t("Registra nota")}<SegnoPro />
          </button>
          <p className="mt-2 text-xs text-brass">{t("Disponibile con Pro")}</p>
        </>
      )}
    </div>
  );
}

function DiveVoice({ entryId }: { entryId: number }) {
  const t = useT();
  const [src, setSrc] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    getLogVoice({ data: { id: entryId } })
      .then((voice) => {
        if (live) setSrc(voice?.data ?? null);
      })
      .catch(() => {
        if (live) setSrc(null);
      });
    return () => {
      live = false;
    };
  }, [entryId]);

  if (src === undefined) return <p className="mt-2 text-xs text-mist">{t("Apro la nota…")}</p>;
  if (!src) return null;
  return (
    <div className="mt-2">
      <p className="text-xs text-mist">{t("Nota vocale")}</p>
      <div className="mt-1">
        <Lettore src={src} />
      </div>
    </div>
  );
}

function DiveShots({ entryId }: { entryId: number }) {
  const t = useT();
  const [photos, setPhotos] = useState<{ id: number; data: string }[] | null>(null);
  const [big, setBig] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listLogPhotos({ data: { id: entryId } })
      .then((rows) => {
        if (live) setPhotos(rows);
      })
      .catch(() => {
        if (live) setPhotos([]);
      });
    return () => {
      live = false;
    };
  }, [entryId]);

  if (photos === null) return <p className="mt-2 text-xs text-mist">{t("Apro le foto…")}</p>;
  if (!photos.length) return null;
  return (
    <div className="mt-2">
      <ul className="grid grid-cols-3 gap-2">
        {photos.map((photo) => (
          <li key={photo.id}>
            <button type="button" className="block w-full overflow-hidden rounded-xl border border-line" onClick={() => setBig(photo.data)}>
              <img src={photo.data} alt={t("Foto dell'immersione")} className="aspect-square w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {big ? <FotoPiena src={big} alt={t("Foto dell'immersione")} onClose={() => setBig(null)} /> : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-mist">{label}</span>
      {children}
    </label>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-3">
      <dt className="text-xs text-mist">{label}</dt>
      <dd className="mt-1 text-2xl tabular-nums">{value}</dd>
    </div>
  );
}
