import { env } from "@/lib/env.server";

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

async function inviaConApi(key: string, input: Mail) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Tritone", email: MITTENTE },
      to: [{ email: input.to }],
      subject: input.subject,
      textContent: input.text,
      ...(input.html ? { htmlContent: input.html } : {}),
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

export async function inviaMail(input: Mail) {
  erroriPosta.delete(chiavePosta(input.to));
  try {
    const key = chiaveApi();
    if (!key) throw new Error("Manca la chiave. Nel segreto BREVO_API_KEY metti la chiave API di Brevo, quella che inizia con xkeysib-.");
    await inviaConApi(key, input);
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "La mail non è partita.";
    // errori mai letti (avvisi, ordini): non si accumulano
    if (erroriPosta.size > 200) erroriPosta.clear();
    erroriPosta.set(chiavePosta(input.to), message);
    throw new Error(message);
  }
}
