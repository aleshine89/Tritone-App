export type LocaleFormato = "it-IT" | "en-GB" | "de-DE" | "fr-FR" | "es-ES";

const LOCALE_IN_PIU = { de: "de-DE", fr: "fr-FR", es: "es-ES" } as const;

let localeData: LocaleFormato = "it-IT";

/** `inPiu`: la lingua in più accesa sopra l'inglese (tedesco, francese o spagnolo): date e numeri si scrivono come in quella lingua. */
export function impostaLocaleFormato(lingua: "it" | "en", inPiu?: "de" | "fr" | "es" | null) {
  localeData = lingua === "en" ? (inPiu ? LOCALE_IN_PIU[inPiu] : "en-GB") : "it-IT";
}

export function localeFormato(): LocaleFormato {
  return localeData;
}

/** Un numero già scritto col punto («12.5») come si scrive nella lingua dell'app: «12,5» in italiano, «12.5» in inglese. */
export function virgola(testo: string): string {
  return localeData === "en-GB" ? testo : testo.replace(".", ",");
}

/**
 * Un numero come si scrive nella lingua dell'app: «12,5» in italiano, «12.5» in inglese.
 * Con `decimali` le cifre dopo la virgola sono fisse («1,40»). Niente separatore delle migliaia.
 */
export function numero(valore: number, decimali?: number): string {
  return virgola(decimali == null ? String(valore) : valore.toFixed(decimali));
}

/** Il giorno scritto per esteso: «31 marzo 2027» in italiano, «31 March 2027» in inglese. */
export function giornoPerEsteso(iso: string): string {
  return new Intl.DateTimeFormat(localeFormato(), { dateStyle: "long" }).format(new Date(`${iso}T12:00:00`));
}

export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const day = iso.slice(0, 10);
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(localeData, { dateStyle: "medium" }).format(date);
}

/** «sabato 2 gennaio»: il giorno per esteso, senza l'anno. Per le frasi come «inviati per sabato 2 gennaio». */
export function formatGiornoLungo(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(localeData, { weekday: "long", day: "numeric", month: "long" }).format(date);
}

/** «2 gennaio»: giorno e mese, per i periodi («dal 2 al 4 gennaio»). */
export function formatGiornoMese(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(localeData, { day: "numeric", month: "long" }).format(date);
}

/**
 * Data e ora sempre nell'ora italiana, anche su un telefono con un altro fuso (18/12/2026).
 * Con il fuso (…Z o +01:00) si converte all'ora di Roma, ora legale compresa;
 * senza fuso è già l'ora italiana scritta dal server, e si mostra così com'è.
 */
export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "—";
  if (iso.length <= 10) return formatDay(iso);
  const conFuso = /(?:Z|[+-]\d{2}:?\d{2})$/.test(iso);
  if (conFuso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return formatDay(iso);
    return new Intl.DateTimeFormat(localeData, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome" }).format(date);
  }
  const parti = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(iso);
  if (!parti) return formatDay(iso);
  const [, anno, mese, giorno, ore, minuti, secondi] = parti;
  const date = new Date(Date.UTC(Number(anno), Number(mese) - 1, Number(giorno), Number(ore), Number(minuti), Number(secondi ?? 0)));
  return new Intl.DateTimeFormat(localeData, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date);
}

export function scadenzaStato(
  iso: string | null | undefined,
  oggi: string,
): "scaduta" | "in-scadenza" | "ok" | "mancante" {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "mancante";
  if (iso < oggi) return "scaduta";
  const start = new Date(`${oggi}T12:00:00`).getTime();
  const end = new Date(`${iso}T12:00:00`).getTime();
  const days = Math.round((end - start) / 86400000);
  if (days <= 30) return "in-scadenza";
  return "ok";
}

export function mesiCompiuti(data: string, oggi: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{4}-\d{2}-\d{2}$/.test(oggi)) return false;
  const start = new Date(`${data}T12:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() + 6);
  return new Date(`${oggi}T12:00:00Z`) >= start;
}

export function sortLabel(sort: string): string {
  if (sort === "alpha") return "ordine alfabetico";
  if (sort === "dive") return "data di immersione o di riferimento";
  return "data di registrazione";
}

export function oggiRoma(adesso = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(adesso);
}

export function problemiDocumenti(
  documenti: {
    medico: (string | null)[];
    assicurazione: (string | null)[];
    brevetto: (string | null)[];
  },
  oggi: string,
): string[] {
  const problemi: string[] = [];
  const medico = statoElenco(documenti.medico, oggi);
  const polizza = statoElenco(documenti.assicurazione, oggi);
  if (medico === "assente") problemi.push("Certificato medico mancante");
  if (medico === "scaduto") problemi.push("Certificato medico scaduto");
  if (polizza === "assente") problemi.push("Assicurazione mancante");
  if (polizza === "scaduto") problemi.push("Assicurazione scaduta");
  const brevetto = statoElenco(documenti.brevetto, oggi);
  if (brevetto === "assente") problemi.push("Brevetto mancante");
  if (brevetto === "scaduto") problemi.push("Brevetto scaduto");
  return problemi;
}

function statoElenco(rows: (string | null)[], oggi: string): "ok" | "assente" | "scaduto" {
  if (!rows.length) return "assente";
  const scaduto = rows.some((row) => {
    const day = (row ?? "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) && day < oggi;
  });
  return scaduto ? "scaduto" : "ok";
}
