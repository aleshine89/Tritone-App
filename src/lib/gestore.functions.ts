import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { pushUsers } from "@/lib/push.server";
import { entroProva } from "@/lib/abbonamento";
import { mettiNelCestino } from "@/lib/cestino.server";
import { asBool, assertPostoStaff, asText, eTitolare, letto, loadClubById, loadProfile, openSchool, pack, provaClubAperta, requirePlatform, todayRome, type ScuolaAffiliata, type SessionContext } from "@/lib/fondale.functions";

// Gestore: le funzioni del server di questa zona dell'app.
// Stavano in fondale.functions.ts: spostate qui il 2/1/2027 (pacchetto F) senza cambiarne una riga.
// Gli identificativi con cui i telefoni le chiamano restano quelli di prima (scripts/id-funzioni.mjs).

const NASCONDI_COPIA = new Set(["password", "token", "accessToken", "refreshToken", "idToken"]);

function citaTabella(table: string) {
  if (!/^[a-z_]+$/.test(table)) throw new Error("Tabella non prevista.");
  return `"${table}"`;
}

async function leggiTabella(
  sql: Sql,
  table: string,
  nascondi: Set<string> = NASCONDI_COPIA,
  da = 0,
  limite: number | null = null,
): Promise<{ [key: string]: string | number | boolean | null }[]> {
  const nome = `public.${citaTabella(table)}`;
  const found = await sql<{ ok: string | null }>`select to_regclass(${nome}) as ok`;
  if (!found[0]?.ok) return [];
  const pagina = limite == null ? "" : ` order by t.ctid offset ${Math.max(0, Math.floor(da))} limit ${Math.max(1, Math.floor(limite))}`;
  const rows = await sql.query<{ r: { [key: string]: unknown } | null }>(`select to_jsonb(t) as r from ${citaTabella(table)} t${pagina}`);
  return rows.map((row) => {
    const value = { ...(row.r ?? {}) };
    for (const key of nascondi) delete value[key];
    const piano: { [key: string]: string | number | boolean | null } = {};
    for (const [key, item] of Object.entries(value)) {
      if (item == null) piano[key] = null;
      else if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") piano[key] = item;
      else piano[key] = JSON.stringify(item);
    }
    return piano;
  });
}

function testoCopia(value: unknown) {
  return value == null ? "" : String(value);
}

const TABELLE_DATABASE = [
  "user",
  "account",
  "profiles",
  "club",
  "submissions",
  "notifications",
  "notification_reads",
  "brevetti",
  "kit_personale",
  "documenti_personali",
  "logbook_entries",
  "logbook_photos",
  "logbook_voice",
  "logbook_specie",
  "logbook_condivisioni",
  "scubadex_viste",
  "scubadex_proprie",
  "catalogo_foto",
  "platform",
  "staff_membri",
  "affiliazioni",
  "uscite",
  "uscita_righe",
  "uscita_gruppi",
  "imbarcazioni",
  "privacy_accettazioni",
  "scheda_aperture",
  "scheda_modifiche",
  "scheda_versioni",
  // le dichiarazioni di recesso mandate dall’app (migrations/0102)
  "recessi",
  "guida_accettazioni",
  "responsabilita_accettazioni",
  "accettazioni_legali",
  "titolare_trattamento",
  "chiusure_scuola",
  "avvisi_push",
  "soci",
  "soci_attivita",
  "soci_attivita_iscrizioni",
  "soci_documenti",
  "soci_comunicazioni",
  "soci_comunicazioni_destinatari",
  "soci_comunicazioni_file",
  "tool_files",
  "checklist_voci",
] as const;

// Le password (anche cifrate) non escono mai nel backup del gestore (18/12/2026).
const NASCONDI_DATABASE = new Set(["accessToken", "refreshToken", "idToken", "token", "password"]);

export type DatabaseGestore = {
  esportatoIl: string;
  conteggi: { [tabella: string]: number };
  tabelle: { [tabella: string]: { [key: string]: string | number | boolean | null }[] };
};

// Vercel non lascia passare risposte oltre 4,5 MB: ogni pezzo resta ben sotto (27/12/2026, prima era 6.000.000).
// Una riga sola più grande di così parte comunque da sola.
const PEZZO_DATABASE = 3_000_000;

export const scaricaDatabaseGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as { tabella?: unknown; da?: unknown }) : {};
    const tabella = asText(raw.tabella).trim();
    const da = Number(raw.da ?? 0);
    if (tabella && !TABELLE_DATABASE.includes(tabella as (typeof TABELLE_DATABASE)[number])) throw new Error("Tabella non prevista.");
    if (!Number.isInteger(da) || da < 0) throw new Error("Punto non valido.");
    return { tabella, da };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    if (!data.tabella) {
      return { tipo: "indice" as const, esportatoIl: new Date().toISOString(), tabelle: [...TABELLE_DATABASE] };
    }
    let limite = 40;
    for (;;) {
      const righe = await leggiTabella(sql, data.tabella, NASCONDI_DATABASE, data.da, limite);
      const peso = JSON.stringify(righe).length;
      if (righe.length <= 1 || peso <= PEZZO_DATABASE) {
        return {
          tipo: "pezzo" as const,
          righe,
          prossimo: data.da + righe.length,
          finito: righe.length < limite,
        };
      }
      limite = Math.floor(limite / 2);
    }
  });

function citaColonna(name: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error("Colonna non prevista.");
  return `"${name}"`;
}

type ColonnaDatabase = { name: string; dataType: string; udt: string };

type RigaDatabase = { [key: string]: string | number | boolean | null };

function rimappaTesto(value: string, mappa: Map<string, string>): string {
  const diretto = mappa.get(value);
  if (diretto) return diretto;
  const pezzo = value.trim();
  if ((pezzo.startsWith("{") || pezzo.startsWith("[")) && pezzo.length > 2) {
    try {
      return JSON.stringify(rimappaJson(JSON.parse(pezzo), mappa));
    } catch {
      return value;
    }
  }
  return value;
}

function rimappaJson(value: unknown, mappa: Map<string, string>): unknown {
  if (typeof value === "string") return rimappaTesto(value, mappa);
  if (Array.isArray(value)) return value.map((item) => rimappaJson(item, mappa));
  if (value && typeof value === "object") {
    const out: { [key: string]: unknown } = {};
    for (const [key, item] of Object.entries(value)) out[key] = rimappaJson(item, mappa);
    return out;
  }
  return value;
}

function rimappaRiga(row: RigaDatabase, mappa: Map<string, string>): RigaDatabase {
  const out: RigaDatabase = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = typeof value === "string" ? rimappaTesto(value, mappa) : value;
  }
  return out;
}

async function colonneDatabase(sql: Sql, table: string): Promise<ColonnaDatabase[]> {
  const rows = await sql.query<{ column_name: string; data_type: string; udt_name: string }>(
    "select column_name, data_type, udt_name from information_schema.columns where table_schema = 'public' and table_name = $1 order by ordinal_position",
    [table],
  );
  return rows.map((row) => ({ name: row.column_name, dataType: row.data_type, udt: row.udt_name }));
}

async function chiaveDatabase(sql: Sql, table: string): Promise<string[]> {
  const rows = await sql.query<{ name: string }>(
    `select a.attname as name
     from pg_index i
     join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
     where i.indrelid = $1::regclass and i.indisprimary
     order by array_position(i.indkey, a.attnum)`,
    [`public.${citaTabella(table)}`],
  );
  return rows.map((row) => row.name);
}

function castDatabase(col: ColonnaDatabase) {
  if (col.dataType === "jsonb") return "::jsonb";
  if (col.dataType === "json") return "::json";
  if (col.dataType === "date") return "::date";
  if (col.dataType === "timestamp with time zone") return "::timestamptz";
  if (col.dataType === "timestamp without time zone") return "::timestamp";
  if (col.udt === "_text") return "::text[]";
  return "";
}

function valoreDatabase(col: ColonnaDatabase, raw: string | number | boolean | null) {
  if (typeof raw === "string" && raw.trim() === "" && castDatabase(col)) return null;
  if ((col.dataType === "jsonb" || col.dataType === "json") && raw != null && typeof raw !== "string") return JSON.stringify(raw);
  if (col.udt === "_text" && typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : raw;
    } catch {
      return raw;
    }
  }
  return raw;
}

async function importaTabella(sql: Sql, table: string, righe: RigaDatabase[]) {
  if (!righe.length) return 0;
  const colonne = await colonneDatabase(sql, table);
  if (!colonne.length) return 0;
  const chiave = await chiaveDatabase(sql, table);
  const note = new Set(colonne.map((col) => col.name));
  // Gli account già presenti non si toccano mai da un backup (18/12/2026): utenti esistenti non si sovrascrivono
  // e a chi ha già un accesso non si aggiunge un altro modo di entrare. Serve solo a rimettere chi non c'è più.
  const soloNuovi = table === "user" || table === "account";
  const conAccesso = table === "account"
    ? new Set((await sql.query<{ userId: string }>(`select distinct "userId" from "account"`)).map((row) => String(row.userId)))
    : new Set<string>();
  let scritte = 0;
  for (const row of righe) {
    if (table === "account" && conAccesso.has(testoCopia(row.userId))) continue;
    const usate = colonne.filter((col) => col.name in row && note.has(col.name) && !(table === "account" && col.name === "password"));
    if (!usate.length) continue;
    const params = usate.map((col) => valoreDatabase(col, row[col.name] ?? null));
    const values = usate.map((col, index) => `$${index + 1}${castDatabase(col)}`).join(", ");
    const presenti = new Set(usate.map((col) => col.name));
    const pk = chiave.filter((nome) => presenti.has(nome));
    const aggiornabili = usate.filter((col) => !pk.includes(col.name));
    const conflict = pk.length
      ? aggiornabili.length && !soloNuovi
        ? ` on conflict (${pk.map(citaColonna).join(", ")}) do update set ${aggiornabili.map((col) => `${citaColonna(col.name)} = excluded.${citaColonna(col.name)}`).join(", ")}`
        : ` on conflict (${pk.map(citaColonna).join(", ")}) do nothing`
      : "";
    await sql.query(
      `insert into ${citaTabella(table)} (${usate.map((col) => citaColonna(col.name)).join(", ")}) values (${values})${conflict}`,
      params,
    );
    scritte += 1;
  }
  const seriali = await sql.query<{ column_name: string }>(
    "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and column_default like 'nextval%'",
    [table],
  );
  for (const col of seriali) {
    await sql.query(
      `select setval(pg_get_serial_sequence($1, $2), greatest(coalesce((select max(${citaColonna(col.column_name)}) from ${citaTabella(table)}), 1), 1), true)`,
      [`public.${table}`, col.column_name],
    );
  }
  return scritte;
}

export const caricaDatabaseGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = oggettoCopia(input);
    const tabella = testoCopia(body?.tabella);
    const ammesse = new Set<string>(TABELLE_DATABASE);
    if (!body || !ammesse.has(tabella) || !Array.isArray(body.righe)) throw new Error("Questo non è il file del database completo.");
    const righe = body.righe.filter((row): row is RigaDatabase => Boolean(oggettoCopia(row)));
    const utenti = Array.isArray(body.utenti)
      ? body.utenti.filter((row): row is RigaDatabase => Boolean(oggettoCopia(row))).map((row) => ({ id: testoCopia(row.id), email: testoCopia(row.email) }))
      : [];
    return { tabella, righe, utenti };
  })
  .handler(async ({ context, data }): Promise<{ scritte: number }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const esistenti = await sql.query<{ id: string; email: string }>(`select "id", "email" from "user"`);
    const perMail = new Map(esistenti.map((row) => [row.email.trim().toLowerCase(), row.id]));
    const mappa = new Map<string, string>();
    for (const row of data.utenti) {
      const email = row.email.trim().toLowerCase();
      const gia = email ? perMail.get(email) : undefined;
      if (row.id && gia && gia !== row.id) mappa.set(row.id, gia);
    }
    const righe = data.righe
      .filter((row) => !(data.tabella === "user" && mappa.has(testoCopia(row.id))))
      .filter((row) => !(data.tabella === "account" && mappa.has(testoCopia(row.userId))))
      .map((row) => rimappaRiga(row, mappa));
    try {
      const scritte = await importaTabella(sql, data.tabella, righe);
      return { scritte };
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Caricamento non riuscito.";
      throw new Error(`Caricamento fermo su ${data.tabella}. ${message}`);
    }
  });

export type ModuloMancante = {
  chiave: string;
  formKey: string;
  data: string;
  autore: string;
  soggetto: string;
};

function oggettoCopia(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function giornoCopia(value: unknown): string {
  const text = testoCopia(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function secondoCopia(value: unknown): string {
  const text = testoCopia(value).trim();
  if (!text) return "";
  const time = Date.parse(text);
  if (Number.isNaN(time)) return text.slice(0, 19);
  return new Date(time).toISOString().slice(0, 19);
}

function istanteCopia(value: unknown): string {
  const text = testoCopia(value).trim();
  if (!text) return "";
  const time = Date.parse(text);
  if (Number.isNaN(time)) return "";
  return new Date(time).toISOString();
}

function payloadJson(value: unknown): string {
  const text = payloadCopia(value);
  if (!text) return "{}";
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return "{}";
    return text;
  } catch {
    return "{}";
  }
}

function ordinaCopia(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordinaCopia);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    out[key] = ordinaCopia((value as Record<string, unknown>)[key]);
  }
  return out;
}

function payloadCopia(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "string") {
    try {
      return JSON.stringify(ordinaCopia(JSON.parse(value)));
    } catch {
      return value;
    }
  }
  return JSON.stringify(ordinaCopia(value));
}

function firmaModulo(row: Record<string, unknown>, clubOk?: Set<number>): string {
  const club = Number(row.club_id);
  const clubNelFile = !clubOk || (Number.isInteger(club) && club > 0 && clubOk.has(club));
  return [
    testoCopia(row.form_key),
    testoCopia(row.subject_name).trim(),
    giornoCopia(row.dive_date),
    testoCopia(row.status),
    clubNelFile ? testoCopia(row.club_id) : "",
    secondoCopia(row.created_at),
    payloadCopia(row.payload),
  ].join("\u0001");
}

function leggiModuloCopia(value: unknown): Record<string, unknown> | null {
  const row = oggettoCopia(value);
  if (!row) return null;
  const formKey = testoCopia(row.form_key).trim();
  const status = testoCopia(row.status).trim();
  if (!formKey || (status !== "bozza" && status !== "inviato")) return null;
  return row;
}

async function clubPresenti(sql: Sql, moduli: unknown[]): Promise<Set<number>> {
  const ids = [...new Set(moduli.flatMap((item) => {
    const row = leggiModuloCopia(item);
    const id = Number(row?.club_id);
    return Number.isInteger(id) && id > 0 ? [id] : [];
  }))];
  if (!ids.length) return new Set();
  const trovati = await sql.query<{ id: number }>(`select id from club where id = any($1::int[])`, [ids]);
  return new Set(trovati.map((row) => Number(row.id)));
}

export const confrontaModuliUtente = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = oggettoCopia(input);
    const userId = testoCopia(raw?.userId).trim();
    const origineId = testoCopia(raw?.origineId).trim();
    const moduli = Array.isArray(raw?.moduli) ? raw.moduli : null;
    if (!userId || !moduli) throw new Error("Dati mancanti.");
    if (moduli.length > 2000) throw new Error("Il file ha troppi moduli.");
    return { userId, origineId, moduli };
  })
  .handler(async ({ context, data }): Promise<ModuloMancante[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const profilo = await loadProfile(sql, data.userId);
    if (!profilo) throw new Error("Account non trovato.");
    const presenti = await sql<{
      id: number;
      user_id: string;
      form_key: string;
      subject_name: string;
      dive_date: string | null;
      status: string;
      club_id: number | null;
      created_at: string;
      payload: unknown;
    }>`
      select id, user_id, form_key, subject_name, dive_date::text as dive_date, status, club_id,
             to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at, payload
      from submissions
      where user_id = ${data.userId}
    `;
    const firme = new Set(presenti.map((row) => firmaModulo(row)));
    const idPresenti = new Set(presenti.map((row) => Number(row.id)));
    const clubOk = await clubPresenti(sql, data.moduli);
    const mancanti: ModuloMancante[] = [];
    data.moduli.forEach((item, index) => {
      const row = leggiModuloCopia(item);
      if (!row) return;
      const origine = testoCopia(row.user_id);
      if (data.origineId && origine && origine !== data.origineId) return;
      const id = Number(row.id);
      if (Number.isInteger(id) && id > 0 && idPresenti.has(id)) return;
      if (firme.has(firmaModulo(row, clubOk))) return;
      const giorno = giornoCopia(row.dive_date) || giornoCopia(row.created_at);
      mancanti.push({
        chiave: String(index),
        formKey: testoCopia(row.form_key),
        data: giorno,
        autore: testoCopia(row.author_name),
        soggetto: testoCopia(row.subject_name),
      });
    });
    return mancanti;
  });

export const ripristinaModuliUtente = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = oggettoCopia(input);
    const userId = testoCopia(raw?.userId).trim();
    const moduli = Array.isArray(raw?.moduli) ? raw.moduli : null;
    if (!userId || !moduli || !moduli.length) throw new Error("Seleziona almeno un modulo.");
    if (moduli.length > 200) throw new Error("Ripristina al massimo 200 moduli per volta.");
    return { userId, moduli };
  })
  .handler(async ({ context, data }): Promise<{ ripristinati: number }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const profilo = await loadProfile(sql, data.userId);
    if (!profilo) throw new Error("Account non trovato.");
    const presenti = await sql<{
      id: number;
      form_key: string;
      subject_name: string;
      dive_date: string | null;
      status: string;
      club_id: number | null;
      created_at: string;
      payload: unknown;
    }>`
      select id, form_key, subject_name, dive_date::text as dive_date, status, club_id,
             to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at, payload
      from submissions
      where user_id = ${data.userId}
    `;
    const firme = new Set(presenti.map((row) => firmaModulo(row)));
    const idPresenti = new Set(presenti.map((row) => Number(row.id)));
    const clubOk = await clubPresenti(sql, data.moduli);
    let ripristinati = 0;
    for (const item of data.moduli) {
      const row = leggiModuloCopia(item);
      if (!row) continue;
      const id = Number(row.id);
      if (Number.isInteger(id) && id > 0 && idPresenti.has(id)) continue;
      const firma = firmaModulo(row, clubOk);
      if (firme.has(firma)) continue;
      const clubId = Number(row.club_id);
      const destinazione = Number.isInteger(clubId) && clubOk.has(clubId) ? clubId : null;
      const autore = testoCopia(row.author_name).trim() || `${profilo.cognome} ${profilo.nome}`.trim() || "Modulo";
      const soggetto = testoCopia(row.subject_name).trim() || "Modulo";
      const creato = istanteCopia(row.created_at);
      const aggiornato = istanteCopia(row.updated_at) || creato;
      const letto = istanteCopia(row.letto_il);
      const payload = payloadJson(row.payload);
      await sql`
        insert into submissions (user_id, author_name, form_key, subject_name, dive_date, status, payload, club_id, created_at, updated_at, letto_il)
        values (
          ${data.userId},
          ${autore.slice(0, 160)},
          ${testoCopia(row.form_key).slice(0, 80)},
          ${soggetto.slice(0, 160)},
          ${giornoCopia(row.dive_date) || null},
          ${testoCopia(row.status)},
          ${payload}::jsonb,
          ${destinazione},
          coalesce(${creato || null}::timestamptz, now()),
          coalesce(${aggiornato || null}::timestamptz, now()),
          ${letto || null}::timestamptz
        )
      `;
      firme.add(firma);
      ripristinati += 1;
    }
    return { ripristinati };
  });

export type AccountGestore = {
  id: string;
  email: string;
  nome: string;
  cognome: string;
  ruoloApp: string;
  ruolo: string;
  piano: string;
  provaFino: string;
  scuolaId: number | null;
  scuola: string;
  senzaProfilo: boolean;
};

export type DivingPiano = {
  id: number;
  nome: string;
  piano: string;
  provaFino: string;
  stato: string;
  mezzoNautico: boolean;
  /** Data in cui il diving ha caricato il PDF firmato delle clausole, vuota se manca. */
  clausoleFirmate: string;
  attivoFino: string;
};

export const elencoAbbonamenti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ account: AccountGestore[]; diving: DivingPiano[] }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const account = await sql<{
      id: string;
      email: string;
      nome: string | null;
      cognome: string | null;
      ruolo_app: string | null;
      ruolo: string | null;
      piano: string | null;
      prova_fino: string | null;
      scuola_id: number | null;
      scuola: string | null;
    }>`
      select u.id, u.email, p.nome, p.cognome, p.role as ruolo_app, p.ruolo, p.piano,
             p.prova_fino::text as prova_fino, p.club_id as scuola_id, c.nome as scuola
      from "user" u
      left join profiles p on p.user_id = u.id
      left join club c on c.id = p.club_id
      order by (p.ruolo is null) desc, p.cognome nulls last, u.email
    `;
    const diving = await sql<{ id: number; nome: string; piano: string | null; prova_fino: string | null; attivo_fino: string | null; stato: string; mezzo_nautico: boolean | string | null; clausole: string | null }>`
      select id, nome, piano, prova_fino::text as prova_fino, attivo_fino::text as attivo_fino, stato, mezzo_nautico,
             (select to_char(max(a.caricato_il) at time zone 'Europe/Rome', 'DD/MM/YYYY') from approvazioni_clausole a where a.club_id = club.id) as clausole
      from club
      order by nome, id
    `;
    return {
      account: account.map((row) => ({
        id: row.id,
        email: row.email,
        nome: row.nome ?? "",
        cognome: row.cognome ?? "",
        ruoloApp: row.ruolo_app ?? "",
        ruolo: row.ruolo ?? "",
        piano: row.piano ?? "",
        provaFino: row.prova_fino ?? "",
        scuolaId: row.scuola_id == null ? null : Number(row.scuola_id),
        scuola: row.scuola ?? "",
        senzaProfilo: row.ruolo_app == null,
      })),
      diving: diving.map((row) => ({
        id: Number(row.id),
        nome: row.nome,
        piano: row.piano ?? "",
        provaFino: row.prova_fino ?? "",
        stato: row.stato,
        mezzoNautico: row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico),
        clausoleFirmate: row.clausole ?? "",
        attivoFino: (row.attivo_fino ?? "").slice(0, 10),
      })),
    };
  });

export const scaricaDatiAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ nome: string; cognome: string; email: string; ruolo: string; registrato: string; stato: "attivo" | "trial" | "scaduto" }[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const oggi = todayRome();
    const rows = await sql<{
      email: string;
      nome: string | null;
      cognome: string | null;
      ruolo_app: string | null;
      ruolo: string | null;
      piano: string | null;
      prova_fino: string | null;
      creato: string;
      scuola_piano: string | null;
      scuola_prova: string | null;
    }>`
      select u.email, p.nome, p.cognome, p.role as ruolo_app, p.ruolo, p.piano,
             p.prova_fino::text as prova_fino,
             to_char(u."createdAt", 'YYYY-MM-DD') as creato,
             c.piano as scuola_piano, c.prova_fino::text as scuola_prova
      from "user" u
      left join profiles p on p.user_id = u.id
      left join club c on c.id = p.club_id
      order by u."createdAt", u.email
    `;
    return rows.map((row) => ({
      nome: row.nome ?? "",
      cognome: row.cognome ?? "",
      email: row.email,
      ruolo: etichettaRuoloAccount(row.ruolo_app, row.ruolo),
      registrato: (row.creato ?? "").slice(0, 10),
      stato: statoAccount({
        oggi,
        ruoloApp: row.ruolo_app ?? "",
        ruolo: row.ruolo ?? "",
        piano: row.piano ?? "",
        provaFino: (row.prova_fino ?? "").slice(0, 10),
        scuolaPiano: row.scuola_piano ?? "",
        scuolaProva: (row.scuola_prova ?? "").slice(0, 10),
      }),
    }));
  });

function etichettaRuoloAccount(ruoloApp: string | null, ruolo: string | null): string {
  if (ruoloApp === "piattaforma") return "Gestore";
  if (ruolo === "sub") return "Subacqueo";
  if (ruolo === "staff") return "Staff";
  if (ruolo === "titolare") return "Titolare";
  return "";
}

function statoAccount(input: {
  oggi: string;
  ruoloApp: string;
  ruolo: string;
  piano: string;
  provaFino: string;
  scuolaPiano: string;
  scuolaProva: string;
}): "attivo" | "trial" | "scaduto" {
  if (input.ruoloApp === "piattaforma") return "attivo";
  if (input.ruolo === "sub") {
    if (input.piano === "pro") return "attivo";
    if (input.piano === "trial" && entroProva(input.oggi, input.provaFino)) return "trial";
    return "scaduto";
  }
  if (input.ruolo === "staff" || input.ruolo === "titolare") {
    if (input.scuolaPiano === "active") return "attivo";
    if (input.scuolaPiano === "trial" && entroProva(input.oggi, input.scuolaProva)) return "trial";
    return "scaduto";
  }
  return "scaduto";
}

export const impostaAccountAbbonamento = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = asText(raw.id).trim();
    const ruolo = asText(raw.ruolo);
    const piano = asText(raw.piano);
    const provaFino = asText(raw.provaFino).slice(0, 10);
    const scuolaId = Number(raw.scuolaId);
    if (!id) throw new Error("Account mancante.");
    if (ruolo !== "sub" && ruolo !== "staff" && ruolo !== "titolare") throw new Error("Scegli sub, staff o titolare.");
    if (provaFino && !/^\d{4}-\d{2}-\d{2}$/.test(provaFino)) throw new Error("Data non valida.");
    if (ruolo === "staff" && piano) throw new Error("Lo staff non ha un piano proprio.");
    if (ruolo === "sub" && piano !== "trial" && piano !== "free" && piano !== "pro") throw new Error("Scegli trial, free o pro.");
    if (ruolo === "staff" && (!Number.isInteger(scuolaId) || scuolaId <= 0)) throw new Error("Scegli il diving dello staff.");
    return { id, ruolo, piano, provaFino, scuolaId: Number.isInteger(scuolaId) && scuolaId > 0 ? scuolaId : 0 };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const presenti = await sql<{ user_id: string; role: string }>`select user_id, role from profiles where user_id = ${data.id}`;
    if (!presenti[0]) throw new Error("Questo account non ha un profilo. Non ne creo uno nuovo.");
    if (presenti[0].role === "piattaforma") throw new Error("Il gestore è esente. Non ha una scadenza.");
    if (data.ruolo === "sub") {
      const rows = await sql<{ user_id: string }>`
        update profiles
        set ruolo = 'sub', piano = ${data.piano}, prova_fino = ${data.provaFino || null}
        where user_id = ${data.id}
        returning user_id
      `;
      if (!rows[0]) throw new Error("Account non aggiornato.");
      return { ok: true };
    }
    if (data.ruolo === "staff") {
      await assertPostoStaff(sql, data.scuolaId, data.id);
      const rows = await sql<{ user_id: string }>`
        with scelto as (
          select id from club where id = ${data.scuolaId}
        ),
        upd as (
          update profiles
          set ruolo = 'staff', piano = null, prova_fino = null, club_id = (select id from scelto)
          where user_id = ${data.id}
            and exists (select 1 from scelto)
          returning user_id, club_id
        )
        insert into staff_membri (user_id, club_id)
        select user_id, club_id from upd
        on conflict do nothing
        returning user_id
      `;
      if (!rows[0]) {
        const gia = await sql<{ user_id: string }>`
          select user_id from profiles where user_id = ${data.id} and ruolo = 'staff' and club_id = ${data.scuolaId}
        `;
        if (!gia[0]) throw new Error("Account non aggiornato. La scuola non c'è, non ho cambiato nulla.");
      }
      return { ok: true };
    }
    if (data.scuolaId) {
      const scuole = await sql<{ id: number }>`select id from club where id = ${data.scuolaId}`;
      if (!scuole[0]) throw new Error("Scuola non trovata. Non ho cambiato l'account.");
    }
    const rows = await sql<{ user_id: string }>`
      update profiles
      set ruolo = 'titolare',
          piano = null,
          prova_fino = null,
          club_id = coalesce(${data.scuolaId || null}, club_id)
      where user_id = ${data.id}
      returning user_id
    `;
    if (!rows[0]) throw new Error("Account non aggiornato.");
    return { ok: true };
  });

export const impostaPianoDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const piano = asText(raw.piano);
    const provaFino = asText(raw.provaFino).slice(0, 10);
    const attivoFino = asText(raw.attivoFino).slice(0, 10);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    if (piano !== "trial" && piano !== "active" && piano !== "sospeso") throw new Error("Scegli trial, active o sospeso.");
    if (provaFino && !/^\d{4}-\d{2}-\d{2}$/.test(provaFino)) throw new Error("Data non valida.");
    // 25/12/2026: un piano attivo senza data non scadrebbe mai.
    if (piano === "active" && !/^\d{4}-\d{2}-\d{2}$/.test(attivoFino)) throw new Error("Per il piano attivo scrivi fino a quando vale.");
    return { id, piano, provaFino, attivoFino };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    if (data.piano === "active") {
      // Termini 18.3: un diving passa ad «active» solo con il PDF firmato delle clausole.
      const prima = await sql<{ piano: string | null }>`select piano from club where id = ${data.id}`;
      const firmate = await sql<{ id: number }>`select id from approvazioni_clausole where club_id = ${data.id} limit 1`;
      if (prima[0]?.piano !== "active" && firmate.length === 0) {
        throw new Error("Prima il diving deve caricare il PDF firmato delle clausole (Profilo, Dati del diving).");
      }
    }
    const rows = await sql<{ id: number }>`
      update club
      set piano = ${data.piano}, prova_fino = ${data.provaFino || null},
          attivo_fino = case when ${data.piano} = 'active' then ${data.attivoFino || null}::date else attivo_fino end
      where id = ${data.id}
      returning id
    `;
    if (!rows[0]) throw new Error("Diving non aggiornato.");
    return { ok: true };
  });

export const listScuole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ScuolaAffiliata[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{
      id: number;
      nome: string;
      sede: string;
      email: string;
      telefono: string;
      stato: string;
      allievi: number;
      schede: number;
      staff: number;
      creato: string;
      has_logo: boolean | string | null;
      senza_titolare: boolean | string | null;
      mezzo_nautico: boolean | string | null;
      posti_extra: number | null;
      posti_limite: number | null;
      piano: string | null;
      prova_fino: string | null;
    }>`
      select c.id, c.nome, c.sede, c.piano, c.prova_fino::text as prova_fino, c.email, c.telefono, c.stato,
             to_char(c.creato_il, 'YYYY-MM-DD') as creato,
             (c.logo_data is not null and c.logo_data <> '') as has_logo,
             (c.owner_user_id is null and c.co_owner_user_id is null) as senza_titolare,
             c.mezzo_nautico, (select count(*)::int from club_posti_extra x where x.club_id = c.id and x.fino >= current_date) as posti_extra, c.posti_limite,
             (select count(distinct s.user_id)::int from submissions s join profiles p on p.user_id = s.user_id where s.club_id = c.id and s.status = 'inviato' and p.role = 'subacqueo') as allievi,
             (select count(*)::int from submissions s where s.club_id = c.id and s.status = 'inviato') as schede,
             (select count(*)::int from staff_membri m where m.club_id = c.id and m.user_id is distinct from c.owner_user_id and m.user_id is distinct from c.co_owner_user_id) as staff
      from club c
      order by c.creato_il desc, c.id desc
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      sede: row.sede,
      email: row.email,
      telefono: row.telefono,
      stato: row.stato === "sospesa" ? "sospesa" : "attiva",
      allievi: Number(row.allievi ?? 0),
      schede: Number(row.schede ?? 0),
      staff: Number(row.staff ?? 0),
      creato: row.creato,
      hasLogo: asBool(row.has_logo),
      senzaTitolare: asBool(row.senza_titolare),
      mezzoNautico: row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico),
      postiExtra: Number(row.posti_extra ?? 0),
      postiLimite: row.posti_limite == null ? null : Number(row.posti_limite),
      inProva: provaClubAperta({ piano: row.piano, prova_fino: row.prova_fino }, todayRome()),
    }));
  });

export const openOwnDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const nome = asText(raw.nome).trim().slice(0, 120);
    const sede = asText(raw.sede).trim().slice(0, 160);
    if (nome.length < 2) throw new Error("Indica il nome del diving.");
    return { nome, sede };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (!profile.clubId) {
      const id = await openSchool(sql, context.userId, data.nome, data.sede);
      await sql`update profiles set club_id = ${id} where user_id = ${context.userId}`;
    }
    return pack(sql, context.userId);
  });

export const setScuolaStato = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const id = Number(raw.id);
    const stato = asText(raw.stato);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    if (stato !== "attiva" && stato !== "sospesa") throw new Error("Stato non valido.");
    return { id, stato };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const club = await loadClubById(sql, data.id);
    if (!club) throw new Error("Diving non trovato.");
    await sql`update club set stato = ${data.stato} where id = ${data.id}`;
    return { ok: true };
  });

export const eliminaScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const club = await loadClubById(sql, data.id);
    if (!club) throw new Error("Diving non trovato.");
    const staff = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri
      where club_id = ${data.id}
        and user_id is distinct from ${club.owner_user_id}
        and user_id is distinct from ${club.co_owner_user_id}
    `;
    if (Number(staff[0]?.n ?? 0) > 0) throw new Error("Questa scuola ha dello staff. Non si cancella finché ci sono guide.");
    const orfana = !club.owner_user_id && !club.co_owner_user_id;
    const richieste = await sql<{ id: number }>`
      select id from chiusure_scuola where club_id = ${data.id} and stato = 'in-attesa' limit 1
    `;
    if (!richieste[0] && !orfana) throw new Error("Nessuna richiesta di chiusura da questa scuola.");
    // Tutto in una sola istruzione e nel cestino per 30 giorni (25/12/2026): o si toglie tutto o niente,
    // e il gestore può rimettere il diving com'era. I profili tornano subacquei come prima.
    const c = data.id;
    const io = await loadProfile(sql, context.userId);
    const uscite = (p: (v: unknown) => string) => `uscita_id in (select id from uscite where club_id = ${p(c)})`;
    const schede = (p: (v: unknown) => string) => `submission_id in (select id from submissions where club_id = ${p(c)})`;
    const chi = (p: (v: unknown) => string) =>
      `p.club_id = ${p(c)} or p.user_id = ${p(club.owner_user_id ?? "")} or p.user_id = ${p(club.co_owner_user_id ?? "")}`;
    await mettiNelCestino(sql, {
      userId: context.userId,
      clubId: c,
      tipo: "diving",
      titolo: club.nome ?? "",
      eliminatoDa: [io?.nome, io?.cognome].filter(Boolean).join(" "),
      parti: [
        { tabella: "notification_reads", dove: (p) => `notification_id in (select id from notifications where club_id = ${p(c)})` },
        { tabella: "notifications", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "scheda_aperture", dove: schede },
        { tabella: "scheda_modifiche", dove: schede },
        { tabella: "scheda_versioni", dove: schede },
        { tabella: "submissions", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "uscita_appello", dove: uscite },
        { tabella: "uscita_righe", dove: uscite },
        { tabella: "uscita_gruppi", dove: uscite },
        { tabella: "verbali_uscita_versioni", dove: uscite },
        { tabella: "verbali_uscita", dove: uscite },
        { tabella: "uscite", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "imbarcazioni", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "staff_membri", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "club", dove: (p) => `id = ${p(c)}` },
        { tabella: "chiusure_scuola", dove: (p) => `club_id = ${p(c)}` },
      ],
      foto: [{ chiave: "_profili", select: (p) => `select p.user_id, p.role, p.club_id from profiles p where ${chi(p)}` }],
      extra: [
        (p) => `update profiles p
          set role = case
                when p.role = 'piattaforma' then 'piattaforma'
                when exists (select 1 from staff_membri m where m.user_id = p.user_id and m.club_id <> ${p(c)}) then 'istruttore'
                else 'subacqueo'
              end,
              club_id = (
                select m.club_id from staff_membri m
                where m.user_id = p.user_id and m.club_id <> ${p(c)}
                order by m.club_id
                limit 1
              )
          where ${chi(p)}
          returning 1`,
      ],
    });
    return { ok: true };
  });

export const tieniScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number }>`
      update chiusure_scuola set stato = 'tenuta'
      where club_id = ${data.id} and stato = 'in-attesa'
      returning id
    `;
    if (!rows[0]) throw new Error("Nessuna richiesta di chiusura da questa scuola.");
    return { ok: true };
  });

export type RichiestaMezzo = { id: number; nome: string; sede: string };

export const listRichiesteMezzo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<RichiestaMezzo[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number; nome: string; sede: string }>`
      select id, nome, sede from club
      where mezzo_richiesto = true and mezzo_nautico = false
      order by id desc
    `;
    return rows.map((row) => ({ id: Number(row.id), nome: row.nome, sede: row.sede }));
  });

export const chiediMezzoNautico = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare può chiedere il mezzo nautico.");
    if (club.mezzo_nautico == null ? true : asBool(club.mezzo_nautico)) throw new Error("Questo diving ha già il mezzo nautico.");
    if (asBool(club.mezzo_richiesto)) throw new Error("Richiesta già inviata.");
    await sql`update club set mezzo_richiesto = true where id = ${club.id}`;
    const titolo = "Richiesta mezzo nautico";
    const corpo = `${club.nome} · ${profile.nome} ${profile.cognome}`.replace(/\s+/g, " ").trim();
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id)
      values (null, ${titolo}, ${corpo}, 'piattaforma', null, ${context.userId}, null)
    `;
    const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
    await pushUsers(sql, gestori.map((row) => row.user_id), titolo, corpo, "/");
    return { ok: true };
  });

export const confermaMezzoNautico = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number }>`
      update club set mezzo_nautico = true, mezzo_richiesto = false
      where id = ${data.id} and mezzo_nautico = false
      returning id
    `;
    if (!rows[0]) throw new Error("Nessuna scuola da sbloccare.");
    return { ok: true };
  });

export const impostaMezzoNautico = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    if (raw.attivo !== true && raw.attivo !== false) throw new Error("Scelta non valida.");
    return { id, attivo: raw.attivo === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number }>`
      update club set mezzo_nautico = ${data.attivo}, mezzo_richiesto = false
      where id = ${data.id}
      returning id
    `;
    if (!rows[0]) throw new Error("Diving non trovato.");
    return { ok: true };
  });

export type ChiusuraScuola = {
  id: number;
  clubId: number;
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  scuola: string;
  creato: string;
};

export const listChiusure = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ChiusuraScuola[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{
      id: number;
      club_id: number;
      nome: string;
      cognome: string;
      telefono: string;
      email: string;
      scuola: string;
      creato: string;
    }>`
      select id, club_id, nome, cognome, telefono, email, scuola, to_char(creato_il, 'YYYY-MM-DD') as creato
      from chiusure_scuola
      where stato = 'in-attesa'
      order by id desc
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      clubId: Number(row.club_id),
      nome: row.nome,
      cognome: row.cognome,
      telefono: row.telefono,
      email: row.email,
      scuola: row.scuola,
      creato: row.creato,
    }));
  });

export const updateCodiceGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const codice = asText((input as Record<string, unknown>).codice).trim().slice(0, 40);
    if (codice.length < 8) throw new Error("Il codice gestore deve avere almeno 8 caratteri.");
    return { codice };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    await sql`update platform set codice = ${data.codice} where id = 1`;
    return { ok: true };
  });
