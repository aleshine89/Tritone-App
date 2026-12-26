/**
 * Mail con il codice a 6 cifre: conferma dell'account e nuova password.
 * Una sola mail per volta, con il codice in grande e un link che fa la stessa cosa.
 */
import { inviaMail } from "@/lib/mail.server";
import { piedeMail } from "@/lib/venditore";

export type TipoCodice = "sign-in" | "email-verification" | "forget-password" | "change-email";

const ORIGINI = new Set([
  "https://tritoneapp.it",
  "https://www.tritoneapp.it",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

/** Indirizzo dell'app per il link: quello da cui arriva la richiesta, se è uno dei nostri. */
export function origineApp(headers?: Headers | null): string {
  const origin = headers?.get("origin") ?? "";
  if (ORIGINI.has(origin)) return origin;
  const pubblico = process.env.BETTER_AUTH_URL?.trim();
  if (pubblico) {
    try {
      return new URL(pubblico).origin;
    } catch {
      // indirizzo scritto male: si usa quello fisso
    }
  }
  return "https://tritoneapp.it";
}

function esc(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

export async function mandaCodice(input: { email: string; otp: string; type: TipoCodice; origine: string }) {
  const { email, otp, type, origine } = input;
  const password = type === "forget-password";
  const parametro = password ? "nuova" : "conferma";
  const link = `${origine}/login?${parametro}=${encodeURIComponent(email)}&codice=${encodeURIComponent(otp)}`;
  const subject = password ? `Codice per la nuova password di Tritone: ${otp}` : `Il tuo codice Tritone: ${otp}`;
  const frase = password
    ? "Scrivi questo codice in Tritone per scegliere una nuova password."
    : "Scrivi questo codice in Tritone per confermare il tuo account.";
  const bottone = password ? "Scegli la nuova password" : "Conferma l'account";
  const nonTu = password
    ? "Non hai chiesto una nuova password? Ignora questa mail: la tua password resta quella di prima."
    : "Non hai creato tu un account Tritone? Ignora questa mail.";
  const text = `${frase}\n\n${otp}\n\nOppure apri questo link:\n${link}\n\nIl codice vale 24 ore.\n${nonTu}\n\n${piedeMail()}`;
  const html = `<!doctype html><html lang="it"><body style="margin:0;padding:0;background:#eef3f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f5;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border-radius:16px;font-family:Arial,Helvetica,sans-serif;color:#0b1f2a;">
<tr><td align="center" style="padding:28px 24px 8px;">
<img src="https://tritoneapp.it/brand/mark-192.png" width="64" height="64" alt="Tritone" style="display:block;border:0;">
<div style="font-size:13px;letter-spacing:3px;color:#5b7380;margin-top:8px;">TRITONE</div>
</td></tr>
<tr><td align="center" style="padding:8px 28px 0;font-size:17px;line-height:1.45;">${esc(frase)}</td></tr>
<tr><td align="center" style="padding:20px 24px;">
<div style="display:inline-block;font-size:38px;font-weight:bold;letter-spacing:10px;background:#eafaf7;border:1px solid #9fe7da;border-radius:12px;padding:14px 18px 14px 28px;color:#0b1f2a;">${esc(otp)}</div>
</td></tr>
<tr><td align="center" style="padding:0 24px 8px;">
<a href="${esc(link)}" style="display:inline-block;background:#2fd4bd;color:#0b1f2a;text-decoration:none;font-weight:bold;font-size:16px;border-radius:999px;padding:14px 26px;">${esc(bottone)}</a>
</td></tr>
<tr><td align="center" style="padding:14px 28px 26px;font-size:13px;line-height:1.5;color:#5b7380;">Il codice vale 24 ore.<br>${esc(nonTu)}</td></tr>
</table>
<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#7a8f99;margin-top:12px;">${esc(piedeMail())}</div>
</td></tr></table></body></html>`;
  await inviaMail({ to: email, subject, text, html });
}
