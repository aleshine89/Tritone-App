import type { Sql } from "@/lib/db";
import { mascheraDati } from "@/lib/errori-maschera";
import { piedeMail } from "@/lib/venditore";

/**
 * Avviso al gestore quando qualcosa si rompe (26/12/2026, punto 12 del controllo).
 * Gli errori scritti per le persone («Codice non valido.») non contano: solo quelli tecnici.
 * Lo stesso errore avvisa al massimo una volta ogni 6 ore; il conteggio va nel resoconto del lunedì.
 * Se in Vercel ci sono TELEGRAM_AVVISI_TOKEN e TELEGRAM_AVVISI_CHAT, l'avviso arriva anche su Telegram:
 * lì il testo dell'errore passa prima da mascheraDati, senza mail, numeri, codici fiscali né frasi tra virgolette.
 */
const TECNICO =
  /(relation|column|syntax|violates|duplicate key|deadlock|timeout|timed out|ECONN|ENOTFOUND|fetch failed|Cannot read|undefined is not|is not a function|is not defined|Unexpected token|JSON|out of memory|connection|terminat|socket|neon|postgres|TypeError|ReferenceError|RangeError)/i;

export function eTecnico(reason: unknown): boolean {
  if (!(reason instanceof Error)) return reason != null;
  if (reason.name === "UnauthorizedError") return false;
  // errori del database (codice Postgres di 5 caratteri, per esempio 22008 o 42P01)
  const codice = (reason as { code?: unknown }).code;
  if (typeof codice === "string" && /^[0-9A-Z]{5}$/.test(codice)) return true;
  if (reason instanceof TypeError || reason instanceof ReferenceError || reason instanceof RangeError || reason instanceof SyntaxError) return true;
  return TECNICO.test(reason.message);
}

function firmaDi(messaggio: string, dove: string): string {
  return `${dove}|${messaggio.replace(/\d+/g, "#").replace(/'[^']*'/g, "'…'").slice(0, 160)}`;
}

async function telegram(testo: string) {
  const token = process.env.TELEGRAM_AVVISI_TOKEN;
  const chat = process.env.TELEGRAM_AVVISI_CHAT;
  if (!token || !chat) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: testo.slice(0, 3500) }),
    });
  } catch {
    /* niente: l'avviso resta nell'app e nella mail */
  }
}

/** `perTelegram` è il testo che esce dall'app verso Telegram: per gli errori è quello già mascherato. */
/** `mailRimandabile`: errori e resoconto restano nell'app, sul telefono e su Telegram; la mail parte solo se oggi ci sono posti liberi. */
export async function avvisaGestori(sql: Sql, titolo: string, corpo: string, link = "/notifiche", perTelegram = corpo, mailRimandabile = false) {
  await sql`
    insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
    values (null, ${titolo}, ${corpo}, 'piattaforma', null, null, ${link})
  `;
  const gestori = await sql<{ user_id: string; email: string | null }>`
    select p.user_id, u.email from profiles p left join "user" u on u.id = p.user_id where p.role = 'piattaforma'
  `;
  try {
    const { pushUsers } = await import("@/lib/push.server");
    await pushUsers(sql, gestori.map((g) => g.user_id), titolo, corpo, link);
  } catch {
    /* il push può mancare */
  }
  const { inviaMail } = await import("@/lib/mail.server");
  for (const g of gestori) {
    if (!g.email) continue;
    try {
      await inviaMail({ to: g.email, subject: `Tritone · ${titolo}`, text: `${corpo}\n\n${piedeMail()}` }, { rimandabile: mailRimandabile });
    } catch {
      /* la posta può mancare */
    }
  }
  await telegram(`Tritone · ${titolo}\n${perTelegram}`);
}

/** Segna l'errore e, se è nuovo o sono passate 6 ore, avvisa il gestore. Non lancia mai. */
export async function segnalaErrore(reason: unknown, dove = "", sempre = false) {
  if (!sempre && !eTecnico(reason)) return;
  const messaggio = (reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason)).slice(0, 500);
  console.error("[errore]", dove, messaggio);
  try {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const firma = firmaDi(messaggio, dove);
    const rows = await sql<{ avvisa: boolean; conta: number }>`
      insert into errori_server (firma, messaggio, dove) values (${firma}, ${messaggio}, ${dove})
      on conflict (firma) do update set conta = errori_server.conta + 1, ultimo = now(), messaggio = excluded.messaggio
      returning (avvisato_il is null or avvisato_il < now() - interval '6 hours') as avvisa, conta
    `;
    if (!rows[0]?.avvisa) return;
    await sql`update errori_server set avvisato_il = now() where firma = ${firma}`;
    const prima = dove ? `${dove}: ` : "";
    const volte = rows[0].conta > 1 ? ` (${rows[0].conta} volte)` : "";
    // Nell'app e nella mail al gestore il testo resta intero; su Telegram va senza i dati delle persone.
    await avvisaGestori(sql, "Errore in Tritone", `${prima}${messaggio}${volte}`, "/notifiche", `${prima}${mascheraDati(messaggio)}${volte}`, true);
  } catch {
    /* se anche il database è giù, resta il log di Vercel */
  }
}

/** Il lunedì mattina: resoconto della settimana al gestore, anche quando va tutto bene. */
export async function resocontoSettimana(sql: Sql): Promise<void> {
  const err = await sql<{ firme: number; volte: number }>`
    select count(*)::int as firme, coalesce(sum(conta), 0)::int as volte from errori_server where ultimo > now() - interval '7 days'
  `;
  const nuovi = await sql<{ n: number }>`select count(*)::int as n from "user" where "createdAt" > now() - interval '7 days'`.catch(() => [{ n: -1 }]);
  const firme = Number(err[0]?.firme ?? 0);
  const iscritti = Number(nuovi[0]?.n ?? -1);
  const parti = [
    firme === 0 ? "Tutto ok: nessun errore tecnico negli ultimi 7 giorni." : `${firme} errori diversi negli ultimi 7 giorni (${err[0]?.volte} volte in tutto): li trovi negli avvisi «Errore in Tritone».`,
    iscritti >= 0 ? `Nuovi iscritti: ${iscritti}.` : "",
  ].filter(Boolean);
  await avvisaGestori(sql, "Resoconto della settimana", parti.join(" "), "/notifiche", parti.join(" "), true);
}
