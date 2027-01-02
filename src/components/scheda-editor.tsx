import { NotaTestoItaliano } from "@/components/nota-testo-italiano";
import { Errore } from "@/components/errore";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Printer, Trash2 } from "lucide-react";
import { avanzaGiro, bozzaNelGiro, chiudiGiro, clienteDelGiro, giroConfermato, postoNelGiro, quandoDelGiro, ricordaClienteGiro, segnaGiroConfermato } from "@/lib/giro-moduli";
import { leggiAttivita } from "@/lib/attivita-moduli";
import { giorniTra, oggiLocale, tipoQuando, type Quando } from "@/lib/moduli-quando";
import { perQuando } from "@/lib/moduli-oggi";
import { CalendarioGiorni } from "@/components/calendario-giorni";
import { useFondale } from "@/components/app-frame";
import { DecisioneSocio } from "@/components/area-soci";
import { DocumentiSocio } from "@/components/documenti-socio";
import { ClubLogo } from "@/components/club-logo";
import { deleteSubmission, getAnagrafica, getBrevettoFile, getDocumentoFile, listBrevetti, listDivingScelte, listDocumenti, salvaAnagrafica, saveSubmission, verificaLogbookBrevetto, type Brevetto, type DivingScelta, type Documento, type VerificaLogbook } from "@/lib/fondale.functions";
import { ultimaDataLogbook } from "@/lib/logbook.functions";
import { SceltaDiving } from "@/components/scelta-diving";
import { TestataStampa } from "@/components/testata-stampa";
import { InformativaCentro } from "@/components/informativa-centro";
import { cifra, decifra, chiaviCentro, salvaChiaveSulTelefono, cifraFile, decifraFile, normalizzaPrivata } from "@/lib/cifrario";
import { applicaAnagrafica, leggiAnagraficaLocale, salvaAnagraficaLocale, soloAnagrafica } from "@/lib/anagrafica";
import { prepareFile, prepareFotoModulo } from "@/lib/prepare-file";
import { emptyData, campiMancanti, condizioneVera, spunteMaiViste, fonteModulo, formByKey, haCampiChiusi, CAMPI_CHIUSI, chiaveSanitaria, medicalAlert, svuotaDecompressive, anniIscrizione, type Field, type FormDef } from "@/lib/forms";
import { chiaviViaggio, leggiModuloViaggio, salvaModuloViaggio } from "@/lib/viaggi.functions";
import { apriModuloViaggio, chiudiModuloViaggio } from "@/lib/cifra-viaggio";
import { ScadenzaField } from "@/components/scadenza-field";
import { formatDay, formatGiornoLungo, formatWhen } from "@/lib/format";
import { aggiungiTratto, firmaBasta, INCHIOSTRO, misuraVuota } from "@/lib/firma";
import { messaggioErrore, tScelta, useT, type Traduci } from "@/lib/i18n";
import { chiedi } from "@/components/chiedi";
import { segnaLavoro } from "@/lib/lavoro-aperto";
import { annunciaCestino } from "@/components/cestino";
import type { VersionePrima } from "@/lib/scheda-versioni";

const LAVORO_MODULO = "modulo";

const MODULI_LETTURA = new Set([
  "registro-immersione",
  "scheda-cliente",
  "questionario-medico",
  "brevetto-esperienza",
  "informativa-consenso",
  "scheda-socio",
  "scheda-partecipante",
]);

const inputClass =
  "min-h-11 w-full border-0 border-b border-rule bg-transparent px-0 text-ink outline-none focus-visible:border-lagoon";

function mancaFirmaViaggio(form: FormDef, corrente: Record<string, string>): string[] {
  const vuoti = campiMancanti(form, corrente);
  for (const field of form.fields) {
    if (field.type !== "sign" || !("label" in field)) continue;
    if (field.key === "firma_genitore" && corrente.minorenne !== "si") continue;
    if (field.key !== "firma" && field.key !== "firma_genitore") continue;
    const value = corrente[field.key] ?? "";
    if (!value.startsWith("data:image/") && !vuoti.includes(field.label)) vuoti.push(field.label);
  }
  return vuoti;
}

export function SchedaEditor({
  formKey,
  existing,
  soloLettura = false,
  viaggio,
  divingFisso,
  periodoFisso,
}: {
  formKey: string;
  /** diving scelto nella pagina Moduli: dentro il modulo non si cambia */
  divingFisso?: number;
  /** giorni scelti in «Per quando?» nella pagina Moduli: il modulo nuovo parte con quelli */
  periodoFisso?: Quando;
  existing?: {
    id: number;
    status: "bozza" | "inviato";
    payload: Record<string, string>;
    createdAt: string;
    authorName: string;
    mine: boolean;
    clubId: number | null;
    riservato?: boolean;
    aperture?: { nome: string; openedAt: string }[];
    modifiche?: { nome: string; modifiedAt: string }[];
    /** le versioni di prima, conservate quando il modulo è stato corretto dopo l'invio */
    versioni?: VersionePrima[];
    /** c'è quando `payload` è una versione di prima: si legge e basta */
    versione?: VersionePrima;
  };
  soloLettura?: boolean;
  viaggio?: {
    personaId: number;
    clubNome: string;
    dal: string;
    al: string;
    onInviato: () => void;
    onChiudi: () => void;
  };
}) {
  const form = formByKey(formKey);
  const frame = useFondale();
  const navigate = useNavigate();
  // registro manutenzione: è sempre del proprio diving o scuola, niente scelta né conferma
  const mioClub = frame.club?.id ?? null;
  const soloMio = !viaggio && form?.group === "attrezzatura" && mioClub != null;
  const salta = Boolean(viaggio) || soloMio;
  // Il banco del diving (area titolare e staff), dal 2/1/2027 (sua richiesta): un modulo nuovo va solo al proprio diving, senza sceglierlo.
  // Chi vuole mandarne uno a un altro diving passa all'area Subacqueo. Resta com'era solo il link d'invito di un altro diving (?diving=ID).
  const banco = Boolean(frame.desk && !frame.comeCliente);
  const fisso = banco && !existing && !viaggio && mioClub != null && (divingFisso == null || divingFisso === mioClub) ? mioClub : divingFisso;
  // Al banco, nel giro dei moduli di un cliente: i dati già scritti nei moduli di prima (si leggono una volta, all'apertura).
  const [datiCliente] = useState<Record<string, string>>(() => (banco && !existing && !viaggio ? clienteDelGiro(formKey) : {}));
  const [data, setData] = useState<Record<string, string>>(() => {
    const base = existing?.payload ?? {};
    if (!existing && formKey === "scheda-socio" && !base.anno_iscrizione) {
      return { ...base, anno_iscrizione: anniIscrizione()[0]?.value ?? "" };
    }
    return base;
  });
  const [scuole, setScuole] = useState<DivingScelta[]>([]);
  const [scuolaId, setScuolaId] = useState<number | "">(existing?.clubId ?? (soloMio ? mioClub : fisso) ?? "");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mancanti, setMancanti] = useState<string[] | null>(null);
  const [confermaInvio, setConfermaInvio] = useState(false);
  const [inviatoA, setInviatoA] = useState<{ nome: string; id: number | null; hasLogo: boolean } | null>(null);
  // «Compila i moduli di oggi»: a che punto è il giro, e il prossimo modulo dopo l'invio.
  const [nelGiro, setNelGiro] = useState<{ numero: number; totale: number } | null>(null);
  const [dopoGiro, setDopoGiro] = useState<{ prossimo: string | null; fatti: number; totale: number } | null>(null);
  const giroAvanzato = useRef(false);
  // I giorni per cui si compila («Per quando?»): servono alle scritte del giro e al modulo che viene dopo.
  const [quandoGiro, setQuandoGiro] = useState<Quando | null>(periodoFisso ?? null);
  // La bozza già salvata del prossimo modulo del giro: si riapre quella, non un modulo nuovo.
  const [bozzaProssima, setBozzaProssima] = useState<number | null>(null);
  // Nel giro il diving si conferma al primo modulo; dopo, il bottone dice già a chi va.
  const [giaConfermato, setGiaConfermato] = useState(false);
  useEffect(() => {
    // anche la bozza riaperta dal giro ha il suo cartellino
    if (existing && existing.status !== "bozza") return;
    const posto = postoNelGiro(formKey);
    setNelGiro(posto);
    if (!posto) return;
    setQuandoGiro((current) => current ?? quandoDelGiro());
    setGiaConfermato(giroConfermato(existing?.clubId ?? fisso ?? ""));
  }, [formKey, existing]);
  // prima che lo schermo si ridisegni: così tra il modulo e «Inviato a …» non passa un fotogramma di lettura
  useLayoutEffect(() => {
    if (!inviatoA || giroAvanzato.current) return;
    giroAvanzato.current = true;
    // i giorni scritti nel modulo appena mandato: il resto del giro li segue
    const inviatoPer = form?.fields.some((field) => field.type === "periodo") ? quandoDeiDati(existing?.payload ?? data) : null;
    setQuandoGiro(inviatoPer ?? periodoFisso ?? quandoDelGiro());
    const esito = avanzaGiro(formKey, inviatoPer);
    setBozzaProssima(esito?.prossimo ? bozzaNelGiro(esito.prossimo) : null);
    setDopoGiro(esito);
  }, [inviatoA, formKey]);
  // Diving già scelto in Moduli: il passo «Destinazione» non si mostra, si parte dal primo passo vero.
  const fissoNuovo = fisso != null && !existing && !viaggio;
  const [passo, setPasso] = useState(salta || fissoNuovo ? 1 : 0);
  const [scuoleLette, setScuoleLette] = useState(false);
  const [pronto, setPronto] = useState(!viaggio);
  const [modifica, setModifica] = useState(false);
  const [modifiche, setModifiche] = useState<{ nome: string; modifiedAt: string }[]>(existing?.modifiche ?? []);
  // Le versioni di prima si elencano nel modulo di adesso, non mentre se ne sta leggendo una.
  const [versioni, setVersioni] = useState<VersionePrima[]>(existing?.versioni ?? []);
  const vecchia = Boolean(existing?.versione);
  const prima = existing && !vecchia && versioni.length ? { scheda: existing.id, lista: versioni, lettura: Boolean(soloLettura) } : undefined;
  const foglio = useRef<HTMLElement>(null);
  // com'era il modulo quando lo staff ha aperto «Modifica»: se salva senza cambiare niente, non si riscrive
  const inizioModifica = useRef<string | null>(null);
  const ultimaToccata = useRef(false);
  // Codice unico di questo invio: se «Invia» parte due volte, il server salva un modulo solo.
  const codiceInvio = useRef<string>(nuovoCodiceInvio());
  // Il modulo già salvato in questa schermata: un secondo «Salva» lo aggiorna, non ne crea un altro.
  const salvatoId = useRef<number | null>(null);
  // Copia sul telefono mentre si compila: chiudendo l'app o perdendo la rete non si perde niente.
  const chiaveCopia =
    soloLettura || frame.comeCliente || !frame.profile || (existing && existing.status !== "bozza")
      ? null
      : `tritone-modulo-${frame.profile.userId}-${formKey}-${viaggio ? `viaggio-${viaggio.personaId}` : (existing?.id ?? "nuovo")}`;
  const copiaLetta = useRef(false);
  const ultimaCopia = useRef("");
  const toccato = useRef(false);
  // chiudendo il modulo il lavoro non è più sullo schermo: l'aggiornamento dell'app può arrivare
  useEffect(() => () => segnaLavoro(LAVORO_MODULO, false), []);
  const pezzo = useRef<Record<string, string> | null>(null);
  function pezzoScelto(): Record<string, string> {
    if (pezzo.current === null) {
      pezzo.current = {};
      try {
        const letto = JSON.parse(sessionStorage.getItem("tritone-pezzo-attrezzatura") ?? "null") as Record<string, unknown> | null;
        sessionStorage.removeItem("tritone-pezzo-attrezzatura");
        if (letto && typeof letto === "object") {
          for (const [key, value] of Object.entries(letto)) if (typeof value === "string" && value) pezzo.current[key] = value;
        }
      } catch {
        /* si compila a mano */
      }
    }
    return pezzo.current;
  }
  // buste già salvate di un modulo di viaggio: se non tocchi i dati chiusi, restano quelle
  const bustePrecedenti = useRef<Record<string, string>>({});
  // spunte obbligatorie arrivate dopo l'invio: chi ha firmato non le ha mai viste, quindi non si chiedono e non si mostrano
  const esenti = useMemo(() => (form && existing && existing.status === "inviato" ? spunteMaiViste(form, existing.payload) : undefined), [form, existing]);
  const sezioni = useMemo(() => (form ? sezioniDi(form.fields, data, esenti) : []), [form, data, esenti]);
  const t = useT();
  const segnaNumero = useCallback((numero: string) => {
    setData((current) => (current.numero_tessera === numero ? current : { ...current, numero_tessera: numero }));
  }, []);

  useEffect(() => {
    if (viaggio) return;
    if (existing) {
      const payload = { ...existing.payload };
      if (!payload.data_immersione && payload.data_attivita) payload.data_immersione = payload.data_attivita;
      if (!payload.note && payload.note_attivita) payload.note = payload.note_attivita;
      if (payload.miscela === "Aria" && !payload.percentuale_o2) payload.percentuale_o2 = "21";
      // bozza del questionario medico per un diving senza chiave: le risposte sono chiuse con la chiave personale (25/12/2026)
      const mie = payload.cifratoMio;
      delete payload.cifratoMio;
      setData(payload);
      if (mie) {
        let vivo = true;
        void decifraFile(mie)
          .then((testo) => {
            if (vivo) setData((current) => ({ ...current, ...(JSON.parse(testo) as Record<string, string>) }));
          })
          .catch(() => undefined);
        return () => {
          vivo = false;
        };
      }
      return;
    }
    if (!form || !frame.profile) return;
    const areaSub = !frame.desk || frame.comeCliente;
    if (!areaSub) {
      const vuoto = emptyData(form, {});
      if ("tipo_documento" in vuoto) vuoto.tipo_documento = "";
      // dal Registro attrezzatura: «Nuovo intervento su questo pezzo» porta già i dati del pezzo
      if (formKey === "registro-attrezzatura") Object.assign(vuoto, pezzoScelto());
      // dal 2/1/2027: i giorni e l'attività scelti in «Compila un modulo» entrano nel modulo; nel giro, anche i dati del cliente già scritti
      setData(applicaAnagrafica(conAttivitaScelta(form, conGiorniScelti(form, vuoto, periodoFisso), true), datiCliente));
      return;
    }
    let live = true;
    const base = conAttivitaScelta(
      form,
      conGiorniScelti(
        form,
        applicaAnagrafica(
          emptyData(form, {
            cognome: frame.profile.cognome,
            nome: frame.profile.nome,
            telefono: frame.profile.telefono,
            email: frame.email ?? "",
            centro: frame.club.nome,
            oggi: frame.oggi,
          }),
          leggiAnagraficaLocale(),
        ),
        periodoFisso,
      ),
    );
    setData(base);
    void getAnagrafica()
      .then(async (busta) => {
        if (!live || !busta) return;
        const extra = JSON.parse(await decifraFile(busta)) as Record<string, string>;
        if (!live) return;
        salvaAnagraficaLocale(extra);
        setData((current) => applicaAnagrafica(current, extra));
      })
      .catch(() => undefined);
    // scheda istruttore o guida dall'area subacqueo: il certificato medico valido dei Documenti riempie medico e date (25/12/2026)
    if (form.key === "scheda-istruttore") {
      void listDocumenti()
        .then((items) => {
          if (!live) return;
          const medico = medicoValido(items, frame.oggi);
          if (medico) setData((current) => applicaMedico(medico, current));
        })
        .catch(() => undefined);
    }
    return () => {
      live = false;
    };
  }, [existing?.id, formKey, frame.profile?.userId, frame.email, frame.desk, frame.comeCliente]);

  useEffect(() => {
    if (!viaggio || !form || !frame.profile) return;
    let live = true;
    const personaId = viaggio.personaId;
    const chiave = form.key;
    const lettura = soloLettura;
    if (!lettura) {
      const seed = emptyData(form, {
        cognome: frame.profile.cognome,
        nome: frame.profile.nome,
        telefono: frame.profile.telefono,
        email: frame.email ?? "",
        centro: viaggio.clubNome,
        oggi: frame.oggi,
      });
      if (form.fields.some((field) => field.type === "periodo")) {
        if (viaggio.dal) {
          seed.data_inizio = viaggio.dal;
          seed.data_immersione = viaggio.dal;
        }
        if (viaggio.al) seed.data_fine = viaggio.al;
      }
      if (form.key === "questionario-medico" && viaggio.clubNome) seed.struttura = viaggio.clubNome;
      setData(applicaAnagrafica(seed, leggiAnagraficaLocale()));
    }
    void (async () => {
      try {
        const salvato = await leggiModuloViaggio({ data: { personaId, chiave } });
        if (!live) return;
        bustePrecedenti.current = salvato.campi;
        const aperto = await apriModuloViaggio(salvato.campi);
        if (!live) return;
        setData((current) => {
          const next = lettura ? {} : { ...current };
          for (const [key, value] of Object.entries(aperto.campi)) {
            if (value.trim()) next[key] = value;
          }
          return next;
        });
      } catch {
        /* restano i dati già noti */
      }
      if (!lettura) {
        try {
          const busta = await getAnagrafica();
          if (live && busta) {
            const extra = JSON.parse(await decifraFile(busta)) as Record<string, string>;
            if (live) {
              salvaAnagraficaLocale(extra);
              setData((current) => applicaAnagrafica(current, extra));
            }
          }
        } catch {
          /* l'anagrafica sul telefono basta */
        }
      }
      if (live) setPronto(true);
    })();
    return () => {
      live = false;
    };
  }, [viaggio?.personaId, viaggio?.clubNome, viaggio?.dal, viaggio?.al, formKey, frame.profile?.userId, frame.email, frame.oggi, soloLettura]);

  // Si rimette la copia dopo i dati di partenza; se questi si ricaricano (profilo, diving), la copia torna sopra.
  useEffect(() => {
    if (!chiaveCopia || !pronto) return;
    const prima = !copiaLetta.current;
    copiaLetta.current = true;
    const copia = leggiCopiaModulo(chiaveCopia);
    if (!copia) return;
    if (copia.codice) codiceInvio.current = copia.codice;
    // i giorni scelti adesso in Moduli valgono più di quelli rimasti nella copia di un altro giorno
    setData((current) => (form && !existing ? conGiorniScelti(form, { ...current, ...copia.data }, periodoFisso) : { ...current, ...copia.data }));
    toccato.current = true;
    segnaLavoro(LAVORO_MODULO, true);
    if (!prima) return;
    if (!viaggio && copia.scuolaId && !existing && !fisso) setScuolaId(copia.scuolaId);
    if (copia.passo > 0) setPasso(copia.passo);
    // firma e foto non si tengono sul telefono: lo si dice subito (25/12/2026)
    setMessage(form?.fields.some((field) => field.type === "sign" || field.type === "photo") ? "Ho ripreso il modulo da dove l'avevi lasciato. Firma e foto vanno rifatte." : "Ho ripreso il modulo da dove l'avevi lasciato.");
  }, [chiaveCopia, pronto, frame.desk, frame.comeCliente, frame.email]);

  useEffect(() => {
    if (!chiaveCopia || !pronto) return;
    const timer = window.setInterval(() => {
      // si copia solo dopo che hai scritto qualcosa: un modulo aperto e chiuso non lascia copie
      if (!copiaLetta.current || !toccato.current) return;
      const corrente = datiCorrenti();
      const testo = JSON.stringify({ data: corrente, scuolaId, passo, codice: codiceInvio.current });
      if (testo === ultimaCopia.current) return;
      ultimaCopia.current = testo;
      scriviCopiaModulo(chiaveCopia, { data: corrente, scuolaId: typeof scuolaId === "number" ? scuolaId : 0, passo, codice: codiceInvio.current });
    }, 4000);
    return () => window.clearInterval(timer);
  });

  const sulCampoUltima =
    formKey === "brevetto-esperienza" &&
    (Boolean(viaggio) || !(frame.desk && !frame.comeCliente)) &&
    (modifica ||
      sezioni.some(
        (sezione, index) =>
          passo === index + 1 && sezione.fields.some((field) => "key" in field && field.key === "ultima_immersione"),
      ));

  useEffect(() => {
    if (!sulCampoUltima || ultimaToccata.current) return;
    let live = true;
    ultimaDataLogbook()
      .then((row) => {
        if (!live || ultimaToccata.current) return;
        const giorno = row.data.slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) return;
        setData((current) => {
          if (ultimaToccata.current || (current.ultima_immersione ?? "").trim()) return current;
          return { ...current, ultima_immersione: giorno };
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [sulCampoUltima]);

  useEffect(() => {
    // «Inviato a …» lo mostra solo la pagina del modulo appena salvato. Il modulo nuovo, che durante il passaggio
    // di pagina può ripartire per un attimo, non deve consumare il segno: altrimenti la schermata non compare
    // e il giro dei moduli avanza a vuoto.
    if (viaggio || !existing) return;
    const raw = sessionStorage.getItem("diving-hub-inviato");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { nome?: string; id?: number | null; hasLogo?: boolean; scheda?: number; alle?: number };
      if (typeof parsed?.scheda === "number" && parsed.scheda !== existing.id) return;
      sessionStorage.removeItem("diving-hub-inviato");
      // un segno rimasto lì da un invio di minuti fa (pagina mai arrivata) non vale più
      if (typeof parsed?.alle === "number" && Date.now() - parsed.alle > 120_000) return;
      if (parsed && typeof parsed.nome === "string") {
        setInviatoA({ nome: parsed.nome, id: typeof parsed.id === "number" ? parsed.id : null, hasLogo: Boolean(parsed.hasLogo) });
      }
    } catch {
      sessionStorage.removeItem("diving-hub-inviato");
      setInviatoA({ nome: raw, id: null, hasLogo: false });
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [passo]);

  useEffect(() => {
    if (viaggio) return;
    let live = true;
    listDivingScelte()
      .then((items) => {
        if (!live) return;
        setScuole(items);
        setScuoleLette(true);
        if (fissoNuovo && form) {
          const scelta = items.find((item) => item.id === fisso);
          const puoRicevere = Boolean(scelta) && (Boolean(scelta?.chiavePubblica) || (form.key !== "questionario-medico" && !haCampiChiusi(form)));
          if (!puoRicevere) setPasso((current) => (current === 1 ? 0 : current));
        }
        let pre: number | null = null;
        try {
          const raw = sessionStorage.getItem("tritone-diving-scelto");
          const id = raw ? Number(raw) : NaN;
          if (Number.isInteger(id) && items.some((item) => item.id === id)) pre = id;
        } catch {
          pre = null;
        }
        setScuolaId((current) => {
          if (current !== "") return current;
          if (pre != null) return pre;
          return items.length === 1 ? items[0].id : current;
        });
        if (pre != null && scuolaId === "") {
          try {
            sessionStorage.removeItem("tritone-diving-scelto");
          } catch {
            /* la scelta resta solo per questo invio */
          }
        }
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setScuole([]);
        setScuoleLette(true);
        if (fissoNuovo) setPasso((current) => (current === 1 ? 0 : current));
        setError(messaggioErrore(reason, "Non riesco a leggere i diving affiliati."));
      });
    return () => {
      live = false;
    };
  }, []);

  if (!form || !frame.profile) {
    return <p className="text-mist">{t("Questo modulo non esiste.")}</p>;
  }
  // la scheda istruttore/guida: il titolare per tutti, chi è staff per sé (va solo al suo diving)
  if (form.key === "scheda-istruttore" && !frame.owner && !frame.desk) {
    return <p className="text-mist">{t("Solo il titolare del diving registra le schede di istruttori e guide.")}</p>;
  }
  // lo staff a terra non fa la guida: la scheda non gli serve (20/12/2026)
  if (form.key === "scheda-istruttore" && frame.staffTerra && !frame.owner) {
    return (
      <div className="mx-auto max-w-3xl rounded-card border border-line p-5">
        <h1 className="text-2xl leading-none">{t("Scheda istruttore o guida")}</h1>
        <p className="mt-3 text-sm">{t("Sei nello staff a terra: questa scheda non ti serve.")}</p>
        <p className="mt-2 text-sm text-mist">{t("Se fai anche la guida, chiedi al titolare di spostarti tra le guide.")}</p>
      </div>
    );
  }
  // Le scritte del giro restano quelle di sempre quando si compila per oggi.
  const giroDiOggi = !quandoGiro || tipoQuando(quandoGiro, oggiLocale()) === "oggi";

  // «Inviato a …»: nel giro viene prima di ogni lettura del modulo (anche del questionario con le risposte chiuse),
  // così dopo ogni invio c'è sempre «Avanti».
  const schermataInviato = (a: { nome: string; id: number | null; hasLogo: boolean }) => (
      <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-4 text-center">
        {a.id != null ? (
          <ClubLogo
            id={a.id}
            hasLogo={a.hasLogo}
            name={a.nome}
            className="h-24 w-24 rounded-3xl bg-white object-contain"
          />
        ) : null}
        <h1 className="mt-6 text-4xl leading-none">{t("Inviato a {nome}", { nome: a.nome })}</h1>
        {dopoGiro?.prossimo && formByKey(dopoGiro.prossimo) ? (
          <>
            <p className="mt-3 text-sm text-mist">
              {giroDiOggi ? t("Moduli di oggi: {n} di {totale} inviati.", { n: dopoGiro.fatti, totale: dopoGiro.totale }) : t("Moduli {quando}: {n} di {totale} inviati.", { quando: perQuando(quandoGiro!, oggiLocale(), t), n: dopoGiro.fatti, totale: dopoGiro.totale })}
            </p>
            {bozzaProssima != null ? (
              <Link to="/scheda/$id" params={{ id: String(bozzaProssima) }} className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-lagoon px-4 font-medium">
                {t("Avanti: {titolo}", { titolo: t(formByKey(dopoGiro.prossimo)!.title) })}
              </Link>
            ) : (
              <Link
                to="/nuova/$formKey"
                params={{ formKey: dopoGiro.prossimo }}
                search={{ ...(a.id != null ? { diving: a.id } : {}), ...(quandoGiro ? { dal: quandoGiro.dal, al: quandoGiro.al } : {}) }}
                className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-lagoon px-4 font-medium"
              >
                {t("Avanti: {titolo}", { titolo: t(formByKey(dopoGiro.prossimo)!.title) })}
              </Link>
            )}
            <Link to="/moduli" onClick={() => chiudiGiro()} className="mt-3 inline-flex min-h-11 items-center text-sm text-mist underline underline-offset-4">
              {t("Mi fermo qui")}
            </Link>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm text-mist">
              {!dopoGiro
                ? t("Lo staff ha il modulo. Puoi chiudere.")
                : banco
                  ? giroDiOggi
                    ? t("Tutti i moduli di oggi sono inviati.")
                    : t("Tutti i moduli {quando} sono inviati.", { quando: perQuando(quandoGiro!, oggiLocale(), t) })
                  : giroDiOggi
                    ? t("Hai mandato tutti i moduli di oggi. Buona immersione!")
                    : t("Hai mandato tutti i moduli {quando}. Buona immersione!", { quando: perQuando(quandoGiro!, oggiLocale(), t) })}
            </p>
            {/* al banco si torna ai moduli ricevuti, pronti per il cliente dopo */}
            <Link to={banco && dopoGiro ? "/moduli" : "/"} className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-lagoon px-4 font-medium">
              {banco && dopoGiro ? t("Torna ai moduli") : t("Torna alla Home")}
            </Link>
          </>
        )}
      </div>
  );
  if (inviatoA && dopoGiro) return schermataInviato(inviatoA);

  const arrivata = Boolean(existing && existing.status === "inviato" && MODULI_LETTURA.has(form.key));
  const latoScuola = frame.desk && !frame.comeCliente;
  // il diving a cui è arrivato il modulo: sulla carta il suo logo sta nella testata
  const divingDelModulo = existing?.clubId != null ? ((frame.club?.id === existing.clubId ? frame.club : scuole.find((item) => item.id === existing.clubId)) ?? null) : null;
  function apriModifica(dati?: Record<string, string>) {
    if (dati) setData(dati);
    inizioModifica.current = soloPieni(dati ?? data);
    setModifica(true);
  }
  if (existing?.riservato) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl leading-none">{t("Questionario medico")}</h1>
        <p className="mt-3 text-sm">{testoSintesi(existing.payload.sintesi, t)}</p>
        <p className="mt-2 text-sm text-mist">{t("Le singole risposte le legge solo il titolare del diving, sul suo telefono.")}</p>
        <Aperture lista={existing.aperture ?? []} />
        <ModificheLog lista={modifiche} prima={prima} />
      </div>
    );
  }
  if (form.key === "questionario-medico" && existing?.payload.cifrato && latoScuola && !modifica) {
    return (
      <SchedaSanitaria
        form={form}
        busta={existing.payload.cifrato}
        extra={existing.payload.cifratoExtra}
        aperti={existing.payload}
        nome={`${existing.payload.cognome ?? ""} ${existing.payload.nome ?? ""}`.trim()}
        diving={divingDelModulo}
        aperture={existing.aperture ?? []}
        modifiche={modifiche}
        prima={prima}
        onModifica={latoScuola && !vecchia ? apriModifica : undefined}
      />
    );
  }
  if (existing?.payload.cifrato && frame.owner && haCampiChiusi(form) && !modifica) {
    return (
      <SchedaSanitaria
        form={form}
        busta={existing.payload.cifrato}
        extra={existing.payload.cifratoExtra}
        aperti={existing.payload}
        nome={`${existing.payload.cognome ?? ""} ${existing.payload.nome ?? ""}`.trim()}
        diving={divingDelModulo}
        aperture={existing.aperture ?? []}
        modifiche={modifiche}
        prima={prima}
        onModifica={latoScuola && !vecchia ? apriModifica : undefined}
      />
    );
  }
  if (existing?.payload.documento === "presente" && !existing.payload.cifrato && !arrivata) {
    return (
      <div className="mx-auto max-w-3xl">
        <TestataStampa cosa={t(form.kicker)} titolo={t(form.title)} sotto={[`${existing.payload.cognome ?? ""} ${existing.payload.nome ?? ""}`.trim() || existing.authorName]} />
        <h1 className="no-print text-3xl leading-none">{t(form.title)}</h1>
        <p className="no-print mt-2 text-sm text-mist">
          {`${existing.payload.cognome ?? ""} ${existing.payload.nome ?? ""}`.trim() || existing.authorName}
        </p>
        <FoglioScheda form={form} dati={existing.payload} />
        <p className="mt-3 text-sm text-mist">{t("Codice fiscale, documento e firma li apre il titolare, sul telefono dove c'è la chiave.")}</p>
        <Aperture lista={existing.aperture ?? []} />
      </div>
    );
  }
  if (form.key === "questionario-medico" && existing?.payload.sintesi && !existing.payload.cifrato && !existing.payload.q_gravidanza) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl leading-none">{t("Questionario medico")}</h1>
        <p className="mt-3 text-sm">{t("Le risposte sono chiuse. Le apre solo il titolare, sul telefono dove c'è la chiave.")}</p>
        <ModificheLog lista={modifiche} prima={prima} />
      </div>
    );
  }
  // Nel giro «moduli di oggi», dopo l'invio si mostra «Inviato» con «Avanti», non la lettura della scheda.
  if ((arrivata || soloLettura) && !modifica && existing?.status === "inviato" && !(inviatoA && dopoGiro)) {
    return (
      <div className="mx-auto max-w-3xl">
        <LetturaScheda
          sopra={
            <>
              {form.key === "scheda-socio" && !vecchia ? <DecisioneSocio submissionId={existing.id} banco={latoScuola} onNumero={segnaNumero} /> : null}
              {form.key === "scheda-socio" && !vecchia ? <DocumentiSocio submissionId={existing.id} puoCaricare={soloLettura ? false : existing.mine} /> : null}
            </>
          }
          diving={divingDelModulo}
          form={form}
          dati={data}
          modifiche={modifiche}
          prima={prima}
          aperture={existing.aperture ?? []}
          indietro="/moduli"
          onModifica={!soloLettura && latoScuola ? () => apriModifica() : undefined}
          logbookId={!soloLettura && latoScuola && form.key === "brevetto-esperienza" ? existing.id : undefined}
        />
      </div>
    );
  }

  if (viaggio && !pronto) {
    return (
      <div className="mx-auto max-w-3xl">
        <button type="button" onClick={viaggio.onChiudi} className="inline-flex min-h-11 items-center gap-2 text-sm text-mist">
          <ArrowLeft className="size-4" />
          {t("Torna al viaggio")}
        </button>
        <p className="mt-3 text-sm text-mist">{t("Carico…")}</p>
      </div>
    );
  }
  if (viaggio && soloLettura) {
    return (
      <div className="mx-auto max-w-3xl">
        <button type="button" onClick={viaggio.onChiudi} className="no-print mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-mist">
          <ArrowLeft className="size-4" />
          {t("Torna al viaggio")}
        </button>
        <TestataStampa cosa={t(form.kicker)} titolo={t(form.title)} sotto={[t("Per questo viaggio · {nome}", { nome: viaggio.clubNome })]} />
        <p className="no-print text-xs font-medium uppercase tracking-widest text-lagoon">{t("Per questo viaggio · {nome}", { nome: viaggio.clubNome })}</p>
        <h1 className="no-print mt-1 text-3xl leading-none">{t(form.title)}</h1>
        <FoglioScheda form={form} dati={data} />
      </div>
    );
  }

  const scelto = scuole.find((item) => item.id === scuolaId);
  // chi riceve questo modulo: per i dati chiusi serve la chiave del centro
  const riceve = (item: DivingScelta) => Boolean(item.chiavePubblica) || (form.key !== "questionario-medico" && !haCampiChiusi(form));
  // diving scelto in Moduli: nel modulo nuovo si vede e basta
  const bloccato = !existing && !viaggio && fisso ? (scuole.find((item) => item.id === fisso && riceve(item)) ?? null) : null;
  // scheda guida aperta dal proprio diving («Apri una guida») e, dal 2/1/2027, ogni modulo compilato dal banco: va solo lì, niente «Cambia diving»
  const guidaDelMioDiving = bloccato != null && frame.club?.id === bloccato.id && (banco || form.key === "scheda-istruttore");
  // Al banco il modulo nuovo è del proprio diving. Se adesso non può riceverlo (non è tra i destinatari, o manca la chiave) lo si dice qui:
  // non si propone un altro diving.
  const mioAlBanco = banco && !viaggio && mioClub != null && scuolaId === mioClub;
  const mioNellElenco = scuole.find((item) => item.id === mioClub) ?? null;
  const mioFermo = mioAlBanco && !existing && !soloMio && scuoleLette && bloccato == null ? (mioNellElenco ? "chiave" : "chiuso") : null;
  // Il passo «Destinazione» non c'è quando il diving è già fissato (finché l'elenco arriva si dà per buono quello scelto).
  const senzaDestinazione = salta || bloccato != null || (fissoNuovo && !scuoleLette);

  const alert = form.key === "questionario-medico" && medicalAlert(data);
  const vuotiOra = viaggio ? mancaFirmaViaggio(form, data) : [...(scuolaId === "" ? ["Diving di destinazione"] : []), ...campiMancanti(form, data, undefined, esenti)];

  function datiCorrenti() {
    const root = foglio.current;
    if (!root) return data;
    const next = { ...data };
    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input[name], textarea[name], select[name]").forEach((el) => {
      if (el instanceof HTMLInputElement && el.type === "checkbox") {
        next[el.name] = el.checked ? "si" : "";
        return;
      }
      if (el instanceof HTMLInputElement && el.type === "radio") {
        if (el.checked) next[el.name] = el.value;
        return;
      }
      const value = el.value.trim();
      if (value) next[el.name] = value;
    });
    return next;
  }

  function chiediInvio() {
    const corrente = datiCorrenti();
    setData(corrente);
    const vuoti = viaggio ? mancaFirmaViaggio(form!, corrente) : [...(scuolaId === "" ? ["Diving di destinazione"] : []), ...campiMancanti(form!, corrente, undefined, esenti)];
    if (vuoti.length) {
      setMancanti(vuoti);
      setMessage(null);
      return;
    }
    // nel giro il diving si conferma al primo modulo: dopo, il bottone dice già «Invia a …»
    if (soloMio || mioAlBanco || (nelGiro && giroConfermato(scuolaId))) {
      void persist("inviato");
      return;
    }
    setConfermaInvio(true);
  }

  async function persist(status: "bozza" | "inviato", opts?: { modifica?: boolean }) {
    const corrente = datiCorrenti();
    setData(corrente);
    // il proprio diving adesso non è tra i destinatari: dal banco non si salva, come prima non lo si poteva scegliere
    if (mioFermo === "chiuso") {
      setError(null);
      setMessage("Adesso il tuo diving non riceve moduli.");
      return;
    }
    // «Salva modifiche» senza aver cambiato niente: il modulo firmato non si riscrive e non nasce una versione uguale (26/12/2026).
    if (opts?.modifica && inizioModifica.current != null && inizioModifica.current === soloPieni(corrente)) {
      setModifica(false);
      return;
    }
    // «Salva bozza» salva com'è, anche a metà e senza firma: campi obbligatori e firma servono solo per inviare.
    const bozza = status === "bozza";
    if (viaggio) {
      const vuotiViaggio = bozza ? [] : mancaFirmaViaggio(form!, corrente);
      if (vuotiViaggio.length) {
        setMancanti(vuotiViaggio);
        setMessage(null);
        return;
      }
      setBusy(true);
      setError(null);
      setMessage(null);
      try {
        const chiavi = await chiaviViaggio({ data: { personaId: viaggio.personaId } });
        const completo = !mancaFirmaViaggio(form!, corrente).length && !campiMancanti(form!, corrente).length;
        const chiusi = await chiudiModuloViaggio(form!.key, corrente, chiavi, { completo, precedente: bustePrecedenti.current, mio: true });
        await salvaModuloViaggio({
          data: {
            personaId: viaggio.personaId,
            chiave: form!.key,
            origine: "utente",
            campi: chiusi,
            foto: "",
            bozza: status !== "inviato",
          },
        });
        if (chiaveCopia) cancellaCopiaModulo(chiaveCopia);
        segnaLavoro(LAVORO_MODULO, false);
        if (status === "inviato") viaggio.onInviato();
        else setMessage("Bozza salvata.");
      } catch (reason) {
        setError(messaggioErrore(reason, "Salvataggio non riuscito."));
      } finally {
        setBusy(false);
      }
      return;
    }
    const chiusiVuoti = Boolean(opts?.modifica && existing?.payload.cifrato);
    const solo = chiusiVuoti
      ? new Set(
          form!.fields.flatMap((field) =>
            "key" in field && (!(CAMPI_CHIUSI as readonly string[]).includes(field.key as (typeof CAMPI_CHIUSI)[number]) || (corrente[field.key] ?? "").trim())
              ? [field.key]
              : [],
          ),
        )
      : undefined;
    const vuoti = [...(scuolaId === "" ? ["Diving di destinazione"] : []), ...(bozza ? [] : campiMancanti(form!, corrente, solo, esenti))];
    if (vuoti.length) {
      setMancanti(vuoti);
      setMessage(null);
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      let payload = corrente;
      if (form!.key === "questionario-medico") {
        const hasAnswers = Object.entries(corrente).some(([key, value]) => chiaveSanitaria(key) && value);
        if (!hasAnswers && existing?.payload.cifrato) {
          payload = { ...corrente, cifrato: existing.payload.cifrato, sintesi: existing.payload.sintesi ?? "", ...(existing.payload.cifratoExtra ? { cifratoExtra: existing.payload.cifratoExtra } : {}) };
          for (const key of Object.keys(payload)) if (chiaveSanitaria(key)) delete payload[key];
        } else if (bozza && !scelto?.chiavePubblica) {
          // bozza per un diving senza chiave: le risposte sanitarie si chiudono con la chiave personale di chi compila,
          // così riaprendo la bozza ci sono ancora; il diving non le vede (25/12/2026).
          payload = { ...corrente };
          const mie: Record<string, string> = {};
          for (const key of Object.keys(payload)) {
            if (!chiaveSanitaria(key)) continue;
            if (payload[key]) mie[key] = payload[key];
            delete payload[key];
          }
          if (Object.keys(mie).length) payload.cifratoMio = (await cifraFile(JSON.stringify(mie))).busta;
        } else {
          const chiave = scelto?.chiavePubblica ?? "";
          if (!chiave) throw new Error("Il titolare non ha ancora attivato la chiave sul suo telefono.");
          const chiusi: Record<string, string> = {};
          for (const [key, value] of Object.entries(corrente)) {
            if (chiaveSanitaria(key)) chiusi[key] = value;
          }
          const sintesi = corrente.med_esito === "approvato"
            ? "approvato"
            : corrente.med_esito === "non-approvato"
              ? "non-approvato"
              : medicalAlert(chiusi)
                ? "positiva"
                : "nessuna";
          // tutte le risposte stanno nella busta nuova: quella richiusa dopo (cifratoExtra) non serve più
          payload = { ...corrente, cifrato: await cifra(chiave, JSON.stringify(chiusi)), sintesi, ricomposto: "si" };
          delete payload.cifratoExtra;
          // 25/12/2026: il sub tiene una copia delle sue risposte, chiusa con la sua chiave personale (se il diving perde la chiave, lui le ha ancora).
          try {
            payload.cifratoMio = (await cifraFile(JSON.stringify(chiusi))).busta;
          } catch {
            delete payload.cifratoMio;
          }
          for (const key of Object.keys(chiusi)) delete payload[key];
        }
      } else if (haCampiChiusi(form!)) {
        const chiusi: Record<string, string> = {};
        for (const [key, value] of Object.entries(corrente)) {
          if (((CAMPI_CHIUSI as readonly string[]).includes(key) || key === "firma") && value) chiusi[key] = value;
        }
        if (!Object.keys(chiusi).length && existing?.payload.cifrato) {
          payload = { ...corrente, cifrato: existing.payload.cifrato, documento: existing.payload.documento ?? "" };
          for (const key of CAMPI_CHIUSI) delete payload[key];
        } else if (bozza && !scelto?.chiavePubblica) {
          // bozza per un diving senza chiave: documento e firma restano solo sul telefono
          payload = { ...corrente };
          for (const key of Object.keys(chiusi)) delete payload[key];
        } else {
          const chiave = scelto?.chiavePubblica ?? "";
          if (!chiave) throw new Error("Il titolare non ha ancora attivato la chiave. Codice fiscale e documento non si possono inviare.");
          const documento = chiusi.numero_documento || chiusi.codice_fiscale ? "presente" : "";
          payload = { ...corrente, cifrato: await cifra(chiave, JSON.stringify(chiusi)), documento };
          for (const key of Object.keys(chiusi)) delete payload[key];
        }
      }
      const id = existing?.id ?? salvatoId.current ?? undefined;
      const saved = await saveSubmission({
        data: {
          id,
          formKey: form!.key,
          status,
          payload,
          clubId: Number(scuolaId),
          codice: id ? undefined : codiceInvio.current,
          quando: new Date().toISOString(),
        },
      });
      salvatoId.current = saved.id;
      if (chiaveCopia) cancellaCopiaModulo(chiaveCopia);
      segnaLavoro(LAVORO_MODULO, false);
      // Al banco, nel giro: quello che è stato scritto del cliente serve ai moduli che seguono (resta in questa scheda del browser, finché dura il giro).
      if (banco && status === "inviato" && !viaggio) ricordaClienteGiro(form!.key, soloAnagrafica(corrente));
      // Il modulo è salvato: quello che segue (anagrafica, elenco) se non riesce non deve far rifare l'invio.
      const areaSub = !frame.desk || frame.comeCliente;
      if (areaSub) {
        try {
          const ricordi = salvaAnagraficaLocale(corrente);
          // Sempre anche nel proprio account, chiusi (25/12/2026): se la chiave personale non c'è ancora si crea ora.
          {
            const chiusa = await cifraFile(JSON.stringify(ricordi));
            void salvaAnagrafica({ data: { busta: chiusa.busta } }).catch(() => undefined);
          }
        } catch {
          /* l'anagrafica si aggiorna la prossima volta */
        }
      }
      await frame.refresh().catch(() => undefined);
      const destinazione = {
        nome: scelto?.nome || (soloMio ? frame.club?.nome : "") || t("il diving"),
        id: typeof scuolaId === "number" ? scuolaId : null,
        hasLogo: Boolean(scelto?.hasLogo),
      };
      if (saved.versioni) setVersioni(saved.versioni);
      if (opts?.modifica) {
        sessionStorage.removeItem("diving-hub-inviato");
        if (saved.modifica) setModifiche((lista) => [saved.modifica!, ...lista]);
        setModifica(false);
        return;
      }
      if (status === "inviato") sessionStorage.setItem("diving-hub-inviato", JSON.stringify({ ...destinazione, scheda: saved.id, alle: Date.now() }));
      if (!existing) {
        await navigate({ to: "/scheda/$id", params: { id: String(saved.id) }, replace: true });
        return;
      }
      if (status === "inviato") {
        sessionStorage.removeItem("diving-hub-inviato");
        setInviatoA(destinazione);
        return;
      }
      setMessage("Bozza salvata.");
    } catch (reason) {
      setError(messaggioErrore(reason, "Salvataggio non riuscito."));
    } finally {
      setBusy(false);
    }
  }

  if (inviatoA) return schermataInviato(inviatoA);

  if (!form) return null;
  const scheda = form;

  const ultimo = passo >= sezioni.length;
  const titoloPasso = passo === 0 ? "Destinazione" : (sezioni[passo - 1]?.title ?? "Modulo");

  function avanti() {
    const corrente = datiCorrenti();
    setData(corrente);
    if (!viaggio && passo === 0 && scuolaId === "") {
      setMancanti(["Diving di destinazione"]);
      return;
    }
    if (passo > 0) {
      const sezione = sezioni[passo - 1];
      const keys = new Set(sezione?.fields.flatMap((field) => ("key" in field ? [field.key] : [])) ?? []);
      const vuoti = campiMancanti(scheda, corrente, keys, esenti);
      if (vuoti.length) {
        setMancanti(vuoti);
        return;
      }
    }
    setPasso((current) => Math.min(current + 1, sezioni.length));
  }

  return (
    <div className="mx-auto max-w-3xl">
      <TestataStampa
        cosa={t(form.kicker)}
        titolo={t(form.title)}
        sotto={[viaggio ? t("Per questo viaggio · {nome}", { nome: viaggio.clubNome }) : bloccato ? t("Va a {nome}", { nome: bloccato.nome }) : scelto?.nome]}
        diving={viaggio ? null : (bloccato ?? scelto)}
      />
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        {viaggio ? (
          <button type="button" onClick={viaggio.onChiudi} className="inline-flex min-h-11 items-center gap-2 text-sm text-mist">
            <ArrowLeft className="size-4" />
            {t("Torna al viaggio")}
          </button>
        ) : (
        <Link to="/moduli" className="inline-flex min-h-11 items-center gap-2 text-sm text-mist">
          <ArrowLeft className="size-4" />
          {t("Moduli")}
        </Link>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm"
        >
          <Printer className="size-4" />
          {t("Stampa")}
        </button>
      </div>
      {latoScuola && existing && form.key === "brevetto-esperienza" ? <VerificaLogbook id={existing.id} /> : null}
      {existing && existing.status === "inviato" && form.key === "scheda-socio" ? (
        <DecisioneSocio submissionId={existing.id} banco={latoScuola} onNumero={segnaNumero} />
      ) : null}
      {existing && form.key === "scheda-socio" ? <DocumentiSocio submissionId={existing.id} puoCaricare={existing.mine} /> : null}
      {nelGiro ? (
        <p className="no-print mb-3 rounded-full bg-lagoon/15 px-4 py-2 text-center text-sm text-lagoon">
          {giroDiOggi ? t("Moduli di oggi: {n} di {totale}", { n: nelGiro.numero, totale: nelGiro.totale }) : t("Moduli {quando}: {n} di {totale}", { quando: perQuando(quandoGiro!, oggiLocale(), t), n: nelGiro.numero, totale: nelGiro.totale })}
        </p>
      ) : null}
      <article
        ref={foglio}
        className="paper rounded-card border border-rule bg-paper text-ink shadow-lg"
        onInput={() => {
          toccato.current = true;
          if (!soloLettura) segnaLavoro(LAVORO_MODULO, true);
        }}
        onPointerUp={() => {
          toccato.current = true;
          if (!soloLettura) segnaLavoro(LAVORO_MODULO, true);
        }}
      >
        <header className={`flex items-start justify-between gap-4 border-b border-rule px-5 py-5 ${fonteModulo(form.key).legge ? "print:justify-end print:border-b-0 print:pt-0 print:pb-0" : "print:hidden"}`}>
          <div className="no-print min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-widest text-lagoon">{t(form.kicker)}</p>
            <h1 className="mt-1 text-3xl text-ink">{t(form.title)}</h1>
            <p className="mt-1 text-sm text-ink-soft">
              {viaggio
                ? t("Per questo viaggio · {nome}", { nome: viaggio.clubNome })
                : bloccato
                  ? t("Va a {nome}", { nome: bloccato.nome })
                  : mioAlBanco && !existing
                    ? // al banco non c'è niente da scegliere: mentre l'elenco arriva si dice già a chi va; se il diving è fermo, solo il nome
                      mioFermo
                      ? frame.club.nome
                      : t("Va a {nome}", { nome: frame.club.nome })
                    : scelto?.nome || t("Scegli il diving destinatario")}
            </p>
            {bloccato && !guidaDelMioDiving && !modifica ? (
              <Link to="/moduli" className="no-print -mb-3 inline-flex min-h-11 items-center text-sm font-medium text-lagoon underline underline-offset-4">
                {t("Cambia diving")}
              </Link>
            ) : null}
          </div>
          {fonteModulo(form.key).legge ? (
            <div className="grid h-16 w-16 shrink-0 rotate-6 place-items-center rounded-full border-2 border-danger text-center text-xs font-medium leading-tight text-danger">
              L. 70
              <br />
              2026
            </div>
          ) : null}
        </header>
        <p className={`no-print border-b border-rule px-5 py-3 text-sm text-ink-soft ${modifica ? "hidden" : ""}`}>
          {t("Passo {n} di {totale}", { n: senzaDestinazione ? passo : passo + 1, totale: senzaDestinazione ? sezioni.length : sezioni.length + 1 })}
          {" · "}
          {t(titoloPasso)}
          {/* al primo passo (scelta del diving) il conto dei campi spaventa e basta */}
          {vuotiOra.length && passo > 0 ? ` · ${vuotiOra.length === 1 ? t("manca 1 campo") : t("mancano {n} campi", { n: vuotiOra.length })}` : ""}
          {existing ? "" : banco ? (Object.keys(datiCliente).length ? ` · ${t("i dati del cliente sono già scritti, puoi cambiarli")}` : "") : ` · ${t("i dati già salvati sono compilati, puoi cambiarli")}`}
        </p>
        <div className="corpo-modulo grid gap-4 px-5 py-5 sm:grid-cols-2">
          {/* sulla carta il diving scelto sta nella testata: la ricerca resta sullo schermo */}
          <div className={`no-print sm:col-span-2 ${passo === 0 && !modifica ? "" : "hidden"}`}>
              <p className="text-sm text-ink">{t("Invia a")}</p>
              {bloccato ? (
                <div className="mt-2 flex min-h-14 items-center gap-3 rounded-xl border-2 border-lagoon bg-white px-3 py-2">
                  <ClubLogo id={bloccato.id} hasLogo={bloccato.hasLogo} name={bloccato.nome} className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{bloccato.nome}</span>
                    <span className="block text-xs text-ink-soft">{t(guidaDelMioDiving ? "Il tuo diving" : "Scelto in Moduli")}</span>
                  </span>
                  {guidaDelMioDiving ? null : <Link to="/moduli" className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-lagoon underline-offset-2 hover:underline">{t("Cambia diving")}</Link>}
                </div>
              ) : mioFermo ? (
                <div className="mt-2 rounded-xl border-2 border-warning bg-white px-3 py-3">
                  <p className="text-sm font-medium text-ink">{frame.club.nome}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {mioFermo === "chiuso"
                      ? t("Adesso il tuo diving non riceve moduli.")
                      : form.key === "questionario-medico"
                        ? t("Il tuo diving non riceve ancora i questionari: il titolare deve attivare la chiave sul suo telefono.")
                        : t("Il tuo diving non riceve ancora i moduli con documento: il titolare deve attivare la chiave sul suo telefono.")}
                  </p>
                </div>
              ) : (
              <SceltaDiving
                lista={scuole}
                scelto={scuolaId}
                onScegli={setScuolaId}
                stile="carta"
                // prima i diving che possono ricevere questo modulo, poi gli altri
                ordina={(a, b) => Number(!riceve(a)) - Number(!riceve(b))}
                attenuato={(item) => !riceve(item)}
                nota={(item) =>
                  !item.chiavePubblica ? (
                    form.key === "questionario-medico" ? (
                      <span className="block text-xs text-warning">{t("Non riceve ancora i questionari")}</span>
                    ) : haCampiChiusi(form) ? (
                      <span className="block text-xs text-warning">{t("Non riceve ancora i moduli con documento")}</span>
                    ) : null
                  ) : null
                }
              />
              )}
              {mioFermo ? null : <p className="mt-2 text-xs text-ink-soft">{t("Il modulo arriva solo al diving che scegli. Lo staff degli altri diving non lo vede.")}</p>}
            </div>
          {sezioni.map((sezione, index) => (
            <div
              key={sezione.title}
              className={`passo-modulo col-span-full gap-4 sm:grid-cols-2 ${modifica || passo === index + 1 ? "grid" : "passo-nascosto hidden"}`}
            >
              {/* sulla carta ogni passo ha il suo titolo (sullo schermo sta nella riga «Passo n di N»); se il passo comincia già con un titolo, basta quello */}
              {sezione.fields[0]?.type === "section" ? null : <h2 className="titolo-passo print-only col-span-full text-xl text-ink">{t(sezione.title)}</h2>}
              {sezione.hint ? <p className="col-span-full text-sm text-ink-soft">{t(sezione.hint)}</p> : null}
              {sezione.fields.map((field, fieldIndex) => (
                <div key={`${field.type}-${"key" in field ? field.key : fieldIndex}`} className="contents">
                {"key" in field && field.key === "didattica" && form.key === "registro-immersione" ? (
                  <SceltaBrevetti
                    data={data}
                    onPick={(card) => setData((current) => applicaBrevetto(card, current))}
                  />
                ) : null}
                {"key" in field && field.key === "didattica" && form.key === "scheda-istruttore" && !soloLettura && (!frame.desk || frame.comeCliente) ? (
                  <SceltaBrevetti
                    data={data}
                    onPick={(card) => setData((current) => applicaBrevettoStaff(card, current))}
                  />
                ) : null}
                {"key" in field && (field.key === "compagnia_rc" || (field.key === "infortuni_compagnia" && data.infortuni_centro === "no")) && form.key === "scheda-istruttore" && !soloLettura && (!frame.desk || frame.comeCliente) ? (
                  <SceltaPolizze
                    data={data}
                    campi={field.key === "compagnia_rc" ? CAMPI_RC : CAMPI_INFORTUNI}
                    oggi={frame.oggi}
                    onPick={(doc, campi) => setData((current) => applicaPolizza(doc, campi, current))}
                  />
                ) : null}
                {field.type === "check" && field.informativa && !soloLettura ? (
                  <InformativaCentro centro={viaggio ? viaggio.clubNome : (scelto?.nome ?? "")} />
                ) : null}
                {"key" in field && field.key === "foto_certificato" ? null : (
                <FieldBlock
                  field={field}
                  data={data}
                  onChange={(key, value) => {
                    if (key === "ultima_immersione") ultimaToccata.current = true;
                    setData((current) => {
                      const next = { ...current, [key]: value };
                      if (key === "miscela" && value === "Aria") next.percentuale_o2 = "21";
                      if (form.key === "registro-immersione" && key === "didattica" && value !== "Altro" && value !== "Altra") next.didattica_specifica = "";
                      if (form.key === "registro-immersione" && key === "tipo_attivita" && value !== "Tecnica") {
                        next.decompressiva = "";
                        svuotaDecompressive(next);
                      }
                      if (form.key === "registro-immersione" && key === "decompressiva" && value !== "si") svuotaDecompressive(next);
                      if (form.key === "registro-immersione" && key === "decompressiva" && value === "si" && !next.numero_decompressive) next.numero_decompressive = "1";
                      if (form.key === "registro-immersione" && key === "miscela" && value !== "Altra") next.miscela_specifica = "";
                      return next;
                    });
                  }}
                />
                )}
                {"key" in field && field.key === "autorespiratore" && data.tipo_attivita === "Tecnica" && data.decompressiva === "si" ? (
                  <BloccoDecompressive data={data} onChange={(key, value) => setData((current) => {
                    const next = { ...current, [key]: value };
                    if (key.startsWith("decompressiva_gas_") && value !== "Altra") next[`decompressiva_miscela_${key.slice("decompressiva_gas_".length)}`] = "";
                    return next;
                  })} />
                ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
        {alert ? (
          <p className="mx-5 mb-4 text-sm leading-relaxed text-ink-soft">
            {t("C'è una risposta che richiede il medico (domande 3, 5 o 10, oppure un box). Non entrare in acqua finché il medico non ha approvato.")}
          </p>
        ) : null}
        <footer className="border-t border-rule px-5 py-4 text-xs leading-relaxed text-ink-soft">
          <p>{t(form.legal)}</p>
          <NotaTestoItaliano className="mt-1 text-ink-soft" />
          {existing ? (
            <p className="mt-2">
              {t("Registrata il {quando} · {chi}", { quando: formatWhen(existing.createdAt), chi: existing.authorName })}
              {existing.status === "bozza" ? t(" · bozza") : ""}
            </p>
          ) : null}
          <Aperture lista={existing?.aperture ?? []} />
          {prima ? <ComEraPrima {...prima} /> : null}
        </footer>
      </article>
      <div className="no-print mt-4 flex flex-col gap-2">
        {ultimo && !modifica && form.key === "questionario-medico" ? (
          <AllegaCertificato
            oggi={frame.oggi}
            allegato={data.foto_certificato ?? ""}
            nome={data.foto_certificato_nome ?? ""}
            onAllega={(foto, titolo) => setData((current) => ({ ...current, foto_certificato: foto, foto_certificato_nome: titolo }))}
          />
        ) : null}
        {modifica && form.key === "questionario-medico" ? (
          <AllegaCertificato
            oggi={frame.oggi}
            allegato={data.foto_certificato ?? ""}
            nome={data.foto_certificato_nome ?? ""}
            onAllega={(foto, titolo) => setData((current) => ({ ...current, foto_certificato: foto, foto_certificato_nome: titolo }))}
          />
        ) : null}
        {error ? <Errore className="text-sm">{error}</Errore> : null}
        {modifica ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void persist("inviato", { modifica: true })}
              className="min-h-11 rounded-full bg-lagoon px-4 font-semibold text-ink disabled:opacity-60"
            >
              {busy ? t("Salvo…") : t("Salva modifiche")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (existing) setData(existing.payload);
                setModifica(false);
                setMancanti(null);
                setError(null);
              }}
              className="min-h-11 rounded-full border border-line px-4 text-sm"
            >
              {t("Annulla")}
            </button>
          </>
        ) : ultimo ? (
          <button
            type="button"
            disabled={busy}
            onClick={chiediInvio}
            className="min-h-11 rounded-full bg-lagoon px-4 font-semibold text-ink disabled:opacity-60"
          >
            {busy ? t("Salvo…") : existing?.status === "inviato" ? t("Aggiorna modulo") : ((nelGiro && giaConfermato) || mioAlBanco) && scelto ? t("Invia a {nome}", { nome: scelto.nome }) : t("Invia allo staff")}
          </button>
        ) : (
          <button type="button" onClick={avanti} className="min-h-11 rounded-full bg-lagoon px-4 font-semibold text-ink">
            {t("Avanti")}
          </button>
        )}
        {!modifica && passo > (senzaDestinazione ? 1 : 0) ? (
          <button type="button" onClick={() => setPasso((current) => current - 1)} className="min-h-11 rounded-full border border-line px-4 text-sm">
            {t("Indietro")}
          </button>
        ) : null}
        {!modifica && existing?.status !== "inviato" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void persist("bozza")}
          className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
        >
          {t("Salva bozza")}
        </button>
        ) : null}
        {existing && !modifica && !viaggio ? (
          <button
            type="button"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-sm text-danger"
            onClick={async () => {
              if (!(await chiedi({ testo: t("Eliminare questo modulo? Resta nel cestino del Profilo per 30 giorni."), si: t("Elimina"), grave: true }))) return;
              setBusy(true);
              void deleteSubmission({ data: { id: existing.id } })
                .then(async (via) => {
                  annunciaCestino(via.cestino, t("Il modulo"), () => void frame.refresh());
                  await frame.refresh();
                  await navigate({ to: "/moduli" });
                })
                .catch((reason: unknown) => {
                  setError(messaggioErrore(reason, "Eliminazione non riuscita."));
                  setBusy(false);
                });
            }}
          >
            <Trash2 className="size-4" />
            {t("Elimina")}
          </button>
        ) : null}
      </div>
      {message ? <p className="no-print mt-3 text-sm text-warning">{t(message)}</p> : null}
      {existing?.status === "bozza" ? (
        <p className="no-print mt-2 text-sm text-mist">{t("Bozza: lo staff riceve l'avviso solo quando invii il modulo.")}</p>
      ) : null}
      {confermaInvio ? (
        <div className="no-print fixed inset-0 z-50 grid place-items-end bg-ink/70 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:place-items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-card border border-line bg-abyss p-5">
            <h2 className="text-2xl">{viaggio ? t("Invii il modulo per questo viaggio?") : t("Confermi il diving?")}</h2>
            <p className="mt-2 text-sm text-mist">{viaggio ? t("Arriva solo al club che organizza, per questo viaggio.") : t("Il modulo va solo a questo diving.")}</p>
            <p className="mt-3 text-xl">{viaggio ? viaggio.clubNome : scelto?.nome}</p>
            <button
              type="button"
              disabled={busy}
              className="mt-4 min-h-11 w-full rounded-full bg-lagoon text-sm font-medium disabled:opacity-60"
              onClick={() => {
                setConfermaInvio(false);
                if (nelGiro) {
                  segnaGiroConfermato(scuolaId);
                  setGiaConfermato(true);
                }
                void persist("inviato");
              }}
            >
              {viaggio ? t("Invia moduli viaggio") : t("Invia a {nome}", { nome: scelto?.nome ?? "" })}
            </button>
            <button type="button" className="mt-2 min-h-11 w-full rounded-full border border-line text-sm" onClick={() => setConfermaInvio(false)}>
              {t("Annulla")}
            </button>
          </div>
        </div>
      ) : null}
      {mancanti ? (
        <div className="no-print fixed inset-0 z-50 grid place-items-end bg-ink/70 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:place-items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-card border border-line bg-abyss p-5">
            <h2 className="text-2xl">{t("Manca qualcosa")}</h2>
            <p className="mt-2 text-sm text-mist">{t("Compila o correggi questi dati prima di continuare.")}</p>
            <ul className="mt-3 space-y-1 text-sm">
              {mancanti.map((item) => (
                <li key={item}>{etichettaMancante(item, t)}</li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-4 min-h-11 w-full rounded-full bg-lagoon text-sm font-medium"
              onClick={() => {
                // porta al passo del primo dato che manca (25/12/2026)
                const dove = passoDelMancante(mancanti, sezioni);
                setMancanti(null);
                if (dove > 0 && dove !== passo && !modifica) {
                  setPasso(dove);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            >
              {t("Ho capito")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function testoSintesi(value: string | undefined, t: Traduci): string {
  if (!value || value === "nessuna") return t("Nessuna risposta positiva.");
  if (value === "approvato") return t("Approvato");
  if (value === "non-approvato") return t("Non approvato");
  if (value === "positiva") return t("Risposta positiva");
  return value;
}

function valoreCampo(field: Field, value: string, t: Traduci): string {
  if (field.type === "select") {
    const option = field.options.find((item) => item.value === value);
    if (option) return tScelta(option.label, t);
    return value;
  }
  if (field.type === "checks") {
    return value
      .split(", ")
      .map((part) => tScelta(part, t))
      .join(", ");
  }
  // una data si rilegge come nel resto dell'app («14 mag 1988»), non com'è salvata («1988-05-14»)
  if (field.type === "date") return dataLetta(value);
  if (field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "email" || field.type === "tel" || field.type === "time") {
    return value;
  }
  if (value === "si") return t("Sì");
  if (value === "no") return t("No");
  if (value === "approvato") return t("Approvato");
  if (value === "non-approvato") return t("Non approvato");
  return value;
}

/** «1988-05-14» → «14 mag 1988»; quello che non è un giorno resta com'è. */
function dataLetta(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDay(value) : value;
}

function valoreGrezzo(value: string, t: Traduci): string {
  if (value === "si") return t("Sì");
  if (value === "no") return t("No");
  if (value === "approvato") return t("Approvato");
  if (value === "non-approvato") return t("Non approvato");
  return dataLetta(value);
}

/** Il passo (1, 2, …) in cui sta il primo dato che manca o che non va; 0 se non si trova. */
function passoDelMancante(mancanti: string[], sezioni: Array<{ fields: FormDef["fields"] }>): number {
  const FORMATI: Record<string, (field: FormDef["fields"][number]) => boolean> = {
    "Telefono non valido": (field) => field.type === "tel",
    "Email non valida": (field) => field.type === "email",
    "Codice fiscale non valido": (field) => "key" in field && field.key === "codice_fiscale",
  };
  let migliore = 0;
  for (const item of mancanti) {
    const [nome] = item.split(" · ");
    const indice = sezioni.findIndex((sezione) =>
      sezione.fields.some((field) => (FORMATI[nome] ? FORMATI[nome](field) : "label" in field && field.label === nome)),
    );
    if (indice >= 0 && (migliore === 0 || indice + 1 < migliore)) migliore = indice + 1;
  }
  return migliore;
}

function etichettaMancante(item: string, t: Traduci): string {
  return item
    .split(" · ")
    .map((part) => t(part))
    .join(" · ");
}

function FoglioScheda({ form, dati, stampa }: { form: FormDef; dati: Record<string, string>; stampa?: boolean }) {
  const t = useT();
  const nascosti = new Set(["cifrato", "documento", "sintesi", "esempio", "brevetto_id", "profondita_massima", "numero_decompressive", "data_inizio", "data_fine"]);
  const noti = new Set(form.fields.filter((field) => "key" in field).map((field) => ("key" in field ? field.key : "")));
  return (
    <article className="paper mt-4 rounded-card border border-rule bg-paper p-5 text-ink">
      {stampa ? (
        <button type="button" className="no-print mb-4 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => window.print()}>
          {t("Stampa")}
        </button>
      ) : null}
      <dl className="space-y-3">
        {form.fields.map((field) => {
          if (!("key" in field) || !("label" in field)) return null;
          const value = dati[field.key];
          if (!value || (nascosti.has(field.key) && field.key !== "profondita_massima")) return null;
          if ("showWhen" in field && !condizioneVera(field.showWhen, dati)) return null;
          return (
            <div key={field.key}>
              <dt className="text-xs uppercase tracking-wide text-ink-soft">{t(field.label)}</dt>
              <dd className="mt-1 text-sm">
                {field.type === "periodo" ? testoPeriodo(dati, t) : value.startsWith("data:image") ? <img src={value} alt="" className={`firma-ink bg-white object-contain ${field.key === "foto_certificato" || field.key === "foto_brevetto" ? "max-h-96 w-full" : "h-24"}`} /> : valoreCampo(field, value, t)}
                {value.startsWith("data:image") && dati[`${field.key}_nome`] ? <span className="mt-1 block text-xs text-ink-soft">{dati[`${field.key}_nome`]}</span> : null}
              </dd>
            </div>
          );
        })}
        <DecompressiveLette dati={dati} />
        {Object.entries(dati).map(([key, value]) => {
          if (!value || noti.has(key) || nascosti.has(key) || key.endsWith("_nome") || key.startsWith("decompressiva_") || value.startsWith("data:image")) return null;
          return (
            <div key={key}>
              {/* L'ossigeno della miscela si scrive da solo (21 con l'aria): qui ha il suo nome, non la sigla del database. */}
              <dt className="text-xs uppercase tracking-wide text-ink-soft">{key === "percentuale_o2" ? t("Ossigeno nella miscela (%)") : key}</dt>
              <dd className="mt-1 text-sm">{valoreGrezzo(value, t)}</dd>
            </div>
          );
        })}
      </dl>
    </article>
  );
}

function SchedaSanitaria({
  form,
  busta,
  extra,
  aperti,
  nome,
  diving,
  aperture,
  modifiche,
  prima,
  onModifica,
}: {
  form: FormDef;
  busta: string;
  extra?: string;
  aperti: Record<string, string>;
  nome: string;
  /** il diving che ha ricevuto il modulo: il suo logo va nella testata della stampa */
  diving?: { id: number | null; hasLogo?: boolean; nome: string } | null;
  aperture: { nome: string; openedAt: string }[];
  modifiche: { nome: string; modifiedAt: string }[];
  prima?: VersioniDiPrima;
  onModifica?: (dati: Record<string, string>) => void;
}) {
  const [codice, setCodice] = useState("");
  const [dati, setDati] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  async function apri(privata: string) {
    const pulita = normalizzaPrivata(privata);
    const parsed = JSON.parse(await decifra(pulita, busta)) as Record<string, string>;
    // risposte richiuse dopo sul server (cifratoExtra): stessa chiave, si uniscono
    if (extra) Object.assign(parsed, JSON.parse(await decifra(pulita, extra)) as Record<string, string>);
    salvaChiaveSulTelefono(pulita);
    setDati(parsed);
    setError(null);
  }

  function erroreApertura(testo: string) {
    if (testo.includes("pubblica") || testo.includes('"privata"')) {
      return "Questo è il tuo codice lungo, non la chiave del diving. La chiave la copia il primo titolare dal Profilo, sotto «Chiave del diving».";
    }
    return "Questa chiave non apre il modulo. Serve la chiave del diving per intero, senza tagli.";
  }

  useEffect(() => {
    // tutte le chiavi del centro del telefono (anche quelle vecchie o di un altro diving): la prima che apre
    const chiavi = chiaviCentro();
    if (!chiavi.length) return;
    const msg = "Su questo telefono la chiave non apre il modulo. Nel Profilo, sotto «Chiave del diving», incolla la chiave del primo titolare.";
    void (async () => {
      for (const chiave of chiavi) {
        try {
          await apri(chiave);
          return;
        } catch {
          // provo la prossima
        }
      }
      setError(messaggioErrore(new Error(msg), msg));
    })();
  }, [busta]);

  const tutto = dati ? { ...aperti, ...dati } : null;

  return (
    <div className="mx-auto max-w-3xl">
      <TestataStampa cosa={t(form.kicker)} titolo={t(form.title)} sotto={[nome]} diving={diving} />
      <div className="no-print flex items-start justify-between gap-3">
        <h1 className="text-3xl leading-none">{t(form.title)}</h1>
        {onModifica && tutto ? (
          <button type="button" className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm" onClick={() => onModifica(tutto)}>
            {t("Modifica")}
          </button>
        ) : null}
      </div>
      <p className="no-print mt-2 text-sm text-mist">{t("{nome} · si apre solo su questo telefono", { nome: nome || t("Modulo chiuso") })}</p>
      {tutto ? (
        <FoglioScheda form={form} dati={tutto} stampa />
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void apri(codice.trim()).catch(() => {
              const msg = erroreApertura(codice);
              setError(messaggioErrore(new Error(msg), msg));
            });
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block text-mist">{t("Chiave del diving")}</span>
            <textarea value={codice} onChange={(event) => setCodice(event.target.value)} className="min-h-28 w-full rounded-xl border border-line bg-surface px-3 py-2" />
          </label>
          <button type="submit" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium">
            {t("Apri il modulo")}
          </button>
        </form>
      )}
      {error ? <Errore className="mt-3 text-sm">{error}</Errore> : null}
      <Aperture lista={aperture} />
      <ModificheLog lista={modifiche} prima={prima} />
    </div>
  );
}

function ModificheLog({ lista, prima }: { lista: { nome: string; modifiedAt: string }[]; prima?: VersioniDiPrima }) {
  const t = useT();
  if (!lista.length && !prima) return null;
  return (
    <>
      {lista.length ? (
        <div className="mt-3">
          <p className="titolino-scheda text-xs uppercase tracking-wide">{t("Chi ha modificato il modulo")}</p>
          <ul className="mt-1 space-y-1 text-sm">
            {lista.map((item) => (
              <li key={`${item.modifiedAt}-${item.nome}`}>
                {item.nome} · {formatWhen(item.modifiedAt)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {prima ? <ComEraPrima {...prima} /> : null}
    </>
  );
}

/** I dati di un modulo senza i campi vuoti e in ordine: per capire se, tra l'apertura e il salvataggio, è cambiato qualcosa. */
function soloPieni(dati: Record<string, string>): string {
  return JSON.stringify(
    Object.keys(dati)
      .filter((chiave) => dati[chiave])
      .sort()
      .map((chiave) => [chiave, dati[chiave]]),
  );
}

/** Le versioni di prima di un modulo corretto dopo l'invio (26/12/2026): la scheda, l'elenco e se si sta solo leggendo. */
type VersioniDiPrima = { scheda: number; lista: VersionePrima[]; lettura: boolean };

/** «Inviato il…», «Corretto il…»: come si chiama una versione di prima. */
export function nomeVersione(voce: VersionePrima, t: Traduci): string {
  const quando = formatWhen(voce.salvataIl);
  if (voce.motivo === "invio") return t("Inviato il {quando}", { quando });
  if (voce.motivo === "correzione") return t("Corretto il {quando}", { quando });
  return t("Salvato il {quando}", { quando });
}

/** Un modulo firmato non si riscrive senza traccia: le versioni di prima restano e si riaprono per leggerle. */
function ComEraPrima({ scheda, lista, lettura }: VersioniDiPrima) {
  const t = useT();
  return (
    <div className="no-print mt-3">
      <p className="titolino-scheda text-xs uppercase tracking-wide">{t("Com'era prima delle correzioni")}</p>
      <ul className="mt-1 text-sm">
        {lista.map((voce) => (
          <li key={voce.numero}>
            <Link
              to="/scheda/$id"
              params={{ id: String(scheda) }}
              hash={`versione-${voce.numero}${lettura ? "-lettura" : ""}`}
              className="flex min-h-11 items-center justify-between gap-3"
            >
              <span className="underline underline-offset-4">{nomeVersione(voce, t)}</span>
              <span aria-hidden className="titolino-scheda">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LetturaScheda({
  form,
  dati,
  modifiche,
  prima,
  aperture,
  indietro,
  onModifica,
  logbookId,
  sopra,
  diving,
}: {
  form: FormDef;
  dati: Record<string, string>;
  modifiche: { nome: string; modifiedAt: string }[];
  prima?: VersioniDiPrima;
  aperture: { nome: string; openedAt: string }[];
  indietro: "/moduli";
  onModifica?: () => void;
  logbookId?: number;
  /** quello che sullo schermo sta sopra ai comandi (la tessera del socio): sulla carta viene dopo la testata */
  sopra?: ReactNode;
  /** il diving che ha ricevuto il modulo: il suo logo va nella testata della stampa */
  diving?: { id: number | null; hasLogo?: boolean; nome: string } | null;
}) {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl">
      <TestataStampa cosa={t(form.kicker)} titolo={t(form.title)} sotto={[`${dati.cognome ?? ""} ${dati.nome ?? ""}`.trim()]} diving={diving} />
      {sopra}
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        <Link to={indietro} className="inline-flex min-h-11 items-center gap-2 text-sm text-mist">
          <ArrowLeft className="size-4" />
          {t("Moduli")}
        </Link>
        <div className="flex items-center gap-2">
          {onModifica ? (
            <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={onModifica}>
              {t("Modifica")}
            </button>
          ) : null}
          <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm">
            <Printer className="size-4" />
            {t("Stampa")}
          </button>
        </div>
      </div>
      <h1 className="no-print text-3xl leading-none">{t(form.title)}</h1>
      {logbookId ? <VerificaLogbook id={logbookId} /> : null}
      <FoglioScheda form={form} dati={dati} />
      <Aperture lista={aperture} />
      <ModificheLog lista={modifiche} prima={prima} />
    </div>
  );
}

function VerificaLogbook({ id }: { id: number }) {
  const t = useT();
  const [dati, setDati] = useState<VerificaLogbook | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    verificaLogbookBrevetto({ data: { id } })
      .then((item) => {
        if (live) setDati(item);
      })
      .catch((reason: unknown) => {
        if (live) setErrore(messaggioErrore(reason, "Non riesco a leggere il logbook."));
      });
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <section className="no-print mt-4 rounded-2xl border border-line bg-deep px-4 py-4">
      <h2 className="text-sm font-medium">{t("Logbook del subacqueo")}</h2>
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
      {!dati && !errore ? <p className="mt-2 text-sm text-mist">{t("Leggo il logbook…")}</p> : null}
      {dati ? (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-xs text-mist">{t("Totale immersioni")}</dt>
              <dd className="mt-1 font-display text-2xl leading-none">{dati.totale}</dd>
            </div>
            <div>
              <dt className="text-xs text-mist">{t("Immersioni negli ultimi 12 mesi")}</dt>
              <dd className="mt-1 font-display text-2xl leading-none">{dati.ultimi12}</dd>
            </div>
            <div>
              <dt className="text-xs text-mist">{t("Profondità massima registrata")}</dt>
              <dd className="mt-1 font-display text-2xl leading-none">{dati.profonditaMax == null ? "—" : `${testoMetriScheda(dati.profonditaMax)} m`}</dd>
            </div>
            <div>
              <dt className="text-xs text-mist">{t("Data dell'ultima immersione")}</dt>
              <dd className="mt-1 font-display text-2xl leading-none">{dati.ultima ? formatDay(dati.ultima) : "—"}</dd>
            </div>
          </dl>
          {dati.avvisi.length ? (
            <div className="mt-3 rounded-xl border border-warning bg-amber px-3 py-2">
              {dati.avvisi.map((item, index) => (
                <p key={`${item.chiave}-${index}`} className="text-sm text-warning">
                  {messaggioAvviso(item, t)}
                </p>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
      <p className="mt-3 text-xs text-mist">{t("Controllo informativo: non blocca il modulo.")}</p>
    </section>
  );
}

function testoMetriScheda(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace(".", ",");
}

function messaggioAvviso(item: { chiave: string; vars: Record<string, string | number> }, t: Traduci): string {
  const vars: Record<string, string | number> = { ...item.vars };
  for (const key of ["dichiarata", "logbook"] as const) {
    const value = vars[key];
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) vars[key] = formatDay(value);
  }
  return t(item.chiave, vars);
}

function Aperture({ lista }: { lista: { nome: string; openedAt: string }[] }) {
  const t = useT();
  if (!lista.length) return null;
  return (
    <div className="mt-3">
      <p className="titolino-scheda text-xs uppercase tracking-wide">{t("Chi ha aperto il modulo")}</p>
      <ul className="mt-1 space-y-1">
        {lista.map((item) => (
          <li key={`${item.openedAt}-${item.nome}`}>
            {item.nome} · {formatWhen(item.openedAt)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FirmaCampo({
  label,
  required,
  hint,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = useT();
  const drawing = useRef(false);
  const [aperta, setAperta] = useState(() => !value.startsWith("data:image"));
  const [tracciata, setTracciata] = useState(false);
  // Un tocco o un puntino non è una firma: si misura il tratto in pixel dello schermo.
  const misura = useRef(misuraVuota());
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const [corta, setCorta] = useState(false);
  const firmata = value.startsWith("data:image") && !aperta;

  useEffect(() => {
    if (!aperta) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [aperta]);

  function prepara(ctx: CanvasRenderingContext2D) {
    ctx.strokeStyle = INCHIOSTRO;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function punto(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function inizia(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const dove = punto(event);
    const ctx = canvas?.getContext("2d");
    if (!canvas || !dove || !ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    ultimo.current = schermo(event);
    prepara(ctx);
    ctx.beginPath();
    ctx.moveTo(dove.x, dove.y);
  }

  function schermo(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function muovi(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    const dove = punto(event);
    const ctx = canvas?.getContext("2d");
    if (!dove || !ctx) return;
    prepara(ctx);
    ctx.lineTo(dove.x, dove.y);
    ctx.stroke();
    const qui = schermo(event);
    if (ultimo.current) aggiungiTratto(misura.current, ultimo.current, qui);
    ultimo.current = qui;
  }

  function finisci() {
    if (!drawing.current) return;
    drawing.current = false;
    ultimo.current = null;
    const buona = firmaBasta(misura.current);
    setTracciata(buona);
    setCorta(!buona);
  }

  function azzeraMisura() {
    misura.current = misuraVuota();
    ultimo.current = null;
    setCorta(false);
  }

  function conferma() {
    const canvas = canvasRef.current;
    if (!canvas || !tracciata) return;
    const foglio = document.createElement("canvas");
    foglio.width = canvas.width;
    foglio.height = canvas.height;
    const ctx = foglio.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, foglio.width, foglio.height);
    ctx.drawImage(canvas, 0, 0);
    onChange(foglio.toDataURL("image/png"));
    setAperta(false);
  }

  function cancella() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    drawing.current = false;
    azzeraMisura();
    setTracciata(false);
    setAperta(true);
    onChange("");
  }

  function rifirma() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    drawing.current = false;
    azzeraMisura();
    setTracciata(false);
    setAperta(true);
  }

  return (
    <div className="sm:col-span-2">
      <span className="mb-1 block text-xs uppercase tracking-wide text-ink-soft">
        {label}
        {required ? " *" : ""}
      </span>
      {firmata ? <img src={value} alt="" className="firma-ink mt-2 h-28 w-full rounded-xl border border-rule bg-white object-contain" /> : null}
      {!firmata && value && !value.startsWith("data:image") ? <p className="mt-2 text-sm text-ink">{value}</p> : null}
      <canvas
        ref={canvasRef}
        width={640}
        height={220}
        aria-label={label}
        className={`firma-ink mt-2 h-36 w-full touch-none rounded-xl border border-rule bg-white ${aperta ? "" : "no-print hidden"}`}
        onPointerDown={inizia}
        onPointerMove={muovi}
        onPointerUp={finisci}
        onPointerLeave={finisci}
        onPointerCancel={finisci}
      />
      {aperta ? <p className="no-print mt-2 text-xs text-ink-soft">{t("Puoi staccare il dito e continuare a scrivere.")}</p> : null}
      {aperta && corta ? <p className="no-print mt-1 text-sm text-danger">{t("Così non è una firma: firma di nuovo.")}</p> : null}
      <div className="no-print mt-2 flex flex-wrap gap-2">
        {aperta ? (
          <button
            type="button"
            disabled={!tracciata}
            onClick={conferma}
            className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-50"
          >
            {t("Conferma firma")}
          </button>
        ) : (
          <button type="button" onClick={rifirma} className="min-h-11 rounded-full border border-rule px-4 text-sm text-ink">
            {t("Firma di nuovo")}
          </button>
        )}
        <button type="button" onClick={cancella} className="min-h-11 px-2 text-sm text-ink-soft">
          {t("Cancella firma")}
        </button>
      </div>
      {hint ? <span className="mt-1 block text-xs text-ink-soft">{hint}</span> : null}
    </div>
  );
}

function nuovoCodiceInvio(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
}

type CopiaModulo = { data: Record<string, string>; scuolaId: number; passo: number; codice: string; quando?: number };

/** Le copie sul telefono durano una settimana: un modulo lasciato a metà da più tempo riparte pulito. */
const COPIA_VALE = 7 * 24 * 3600_000;

function leggiCopiaModulo(chiave: string): CopiaModulo | null {
  try {
    const raw = localStorage.getItem(chiave);
    if (!raw) return null;
    const copia = JSON.parse(raw) as CopiaModulo;
    if (!copia || typeof copia !== "object" || !copia.data || typeof copia.data !== "object") return null;
    if (!copia.quando || Date.now() - copia.quando > COPIA_VALE) {
      localStorage.removeItem(chiave);
      return null;
    }
    const data: Record<string, string> = {};
    for (const [key, value] of Object.entries(copia.data)) if (typeof value === "string" && value) data[key] = value;
    if (!Object.keys(data).length) return null;
    return { data, scuolaId: Number(copia.scuolaId) || 0, passo: Number(copia.passo) || 0, codice: typeof copia.codice === "string" ? copia.codice : "" };
  } catch {
    return null;
  }
}

function scriviCopiaModulo(chiave: string, copia: CopiaModulo) {
  // le foto sono troppo grandi per la memoria del browser; le risposte mediche e la firma non restano in chiaro sul telefono
  const data: Record<string, string> = {};
  for (const [key, value] of Object.entries(copia.data)) {
    if (!value || key.startsWith("foto") || chiaveSanitaria(key) || value.length > 200_000) continue;
    data[key] = value;
  }
  try {
    localStorage.setItem(chiave, JSON.stringify({ ...copia, data, quando: Date.now() }));
  } catch {
    /* memoria piena: si compila lo stesso */
  }
}

function cancellaCopiaModulo(chiave: string) {
  try {
    localStorage.removeItem(chiave);
  } catch {
    /* niente da fare */
  }
}

function testoPeriodo(dati: Record<string, string>, t: Traduci): string {
  const inizio = isoGiorno(dati.data_inizio) || isoGiorno(dati.data_immersione);
  const fine = isoGiorno(dati.data_fine) || inizio;
  if (!inizio) return "";
  if (!fine || fine === inizio) return formatDay(inizio);
  return t("Dal {inizio} al {fine}", { inizio: formatDay(inizio), fine: formatDay(fine) });
}

function isoGiorno(value: string | undefined): string {
  const day = (value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
}

/** I giorni dell'uscita scritti nel modulo, se ci sono. */
function quandoDeiDati(dati: Record<string, string>): Quando | null {
  const inizio = isoGiorno(dati.data_inizio) || isoGiorno(dati.data_immersione);
  if (!inizio) return null;
  const fine = isoGiorno(dati.data_fine) || inizio;
  return { dal: inizio, al: fine < inizio ? inizio : fine };
}

/** I giorni scelti in «Per quando?» entrano nel modulo nuovo, se il modulo ha i giorni dell'uscita. */
function conGiorniScelti(form: FormDef, dati: Record<string, string>, quando?: Quando): Record<string, string> {
  if (!quando || !form.fields.some((field) => field.type === "periodo")) return dati;
  return { ...dati, data_immersione: quando.dal, data_inizio: quando.dal, data_fine: quando.al };
}

/** L'attività scelta in «Cosa vieni a fare?» entra nel modulo nuovo, se il modulo la prevede tra le sue scelte. */
function conAttivitaScelta(form: FormDef, dati: Record<string, string>, banco = false): Record<string, string> {
  const campo = form.fields.find((field) => field.type === "select" && field.key === "attivita");
  if (!campo || campo.type !== "select") return dati;
  const scelta = leggiAttivita(banco);
  return campo.options.some((option) => option.value === scelta) ? { ...dati, attivita: scelta } : dati;
}

/** «sabato 2 gennaio» con la maiuscola, quando apre la riga. */
function maiuscola(testo: string): string {
  return testo ? testo[0].toUpperCase() + testo.slice(1) : testo;
}

/**
 * I giorni dell'uscita. Con i giorni già scelti (in Moduli, o perché si parte da oggi) basta una riga:
 * il calendario si apre con «Cambia giorno». Senza giorni il calendario è già aperto.
 */
function CalendarioPeriodo({
  label,
  required,
  data,
  onChange,
}: {
  label: string;
  required: boolean;
  data: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const t = useT();
  const quando = quandoDeiDati(data);
  const [voluto, setVoluto] = useState(false);
  const aperto = voluto || !quando;
  const tipo = quando ? tipoQuando(quando, oggiLocale()) : null;
  const testo = !quando
    ? ""
    : tipo === "periodo"
      ? t("Dal {inizio} al {fine}", { inizio: formatDay(quando.dal), fine: formatDay(quando.al) })
      : tipo === "oggi"
        ? `${t("Oggi")}, ${formatGiornoLungo(quando.dal)}`
        : tipo === "domani"
          ? `${t("Domani")}, ${formatGiornoLungo(quando.dal)}`
          : maiuscola(formatGiornoLungo(quando.dal));

  return (
    <div className="sm:col-span-2">
      <p className="text-xs uppercase tracking-wide text-ink-soft">
        {label}
        {required ? " *" : ""}
      </p>
      {quando ? (
        <div className="mt-1">
          <p className="no-print text-base font-medium text-ink">{testo}</p>
          {/* sulla carta la data intera con l'anno: «oggi» e «domani» lì non dicono niente */}
          <p className="print-only text-base font-medium text-ink">{testoPeriodo(data, t)}</p>
          <div className="no-print flex min-h-11 items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">{tipo === "periodo" ? t("{n} giorni", { n: giorniTra(quando.dal, quando.al) + 1 }) : t("Solo questo giorno")}</p>
            {aperto ? null : (
              <button type="button" className="min-h-11 shrink-0 rounded-full border border-rule px-4 text-sm text-ink" onClick={() => setVoluto(true)}>
                {t("Cambia giorno")}
              </button>
            )}
          </div>
        </div>
      ) : (
        // modulo in bianco stampato: una riga dove scrivere il giorno a mano
        <p className="print-only mt-8 border-b border-rule" aria-hidden />
      )}
      {aperto ? (
        <div className="no-print">
          <p className="mt-1 text-sm text-ink-soft">{t("Tocca un giorno. Tocca un altro giorno per il periodo.")}</p>
          <div className="mt-3">
            <CalendarioGiorni
              stile="carta"
              quando={quando}
              onScegli={(nuovo) => {
                // dopo il primo tocco il calendario resta aperto: il secondo fa il periodo e lo richiude
                setVoluto(nuovo.dal === nuovo.al);
                onChange("data_inizio", nuovo.dal);
                onChange("data_fine", nuovo.al);
                onChange("data_immersione", nuovo.dal);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FieldBlock({
  field,
  data,
  onChange,
}: {
  field: Field;
  data: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const t = useT();
  if (field.type === "section") {
    return (
      <div className="titolo-sezione sm:col-span-2 mt-2 border-t border-rule pt-4 first:mt-0 first:border-0 first:pt-0">
        <h2 className="text-xl text-ink">{t(field.title)}</h2>
        {field.hint ? <p className="mt-1 text-sm text-ink-soft">{t(field.hint)}</p> : null}
      </div>
    );
  }
  if (field.type === "note") {
    return <p className="sm:col-span-2 text-sm leading-relaxed text-ink-soft">{t(field.text)}</p>;
  }
  if (field.type === "periodo") {
    return <CalendarioPeriodo label={t(field.label)} required={Boolean(field.required)} data={data} onChange={onChange} />;
  }
  const span = field.type === "textarea" || field.type === "check" || field.type === "yesno" || !("half" in field && field.half)
    ? "sm:col-span-2"
    : "";
  if (field.type === "yesno") {
    return (
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm text-ink">{t(field.label)}</legend>
        <div className="flex gap-2">
          {[
            ["no", t("No")],
            ["si", t("Sì")],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => onChange(field.key, value)}
              className={`min-h-11 flex-1 rounded-full border text-sm ${data[field.key] === value ? "border-lagoon bg-lagoon font-medium text-ink" : "border-rule"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  if (field.type === "check") {
    return (
      <label className="sm:col-span-2 flex min-h-11 items-start gap-3 text-sm leading-snug">
        <input
          type="checkbox"
          className="mt-1"
          checked={data[field.key] === "si"}
          onChange={(event) => onChange(field.key, event.target.checked ? "si" : "")}
        />
        <span>{t(field.label)}</span>
      </label>
    );
  }
  if (field.type === "checks") {
    const selected = new Set((data[field.key] ?? "").split(", ").filter(Boolean));
    const groups = [...new Set(field.options.map((item) => item.group))];
    return (
      <fieldset className="spunte-modulo sm:col-span-2">
        <legend className="mb-2 text-sm text-ink">{t(field.label)}</legend>
        <div className="space-y-3">
          {groups.map((group) => (
            <div key={group} className="spunte-gruppo">
              <p className="text-xs uppercase tracking-wide text-ink-soft">{t(group)}</p>
              <div className="spunte-righe mt-1 grid gap-1">
                {field.options.filter((item) => item.group === group).map((item) => (
                  <label key={item.value} className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={selected.has(item.label)}
                      onChange={() => {
                        const next = new Set(selected);
                        if (next.has(item.label)) next.delete(item.label);
                        else next.add(item.label);
                        const ordered = field.options.map((option) => option.label).filter((label) => next.has(label));
                        onChange(field.key, ordered.join(", "));
                      }}
                    />
                    <span>{tScelta(item.label, t)}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>
    );
  }
  if (field.type === "photo") {
    return (
      <FotoBrevetto
        label={t(field.label)}
        hint={field.hint ? t(field.hint) : undefined}
        daBrevetti={field.daBrevetti === true}
        value={data[field.key] ?? ""}
        nome={data[`${field.key}_nome`] ?? ""}
        onChange={(value, nome) => {
          onChange(field.key, value);
          onChange(`${field.key}_nome`, nome);
        }}
      />
    );
  }
  if (field.type === "sign") {
    return <FirmaCampo label={t(field.label)} required={field.required} hint={field.hint ? t(field.hint) : undefined} value={data[field.key] ?? ""} onChange={(value) => onChange(field.key, value)} />;
  }
  const common = (
    <>
      <span className="mb-1 block text-xs uppercase tracking-wide text-ink-soft">
        {t(field.label)}
        {field.required ? " *" : ""}
      </span>
    </>
  );
  if (field.type === "textarea") {
    return (
      <label className="sm:col-span-2 block text-sm">
        {common}
        <textarea
          name={field.key}
          rows={3}
          value={data[field.key] ?? ""}
          placeholder={field.placeholder ? t(field.placeholder) : undefined}
          onChange={(event) => onChange(field.key, event.target.value)}
          onInput={(event) => onChange(field.key, event.currentTarget.value)}
          className={`${inputClass} py-2`}
        />
        {field.hint ? <span className="mt-1 block text-xs text-ink-soft">{t(field.hint)}</span> : null}
      </label>
    );
  }
  if (field.type === "select") {
    return (
      <label className={`block text-sm ${span}`}>
        {common}
        <select
          name={field.key}
          value={data[field.key] ?? ""}
          onChange={(event) => onChange(field.key, event.target.value)}
          className={inputClass}
        >
          <option value="">{t("Seleziona")}</option>
          {data[field.key] && !field.options.some((option) => option.value === data[field.key]) ? (
            <option value={data[field.key]}>{data[field.key]}</option>
          ) : null}
          {(field.key === "anno_iscrizione" ? anniIscrizione() : field.options).map((option) => (
            <option key={option.value} value={option.value}>
              {tScelta(option.label, t)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  if (field.type === "date") {
    return (
      <div className={`block text-sm ${span}`}>
        {common}
        <ScadenzaField tone="paper" nascita={field.key === "data_nascita"} value={data[field.key] ?? ""} onChange={(value) => onChange(field.key, value)} />
      </div>
    );
  }
  if ("locked" in field && field.locked) {
    return (
      <label className={`block text-sm ${span}`}>
        {common}
        <input
          name={field.key}
          readOnly
          value={data[field.key] ?? ""}
          placeholder={field.hint ? t(field.hint) : undefined}
          className={`${inputClass} cursor-default`}
        />
        {field.hint ? <span className="mt-1 block text-xs text-ink-soft">{t(field.hint)}</span> : null}
      </label>
    );
  }
  return (
    <label className={`block text-sm ${span}`}>
      {common}
      <input
        name={field.key}
        type={field.type === "number" ? "number" : field.type}
        value={data[field.key] ?? ""}
        autoComplete={field.type === "tel" ? "tel" : field.type === "email" ? "email" : "on"}
        placeholder={"placeholder" in field && field.placeholder ? t(field.placeholder) : undefined}
        onChange={(event) => onChange(field.key, event.target.value)}
        onInput={(event) => onChange(field.key, event.currentTarget.value)}
        className={inputClass}
      />
      {"hint" in field && field.hint ? <span className="mt-1 block text-xs text-ink-soft">{t(field.hint)}</span> : null}
    </label>
  );
}

function AllegaCertificato({
  oggi,
  allegato,
  nome,
  onAllega,
}: {
  oggi: string;
  allegato: string;
  nome: string;
  onAllega: (foto: string, titolo: string) => void;
}) {
  const t = useT();
  const [doc, setDoc] = useState<Documento | null>(null);
  const [pronto, setPronto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listDocumenti()
      .then((items) => {
        if (!live) return;
        const validi = items.filter((item) => {
          if (item.kind !== "medico" || !item.hasFile || !item.fileType.startsWith("image/")) return false;
          const giorno = item.scadenza.slice(0, 10);
          return /^\d{4}-\d{2}-\d{2}$/.test(giorno) && giorno >= oggi;
        });
        validi.sort((a, b) => (a.scadenza < b.scadenza ? 1 : a.scadenza > b.scadenza ? -1 : b.id - a.id));
        setDoc(validi[0] ?? null);
        setPronto(true);
      })
      .catch(() => {
        if (!live) return;
        setDoc(null);
        setPronto(true);
      });
    return () => {
      live = false;
    };
  }, [oggi]);

  if (!pronto || !doc) return null;

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="min-h-11 w-full rounded-full border border-line px-4 text-sm disabled:opacity-60"
        onClick={() => {
          setBusy(true);
          setNote(null);
          void getDocumentoFile({ data: { id: doc.id } })
            .then(async (stored) => {
              const aperto = stored.data.startsWith("{") ? await decifraFile(stored.data) : stored.data;
              if (!aperto.startsWith("data:image/")) throw new Error("Quel documento non è una foto.");
              const blob = await (await fetch(aperto)).blob();
              const prepared = await prepareFotoModulo(new File([blob], stored.name || "certificato.jpg", { type: blob.type || "image/jpeg" }));
              onAllega(prepared.data, doc.titolo || "Certificato medico");
            })
            .catch((reason: unknown) => setNote(messaggioErrore(reason, "Certificato non allegato.")))
            .finally(() => setBusy(false));
        }}
      >
        {busy ? t("Preparo…") : t("Allega certificato medico")}
      </button>
      {allegato.startsWith("data:image") ? (
        <figure className="mt-3">
          <img src={allegato} alt="" className="max-h-48 rounded-xl bg-white object-contain" />
          {nome ? <figcaption className="mt-1 text-xs text-mist">{nome}</figcaption> : null}
        </figure>
      ) : null}
      {note ? <p className="mt-2 text-sm text-warning">{note}</p> : null}
    </div>
  );
}

function FotoBrevetto({
  label,
  hint,
  daBrevetti,
  value,
  nome,
  onChange,
}: {
  label: string;
  hint?: string;
  daBrevetti: boolean;
  value: string;
  nome: string;
  onChange: (value: string, nome: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [cards, setCards] = useState<Brevetto[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useT();

  useEffect(() => {
    if (!daBrevetti) return;
    let live = true;
    listBrevetti()
      .then((items) => {
        if (live) setCards(items);
      })
      .catch(() => {
        if (live) setCards([]);
      });
    return () => {
      live = false;
    };
  }, [daBrevetti]);

  async function usaFile(file: File) {
    setBusy(true);
    setNote(null);
    try {
      const prepared = await prepareFile(file);
      if (!prepared.data.startsWith("data:image/")) throw new Error("Allega una foto, non un PDF.");
      onChange(prepared.data, "Foto caricata");
    } catch (reason) {
      setNote(messaggioErrore(reason, "Foto non caricata."));
    } finally {
      setBusy(false);
    }
  }

  async function usaBrevetto(card: Brevetto) {
    setBusy(true);
    setNote(null);
    try {
      if (!card.hasFile) throw new Error("Questo brevetto non ha una foto. Caricane una, oppure scegline un altro.");
      const stored = await getBrevettoFile({ data: { id: card.id } });
      const aperto = stored.data.startsWith("{") ? await decifraFile(stored.data) : stored.data;
      if (!aperto.startsWith("data:image/")) throw new Error("Quel documento non è una foto. Carica la foto del brevetto.");
      const blob = await (await fetch(aperto)).blob();
      const prepared = await prepareFile(new File([blob], stored.name || "brevetto.jpg", { type: blob.type || "image/jpeg" }));
      const titolo = [card.ente, card.titolo || card.livello, card.numero].filter(Boolean).join(" · ");
      onChange(prepared.data, titolo || "Brevetto salvato");
    } catch (reason) {
      setNote(messaggioErrore(reason, "Non riesco a prendere quel brevetto."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sm:col-span-2">
      <p className="text-sm text-ink">{label}</p>
      {hint ? <p className="mt-1 text-sm text-ink-soft">{hint}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60" onClick={() => fileRef.current?.click()}>
          {busy ? t("Preparo…") : t("Carica una foto")}
        </button>
        {value ? (
          <button type="button" className="min-h-11 rounded-full border border-rule px-4 text-sm" onClick={() => onChange("", "")}>
            {t("Togli foto")}
          </button>
        ) : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void usaFile(file);
        }}
      />
      {value ? (
        <figure className="mt-3">
          <img src={value} alt="" className="max-h-48 rounded-xl bg-white object-contain" />
          {nome ? <figcaption className="mt-1 text-xs text-ink-soft">{nome}</figcaption> : null}
        </figure>
      ) : null}
      {daBrevetti ? (
        <div className="mt-4">
          <p className="text-xs uppercase tracking-wide text-ink-soft">{t("Oppure dai brevetti già caricati")}</p>
          {cards === null ? <p className="mt-2 text-sm text-ink-soft">{t("Carico i brevetti…")}</p> : null}
          {cards && cards.length === 0 ? <p className="mt-2 text-sm text-ink-soft">{t("Non hai ancora brevetti salvati nell'area subacqueo.")}</p> : null}
          <ul className="mt-2 grid gap-2">
            {(cards ?? []).map((card) => (
              <li key={card.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void usaBrevetto(card)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-rule px-3 py-2 text-left text-sm disabled:opacity-60"
                >
                  <span>
                    <span className="block font-medium">{card.titolo || card.livello || t("Brevetto")}</span>
                    <span className="block text-xs text-ink-soft">{[card.ente, card.numero].filter(Boolean).join(" · ") || t("Senza numero")}</span>
                  </span>
                  <span className="shrink-0 text-xs text-ink-soft">{card.hasFile ? t("Usa questa foto") : t("Senza foto")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {note ? <p className="mt-2 text-sm text-warning">{note}</p> : null}
    </div>
  );
}

function DecompressiveLette({ dati }: { dati: Record<string, string> }) {
  const t = useT();
  if (dati.tipo_attivita !== "Tecnica" || dati.decompressiva !== "si") return null;
  const raw = Number(dati.numero_decompressive);
  if (!Number.isInteger(raw) || raw < 1) return null;
  const n = Math.min(8, raw);
  return (
    <>
      <div>
        <dt className="text-xs uppercase tracking-wide text-ink-soft">{t("Numero di decompressive")}</dt>
        <dd className="mt-1 text-sm">{n}</dd>
      </div>
      {Array.from({ length: n }, (_, index) => {
        const i = index + 1;
        const gas = dati[`decompressiva_gas_${i}`] ?? "";
        if (!gas) return null;
        const mix = dati[`decompressiva_miscela_${i}`] ?? "";
        return (
          <div key={i}>
            <dt className="text-xs uppercase tracking-wide text-ink-soft">{t("Gas della decompressiva {n}", { n: i })}</dt>
            <dd className="mt-1 text-sm">{gas === "Altra" && mix ? mix : t(gas)}</dd>
          </div>
        );
      })}
    </>
  );
}

const DIDATTICHE_SCHEDA = ["PADI", "SSI", "CMAS", "SNSI"];

function applicaBrevetto(card: Brevetto, current: Record<string, string>): Record<string, string> {
  const next = { ...current };
  const ente = card.ente.trim();
  const nota = DIDATTICHE_SCHEDA.find((nome) => nome.localeCompare(ente, "it", { sensitivity: "accent" }) === 0);
  if (nota) {
    next.didattica = nota;
    next.didattica_specifica = "";
  } else if (ente) {
    next.didattica = "Altro";
    next.didattica_specifica = ente;
  }
  const livello = card.livello.trim() || card.titolo.trim();
  if (livello) next.livello = livello;
  if (card.numero.trim()) next.numero_brevetto = card.numero.trim();
  next.brevetto_id = String(card.id);
  next.profondita_massima = card.profondita.trim();
  return next;
}

/** Scheda istruttore o guida: la didattica è testo libero e la data di rilascio si chiama «data_brevetto». */
function applicaBrevettoStaff(card: Brevetto, current: Record<string, string>): Record<string, string> {
  const next = { ...current };
  if (card.ente.trim()) next.didattica = card.ente.trim();
  const livello = card.livello.trim() || card.titolo.trim();
  if (livello) next.livello = livello;
  if (card.numero.trim()) next.numero_brevetto = card.numero.trim();
  if (card.rilascio.trim()) next.data_brevetto = card.rilascio.trim().slice(0, 10);
  return next;
}

/** Il certificato medico ancora valido che scade più tardi. */
function medicoValido(items: Documento[], oggi: string): Documento | null {
  const validi = items.filter((item) => item.kind === "medico" && /^\d{4}-\d{2}-\d{2}/.test(item.scadenza) && item.scadenza.slice(0, 10) >= oggi);
  validi.sort((a, b) => (a.scadenza < b.scadenza ? 1 : a.scadenza > b.scadenza ? -1 : b.id - a.id));
  return validi[0] ?? null;
}

/** Riempie solo i campi del medico ancora vuoti. */
function applicaMedico(doc: Documento, current: Record<string, string>): Record<string, string> {
  const next = { ...current };
  const metti = (chiave: string, valore: string) => {
    if (chiave in next && !(next[chiave] ?? "").trim() && valore.trim()) next[chiave] = valore.trim();
  };
  metti("medico", doc.soggetto);
  metti("rilascio_medico", doc.rilascio.slice(0, 10));
  metti("scadenza_medico", doc.scadenza.slice(0, 10));
  return next;
}

/** Dove va la polizza scelta: la RC o la polizza infortuni della scheda istruttore o guida. */
type CampiPolizza = { compagnia: string; numero: string; scadenza: string };
const CAMPI_RC: CampiPolizza = { compagnia: "compagnia_rc", numero: "numero_rc", scadenza: "scadenza_polizza" };
const CAMPI_INFORTUNI: CampiPolizza = { compagnia: "infortuni_compagnia", numero: "infortuni_numero", scadenza: "infortuni_scadenza" };

/** La polizza scelta dai Documenti riempie compagnia, numero e scadenza (il massimale nei Documenti non c'è: resta a mano). */
function applicaPolizza(doc: Documento, campi: CampiPolizza, current: Record<string, string>): Record<string, string> {
  const next = { ...current };
  if (doc.soggetto.trim()) next[campi.compagnia] = doc.soggetto.trim();
  if (doc.numero.trim()) next[campi.numero] = doc.numero.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(doc.scadenza)) next[campi.scadenza] = doc.scadenza.slice(0, 10);
  return next;
}

/** Le polizze ancora valide caricate in Documenti › Assicurazione, da scegliere; senza polizze non compare niente e si scrive a mano. */
function SceltaPolizze({
  data,
  campi,
  oggi,
  onPick,
}: {
  data: Record<string, string>;
  campi: CampiPolizza;
  oggi: string;
  onPick: (doc: Documento, campi: CampiPolizza) => void;
}) {
  const t = useT();
  const [docs, setDocs] = useState<Documento[] | null>(null);
  useEffect(() => {
    let live = true;
    listDocumenti()
      .then((items) => {
        if (live) setDocs(items.filter((item) => item.kind === "assicurazione" && (item.soggetto.trim() || item.numero.trim()) && !(/^\d{4}-\d{2}-\d{2}/.test(item.scadenza) && item.scadenza.slice(0, 10) < oggi)));
      })
      .catch(() => {
        if (live) setDocs([]);
      });
    return () => {
      live = false;
    };
  }, [oggi]);
  if (!docs || docs.length === 0) return null;
  return (
    <div className="mt-1 sm:col-span-2">
      <p className="text-xs uppercase tracking-wide text-ink-soft">{t("Polizze già caricate")}</p>
      <ul className="mt-2 grid gap-2">
        {docs.map((doc) => {
          const titolo = doc.titolo.trim() || doc.soggetto.trim() || t("Polizza");
          const dettaglio = [doc.soggetto, doc.numero, doc.scadenza ? `${t("scade il")} ${doc.scadenza.slice(0, 10).split("-").reverse().join("/")}` : ""].filter(Boolean).join(" · ");
          const scelto = doc.numero.trim() !== "" && doc.numero.trim() === (data[campi.numero] ?? "").trim();
          return (
            <li key={doc.id}>
              <button
                type="button"
                onClick={() => onPick(doc, campi)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm ${scelto ? "border-lagoon bg-lagoon/15" : "border-rule"}`}
              >
                <span>
                  <span className="block font-medium">{titolo}</span>
                  {dettaglio ? <span className="block text-xs text-ink-soft">{dettaglio}</span> : null}
                </span>
                <span className="shrink-0 text-xs text-ink-soft">{scelto ? t("Selezionato") : t("Usa questo")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SceltaBrevetti({
  data,
  onPick,
}: {
  data: Record<string, string>;
  onPick: (card: Brevetto) => void;
}) {
  const t = useT();
  const [cards, setCards] = useState<Brevetto[] | null>(null);
  useEffect(() => {
    let live = true;
    listBrevetti()
      .then((items) => {
        if (live) setCards(items);
      })
      .catch(() => {
        if (live) setCards([]);
      });
    return () => {
      live = false;
    };
  }, []);
  if (!cards || cards.length === 0) return null;
  return (
    <div className="sm:col-span-2">
      <p className="text-xs uppercase tracking-wide text-ink-soft">{t("Brevetti già caricati")}</p>
      <ul className="mt-2 grid gap-2">
        {cards.map((card) => {
          const titolo = card.titolo.trim() || card.livello.trim() || t("Brevetto");
          const dettaglio = [card.ente, card.livello, card.numero].filter(Boolean).join(" · ");
          const scelto = card.numero.trim() !== "" && card.numero.trim() === (data.numero_brevetto ?? "").trim();
          return (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => onPick(card)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm ${scelto ? "border-lagoon bg-lagoon/15" : "border-rule"}`}
              >
                <span>
                  <span className="block font-medium">{titolo}</span>
                  {dettaglio ? <span className="block text-xs text-ink-soft">{dettaglio}</span> : null}
                </span>
                <span className="shrink-0 text-xs text-ink-soft">{scelto ? t("Selezionato") : t("Usa questo")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BloccoDecompressive({
  data,
  onChange,
}: {
  data: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const t = useT();
  const raw = Number(data.numero_decompressive);
  const n = Number.isInteger(raw) && raw > 0 ? Math.min(8, raw) : 1;
  return (
    <div className="sm:col-span-2 mt-2 border-t border-rule pt-4">
      <h2 className="text-xl text-ink">{t("Decompressive")}</h2>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-ink">{t("Numero di decompressive")}</span>
        <input
          inputMode="numeric"
          value={data.numero_decompressive ?? ""}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            if (!digits) {
              onChange("numero_decompressive", "");
              return;
            }
            onChange("numero_decompressive", String(Math.min(8, Math.max(1, Number(digits)))));
          }}
          className={inputClass}
        />
      </label>
      <button
        type="button"
        className="mt-3 min-h-11 rounded-full border border-rule px-4 text-sm"
        onClick={() => onChange("numero_decompressive", String(Math.min(8, n + 1)))}
      >
        {t("Aggiungi decompressiva")}
      </button>
      <div className="mt-3 grid gap-4">
        {Array.from({ length: n }, (_, index) => {
          const i = index + 1;
          const gas = data[`decompressiva_gas_${i}`] ?? "";
          return (
            <div key={i} className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block text-ink">{t("Gas della decompressiva {n}", { n: i })}</span>
                <select value={gas} onChange={(event) => onChange(`decompressiva_gas_${i}`, event.target.value)} className={inputClass}>
                  <option value="">{t("Seleziona")}</option>
                  <option value="EAN50">{t("EAN50")}</option>
                  <option value="Ossigeno">{t("Ossigeno")}</option>
                  <option value="Altra">{t("Altra")}</option>
                </select>
              </label>
              {gas === "Altra" ? (
                <label className="block text-sm">
                  <span className="mb-1 block text-ink">{t("Miscela della decompressiva {n}", { n: i })}</span>
                  <input value={data[`decompressiva_miscela_${i}`] ?? ""} onChange={(event) => onChange(`decompressiva_miscela_${i}`, event.target.value)} className={inputClass} />
                </label>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function sezioniDi(fields: Field[], data: Record<string, string>, esenti?: Set<string>): { title: string; hint?: string; fields: Field[] }[] {
  const steps: { title: string; hint?: string; fields: Field[] }[] = [];
  let current: { title: string; hint?: string; fields: Field[] } | null = null;
  let aperta = true;
  for (const field of fields) {
    if (field.type === "section") {
      aperta = condizioneVera(field.showWhen, data);
      if (!aperta) continue;
      if (field.inline && current) {
        current.fields.push(field);
        continue;
      }
      current = { title: field.title, hint: field.hint, fields: [] };
      steps.push(current);
      continue;
    }
    if (!aperta) continue;
    // spunte ritirate (testo vecchio) o arrivate dopo la firma: non si compilano più
    if (field.type === "check" && (field.ritirato || esenti?.has(field.key))) continue;
    if ("showWhen" in field && !condizioneVera(field.showWhen, data)) continue;
    if (!current) {
      current = { title: "Dati", fields: [] };
      steps.push(current);
    }
    current.fields.push(field);
  }
  return steps.filter((step) => step.fields.length > 0);
}

