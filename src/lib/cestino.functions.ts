import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { GIORNI_CESTINO, rimettiDalCestino, svuotaVecchi } from "@/lib/cestino.server";

// Cestino di 30 giorni (25/12/2026): elenco e ripristino. Eliminare passa da mettiNelCestino nelle singole funzioni.

export type VoceCestino = {
  id: number;
  tipo: string;
  titolo: string;
  eliminatoIl: string;
  scadeIl: string;
  eliminatoDa: string;
  delCentro: boolean;
};

/** In che ordine rimettere le tabelle: prima i genitori, poi le righe collegate. */
const ORDINE: Record<string, string[]> = {
  immersione: ["logbook_entries", "logbook_photos", "logbook_voice", "logbook_firme"],
  brevetto: ["brevetti"],
  documento: ["documenti_personali"],
  pezzo: ["kit_personale"],
  file: ["tool_files"],
  scheda: ["submissions", "scheda_modifiche", "scheda_aperture", "scheda_versioni"],
  diving: [
    "club",
    "imbarcazioni",
    "uscite",
    "uscita_gruppi",
    "uscita_righe",
    "uscita_appello",
    "verbali_uscita",
    "verbali_uscita_versioni",
    "submissions",
    "scheda_aperture",
    "scheda_modifiche",
    "scheda_versioni",
    "notifications",
    "notification_reads",
    "staff_membri",
    "chiusure_scuola",
  ],
};

type Chi = { userId: string; ruolo: string; clubTitolare: number[] };

async function chiSono(sql: Sql, userId: string): Promise<Chi> {
  const profili = await sql<{ role: string | null }>`select role from profiles where user_id = ${userId} limit 1`;
  const club = await sql<{ id: number }>`select id from club where owner_user_id = ${userId} or co_owner_user_id = ${userId}`;
  return { userId, ruolo: profili[0]?.role ?? "", clubTitolare: club.map((c) => Number(c.id)) };
}

function puoi(chi: Chi, voce: { user_id: string; club_id: number | null; tipo: string }): boolean {
  if (voce.user_id === chi.userId) return true;
  if (voce.tipo === "scheda" && voce.club_id != null && chi.clubTitolare.includes(Number(voce.club_id))) return true;
  return voce.tipo === "diving" && chi.ruolo === "piattaforma";
}

const giorno = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v ?? ""));

export const listCestino = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<VoceCestino[]> => {
    const sql = await getSql();
    await svuotaVecchi(sql);
    const chi = await chiSono(sql, context.userId);
    const rows = await sql<{ id: number; user_id: string; club_id: number | null; tipo: string; titolo: string; eliminato_il: unknown; eliminato_da: string }>`
      select id, user_id, club_id, tipo, titolo, eliminato_il, eliminato_da from cestino
      where user_id = ${chi.userId}
         or (tipo = 'scheda' and club_id = any(${chi.clubTitolare}::int[]))
         or (tipo = 'diving' and ${chi.ruolo === "piattaforma"})
      order by eliminato_il desc
      limit 200
    `;
    return rows.filter((r) => puoi(chi, r)).map((r) => {
      const quando = giorno(r.eliminato_il);
      const scade = new Date(new Date(quando).getTime() + GIORNI_CESTINO * 86400000).toISOString();
      return {
        id: Number(r.id),
        tipo: r.tipo,
        titolo: r.titolo,
        eliminatoIl: quando,
        scadeIl: scade,
        eliminatoDa: r.user_id === chi.userId ? "" : r.eliminato_da,
        delCentro: r.user_id !== chi.userId,
      };
    });
  });

export const ripristinaCestino = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Voce non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; tipo: string }> => {
    const sql = await getSql();
    const chi = await chiSono(sql, context.userId);
    const voci = await sql<{ user_id: string; club_id: number | null; tipo: string }>`
      select user_id, club_id, tipo from cestino where id = ${data.id}
    `;
    const voce = voci[0];
    if (!voce || !puoi(chi, voce)) throw new Error("Non è più nel cestino.");
    const ordine = ORDINE[voce.tipo];
    if (!ordine) throw new Error("Non si può ripristinare.");
    try {
      await rimettiDalCestino(sql, data.id, ordine, voce.tipo === "diving"
        ? (righe, p) => {
            const profili = Array.isArray(righe._profili) ? righe._profili : [];
            if (!profili.length) return [];
            return [
              `update profiles pr set role = x.role, club_id = x.club_id
               from jsonb_to_recordset(${p(JSON.stringify(profili))}::jsonb) as x(user_id text, role text, club_id integer)
               where pr.user_id = x.user_id returning 1`,
            ];
          }
        : undefined);
    } catch (reason) {
      if (reason instanceof Error && reason.message === "Non è più nel cestino.") throw reason;
      console.error("ripristino cestino", reason);
      throw new Error("Non riesco a rimetterlo al suo posto: forse c'è già una copia uguale.");
    }
    return { ok: true, tipo: voce.tipo };
  });
