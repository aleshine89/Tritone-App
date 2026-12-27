import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { azzeraErrorePosta, prendiErrorePosta } from "@/lib/mail.server";
import { getSql } from "@/lib/db";
import { giaTroppi, ipDi, segnaTentativo, troppiTentativi } from "@/lib/tentativi.server";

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

/**
 * Limite alle mail (sua scelta del 18/12/2026): al massimo 3 all'ora per indirizzo e 20 all'ora per connessione,
 * contate nel database così reggono anche con più server. Vale per tutte le strade che mandano una mail.
 */
const TROPPE_MAIL = "Ti abbiamo già mandato diverse mail. Aspetta un po' e riprova.";
async function troppeMail(email: string, headers: Headers): Promise<boolean> {
  const chi = email.trim().toLowerCase();
  if (await troppiTentativi(`mail-ip:${ipDi(headers)}`, 20, 60)) return true;
  return chi.includes("@") ? troppiTentativi(`mail:${chi}`, 3, 60) : false;
}

/** Le strade di Better Auth che mandano una mail: si contano prima di passarle. */
const MANDANO_MAIL = new Set([
  "/api/auth/sign-up/email",
  "/api/auth/email-otp/send-verification-otp",
  "/api/auth/email-otp/request-password-reset",
  "/api/auth/forget-password/email-otp",
  "/api/auth/request-password-reset",
  "/api/auth/forget-password",
  "/api/auth/send-verification-email",
]);

/**
 * Accesso con password (26/12/2026, punto 17 del controllo): al massimo 10 password sbagliate ogni 15 minuti
 * per mail e per connessione, contate nel database così reggono anche con più server. Gli accessi riusciti non contano.
 */
const TROPPI_ACCESSI = "Troppe password sbagliate. Aspetta 15 minuti e riprova, oppure usa «Password dimenticata».";
async function accessoConLimite(request: Request, pathname: string): Promise<Response> {
  let email = "";
  try {
    const body = (await request.clone().json()) as { email?: unknown };
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    email = "";
  }
  const chiavi = [`accesso-ip:${ipDi(request.headers)}`, ...(email.includes("@") ? [`accesso:${email}`] : [])];
  for (const chiave of chiavi) {
    if (await giaTroppi(chiave, 10, 15)) return Response.json({ code: "TOO_MANY_REQUESTS", message: TROPPI_ACCESSI }, { status: 429 });
  }
  const response = await conPasso(request, pathname);
  if (response.status === 401) for (const chiave of chiavi) await segnaTentativo(chiave);
  return response;
}

async function conLimite(request: Request, pathname: string): Promise<Response> {
  if (pathname === "/api/auth/sign-in/email") return accessoConLimite(request, pathname);
  if (MANDANO_MAIL.has(pathname)) {
    let email = "";
    try {
      const body = (await request.clone().json()) as { email?: unknown };
      email = typeof body.email === "string" ? body.email : "";
    } catch {
      email = "";
    }
    if (await troppeMail(email, request.headers)) {
      return Response.json({ code: "TOO_MANY_REQUESTS", message: TROPPE_MAIL }, { status: 429 });
    }
  }
  return conPasso(request, pathname);
}

async function confermaMail(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { email?: string };
    const email = String(body.email ?? "").trim();
    if (!email.includes("@")) return Response.json({ ok: false, message: "Mail non valida." });
    if (await troppeMail(email, request.headers)) return Response.json({ ok: false, message: TROPPE_MAIL });
    azzeraErrorePosta(email);
    await auth.api.sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: request.headers,
    });
    const errore = prendiErrorePosta(email);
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
    if (await troppeMail(email, request.headers)) return Response.json({ ok: false, message: TROPPE_MAIL });
    azzeraErrorePosta(email);
    await auth.api.requestPasswordResetEmailOTP({
      body: { email },
      headers: request.headers,
    });
    const errore = prendiErrorePosta(email);
    if (errore) return Response.json({ ok: false, message: errore });
    return Response.json({ ok: true, message: "" });
  } catch (reason) {
    return Response.json({ ok: false, message: messaggioDi(reason, "La mail non è partita.") });
  }
}

/**
 * Dopo un accesso fallito con mail e password: quella mail entra solo con Google? (gruppo 3, C2)
 * Dice sì solo se l'account ha Google e nessuna password. Che la mail sia registrata lo diceva già
 * «Questa email è già registrata» all'iscrizione; qui in più si sa solo che usa Google.
 * Limite: 20 domande all'ora per connessione, contate nel database.
 */
async function metodoAccesso(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { email?: unknown };
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
    if (!email.includes("@")) return Response.json({ google: false });
    if (await troppiTentativi(`metodo-ip:${ipDi(request.headers)}`, 20, 60)) return Response.json({ google: false });
    const sql = await getSql();
    const rows = await sql<{ google: boolean; password: boolean }>`
      select
        bool_or(a."providerId" like '%google%') as google,
        bool_or(a."providerId" = 'credential') as password
      from "user" u
      join account a on a."userId" = u.id
      where lower(u.email) = ${email}
    `;
    const riga = rows[0];
    return Response.json({ google: Boolean(riga?.google) && !riga?.password });
  } catch {
    return Response.json({ google: false });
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
        if (url.pathname === "/api/auth/metodo") return metodoAccesso(request);
        return conLimite(request, url.pathname);
      },
    },
  },
});
