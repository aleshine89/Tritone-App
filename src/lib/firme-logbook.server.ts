import { createHash } from "node:crypto";
import { getRequest } from "@tanstack/react-start/server";
import type { Sql } from "@/lib/db";
import { datiFirmati, testoDaImprontare, type DatiFirmati, type TipoFirma } from "@/lib/firme-logbook";

/**
 * Registro delle firme della guida (vedi firme-logbook.ts e migrations/0095).
 * MUST keep the `.server` suffix: imports `@tanstack/react-start/server` and `node:crypto`.
 */

function sha256(testo: string): string {
  return createHash("sha256").update(testo, "utf8").digest("hex");
}

/** Il browser e il telefono da cui arriva la firma. Niente indirizzo IP (sua scelta, 24/12/2026). */
function browserDellaRichiesta(): string {
  try {
    return (getRequest()?.headers.get("user-agent") ?? "").slice(0, 400);
  } catch {
    return "";
  }
}

type RigaFirmata = {
  user_id: string;
  dive_date: string;
  site: string;
  dive_time: string | null;
  ora_fine: string | null;
  depth_m: string | null;
  profondita_prevista: string | null;
  autorespiratore: string | null;
  mix: string | null;
  brevetto: string | null;
  centro: string | null;
  guida_nome: string | null;
  guida_firma: string | null;
};

/** I dati firmati di un'immersione come stanno nel database. */
export function datiDaRiga(riga: Omit<RigaFirmata, "user_id" | "guida_firma">): DatiFirmati {
  return datiFirmati({
    data: riga.dive_date,
    localita: riga.site,
    ora: riga.dive_time,
    oraFine: riga.ora_fine,
    profondita: riga.depth_m,
    profonditaPrevista: riga.profondita_prevista,
    autorespiratore: riga.autorespiratore,
    miscela: riga.mix,
    brevetto: riga.brevetto,
    centro: riga.centro,
    guidaNome: riga.guida_nome,
  });
}

export async function leggiRigaFirmata(sql: Sql, entryId: number): Promise<RigaFirmata | null> {
  const righe = await sql<RigaFirmata>`
    select user_id, dive_date::text as dive_date, site, dive_time, ora_fine, depth_m, profondita_prevista,
           autorespiratore, mix, brevetto, centro, guida_nome, guida_firma
    from logbook_entries
    where id = ${entryId}
    limit 1
  `;
  return righe[0] ?? null;
}

/**
 * Da chiamare subito dopo aver scritto la firma in logbook_entries: salva chi, quando, con quale browser
 * e l'impronta di quello che è stato firmato, e segna l'immersione come firmata (verificata o sul posto).
 * Se la stessa firma sugli stessi dati è già registrata (stesso invio ripetuto dal telefono), non la duplica.
 */
export async function registraFirma(
  sql: Sql,
  firma: { entryId: number; tipo: TipoFirma; guidaUserId: string | null; convalidaId?: number | null; viaggioGruppoId?: number | null },
): Promise<void> {
  const riga = await leggiRigaFirmata(sql, firma.entryId);
  if (!riga || !(riga.guida_firma ?? "")) return;
  const dati = datiDaRiga(riga);
  const firmaSha = sha256(riga.guida_firma ?? "");
  const impronta = sha256(
    testoDaImprontare({ entryId: firma.entryId, sub: riga.user_id, tipo: firma.tipo, guida: firma.guidaUserId ?? "", dati, firmaSha }),
  );
  const uguale = await sql<{ id: number }>`
    select id from logbook_firme where entry_id = ${firma.entryId} and impronta = ${impronta} and stato = 'valida' limit 1
  `;
  if (uguale[0]) return;
  await sql`
    update logbook_firme set stato = 'superata', superata_il = now(), motivo = 'nuova firma'
    where entry_id = ${firma.entryId} and stato = 'valida'
  `;
  const nuova = await sql<{ id: number }>`
    insert into logbook_firme (entry_id, sub_user_id, tipo, guida_user_id, guida_nome, user_agent, impronta, firma_sha, dati, convalida_id, viaggio_gruppo_id)
    values (
      ${firma.entryId}, ${riga.user_id}, ${firma.tipo}, ${firma.guidaUserId}, ${dati.guidaNome}, ${browserDellaRichiesta()},
      ${impronta}, ${firmaSha}, ${JSON.stringify(dati)}::jsonb, ${firma.convalidaId ?? null}, ${firma.viaggioGruppoId ?? null}
    )
    returning id
  `;
  await sql`update logbook_entries set firma_tipo = ${firma.tipo}, firma_id = ${Number(nuova[0]?.id) || null} where id = ${firma.entryId}`;
}

/**
 * Correzione dopo la firma: la firma si toglie dall'immersione, ma la sua registrazione resta
 * (con i dati firmati e l'impronta), segnata «superata» con data e motivo. Poi la guida firma di nuovo.
 */
export async function togliFirmaPerCorrezione(sql: Sql, entryId: number, userId: string): Promise<boolean> {
  const tolta = await sql<{ id: number }>`
    update logbook_entries
    set guida_firma = '', guida_nome = '', firma_tipo = '', firma_id = null, updated_at = now()
    where id = ${entryId} and user_id = ${userId} and coalesce(guida_firma, '') <> ''
    returning id
  `;
  if (!tolta[0]) return false;
  await sql`
    update logbook_firme set stato = 'superata', superata_il = now(), motivo = 'correzione del sub'
    where entry_id = ${entryId} and stato = 'valida'
  `;
  // Firme fatte prima del registro: resta comunque traccia della correzione.
  await sql`
    insert into logbook_firme (entry_id, sub_user_id, tipo, guida_user_id, guida_nome, user_agent, impronta, firma_sha, dati, stato, superata_il, motivo, firmato_il)
    select ${entryId}, ${userId}, 'precedente', null, '', '', '', '', '{}'::jsonb, 'superata', now(), 'correzione del sub (firma precedente al registro)', now()
    where not exists (select 1 from logbook_firme where entry_id = ${entryId})
  `;
  await sql`update logbook_convalide set stato = 'corretta' where entry_id = ${entryId} and stato = 'firmata'`;
  return true;
}
