import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { requirePlatform, requireSpeciePro } from "@/lib/fondale.functions";

/**
 * Memoria comune del riconoscimento specie.
 * I sub mandano, in forma anonima, le coppie «nome sbagliato → nome giusto» dopo «È questa».
 * Quando una coppia arriva SOGLIA_CORREZIONI volte diventa «approvata» da sola ed entra nelle istruzioni
 * di Gemini, per tutti. Il gestore può scartarla dopo (e rimetterla attiva).
 */
export const SOGLIA_CORREZIONI = 3;

export type CorrezioneComune = {
  sbagliato: string;
  giusto: string;
  segnalazioni: number;
  stato: "attesa" | "approvata" | "scartata";
  ultimo: string;
};

function binomioPulito(value: unknown): string {
  if (typeof value !== "string") return "";
  const nome = value.replace(/[^A-Za-zÀ-ÿ .'-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return nome.length >= 3 ? nome.toLowerCase() : "";
}

/** Impronta dell'account (non si risale all'account): serve solo a contare una volta ogni persona. */
async function improntaDi(userId: string): Promise<string> {
  const dati = new TextEncoder().encode(`tritone-correzioni:${userId}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", dati));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Dopo «È questa»: le specie scartate prima di quella giusta diventano correzioni anonime. */
export const segnalaCorrezione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const giusto = binomioPulito(raw.giusto);
    const sbagliate = Array.isArray(raw.sbagliate)
      ? [...new Set(raw.sbagliate.map(binomioPulito).filter((nome) => nome && nome !== giusto))].slice(0, 5)
      : [];
    if (!giusto || !sbagliate.length) throw new Error("Correzione non valida.");
    return { giusto, sbagliate };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    // Solo nomi del catalogo, e una segnalazione per persona per coppia (sua scelta del 18/12/2026):
    // così una persona sola non può cambiare il riconoscimento per tutti.
    const { schedaCatalogo } = await import("@/lib/scubadex-catalogo");
    if (!schedaCatalogo(data.giusto)) return { ok: true };
    const impronta = await improntaDi(context.userId);
    for (const sbagliato of data.sbagliate) {
      if (!schedaCatalogo(sbagliato)) continue;
      const nuovo = await sql<{ chi: string }>`
        insert into correzioni_voti (sbagliato, giusto, chi) values (${sbagliato}, ${data.giusto}, ${impronta})
        on conflict do nothing
        returning chi
      `;
      if (!nuovo[0]) continue;
      await sql`
        insert into correzioni_specie (sbagliato, giusto, segnalazioni)
        values (${sbagliato}, ${data.giusto}, 1)
        on conflict (sbagliato, giusto) do update
          set segnalazioni = correzioni_specie.segnalazioni + 1,
              ultimo = (now() at time zone 'Europe/Rome')::date,
              -- Alla soglia entra da sola (sua scelta del 12/12/2026). Una correzione scartata dal gestore resta scartata.
              stato = case
                when correzioni_specie.stato = 'attesa' and correzioni_specie.segnalazioni + 1 >= ${SOGLIA_CORREZIONI} then 'approvata'
                else correzioni_specie.stato
              end
      `;
    }
    return { ok: true };
  });

/** Le correzioni approvate dal gestore, da dare a Gemini insieme alla foto. */
export async function correzioniApprovate(sql: Sql): Promise<{ sbagliato: string; giusto: string }[]> {
  try {
    return await sql<{ sbagliato: string; giusto: string }>`
      select sbagliato, giusto from correzioni_specie
      where stato = 'approvata'
      order by segnalazioni desc, ultimo desc
      limit 40
    `;
  } catch {
    // Se la tabella non c'è ancora, il riconoscimento va avanti come prima.
    return [];
  }
}

/** Per il gestore: le correzioni da decidere (almeno la soglia) e quelle già decise. */
export const leggiCorrezioniComuni = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ righe: CorrezioneComune[]; sottoSoglia: number }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<CorrezioneComune>`
      select sbagliato, giusto, segnalazioni::int as segnalazioni, stato, ultimo::text as ultimo
      from correzioni_specie
      where stato <> 'attesa' or segnalazioni >= ${SOGLIA_CORREZIONI}
      order by case stato when 'attesa' then 0 when 'approvata' then 1 else 2 end, segnalazioni desc, ultimo desc
      limit 200
    `;
    const sotto = await sql<{ n: number }>`
      select count(*)::int as n from correzioni_specie
      where stato = 'attesa' and segnalazioni < ${SOGLIA_CORREZIONI}
    `;
    return {
      righe: righe.map((riga) => ({ ...riga, segnalazioni: Number(riga.segnalazioni) })),
      sottoSoglia: Number(sotto[0]?.n ?? 0),
    };
  });

/** Il gestore tiene, scarta o rimette in attesa una correzione. */
export const decidiCorrezione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const sbagliato = binomioPulito(raw.sbagliato);
    const giusto = binomioPulito(raw.giusto);
    const stato = raw.stato;
    if (!sbagliato || !giusto) throw new Error("Correzione non valida.");
    if (stato !== "attesa" && stato !== "approvata" && stato !== "scartata") throw new Error("Scelta non valida.");
    return { sbagliato, giusto, stato };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    await sql`
      update correzioni_specie set stato = ${data.stato}
      where sbagliato = ${data.sbagliato} and giusto = ${data.giusto}
    `;
    return { ok: true };
  });
