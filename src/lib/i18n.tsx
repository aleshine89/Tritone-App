import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatDay, impostaLocaleFormato, numero } from "@/lib/format";

export type Lingua = "it" | "en";
/**
 * Le lingue in più (1/1/2027): tedesco, francese e spagnolo, per i subacquei stranieri. Sono tradotti i moduli e quello che
 * si incontra per arrivarci (ingresso, benvenuto, messaggi); tutto il resto dell'app resta in inglese. Per il server e per
 * il profilo chi le usa è in inglese: la lingua in più vive solo su questo telefono, e si accende sopra l'inglese.
 */
export type LinguaInPiu = "de" | "fr" | "es";
export type LinguaScelta = Lingua | LinguaInPiu;
export const LINGUE: { codice: LinguaScelta; nome: string }[] = [
  { codice: "it", nome: "Italiano" },
  { codice: "en", nome: "English" },
  { codice: "de", nome: "Deutsch" },
  { codice: "fr", nome: "Français" },
  { codice: "es", nome: "Español" },
];
const CHIAVE_IN_PIU = "tritone-lingua-in-piu";
/**
 * La lingua dei soli moduli (1/1/2027): si sceglie col mappamondo della pagina «Moduli» e vale nelle pagine dei moduli.
 * Il resto dell'app resta nella lingua che aveva. Vive su questo telefono; senza, i moduli seguono la lingua dell'app.
 */
const CHIAVE_MODULI = "tritone-lingua-moduli";

export function eLinguaInPiu(valore: unknown): valore is LinguaInPiu {
  return valore === "de" || valore === "fr" || valore === "es";
}
export function eLinguaScelta(valore: unknown): valore is LinguaScelta {
  return valore === "it" || valore === "en" || eLinguaInPiu(valore);
}
export type Traduci = (it: string, vars?: Record<string, string | number>) => string;

const SIGLE = new Set(["PADI", "SSI", "SNSI", "CMAS", "FIPSAS", "RAID", "NAUI", "SDI/TDI", "CEDIP", "GUE"]);

// Il dizionario inglese pesa più di 400 KB: si scarica solo a chi usa l'inglese, e una volta sola.
let EN: Record<string, string> = {};
let inglesePronto = false;
let ingleseInArrivo: Promise<void> | null = null;

export function caricaInglese(): Promise<void> {
  if (inglesePronto) return Promise.resolve();
  ingleseInArrivo ??= import("@/lib/i18n/en/tutto").then(
    (m) => {
      EN = m.EN_TUTTO;
      inglesePronto = true;
    },
    (errore) => {
      ingleseInArrivo = null;
      throw errore;
    },
  );
  return ingleseInArrivo;
}

// I dizionari delle lingue in più sono piccoli (solo moduli e dintorni) e si scaricano solo a chi le sceglie.
const IN_PIU: Partial<Record<LinguaInPiu, Record<string, string>>> = {};
const inPiuInArrivo: Partial<Record<LinguaInPiu, Promise<void>>> = {};

export function caricaInPiu(codice: LinguaInPiu): Promise<void> {
  if (IN_PIU[codice]) return Promise.resolve();
  const dizionario =
    codice === "de"
      ? import("@/lib/i18n/altre/de").then((m) => m.DE)
      : codice === "fr"
        ? import("@/lib/i18n/altre/fr").then((m) => m.FR)
        : import("@/lib/i18n/altre/es").then((m) => m.ES);
  inPiuInArrivo[codice] ??= dizionario.then(
    (voci) => {
      IN_PIU[codice] = voci;
    },
    (errore) => {
      delete inPiuInArrivo[codice];
      throw errore;
    },
  );
  return inPiuInArrivo[codice];
}

/** Quello che serve per leggere in una lingua: niente per l'italiano, l'inglese per tutte le altre, più il suo dizionario. */
function caricaPer(codice: LinguaScelta): Promise<void> {
  if (codice === "it") return Promise.resolve();
  return caricaInglese().then(() => (eLinguaInPiu(codice) ? caricaInPiu(codice) : undefined));
}

function prontaPer(codice: LinguaScelta): boolean {
  return codice === "it" || (inglesePronto && (!eLinguaInPiu(codice) || Boolean(IN_PIU[codice])));
}

// Chi ha già scelto l'inglese comincia a scaricarlo subito, mentre l'app si apre. Lo stesso per la lingua in più.
if (typeof window !== "undefined") {
  try {
    if (localStorage.getItem("tritone-lingua") === "en") {
      void caricaInglese().catch(() => undefined);
      const piu = localStorage.getItem(CHIAVE_IN_PIU);
      if (eLinguaInPiu(piu)) void caricaInPiu(piu).catch(() => undefined);
    }
    const moduli = localStorage.getItem(CHIAVE_MODULI);
    if (eLinguaScelta(moduli) && moduli !== "it") void caricaPer(moduli).catch(() => undefined);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

let linguaModulo: Lingua = "it";
/** La lingua dell'app con la lingua in più, se accesa: «de» vuol dire inglese con sopra il tedesco. */
let codiceApp: LinguaScelta = "it";
/** La lingua dei moduli, finché una pagina dei moduli è aperta: la seguono anche le frasi e le date che non passano dal contesto. */
let codiceZona: LinguaScelta | null = null;

/** La lingua dell'app (italiano o inglese), anche dentro le pagine dei moduli. */
export function linguaAttuale(): Lingua {
  return linguaModulo;
}

function aggiornaFormato() {
  const codice = codiceZona ?? codiceApp;
  impostaLocaleFormato(codice === "it" ? "it" : "en", eLinguaInPiu(codice) ? codice : null);
}

function impostaLinguaModulo(lingua: Lingua, inPiu: LinguaInPiu | null = null) {
  linguaModulo = lingua;
  codiceApp = lingua === "en" && inPiu && IN_PIU[inPiu] ? inPiu : lingua;
  aggiornaFormato();
}

function impostaZonaModuli(codice: LinguaScelta | null) {
  codiceZona = codice;
  aggiornaFormato();
}

function sostituisci(testo: string, vars: Record<string, string | number>): string {
  return testo.replace(/\{([a-zA-Z0-9_]+)\}/g, (all, key) => {
    const valore = vars[key];
    if (valore == null) return all;
    // I numeri con la virgola si scrivono come nella lingua dell'app; interi e testi restano come sono.
    return typeof valore === "number" && !Number.isInteger(valore) ? numero(valore) : String(valore);
  });
}

function isoDaItaliano(text: string): string | null {
  const match = /^(\d{1,2}) ([a-zà]+) (\d{4})$/i.exec(text.trim());
  if (!match) return null;
  const mese = MESI.indexOf(match[2].toLowerCase());
  if (mese < 0) return null;
  return `${match[3]}-${String(mese + 1).padStart(2, "0")}-${String(Number(match[1])).padStart(2, "0")}`;
}

function dataInglese(text: string): string {
  const iso = isoDaItaliano(text);
  return iso ? formatDay(iso) : text;
}

function traduciFrammenti(lingua: LinguaScelta, testo: string): string {
  return testo
    .split(", ")
    .map((piece) => traduci(lingua, piece.trim()))
    .join(", ");
}

function daModello(lingua: LinguaScelta, it: string): string | null {
  const prova = /^Prova Pro fino al (.+)$/.exec(it);
  if (prova) return traduci(lingua, "Prova Pro fino al {data}", { data: dataInglese(prova[1]) });
  const incluso = /^Pro incluso fino al (.+)$/.exec(it);
  if (incluso) return traduci(lingua, "Pro incluso fino al {data}", { data: dataInglese(incluso[1]) });
  const manca = /^A (.+) manca (.+)\.$/.exec(it);
  if (manca) return traduci(lingua, "A {chi} manca {cosa}.", { chi: manca[1], cosa: traduciFrammenti(lingua, manca[2]) });
  const uscire = /^(.+) non può uscire\. (.+)\.$/.exec(it);
  if (uscire) return traduci(lingua, "{chi} non può uscire. {motivo}.", { chi: uscire[1], motivo: traduci(lingua, uscire[2]) });
  const campi = /^Compila i campi obbligatori: (.+)$/.exec(it);
  if (campi) return traduci(lingua, "Compila i campi obbligatori: {campi}", { campi: traduciFrammenti(lingua, campi[1]) });
  const data = /^Controlla la data: (.+)\.$/.exec(it);
  if (data) return traduci(lingua, "Controlla la data: {etichetta}.", { etichetta: traduci(lingua, data[1]) });
  const gas = /^Il gas (\d+) supera il 100%\.$/.exec(it);
  if (gas) return traduci(lingua, "Il gas {n} supera il 100%.", { n: gas[1] });
  const specieFoto = /^Questa specie ha già (\d+) foto: scegli quale sostituire\.$/.exec(it);
  if (specieFoto) return traduci(lingua, "Questa specie ha già {n} foto: scegli quale sostituire.", { n: specieFoto[1] });
  const riconoscimenti = /^Hai usato i (\d+) riconoscimenti di oggi: domani ripartono\. Intanto puoi cercare la specie per nome\.$/.exec(it);
  if (riconoscimenti) return traduci(lingua, "Hai usato i {n} riconoscimenti di oggi: domani ripartono. Intanto puoi cercare la specie per nome.", { n: riconoscimenti[1] });
  const fermo = /^Caricamento fermo su ([^.]+)\. ([\s\S]*)$/.exec(it);
  if (fermo) return traduci(lingua, "Caricamento fermo su {tabella}. {motivo}", { tabella: fermo[1], motivo: traduci(lingua, fermo[2]) });
  const numero = /^(.+): indica un numero tra (.+) e (.+)\.$/.exec(it);
  if (numero) return traduci(lingua, "{etichetta}: indica un numero tra {min} e {max}.", { etichetta: traduci(lingua, numero[1]), min: numero[2], max: numero[3] });
  const nessuno = /^A (.+) non hai assegnato nessuno\. Toglila, oppure aggiungi i subacquei\.$/.exec(it);
  if (nessuno) return traduci(lingua, "A {guida} non hai assegnato nessuno. Toglila, oppure aggiungi i subacquei.", { guida: nessuno[1] });
  const oltre = /^Oltre 6 subacquei per (.+)\. Scrivi perché, almeno una frase\.$/.exec(it);
  if (oltre) return traduci(lingua, "Oltre 6 subacquei per {guida}. Scrivi perché, almeno una frase.", { guida: oltre[1] });
  const iscrizione = /^(.+) · (Subacqueo|Staff|Titolare)$/.exec(it);
  if (iscrizione) return `${iscrizione[1]} · ${traduci(lingua, iscrizione[2])}`;
  const socioIn = /^(.+) ha inviato la Scheda socio\. Accettala per assegnare il numero\.$/.exec(it);
  if (socioIn) return traduci(lingua, "{chi} ha inviato la Scheda socio. Accettala per assegnare il numero.", { chi: socioIn[1] });
  const socioOkAnno = /^(.+) ti ha accettato come socio per il (\d{4})\. Numero scheda: (\d+)\.$/.exec(it);
  if (socioOkAnno) return traduci(lingua, "{club} ti ha accettato come socio per il {anno}. Numero scheda: {n}.", { club: socioOkAnno[1], anno: socioOkAnno[2], n: socioOkAnno[3] });
  const socioOk = /^(.+) ti ha accettato come socio\. Numero scheda: (\d+)\.$/.exec(it);
  if (socioOk) return traduci(lingua, "{club} ti ha accettato come socio. Numero scheda: {n}.", { club: socioOk[1], n: socioOk[2] });
  const socioNo = /^(.+) non ha accettato la Scheda socio\.$/.exec(it);
  if (socioNo) return traduci(lingua, "{club} non ha accettato la Scheda socio.", { club: socioNo[1] });
  const tessera = /^(.+) · anno (\d{4})\. La tessera scade il 31\/12\/\d{4}\. Puoi rinnovare con una nuova Scheda socio\.$/.exec(it);
  if (tessera) return traduci(lingua, "{club} · anno {anno}. La tessera scade il 31/12/{anno}. Puoi rinnovare con una nuova Scheda socio.", { club: tessera[1], anno: tessera[2] });
  const pubblicata = /^(.+) ha pubblicato «([^»]*)»\.\n([\s\S]*)$/.exec(it);
  if (pubblicata) return traduci(lingua, "{club} ha pubblicato «{titolo}».\n{testo}", { club: pubblicata[1], titolo: pubblicata[2], testo: pubblicata[3] });
  return null;
}

/** `lingua`: «it», «en», oppure una lingua in più («de», «fr», «es»): il suo dizionario si guarda prima dell'inglese. */
export function traduci(lingua: LinguaScelta, it: string, vars?: Record<string, string | number>): string {
  if (!it) return it;
  if (lingua === "it") return vars ? sostituisci(it, vars) : it;
  const sopra = eLinguaInPiu(lingua) ? IN_PIU[lingua] : undefined;
  if (vars) return sostituisci(sopra?.[it] ?? EN[it] ?? it, vars);
  if (sopra?.[it]) return sopra[it];
  if (EN[it]) return EN[it];
  return daModello(lingua, it) ?? it;
}

/** La lingua in cui si legge adesso: quella dell'app, oppure quella dei moduli finché una pagina dei moduli è aperta. */
export function linguaDiAdesso(): LinguaScelta {
  return codiceZona ?? codiceApp;
}

/** Fuori dai componenti: la lingua dell'app, oppure quella dei moduli finché una pagina dei moduli è aperta. */
export function tOra(it: string, vars?: Record<string, string | number>): string {
  return traduci(codiceZona ?? codiceApp, it, vars);
}

export function tScelta(label: string, t: Traduci = tOra): string {
  if (SIGLE.has(label)) return label;
  return t(label);
}

export function messaggioErrore(reason: unknown, fallback: string): string {
  const raw = reason instanceof Error && reason.message ? reason.message : typeof reason === "string" && reason ? reason : fallback;
  return tOra(erroreChiaro(raw, fallback));
}

/**
 * Gli errori tecnici del browser o del server (spesso in inglese) diventano frasi chiare (25/12/2026).
 * I messaggi scritti da noi passano così come sono.
 */
export function erroreChiaro(raw: string, fallback: string): string {
  const testo = raw.trim();
  if (/failed to fetch|load failed|networkerror|network request failed|fetch failed|network error|err_internet|err_network|timed? ?out|the internet connection appears to be offline|offline/i.test(testo)) {
    return "Niente rete o rete lenta: riprova quando c'è segnale. Quello che hai scritto resta qui.";
  }
  if (/^unauthori[sz]ed$|^unauthenticated$|\b401\b|not authenticated|session (expired|not found)/i.test(testo)) {
    return "La sessione è scaduta: esci e rientra. Quello che hai scritto non si perde.";
  }
  if (/internal server error|bad gateway|service unavailable|gateway time|\b50[0-4]\b|unexpected token|is not valid json|json\.parse|function_invocation|econnreset/i.test(testo)) {
    return "Qualcosa non va da parte nostra. Riprova tra poco.";
  }
  if (/\b(cannot|can't|undefined|null|is not|unexpected|denied|forbidden|invalid|error|failed|exception)\b/i.test(testo) && !/[àèéìòù]/.test(testo)) {
    return fallback;
  }
  return testo;
}

type LinguaInUso = {
  lingua: Lingua;
  setLingua: (next: Lingua) => void;
  /** la lingua in più accesa (sopra l'inglese), oppure null */
  inPiu: LinguaInPiu | null;
  setInPiu: (next: LinguaInPiu | null) => void;
  /** la lingua dell'app con la lingua in più: dentro le pagine dei moduli `lingua` e `inPiu` sono quelle dei moduli, questa no */
  app: LinguaScelta;
  /** la lingua scelta solo per i moduli e già accesa, oppure null: i moduli seguono la lingua dell'app */
  moduli: LinguaScelta | null;
  /** quella scelta, anche se il suo dizionario non è ancora arrivato */
  moduliVoluta: LinguaScelta | null;
  setModuli: (next: LinguaScelta | null) => void;
  /** dentro una pagina dei moduli che si legge in un'altra lingua: quale */
  zona: LinguaScelta | null;
};

const LinguaContext = createContext<LinguaInUso>({
  lingua: "it",
  setLingua: () => undefined,
  inPiu: null,
  setInPiu: () => undefined,
  app: "it",
  moduli: null,
  moduliVoluta: null,
  setModuli: () => undefined,
  zona: null,
});

export function LinguaProvider({ children }: { children: ReactNode }) {
  const [lingua, setLinguaState] = useState<Lingua>("it");
  const voluta = useRef<Lingua>("it");
  const [inPiuPronta, setInPiuPronta] = useState<LinguaInPiu | null>(null);
  const inPiuVoluta = useRef<LinguaInPiu | null>(null);
  const [moduliPronta, setModuliPronta] = useState<LinguaScelta | null>(null);
  const [moduliScelta, setModuliScelta] = useState<LinguaScelta | null>(null);
  const moduliVoluta = useRef<LinguaScelta | null>(null);

  // La lingua in più si accende quando il suo dizionario è arrivato: fino a quel momento si legge l'inglese.
  const applicaInPiu = useCallback((next: LinguaInPiu | null) => {
    inPiuVoluta.current = next;
    if (!next || IN_PIU[next]) {
      setInPiuPronta(next);
      return;
    }
    const accendi = () => {
      if (inPiuVoluta.current === next) setInPiuPronta(next);
    };
    caricaInPiu(next).then(accendi, () => {
      window.addEventListener("online", () => void caricaInPiu(next).then(accendi, () => undefined), { once: true });
    });
  }, []);

  const setInPiu = useCallback(
    (next: LinguaInPiu | null) => {
      const clean = eLinguaInPiu(next) ? next : null;
      try {
        if (clean) localStorage.setItem(CHIAVE_IN_PIU, clean);
        else localStorage.removeItem(CHIAVE_IN_PIU);
      } catch {
        /* il telefono può bloccare la memoria locale */
      }
      applicaInPiu(clean);
    },
    [applicaInPiu],
  );

  // L'inglese si accende quando il suo dizionario è arrivato: fino a quel momento l'app resta in italiano.
  const applica = useCallback((clean: Lingua) => {
    voluta.current = clean;
    if (clean === "it" || inglesePronto) {
      setLinguaState(clean);
      return;
    }
    const accendi = () => {
      if (voluta.current === "en") setLinguaState("en");
    };
    caricaInglese().then(accendi, () => {
      // Senza rete il dizionario non arriva: si riprova da soli appena la rete torna.
      window.addEventListener("online", () => void caricaInglese().then(accendi, () => undefined), { once: true });
    });
  }, []);

  const setLingua = useCallback(
    (next: Lingua) => {
      const clean: Lingua = next === "en" ? "en" : "it";
      try {
        localStorage.setItem("tritone-lingua", clean);
      } catch {
        /* il telefono può bloccare la memoria locale */
      }
      applica(clean);
    },
    [applica],
  );

  // La lingua dei moduli si accende quando quello che le serve è arrivato: fino a quel momento i moduli restano com'erano.
  const applicaModuli = useCallback((next: LinguaScelta | null) => {
    moduliVoluta.current = next;
    setModuliScelta(next);
    if (!next || prontaPer(next)) {
      setModuliPronta(next);
      return;
    }
    const accendi = () => {
      if (moduliVoluta.current === next) setModuliPronta(next);
    };
    caricaPer(next).then(accendi, () => {
      window.addEventListener("online", () => void caricaPer(next).then(accendi, () => undefined), { once: true });
    });
  }, []);

  const setModuli = useCallback(
    (next: LinguaScelta | null) => {
      const clean = eLinguaScelta(next) ? next : null;
      try {
        if (clean) localStorage.setItem(CHIAVE_MODULI, clean);
        else localStorage.removeItem(CHIAVE_MODULI);
      } catch {
        /* il telefono può bloccare la memoria locale */
      }
      applicaModuli(clean);
    },
    [applicaModuli],
  );

  // La lingua in più vale solo sopra l'inglese: chi torna all'italiano la spegne senza perderla.
  const inPiu = lingua === "en" ? inPiuPronta : null;
  impostaLinguaModulo(lingua, inPiu);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("tritone-lingua");
      if (saved === "en" || saved === "it") applica(saved);
      const piu = localStorage.getItem(CHIAVE_IN_PIU);
      if (eLinguaInPiu(piu)) applicaInPiu(piu);
      const moduli = localStorage.getItem(CHIAVE_MODULI);
      if (eLinguaScelta(moduli)) applicaModuli(moduli);
    } catch {
      /* ignora */
    }
  }, [applica, applicaInPiu, applicaModuli]);

  useEffect(() => {
    document.documentElement.lang = inPiu ?? (lingua === "en" ? "en" : "it");
  }, [lingua, inPiu]);

  const valore = useMemo<LinguaInUso>(
    () => ({ lingua, setLingua, inPiu, setInPiu, app: inPiu ?? lingua, moduli: moduliPronta, moduliVoluta: moduliScelta, setModuli, zona: null }),
    [lingua, setLingua, inPiu, setInPiu, moduliPronta, moduliScelta, setModuli],
  );
  return <LinguaContext.Provider value={valore}>{children}</LinguaContext.Provider>;
}

/** La lingua in cui si leggono i moduli qui: quella scelta col mappamondo dei Moduli, se è diversa da quella dell'app. */
export function useZonaModuli(attiva = true): LinguaScelta | null {
  const { app, moduli } = useContext(LinguaContext);
  return attiva && moduli && moduli !== app ? moduli : null;
}

/**
 * Le pagine dei moduli: qui dentro si legge nella lingua scelta col mappamondo dei Moduli, fuori in quella dell'app.
 * `attiva`: falso per il diving, che i moduli li legge sempre nella lingua dell'app.
 */
export function LinguaDeiModuli({ attiva = true, children }: { attiva?: boolean; children: ReactNode }) {
  const fuori = useContext(LinguaContext);
  const zona = useZonaModuli(attiva);
  // Anche le frasi e le date che non passano dal contesto (errori, date) seguono i moduli finché la pagina è aperta.
  // Qui per il primo disegno; nell'effetto perché, cambiando pagina, quella vecchia si chiude dopo che la nuova è nata.
  impostaZonaModuli(zona);
  useLayoutEffect(() => {
    impostaZonaModuli(zona);
    return () => impostaZonaModuli(null);
  }, [zona]);
  const dentro = useMemo<LinguaInUso>(
    () => (zona ? { ...fuori, lingua: zona === "it" ? "it" : "en", inPiu: eLinguaInPiu(zona) ? zona : null, zona } : fuori),
    [fuori, zona],
  );
  return <LinguaContext.Provider value={dentro}>{children}</LinguaContext.Provider>;
}

export function useLingua(): LinguaInUso {
  return useContext(LinguaContext);
}

export function useT(): Traduci {
  const { lingua, inPiu } = useContext(LinguaContext);
  const codice: LinguaScelta = inPiu ?? lingua;
  return useCallback((it: string, vars?: Record<string, string | number>) => traduci(codice, it, vars), [codice]);
}
