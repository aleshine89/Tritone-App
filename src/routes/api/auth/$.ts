import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { azzeraErrorePosta, prendiErrorePosta } from "@/lib/mail.server";
import { getSql } from "@/lib/db";

/** Passi dell'iscrizione nelle statistiche anonime (solo il numero, niente mail). */
async function contaPasso(pagina: string) {
  try {
    const sql = await getSql();
    await sql`
      insert into uso_pagine (giorno, pagina, tipo, aperture)
      values ((now() at time zone 'Europe/Rome')::date, ${pagina}, 'subacqueo', 1)
      on conflict (giorno, pagina, tipo) do update set aperture = uso_pagine.aperture + 1
    `;
  } catch {
    // le statistiche non devono mai fermare l'accesso
  }
}

const PASSI: Record<string, string> = {
  "/api/auth/sign-up/email": "iscrizione:1-account",
  "/api/auth/email-otp/verify-email": "iscrizione:3-confermata",
};

async function conPasso(request: Request, pathname: string): Promise<Response> {
  const response = await auth.handler(request);
  const passo = PASSI[pathname];
  if (passo && response.ok) {
    const link = new URL(request.url).searchParams.get("da") === "link";
    await contaPasso(link ? `${passo}-link` : passo);
  }
  return response;
}

function messaggioDi(reason: unknown, fallback: string): string {
  const nested = reason && typeof reason === "object" && "body" in reason ? (reason as { body?: { message?: string } }).body?.message : "";
  return nested || (reason instanceof Error ? reason.message : "") || fallback;
}

/** Al massimo un codice ogni 25 secondi per la stessa mail (in più al limite di Better Auth). */
const ultimoInvio = new Map<string, number>();
function troppoPresto(email: string): boolean {
  const adesso = Date.now();
  const prima = ultimoInvio.get(email) ?? 0;
  if (adesso - prima < 25_000) return true;
  ultimoInvio.set(email, adesso);
  if (ultimoInvio.size > 5000) ultimoInvio.clear();
  return false;
}

async function confermaMail(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { email?: string };
    const email = String(body.email ?? "").trim();
    if (!email.includes("@")) return Response.json({ ok: false, message: "Mail non valida." });
    if (troppoPresto(email.toLowerCase())) return Response.json({ ok: false, message: "Troppe richieste. Aspetta un minuto e riprova." });
    azzeraErrorePosta();
    await auth.api.sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: request.headers,
    });
    const errore = prendiErrorePosta();
    if (errore) return Response.json({ ok: false, message: errore });
    await contaPasso("iscrizione:2-codice-di-nuovo");
    return Response.json({ ok: true, message: "" });
  } catch (reason) {
    return Response.json({ ok: false, message: messaggioDi(reason, "La mail non è partita.") });
  }
}

async function recuperaPassword(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { email?: string };
    const email = String(body.email ?? "").trim();
    if (!email.includes("@")) return Response.json({ ok: false, message: "Mail non valida." });
    azzeraErrorePosta();
    await auth.api.requestPasswordResetEmailOTP({
      body: { email },
      headers: request.headers,
    });
    const errore = prendiErrorePosta();
    if (errore) return Response.json({ ok: false, message: errore });
    return Response.json({ ok: true, message: "" });
  } catch (reason) {
    return Response.json({ ok: false, message: messaggioDi(reason, "La mail non è partita.") });
  }
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: ({ request }) => {
        const url = new URL(request.url);
        if (url.pathname === "/api/auth/conferma-mail") return confermaMail(request);
        if (url.pathname === "/api/auth/recupera-password") return recuperaPassword(request);
        return conPasso(request, url.pathname);
      },
    },
  },
});
