// Trasloco dalla carta (26/12/2026): l'elenco dei soci del centro letto da Excel o CSV, e l'invito a iscriversi.
// I soci non li carica il centro dentro l'app: ognuno si registra da solo e manda la sua scheda socio.

import { piega } from "./foglio.ts";

export type Invitato = { nome: string; cognome: string; email: string; telefono: string };
export type ScartoSocio = { riga: number; motivo: string };

const INTESTAZIONI: [keyof Invitato | "completo", string[]][] = [
  ["completo", ["nome e cognome", "cognome e nome", "nominativo", "socio", "iscritto", "nome completo"]],
  ["cognome", ["cognome"]],
  ["nome", ["nome"]],
  ["email", ["email", "e mail", "mail", "posta elettronica", "indirizzo email"]],
  ["telefono", ["cellulare", "telefono", "cell", "tel", "numero di telefono", "whatsapp", "mobile"]],
];

export function colonneSoci(intestazione: string[]): Partial<Record<keyof Invitato | "completo", number>> {
  const out: Partial<Record<keyof Invitato | "completo", number>> = {};
  const usate = new Set<number>();
  const testi = intestazione.map(piega);
  for (const modo of ["esatto", "contiene"] as const) {
    for (const [campo, nomi] of INTESTAZIONI) {
      if (campo in out) continue;
      const i = testi.findIndex((t, k) => !usate.has(k) && nomi.some((n) => (modo === "esatto" ? t === n : t.includes(n))));
      if (i >= 0) {
        out[campo] = i;
        usate.add(i);
      }
    }
  }
  if (out.completo != null && out.nome != null && out.cognome != null) delete out.completo;
  return out;
}

function maiuscola(testo: string): string {
  const t = testo.trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, prima: string, lettera: string) => prima + lettera.toUpperCase());
}

export function emailValida(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Numero per WhatsApp: solo cifre col prefisso internazionale (i cellulari italiani senza prefisso prendono il 39). */
export function numeroWhatsapp(telefono: string): string {
  let cifre = telefono.replace(/[^\d+]/g, "");
  if (cifre.startsWith("+")) cifre = cifre.slice(1);
  else if (cifre.startsWith("00")) cifre = cifre.slice(2);
  else if (/^3\d{8,9}$/.test(cifre)) cifre = `39${cifre}`;
  cifre = cifre.replace(/\D/g, "");
  return cifre.length >= 10 && cifre.length <= 15 ? cifre : "";
}

export function linkSoci(clubId: number): string {
  const base = typeof location === "undefined" ? "https://tritoneapp.it" : location.origin;
  return `${base}/?soci=${clubId}`;
}


/** Dal foglio alle persone da invitare. Servono il nome e almeno un contatto (cellulare o mail). */
export function personeDaFoglio(righe: string[][]): { persone: Invitato[]; scarti: ScartoSocio[]; colonne: ReturnType<typeof colonneSoci> } {
  const [intestazione = [], ...corpo] = righe;
  const colonne = colonneSoci(intestazione);
  const persone: Invitato[] = [];
  const scarti: ScartoSocio[] = [];
  const viste = new Set<string>();
  corpo.forEach((riga, i) => {
    const numero = i + 2;
    const cella = (campo: keyof typeof colonne) => (colonne[campo] == null ? "" : String(riga[colonne[campo] as number] ?? "").trim());
    let nome = maiuscola(cella("nome")).slice(0, 60);
    let cognome = maiuscola(cella("cognome")).slice(0, 60);
    if (!nome && !cognome && cella("completo")) cognome = maiuscola(cella("completo")).slice(0, 120);
    const email = cella("email").toLowerCase().slice(0, 120);
    const telefono = cella("telefono").slice(0, 30);
    if (!nome && !cognome) {
      scarti.push({ riga: numero, motivo: "manca il nome" });
      return;
    }
    const mailOk = email && emailValida(email);
    const telOk = telefono && numeroWhatsapp(telefono);
    if (!mailOk && !telOk) {
      scarti.push({ riga: numero, motivo: email || telefono ? "cellulare o mail non validi" : "manca cellulare o mail" });
      return;
    }
    const chiave = `${cognome} ${nome} ${email}`.toLowerCase();
    if (viste.has(chiave)) {
      scarti.push({ riga: numero, motivo: "persona ripetuta nel foglio" });
      return;
    }
    viste.add(chiave);
    if (!nome && cognome && colonne.completo == null) [nome, cognome] = [cognome, ""];
    persone.push({ nome, cognome, email: mailOk ? email : "", telefono: telOk ? telefono : "" });
  });
  return { persone, scarti, colonne };
}

const CHIAVE = "tritone-invito-soci";

/** ?soci=ID dall'indirizzo (o quello tenuto da parte prima di accedere): il diving a cui mandare la scheda socio. */
export function prendiInvitoSoci(): number {
  if (typeof location === "undefined") return 0;
  try {
    const qui = Number(new URLSearchParams(location.search).get("soci"));
    if (Number.isInteger(qui) && qui > 0) {
      localStorage.setItem(CHIAVE, String(qui));
      return qui;
    }
    const salvato = Number(localStorage.getItem(CHIAVE));
    return Number.isInteger(salvato) && salvato > 0 ? salvato : 0;
  } catch {
    return 0;
  }
}

export function dimenticaInvitoSoci() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}
