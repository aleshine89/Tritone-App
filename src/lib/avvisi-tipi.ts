// Tipi di avviso (sua scelta del 15/12/2026): icona in app e scelta di cosa arriva sul telefono.
// Si ricavano dal titolo e, se c'è, dal link: così valgono anche per gli avvisi già salvati.

export type TipoAvviso = "moduli" | "immersioni" | "viaggi" | "comunicazioni" | "scadenze" | "gestione" | "altro";

export const TIPI_AVVISO: { id: Exclude<TipoAvviso, "altro">; icona: string; nome: string; spiega: string }[] = [
  { id: "moduli", icona: "📋", nome: "Moduli", spiega: "Schede nuove, lette o rifiutate" },
  { id: "immersioni", icona: "🤿", nome: "Immersioni", spiega: "Immersioni condivise e convalide" },
  { id: "viaggi", icona: "✈️", nome: "Viaggi", spiega: "Moduli da inviare per un viaggio" },
  { id: "comunicazioni", icona: "📣", nome: "Comunicazioni e attività", spiega: "Messaggi del diving, attività e iscrizioni" },
  { id: "scadenze", icona: "⏰", nome: "Scadenze", spiega: "Certificato, assicurazione, tessera socio" },
  { id: "gestione", icona: "🏢", nome: "Gestione", spiega: "Diving, staff, richieste e segnalazioni" },
];

const GESTIONE = new Set([
  "Nuova richiesta di affiliazione",
  "Nuova iscrizione",
  "Titolare ha abbandonato",
  "Richiesta mezzo nautico",
  "Punto da controllare",
  "Foto candidata per il catalogo",
  "Nuovo staff",
  "Codice pronto",
  "Diving aperto",
  "Richiesta in attesa",
  "Richiesta di chiusura",
  "Bonifico da controllare",
  "Pagamento con carta riuscito",
  "Errore in Tritone",
  "Resoconto della settimana",
]);

export function tipoAvviso(title: string, link = ""): TipoAvviso {
  if (link.includes("viaggio=") || link.startsWith("/viaggi")) return "viaggi";
  if (link.startsWith("/attivita-soci")) return "comunicazioni";
  if (link.startsWith("/logbook")) return "immersioni";
  if (link === "/personale") return "scadenze";
  if (title === "Scadenza" || /in scadenza/i.test(title)) return "scadenze";
  if (/viaggio/i.test(title)) return "viaggi";
  if (/immersion|convalida/i.test(title)) return "immersioni";
  if (title === "Comunicazione ai soci" || title === "Iscrizione attività" || title === "Partecipazione annullata") return "comunicazioni";
  if (GESTIONE.has(title)) return "gestione";
  if (/scheda|modul/i.test(title)) return "moduli";
  return "altro";
}

export function iconaAvviso(tipo: TipoAvviso): string {
  return TIPI_AVVISO.find((t) => t.id === tipo)?.icona ?? "🔔";
}

/** Ora di Roma (0-23) e controllo delle ore di silenzio, anche a cavallo della mezzanotte. */
export function oraRoma(adesso = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" }).format(adesso));
}

export function inSilenzio(ora: number, da: number, a: number): boolean {
  if (da === a) return false;
  return da < a ? ora >= da && ora < a : ora >= da || ora < a;
}
