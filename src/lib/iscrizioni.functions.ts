// Iscrizioni non finite: account creati con mail e password ma mai confermati. Solo per il gestore.
import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requirePlatform } from "@/lib/fondale.functions";

export type IscrizioneNonFinita = {
  email: string;
  creata: string;
  /** Scadenza dell'ultimo codice mandato (ISO), se ce n'è uno ancora salvato. */
  codiceFino: string | null;
};

export type PassiIscrizione = { passo: string; n: number }[];

export const iscrizioniNonFinite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ elenco: IscrizioneNonFinita[]; passi: PassiIscrizione }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<{ email: string; creata: string; codice_fino: string | null }>`
      select u.email,
             to_char(u."createdAt" at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as creata,
             (select to_char(max(v."expiresAt") at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') from verification v
               where v.identifier = 'email-verification-otp-' || lower(u.email)) as codice_fino
      from "user" u
      where u."emailVerified" = false
        and not exists (select 1 from account a where a."userId" = u.id and a."providerId" <> 'credential')
      order by u."createdAt" desc
      limit 200
    `;
    const passi = await sql<{ pagina: string; n: number }>`
      select pagina, sum(aperture)::int as n from uso_pagine
      where pagina like 'iscrizione:%' and giorno >= (now() at time zone 'Europe/Rome')::date - 30
      group by pagina
    `;
    return {
      elenco: righe.map((riga) => ({ email: riga.email, creata: riga.creata, codiceFino: riga.codice_fino })),
      passi: passi.map((riga) => ({ passo: riga.pagina, n: Number(riga.n) })),
    };
  });

export const reinviaCodiceIscrizione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const email = String((input as { email?: unknown } | null)?.email ?? "").trim().toLowerCase();
    if (!email.includes("@") || email.length > 200) throw new Error("Mail non valida.");
    return { email };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<{ n: number }>`
      select count(*)::int as n from "user" where lower(email) = ${data.email} and "emailVerified" = false
    `;
    if (!Number(righe[0]?.n)) throw new Error("Questo account è già confermato o non esiste.");
    const { auth } = await import("@/lib/auth/server");
    const { azzeraErrorePosta, prendiErrorePosta } = await import("@/lib/mail.server");
    azzeraErrorePosta(data.email);
    await auth.api.sendVerificationOTP({ body: { email: data.email, type: "email-verification" } });
    const errore = prendiErrorePosta(data.email);
    if (errore) throw new Error(errore);
    return { ok: true };
  });
