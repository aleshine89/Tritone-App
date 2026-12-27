// La versione con cui gira questa pagina (27/12/2026): il nome del file da cui l'app parte, scritto nella pagina
// stessa. È lo stesso nome che legge public/sw.js (leggiImpronta) per dividere le copie tenute sul telefono.

/** Dal percorso del file di partenza al nome della versione: "/assets/index-fXqWa5M0.js" → "index-fXqWa5M0". */
export function improntaDa(src: string | null | undefined): string {
  return /^\/assets\/([A-Za-z0-9_-]{1,80})\.js$/.exec(src ?? "")?.[1] ?? "";
}

/** La versione di questa pagina, o "" se non si capisce (in prova sul computer i file hanno altri nomi). */
export function improntaPagina(): string {
  if (typeof document === "undefined") return "";
  for (const script of Array.from(document.querySelectorAll('script[type="module"][src]'))) {
    const impronta = improntaDa(script.getAttribute("src"));
    if (impronta) return impronta;
  }
  return "";
}

/**
 * L'avviso che parte quando si è dentro l'app con il proprio profilo (app-frame.tsx). Solo da quel momento
 * si prepara la copia per aprirla senza rete: chi guarda una pagina pubblica o si ferma all'accesso non scarica niente in più.
 */
export const EVENTO_DENTRO = "tritone-dentro";

/** Dove la pagina segna (sul telefono) per quale versione ha già preparato le pagine principali. */
export const CHIAVE_PAGINE_PRONTE = "tritone-pagine-pronte";

/** Il nome della copia che sw.js tiene per una versione (uguale a nomeCache di public/sw.js). */
export const nomeCopia = (impronta: string) => `tritone-v-${impronta}`;

/** Le pagine che devono aprirsi anche senza rete: quelle della barra in basso e dell'intestazione. */
export const PAGINE_SENZA_RETE = ["/logbook", "/moduli", "/uscite", "/profilo", "/notifiche", "/personale"] as const;

/**
 * Senza rete, una pagina di cui il telefono non ha la copia si apre dalla home con «#senza-rete=<pagina chiesta>»
 * (lo scrive public/sw.js). Qui si legge la pagina chiesta: torna null se il segno non c'è o non è un indirizzo
 * di questa app, e dice se è una di quelle che si aprono anche senza rete.
 */
export function chiestaSenzaRete(hash: string, origine: string): { dove: string; pronta: boolean } | null {
  if (!hash.startsWith("#senza-rete=")) return null;
  let dove = "";
  try {
    dove = decodeURIComponent(hash.slice("#senza-rete=".length));
  } catch {
    return null;
  }
  if (!dove.startsWith("/") || dove.startsWith("//") || dove.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(dove, origine);
  } catch {
    return null;
  }
  if (url.origin !== origine || url.pathname === "/") return null;
  const pronta = (PAGINE_SENZA_RETE as readonly string[]).includes(url.pathname);
  return { dove: url.pathname + url.search, pronta };
}
