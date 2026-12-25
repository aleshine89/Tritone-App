/**
 * Cestino di 30 giorni (migrations/0096). Eliminare sposta le righe qui in una sola istruzione SQL
 * (o tutto o niente); ripristinare le rimette al loro posto, sempre in una sola istruzione.
 */
import type { Sql } from "@/lib/db";

export const GIORNI_CESTINO = 30;

/** Una tabella da svuotare: la condizione usa i segnaposto dati da `p(valore)`. */
export type ParteCestino = { tabella: string; dove: (p: (valore: unknown) => string) => string };

/** Righe da ricordare senza toglierle (es. il ruolo dei profili prima di chiudere un diving). */
export type FotoCestino = { chiave: string; select: (p: (valore: unknown) => string) => string };

/** Solo nomi semplici: le tabelle sono scritte nel codice, mai prese da chi chiama. */
const NOME = /^[a-z_][a-z0-9_]*$/;

export async function mettiNelCestino(
  sql: Sql,
  voce: {
    userId: string;
    clubId?: number | null;
    tipo: string;
    titolo: string;
    eliminatoDa: string;
    parti: ParteCestino[];
    foto?: FotoCestino[];
    /** Istruzioni extra nella stessa istruzione SQL (es. aggiornare i profili), con la loro CTE. */
    extra?: Array<(p: (valore: unknown) => string) => string>;
  },
): Promise<{ id: number; tolte: Record<string, number> }> {
  const params: unknown[] = [];
  const p = (valore: unknown) => {
    params.push(valore);
    return `$${params.length}`;
  };
  const cte: string[] = [];
  const json: string[] = [];
  const conti: string[] = [];
  voce.parti.forEach((parte, i) => {
    if (!NOME.test(parte.tabella)) throw new Error("Tabella non valida.");
    cte.push(`d${i} as (delete from ${parte.tabella} where ${parte.dove(p)} returning *)`);
    json.push(`'${parte.tabella}', coalesce((select jsonb_agg(to_jsonb(d${i})) from d${i}), '[]'::jsonb)`);
    conti.push(`'${parte.tabella}', (select count(*) from d${i})`);
  });
  (voce.foto ?? []).forEach((foto, i) => {
    if (!NOME.test(foto.chiave)) throw new Error("Chiave non valida.");
    cte.push(`f${i} as (${foto.select(p)})`);
    json.push(`'${foto.chiave}', coalesce((select jsonb_agg(to_jsonb(f${i})) from f${i}), '[]'::jsonb)`);
  });
  (voce.extra ?? []).forEach((pezzo, i) => {
    cte.push(`x${i} as (${pezzo(p)})`);
  });
  const userId = p(voce.userId);
  const clubId = p(voce.clubId ?? null);
  const tipo = p(voce.tipo);
  const titolo = p(voce.titolo.slice(0, 200));
  const da = p(voce.eliminatoDa.slice(0, 120));
  const testo = `with ${cte.join(",\n")},
    ins as (
      insert into cestino (user_id, club_id, tipo, titolo, righe, eliminato_da)
      values (${userId}, ${clubId}::integer, ${tipo}, ${titolo}, jsonb_build_object(${json.join(", ")}), ${da})
      returning id
    )
    select (select id from ins) as id, jsonb_build_object(${conti.join(", ")}) as tolte`;
  const rows = await sql.query<{ id: number; tolte: Record<string, number> | string }>(testo, params);
  const riga = rows[0];
  const tolte = typeof riga?.tolte === "string" ? (JSON.parse(riga.tolte) as Record<string, number>) : (riga?.tolte ?? {});
  return { id: Number(riga?.id ?? 0), tolte };
}

/** Cancella davvero quello che è nel cestino da più di 30 giorni. */
export async function svuotaVecchi(sql: Sql): Promise<void> {
  await sql.query(`delete from cestino where eliminato_il < now() - ($1::int * interval '1 day')`, [GIORNI_CESTINO]);
}

/**
 * Rimette al loro posto le righe di una voce, nell'ordine dato (prima i genitori), e toglie la voce.
 * Le colonne sono quelle salvate che la tabella ha ancora: una colonna aggiunta dopo prende il suo valore di partenza.
 */
export async function rimettiDalCestino(
  sql: Sql,
  id: number,
  ordine: string[],
  dopo?: (righe: Record<string, unknown[]>, p: (valore: unknown) => string) => string[],
): Promise<void> {
  const voci = await sql<{ righe: Record<string, unknown[]> | string }>`select righe from cestino where id = ${id}`;
  if (!voci[0]) throw new Error("Non è più nel cestino.");
  const righe = (typeof voci[0].righe === "string" ? JSON.parse(voci[0].righe) : voci[0].righe) as Record<string, unknown[]>;
  const tabelle = ordine.filter((t) => Array.isArray(righe[t]) && righe[t].length > 0);
  for (const t of tabelle) if (!NOME.test(t)) throw new Error("Tabella non valida.");
  const colonne = tabelle.length
    ? await sql<{ table_name: string; column_name: string }>`
        select table_name, column_name from information_schema.columns
        where table_schema = current_schema() and table_name = any(${tabelle}::text[])
          and is_generated = 'NEVER'
      `
    : [];
  const params: unknown[] = [];
  const p = (valore: unknown) => {
    params.push(valore);
    return `$${params.length}`;
  };
  const cte: string[] = [];
  tabelle.forEach((t, i) => {
    const salvate = new Set<string>();
    for (const r of righe[t]) for (const k of Object.keys(r as Record<string, unknown>)) salvate.add(k);
    const cols = colonne.filter((c) => c.table_name === t && salvate.has(c.column_name)).map((c) => c.column_name);
    if (!cols.length) return;
    const lista = cols.map((c) => `"${c}"`).join(", ");
    cte.push(`r${i} as (insert into ${t} (${lista}) select ${lista} from jsonb_populate_recordset(null::${t}, ${p(JSON.stringify(righe[t]))}::jsonb) returning 1)`);
  });
  (dopo?.(righe, p) ?? []).forEach((pezzo, i) => cte.push(`a${i} as (${pezzo})`));
  cte.push(`via as (delete from cestino where id = ${p(id)} returning 1)`);
  await sql.query(`with ${cte.join(",\n")} select (select count(*) from via) as n`, params);
}
