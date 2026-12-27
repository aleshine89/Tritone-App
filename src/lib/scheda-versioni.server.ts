import { createHash } from "node:crypto";
import { getRequest } from "@tanstack/react-start/server";
import type { Sql } from "@/lib/db";
import type { FormDef } from "@/lib/forms";
import { testoDaImprontare, testoDelModulo, type MotivoVersione, type VersionePrima } from "@/lib/scheda-versioni";

/**
 * Registro delle versioni dei moduli inviati (vedi scheda-versioni.ts e migrations/0101).
 * MUST keep the `.server` suffix: imports `@tanstack/react-start/server` and `node:crypto`.
 */

function sha256(testo: string): string {
  return createHash("sha256").update(testo, "utf8").digest("hex");
}

/** Il browser e il telefono da cui arriva il salvataggio. Niente indirizzo IP, come per la firma della guida (sua scelta, 24/12/2026). */
function browserDellaRichiesta(): string {
  try {
    return (getRequest()?.headers.get("user-agent") ?? "").slice(0, 400);
  } catch {
    return "";
  }
}

function comeTesti(valore: unknown): Record<string, string> {
  let fonte: unknown = valore;
  if (typeof valore === "string") {
    try {
      fonte = JSON.parse(valore);
    } catch {
      fonte = {};
    }
  }
  const dati: Record<string, string> = {};
  if (!fonte || typeof fonte !== "object") return dati;
  for (const [chiave, voce] of Object.entries(fonte as Record<string, unknown>)) if (typeof voce === "string") dati[chiave] = voce;
  return dati;
}

/**
 * Da chiamare PRIMA di riscrivere un modulo già inviato: il contenuto che sta per essere sostituito resta conservato.
 * Se il modulo è stato inviato prima del 26/12/2026 non ha ancora nessuna versione: si scrive adesso la «trovata».
 */
export async function conservaVersione(sql: Sql, submissionId: number): Promise<void> {
  const righe = await sql<{ payload: unknown; form_key: string; updated_at: string | null }>`
    select payload, form_key, to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_at
    from submissions where id = ${submissionId} and status = 'inviato'
  `;
  const riga = righe[0];
  if (!riga) return;
  const json = JSON.stringify(comeTesti(riga.payload));
  const messa = await sql<{ id: number }>`
    update scheda_versioni set payload = ${json}::jsonb
    where submission_id = ${submissionId} and payload is null
      and numero = (select max(numero) from scheda_versioni where submission_id = ${submissionId})
    returning id
  `;
  if (messa[0]) return;
  await sql`
    insert into scheda_versioni (submission_id, numero, motivo, salvata_il, form_key, impronta, payload)
    select ${submissionId}, 1, 'trovata', coalesce(${riga.updated_at}::timestamptz, now()), ${riga.form_key},
           ${sha256(testoDaImprontare(comeTesti(riga.payload)))}, ${json}::jsonb
    where not exists (select 1 from scheda_versioni where submission_id = ${submissionId})
  `;
}

/**
 * Da chiamare DOPO aver salvato un modulo come inviato: scrive la versione nuova con chi, quando (ora del server),
 * il browser, l'impronta del contenuto e quella del testo del modulo. Il contenuto resta in `submissions`:
 * qui arriva solo quando una correzione lo sostituisce.
 */
export async function registraVersione(
  sql: Sql,
  versione: { submissionId: number; motivo: Exclude<MotivoVersione, "trovata">; userId: string; nome: string; form: FormDef; payload: Record<string, string> },
): Promise<void> {
  await sql`
    insert into scheda_versioni (submission_id, numero, motivo, user_id, nome, user_agent, form_key, modulo_impronta, impronta)
    select ${versione.submissionId}, coalesce(max(numero), 0) + 1, ${versione.motivo}, ${versione.userId}, ${versione.nome.slice(0, 200)},
           ${browserDellaRichiesta()}, ${versione.form.key}, ${sha256(testoDelModulo(versione.form))}, ${sha256(testoDaImprontare(versione.payload))}
    from scheda_versioni where submission_id = ${versione.submissionId}
  `;
}

/** Le versioni di prima che si possono riaprire, dalla più recente. */
export async function versioniPrima(sql: Sql, submissionId: number): Promise<VersionePrima[]> {
  const righe = await sql<{ numero: number; motivo: MotivoVersione; salvata_il: string }>`
    select numero, motivo, to_char(salvata_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as salvata_il
    from scheda_versioni
    where submission_id = ${submissionId} and payload is not null
    order by numero desc
    limit 40
  `;
  return righe.map((riga) => ({ numero: Number(riga.numero), motivo: riga.motivo, salvataIl: riga.salvata_il }));
}

/** Il contenuto di una versione di prima, com'era salvato. */
export async function contenutoVersione(
  sql: Sql,
  submissionId: number,
  numero: number,
): Promise<{ payload: Record<string, string>; motivo: MotivoVersione; salvataIl: string } | null> {
  const righe = await sql<{ payload: unknown; motivo: MotivoVersione; salvata_il: string }>`
    select payload, motivo, to_char(salvata_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as salvata_il
    from scheda_versioni
    where submission_id = ${submissionId} and numero = ${numero} and payload is not null
    limit 1
  `;
  const riga = righe[0];
  return riga ? { payload: comeTesti(riga.payload), motivo: riga.motivo, salvataIl: riga.salvata_il } : null;
}
