import type { Sql } from "@/lib/db";
import { GIORNI_CESTINO } from "@/lib/cestino.server";

/** Quante righe ha tolto ogni passata; -1 se quella passata non è riuscita. */
export type EsitoPulizia = { sessioni: number; codici: number; tentativi: number; cestino: number; errori: number };

/** Giorni dopo i quali un errore che non si è più ripetuto esce dal registro degli errori. */
export const GIORNI_ERRORI = 90;

async function togli(sql: Sql, testo: string, valori: unknown[] = []): Promise<number> {
  try {
    const righe = await sql.query<{ n: number }>(`with tolte as (${testo} returning 1) select count(*)::int as n from tolte`, valori);
    return Number(righe[0]?.n ?? 0);
  } catch {
    // non è urgente: si riprova domani
    return -1;
  }
}

/**
 * Pulizia tecnica del giro del mattino: toglie solo righe che non servono più a nessuno e che nessuno vede.
 * - sessioni scadute: chi le aveva deve comunque rientrare;
 * - codici di conferma scaduti da più di un giorno;
 * - tentativi di accesso più vecchi di due giorni (le finestre dei limiti sono di minuti o ore);
 * - cestino oltre i 30 giorni promessi a schermo (prima si svuotava solo quando qualcuno lo apriva);
 * - errori del server che non si ripetono da 90 giorni.
 * Avvisi, moduli, registri, firme e statistiche non si toccano.
 */
export async function pulisciRigheVecchie(sql: Sql): Promise<EsitoPulizia> {
  return {
    sessioni: await togli(sql, `delete from "session" where "expiresAt" < now()`),
    codici: await togli(sql, `delete from "verification" where "expiresAt" < now() - interval '1 day'`),
    tentativi: await togli(sql, `delete from tentativi where creato_il < now() - interval '2 days'`),
    cestino: await togli(sql, `delete from cestino where eliminato_il < now() - ($1::int * interval '1 day')`, [GIORNI_CESTINO]),
    errori: await togli(sql, `delete from errori_server where ultimo < now() - ($1::int * interval '1 day')`, [GIORNI_ERRORI]),
  };
}
