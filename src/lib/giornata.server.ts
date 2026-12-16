import type { Sql } from "@/lib/db";
import { proApertoDi } from "@/lib/fondale.functions";
import { letturaPunto, type GiornoMare } from "@/lib/mare.functions";
import { giornoRoma, piuGiorni, sceltaMigliore, testoAvviso, weekendDa } from "@/lib/giornata-scelta";
import { pushUsers } from "@/lib/push.server";

// «Giornata perfetta» (sua scelta del 13-14/12/2026): il giovedì Tritone guarda sabato e domenica
// nei punti preferiti di chi l'ha accesa (solo Pro) e, se un giorno arriva al voto scelto, manda UN avviso.

const MAX_PUNTI_UTENTE = 15;
const MAX_PUNTI_GIRO = 120;

/** Il giro del giovedì. Ritorna quanti avvisi sono partiti. */
export async function giroGiornataPerfetta(sql: Sql, adesso = new Date()): Promise<{ controllati: number; avvisi: number }> {
  const oggi = giornoRoma(adesso);
  const weekend = weekendDa(oggi);
  const iscritti = await sql<{ user_id: string; voto_min: number }>`
    select user_id, voto_min from giornata_perfetta
    where acceso and (ultimo_invio is null or ultimo_invio <= ${piuGiorni(oggi, -6)})
  `;
  const letture = new Map<number, GiornoMare[]>();
  let avvisi = 0;
  let controllati = 0;
  for (const iscritto of iscritti) {
    if (letture.size >= MAX_PUNTI_GIRO) break;
    if (!(await proApertoDi(sql, iscritto.user_id))) continue;
    const punti = await sql<{ id: number; nome: string; lat: number; lon: number }>`
      select p.id, p.nome, p.lat, p.lon
      from punti_preferiti f join punti_immersione p on p.id = f.punto_id
      where f.user_id = ${iscritto.user_id}
      order by p.id
      limit ${MAX_PUNTI_UTENTE}
    `;
    if (!punti.length) continue;
    controllati += 1;
    const conGiorni = [];
    for (const p of punti) {
      const id = Number(p.id);
      if (!letture.has(id)) {
        try {
          const l = await letturaPunto(Number(p.lat), Number(p.lon));
          letture.set(id, l.copertura ? l.giorni : []);
        } catch {
          letture.set(id, []);
        }
      }
      conGiorni.push({ id, nome: p.nome, lat: Number(p.lat), lon: Number(p.lon), giorni: letture.get(id) ?? [] });
    }
    const { migliore, altri } = sceltaMigliore(conGiorni, Number(iscritto.voto_min), weekend);
    if (!migliore) continue;
    const { title, body, link } = testoAvviso(migliore, altri);
    await sql`
      insert into notifications (submission_id, title, body, audience, user_id, link)
      values (${null}, ${title}, ${body}, ${"sub"}, ${iscritto.user_id}, ${link})
    `;
    await sql`update giornata_perfetta set ultimo_invio = ${oggi} where user_id = ${iscritto.user_id}`;
    await pushUsers(sql, [iscritto.user_id], title, body, link);
    avvisi += 1;
  }
  return { controllati, avvisi };
}
