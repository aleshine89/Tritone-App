import type { Sql } from "@/lib/db";
import { LIMITI_MAIL, postiLiberi, sogliaAvvisoMail, testoAvvisoMail, tettoRimandabili, TITOLO_AVVISO_MAIL } from "@/lib/mail-tetto";

/**
 * Prende un posto per una mail di oggi (ora italiana) e restituisce il numero raggiunto.
 * Una mail che può aspettare (`rimandabile`) non lo trova se sono rimasti solo i posti di riserva: allora restituisce null
 * e si segna tra le rimandate. Un solo comando: due mail insieme non superano mai il tetto.
 */
export async function prendiPostoMail(sql: Sql, rimandabile: boolean): Promise<number | null> {
  const righe = await sql<{ n: number }>`
    insert into mail_uso (giorno, n) values ((now() at time zone 'Europe/Rome')::date, 1)
    on conflict (giorno) do update set n = mail_uso.n + 1
    where not ${rimandabile} or mail_uso.n < ${tettoRimandabili()}
    returning n
  `;
  const n = righe[0]?.n;
  if (n != null) return Number(n);
  await sql`update mail_uso set rimandate = rimandate + 1 where giorno = (now() at time zone 'Europe/Rome')::date`;
  return null;
}

/** Restituisce un posto preso per una mail che poi non è partita. */
export async function rendiPostoMail(sql: Sql): Promise<void> {
  await sql`update mail_uso set n = greatest(n - 1, 0) where giorno = (now() at time zone 'Europe/Rome')::date`;
}

/** Quante mail che possono aspettare ci stanno ancora oggi. */
export async function postiMailRimandabili(sql: Sql): Promise<number> {
  const righe = await sql<{ n: number }>`select n from mail_uso where giorno = (now() at time zone 'Europe/Rome')::date`;
  return postiLiberi(Number(righe[0]?.n ?? 0));
}

/** Alla soglia il gestore lo viene a sapere nell'app e con una notifica sul telefono. Una volta sola al giorno. */
export async function avvisaSeQuasiPieno(sql: Sql, n: number): Promise<void> {
  if (n !== sogliaAvvisoMail()) return;
  const oggi = (await sql<{ g: string }>`select ((now() at time zone 'Europe/Rome')::date)::text as g`)[0]?.g ?? "";
  const body = testoAvvisoMail(oggi, n);
  const nuovo = await sql<{ id: number }>`
    insert into notifications (submission_id, title, body, audience, club_id, user_id)
    select null, ${TITOLO_AVVISO_MAIL}, ${body}, 'piattaforma', null, null
    where not exists (select 1 from notifications where audience = 'piattaforma' and title = ${TITOLO_AVVISO_MAIL} and body = ${body})
    returning id
  `;
  if (!nuovo[0]) return;
  const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
  const { pushUsers } = await import("@/lib/push.server");
  await pushUsers(sql, gestori.map((g) => g.user_id), TITOLO_AVVISO_MAIL, body, "/notifiche");
}

/** Per la pagina del gestore: mail di oggi e del mese. */
export type UsoMail = { oggi: number; mese: number; rimandateOggi: number; tetto: number; riservaDa: number };

export async function leggiUsoMailDb(sql: Sql): Promise<UsoMail> {
  const righe = await sql<{ oggi: number; mese: number; rimandate: number }>`
    select coalesce(sum(n) filter (where giorno = (now() at time zone 'Europe/Rome')::date), 0)::int as oggi,
           coalesce(sum(n), 0)::int as mese,
           coalesce(sum(rimandate) filter (where giorno = (now() at time zone 'Europe/Rome')::date), 0)::int as rimandate
    from mail_uso
    where giorno >= date_trunc('month', (now() at time zone 'Europe/Rome'))::date
  `;
  const r = righe[0];
  return { oggi: Number(r?.oggi ?? 0), mese: Number(r?.mese ?? 0), rimandateOggi: Number(r?.rimandate ?? 0), tetto: LIMITI_MAIL.giorno, riservaDa: tettoRimandabili() };
}
