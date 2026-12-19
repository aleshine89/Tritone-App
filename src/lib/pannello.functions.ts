import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requirePlatform } from "@/lib/fondale.functions";
import { SOGLIA_CORREZIONI } from "@/lib/correzioni.functions";
import { LIMITI_GEMINI, sogliaAvviso } from "@/lib/gemini-limiti";

/** Le cose da fare del gestore, solo i numeri (pannello gestore, 19/12/2026). Sola lettura. */
export type DaFareGestore = {
  affiliazioni: number;
  mezzo: number;
  chiusure: number;
  pagamenti: number;
  iscrizioni: number;
  punti: number;
  foto: number;
  specie: number;
  totale: number;
};

/** I numeri in cima al pannello e le cose da fare, in una sola lettura. */
export type RiepilogoPannello = {
  daFare: DaFareGestore;
  iscritti: number;
  gemini: { oggi: number; tetto: number; avviso: number };
};

export const riepilogoPannello = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<RiepilogoPannello> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<{ [k: string]: number }>`
      select
        (select count(*) from affiliazioni where stato <> 'accettata')::int as affiliazioni,
        (select count(*) from club where mezzo_richiesto = true and mezzo_nautico = false)::int as mezzo,
        (select count(*) from chiusure_scuola where stato = 'in-attesa')::int as chiusure,
        (select count(*) from pagamenti where stato = 'attesa' and metodo = 'bonifico')::int as pagamenti,
        (select count(*) from "user" u
          where u."emailVerified" = false
            and not exists (select 1 from account a where a."userId" = u.id and a."providerId" <> 'credential'))::int as iscrizioni,
        ((select count(distinct punto_id) from punti_segnalazioni where stato = 'aperta')
          + (select count(*) from punti_proposte where stato = 'aperta'))::int as punti,
        (select count(*) from catalogo_foto where stato = 'candidata')::int as foto,
        (select count(*) from correzioni_specie where stato = 'attesa' and segnalazioni >= ${SOGLIA_CORREZIONI})::int as specie,
        (select count(*) from profiles where role <> 'piattaforma')::int as iscritti,
        (select coalesce(sum(n), 0) from gemini_uso where chiave = 'tutto' and giorno = (now() at time zone 'Europe/Rome')::date)::int as gemini
    `;
    const r = righe[0] ?? {};
    const n = (k: string) => Number(r[k] ?? 0);
    const conti = {
      affiliazioni: n("affiliazioni"),
      mezzo: n("mezzo"),
      chiusure: n("chiusure"),
      pagamenti: n("pagamenti"),
      iscrizioni: n("iscrizioni"),
      punti: n("punti"),
      foto: n("foto"),
      specie: n("specie"),
    };
    return {
      daFare: { ...conti, totale: Object.values(conti).reduce((a, b) => a + b, 0) },
      iscritti: n("iscritti"),
      gemini: { oggi: n("gemini"), tetto: LIMITI_GEMINI.totaleGiorno, avviso: sogliaAvviso() },
    };
  });
