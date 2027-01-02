import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { chiediCitta } from "@/lib/citta-posizione.server";
import { componiLuoghi, raccogliPerLuogo, type LuogoDiving, type PuntoCitta } from "@/lib/citta-posizione";
import { getSql } from "@/lib/db";
import { luoghiDivingScelte } from "@/lib/fondale.functions";
import { prendiTurno } from "@/lib/memoria-servizi.server";
import { troppiTentativi } from "@/lib/tentativi.server";

// La mappa dei diving nella scelta del diving di «Moduli» (2/1/2027, pacchetto E).
// Un punto per ogni paese dove c'è almeno un diving: la posizione è quella del paese scritto nei Dati del diving,
// trovata con la stessa ricerca dei luoghi della camera iperbarica e tenuta nella stessa memoria (nessun dato nuovo).

/** Un paese con i suoi diving (gli id sono quelli dell'elenco di `listDivingScelte`). */
export type { LuogoDiving };

export type PosizioniDiving = {
  luoghi: LuogoDiving[];
  /** paesi non ancora cercati: la mappa richiama finché non è zero */
  mancano: number;
  /** diving che sulla mappa non ci sono: paese non scritto, o non trovato */
  fuori: number;
};

/** Paesi nuovi cercati a ogni chiamata: la ricerca dei luoghi vuole una richiesta al secondo, e la mappa non deve aspettare. */
const NUOVI_PER_VOLTA = 3;
/** Ricerche nuove che una persona può far partire in un minuto (lo stesso conto della camera iperbarica). */
const RICERCHE_AL_MINUTO = 20;

export const posizioniDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PosizioniDiving> => {
    const sql = await getSql();
    const { gruppi, senza } = raccogliPerLuogo(await luoghiDivingScelte(sql));
    const trovati = new Map<string, PuntoCitta | null>();
    if (gruppi.length) {
      const tenute = await sql
        .query<{ chiave: string; valore: { punto?: PuntoCitta | null } | null }>(
          `select chiave, valore from memoria_servizi where chiave = any($1::text[]) and scade_il > now()`,
          [gruppi.map((gruppo) => gruppo.chiave)],
        )
        .catch(() => []);
      for (const riga of tenute) {
        trovati.set(riga.chiave, riga.valore && typeof riga.valore === "object" ? (riga.valore.punto ?? null) : null);
      }
    }
    let nuovi = 0;
    for (const gruppo of gruppi) {
      if (nuovi >= NUOVI_PER_VOLTA) break;
      if (trovati.has(gruppo.chiave)) continue;
      if (await troppiTentativi(`luoghi:${context.userId}`, RICERCHE_AL_MINUTO, 1)) break;
      if (!(await prendiTurno(sql, "luoghi"))) break;
      nuovi += 1;
      // se il servizio non risponde, quel paese resta da cercare: ci si ferma qui e si riprova alla prossima chiamata
      const risposta = await chiediCitta(sql, gruppo.domanda).catch(() => null);
      if (!risposta) break;
      trovati.set(gruppo.chiave, risposta.punto);
    }
    return componiLuoghi(gruppi, trovati, senza.length);
  });
