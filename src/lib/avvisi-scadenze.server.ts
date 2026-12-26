import type { Sql } from "@/lib/db";
import { pushUsers } from "@/lib/push.server";
import { piedeMail } from "@/lib/venditore";

/**
 * Promemoria delle scadenze personali (26/12/2026, punto 11 del controllo).
 * Ogni mattina il server guarda certificato medico, assicurazione, brevetti e attrezzatura di tutti
 * e manda notifica, push e mail a 30 e 7 giorni e il giorno della scadenza. Funziona anche se l'app non si apre.
 * Una persona riceve al massimo un avviso al giorno, con tutte le sue scadenze di quel giorno.
 * Ricorda cosa ha già mandato: se un giorno salta, il giorno dopo parte solo l'avviso più urgente.
 */
const SOGLIE = [30, 7, 0] as const;

type Riga = { user_id: string; tipo: string; ref_id: number; titolo: string; scadenza: string };

function giorniTra(da: string, a: string): number {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${da}T12:00:00Z`)) / 86_400_000);
}

function giorno(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const NOME: Record<string, string> = { medico: "Certificato medico", assicurazione: "Assicurazione", brevetto: "Brevetto", attrezzo: "Attrezzatura" };

export function frase(r: Riga, soglia: number): string {
  const cosa = `${NOME[r.tipo] ?? "Documento"}${r.titolo ? ` «${r.titolo}»` : ""}`;
  if (soglia === 0) return `${cosa}: scade oggi.`;
  return `${cosa}: scade tra ${soglia} giorni, il ${giorno(r.scadenza)}.`;
}

export async function giroAvvisiScadenze(sql: Sql, oggi: string): Promise<{ persone: number; avvisi: number }> {
  const righe = await sql<Riga>`
    select user_id, 'brevetto' as tipo, id as ref_id, coalesce(titolo, '') as titolo, scadenza::text as scadenza
      from brevetti where scadenza between ${oggi}::date and ${oggi}::date + 30
    union all
    select user_id, 'attrezzo', id, coalesce(nome, ''), scadenza::text
      from kit_personale where scadenza between ${oggi}::date and ${oggi}::date + 30
    union all
    select user_id, case when kind = 'assicurazione' then 'assicurazione' else 'medico' end, id, coalesce(titolo, ''), scadenza::text
      from documenti_personali where scadenza between ${oggi}::date and ${oggi}::date + 30
  `;
  const perPersona = new Map<string, string[]>();
  let avvisi = 0;
  for (const r of righe) {
    const scadenza = r.scadenza.slice(0, 10);
    const mancano = giorniTra(oggi, scadenza);
    const soglia = SOGLIE.filter((s) => mancano <= s).sort((a, b) => a - b)[0];
    if (soglia == null) continue;
    const presa = await sql<{ user_id: string }>`
      insert into avvisi_scadenze (user_id, tipo, ref_id, scadenza, soglia)
      values (${r.user_id}, ${r.tipo}, ${r.ref_id}, ${scadenza}, ${soglia})
      on conflict do nothing returning user_id
    `;
    if (!presa[0]) continue;
    // Le soglie più larghe saltate non partono più.
    for (const s of SOGLIE) {
      if (s > soglia) {
        await sql`
          insert into avvisi_scadenze (user_id, tipo, ref_id, scadenza, soglia)
          values (${r.user_id}, ${r.tipo}, ${r.ref_id}, ${scadenza}, ${s}) on conflict do nothing
        `;
      }
    }
    const lista = perPersona.get(r.user_id) ?? [];
    lista.push(frase({ ...r, scadenza }, soglia));
    perPersona.set(r.user_id, lista);
    avvisi += 1;
  }
  const { inviaMail } = await import("@/lib/mail.server");
  for (const [userId, frasi] of perPersona) {
    const titolo = frasi.length === 1 ? "Scadenza" : `${frasi.length} scadenze`;
    const corpo = frasi.join(" ");
    try {
      await sql`
        insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
        values (null, ${titolo}, ${corpo}, 'sub', null, ${userId}, '/personale')
      `;
      await pushUsers(sql, [userId], titolo, corpo, "/personale");
    } catch (reason) {
      console.error("[avvisi-scadenze] avviso non partito", reason instanceof Error ? reason.message : reason);
    }
    const email = await sql<{ email: string }>`select email from "user" where id = ${userId} limit 1`;
    if (!email[0]?.email) continue;
    try {
      await inviaMail({
        to: email[0].email,
        subject: `Tritone · ${titolo}`,
        text: `${frasi.join("\n")}\n\nAggiorna il documento in Tritone: https://tritoneapp.it/personale\n\n${piedeMail()}`,
      });
    } catch (reason) {
      console.error("[avvisi-scadenze] mail non partita", reason instanceof Error ? reason.message : reason);
    }
  }
  return { persone: perPersona.size, avvisi };
}
