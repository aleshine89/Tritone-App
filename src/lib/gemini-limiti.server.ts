import { getSql } from "@/lib/db";
import { LIMITI_GEMINI, MSG_GEMINI_FERMO, TITOLO_AVVISO_GEMINI, sogliaAvviso } from "@/lib/gemini-limiti";
import { pushUsers } from "@/lib/push.server";

type Sql = Awaited<ReturnType<typeof getSql>>;

/**
 * Prende un gettone del giorno (ora italiana) per `chiave`: restituisce il numero raggiunto,
 * oppure null se il tetto `massimo` era già pieno (in quel caso non conta niente).
 * Un solo comando: due richieste insieme non superano mai il tetto.
 */
export async function prendiGettone(sql: Sql, chiave: string, massimo: number): Promise<number | null> {
  const righe = await sql<{ n: number }>`
    insert into gemini_uso (giorno, chiave, n)
    values ((now() at time zone 'Europe/Rome')::date, ${chiave}, 1)
    on conflict (giorno, chiave) do update set n = gemini_uso.n + 1
    where gemini_uso.n < ${massimo}
    returning n
  `;
  const n = righe[0]?.n;
  return n == null ? null : Number(n);
}

/** Restituisce un gettone preso per niente. */
export async function rendiGettone(sql: Sql, chiave: string): Promise<void> {
  await sql`
    update gemini_uso set n = greatest(n - 1, 0)
    where giorno = (now() at time zone 'Europe/Rome')::date and chiave = ${chiave}
  `;
}

/** Tetto di una persona o di un diving: se è pieno, ferma con il messaggio dato. */
export async function tettoOppureFerma(sql: Sql, chiave: string, massimo: number, messaggio: string): Promise<void> {
  if ((await prendiGettone(sql, chiave, massimo)) == null) throw new Error(messaggio);
}

/**
 * Da chiamare subito prima di ogni richiesta vera a Gemini: conta nel tetto di tutta l'app.
 * Oltre il tetto ferma la lettura fino a mezzanotte; alla soglia avvisa il gestore una volta sola.
 */
export async function contaRichiestaGemini(sqlDato?: Sql): Promise<void> {
  const sql = sqlDato ?? (await getSql());
  const n = await prendiGettone(sql, "tutto", LIMITI_GEMINI.totaleGiorno);
  if (n == null) throw new Error(MSG_GEMINI_FERMO);
  if (n === sogliaAvviso()) await avvisaGestore(sql, n).catch(() => undefined);
}

async function avvisaGestore(sql: Sql, n: number): Promise<void> {
  const oggi = (await sql<{ g: string }>`select ((now() at time zone 'Europe/Rome')::date)::text as g`)[0]?.g ?? "";
  const body = `Oggi (${oggi}) l'app ha già fatto ${n} richieste a Gemini su ${LIMITI_GEMINI.totaleGiorno}. Al tetto le letture automatiche si fermano fino a mezzanotte.`;
  const nuovo = await sql<{ id: number }>`
    insert into notifications (submission_id, title, body, audience, club_id, user_id)
    select null, ${TITOLO_AVVISO_GEMINI}, ${body}, 'piattaforma', null, null
    where not exists (select 1 from notifications where audience = 'piattaforma' and title = ${TITOLO_AVVISO_GEMINI} and body = ${body})
    returning id
  `;
  if (!nuovo[0]) return;
  const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
  await pushUsers(sql, gestori.map((g) => g.user_id), TITOLO_AVVISO_GEMINI, body, "/notifiche").catch(() => undefined);
}

/** Una cosa alla volta per `chiave` (per esempio lo stesso punto): false se ce n'è già una in corso da meno di 2 minuti. */
export async function iniziaInCorso(sql: Sql, chiave: string): Promise<boolean> {
  const righe = await sql<{ chiave: string }>`
    insert into gemini_in_corso (chiave, dal) values (${chiave}, now())
    on conflict (chiave) do update set dal = now()
    where gemini_in_corso.dal < now() - interval '2 minutes'
    returning chiave
  `;
  return righe.length > 0;
}

export async function fineInCorso(sql: Sql, chiave: string): Promise<void> {
  await sql`delete from gemini_in_corso where chiave = ${chiave}`;
}

/** Per la pagina del gestore: richieste di oggi e del mese, divise per tipo (prima parte della chiave). */
export type UsoGemini = {
  oggi: Record<string, number>;
  mese: Record<string, number>;
  tetto: number;
  tettoRicerche: number;
  giorniMese: { giorno: string; n: number }[];
};

export async function leggiUsoGeminiDb(sql: Sql): Promise<UsoGemini> {
  const righe = await sql<{ oggi: boolean; tipo: string; n: number }>`
    select u.giorno = (now() at time zone 'Europe/Rome')::date as oggi,
           split_part(u.chiave, ':', 1) as tipo, sum(u.n)::int as n
    from gemini_uso u
    where u.giorno >= date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
    group by 1, 2
  `;
  const oggi: Record<string, number> = {};
  const mese: Record<string, number> = {};
  for (const r of righe) {
    const n = Number(r.n);
    mese[r.tipo] = (mese[r.tipo] ?? 0) + n;
    if (r.oggi) oggi[r.tipo] = (oggi[r.tipo] ?? 0) + n;
  }
  const giorni = await sql<{ giorno: string; n: number }>`
    select giorno::text as giorno, n from gemini_uso
    where chiave = 'tutto' and giorno >= date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
    order by giorno
  `;
  return {
    oggi,
    mese,
    tetto: LIMITI_GEMINI.totaleGiorno,
    tettoRicerche: LIMITI_GEMINI.ricercheWebGiorno,
    giorniMese: giorni.map((g) => ({ giorno: g.giorno, n: Number(g.n) })),
  };
}
