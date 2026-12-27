import type { Sql } from "@/lib/db";
import { chiChiamaIlGiro, PAUSA_GIRO_MS } from "@/lib/giri";
import { prendiTurno } from "@/lib/memoria-servizi.server";

/**
 * Decide se un giro automatico può partire. `null` = parte; altrimenti la risposta da dare subito.
 * Senza CRON_SECRET su Vercel chiunque può presentarsi come Vercel Cron: il giro non fa danni (ogni avviso
 * parte una volta sola), ma tiene acceso il server fino a un minuto. Per questo, senza chiave, lo stesso giro
 * parte al massimo una volta ogni dieci minuti, da qualsiasi server.
 */
export async function fermaIlGiro(sql: () => Promise<Sql>, request: Request, nome: string): Promise<Response | null> {
  const chi = chiChiamaIlGiro(process.env.CRON_SECRET, request.headers);
  if (chi === "no") return new Response("Non autorizzato", { status: 401 });
  if (chi === "chiave") return null;
  const libero = await prendiTurno(await sql(), `giro:${nome}`, PAUSA_GIRO_MS, 0);
  return libero ? null : new Response("Giro già partito da meno di dieci minuti", { status: 429 });
}
