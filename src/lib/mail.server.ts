import { env } from "@/lib/env.server";
import { vesteMail } from "@/lib/mail-veste";
import { piedeMail } from "@/lib/venditore";

const MITTENTE = "noreply@tritoneapp.it";

function pulisci(value: string | undefined): string | undefined {
  const text = value?.trim().replace(/^["']|["']$/g, "");
  return text || undefined;
}

function chiaveApi(): string | undefined {
  return (pulisci(env("BREVO_API_KEY")) ?? pulisci(env("BREVO_SMTP_KEY")) ?? pulisci(env("SMTP_PASS")))?.replace(/\s+/g, "");
}

// L'ultimo errore di invio si tiene per indirizzo: prima era uno solo per tutta la funzione, e due richieste arrivate
// insieme potevano scambiarselo (uno vedeva l'errore della mail di un altro, o non vedeva il suo).
const erroriPosta = new Map<string, string>();
const chiavePosta = (email: string) => email.trim().toLowerCase();

export function azzeraErrorePosta(email: string) {
  erroriPosta.delete(chiavePosta(email));
}

export function prendiErrorePosta(email: string): string | null {
  const chiave = chiavePosta(email);
  const value = erroriPosta.get(chiave) ?? null;
  erroriPosta.delete(chiave);
  return value;
}

type Mail = { to: string; subject: string; text: string; html?: string };

/**
 * `rimandabile`: la mail può aspettare (promemoria delle scadenze, errori e resoconto al gestore).
 * Quando della giornata restano solo i posti di riserva non parte, e `inviaMail` lancia `MailRimandata`.
 * Senza, la mail parte sempre: codici di accesso, nuova password, ordini, recessi, avvisi del piano.
 */
type ComeMandare = { rimandabile?: boolean };

/** La mail poteva aspettare e oggi i posti liberi sono finiti: non è partita. */
export class MailRimandata extends Error {
  constructor() {
    super("Oggi le mail che possono aspettare sono finite: questa non è partita.");
    this.name = "MailRimandata";
  }
}

/**
 * Conta la mail nel tetto del giorno. Se il contatore non risponde la mail parte lo stesso:
 * un codice di accesso non deve mai restare fermo per colpa del conteggio.
 */
async function prendiPosto(rimandabile: boolean): Promise<{ contata: boolean; libera: boolean }> {
  try {
    const [{ getSql }, tetto] = await Promise.all([import("@/lib/db"), import("@/lib/mail-tetto.server")]);
    const sql = await getSql();
    const n = await tetto.prendiPostoMail(sql, rimandabile);
    if (n == null) return { contata: false, libera: false };
    await tetto.avvisaSeQuasiPieno(sql, n).catch(() => undefined);
    return { contata: true, libera: true };
  } catch (reason) {
    console.error("[mail] contatore del giorno non disponibile", reason instanceof Error ? reason.message : reason);
    return { contata: false, libera: true };
  }
}

async function rendiPosto(): Promise<void> {
  try {
    const [{ getSql }, tetto] = await Promise.all([import("@/lib/db"), import("@/lib/mail-tetto.server")]);
    await tetto.rendiPostoMail(await getSql());
  } catch {
    /* il conteggio resta di una mail più alto: non blocca niente */
  }
}

async function inviaConApi(key: string, input: Mail) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Tritone", email: MITTENTE },
      to: [{ email: input.to }],
      subject: input.subject,
      textContent: input.text,
      // chi non manda una sua impaginazione riceve la veste di Tritone attorno allo stesso testo
      htmlContent: input.html ?? vesteMail(input.text, piedeMail()),
    }),
  });
  if (response.ok) return;
  const body = (await response.text()).slice(0, 180);
  if (response.status === 401) {
    throw new Error("La chiave non è accettata. In Brevo apri SMTP e API, scheda API, genera una chiave che inizia con xkeysib- e mettila nel segreto BREVO_API_KEY.");
  }
  throw new Error(`Brevo non ha accettato la mail (${response.status}). ${body}`);
}

export function postaPronta(): boolean {
  return Boolean(chiaveApi());
}

export async function inviaMail(input: Mail, come: ComeMandare = {}) {
  erroriPosta.delete(chiavePosta(input.to));
  let contata = false;
  try {
    const key = chiaveApi();
    if (!key) throw new Error("Manca la chiave. Nel segreto BREVO_API_KEY metti la chiave API di Brevo, quella che inizia con xkeysib-.");
    const posto = await prendiPosto(come.rimandabile === true);
    if (!posto.libera) throw new MailRimandata();
    contata = posto.contata;
    await inviaConApi(key, input);
  } catch (reason) {
    // Una mail fermata dal tetto non è un errore di posta di quell'indirizzo: non si mostra a nessuno.
    if (reason instanceof MailRimandata) throw reason;
    if (contata) await rendiPosto();
    const message = reason instanceof Error ? reason.message : "La mail non è partita.";
    // errori mai letti (avvisi, ordini): non si accumulano
    if (erroriPosta.size > 200) erroriPosta.clear();
    erroriPosta.set(chiavePosta(input.to), message);
    throw new Error(message);
  }
}
