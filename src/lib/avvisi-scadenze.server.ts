import type { Sql } from "@/lib/db";
import { pushUsers } from "@/lib/push.server";
import { piedeMail } from "@/lib/venditore";
import { chiaveAvviso, daAvvisare, SOGLIE, type Riga } from "@/lib/avvisi-scadenze";

/**
 * Promemoria delle scadenze personali (26/12/2026, punto 11 del controllo).
 * Ogni mattina il server guarda certificato medico, assicurazione, brevetti e attrezzatura di tutti
 * e manda notifica, push e mail a 30 e 7 giorni e il giorno della scadenza. Funziona anche se l'app non si apre.
 * Una persona riceve al massimo un avviso al giorno, con tutte le sue scadenze di quel giorno.
 * Ricorda cosa ha già mandato: se un giorno salta, il giorno dopo parte solo l'avviso più urgente.
 * 27/12/2026 (pacchetto B): ogni persona si segna come avvisata insieme alla sua notifica, non più tutte prima di cominciare:
 * se il giro si ferma a metà, chi resta riceve l'avviso la mattina dopo invece di risultare avvisato senza esserlo.
 */
/** Il giro si ferma da solo prima dei 60 secondi concessi alla funzione, e prima del tetto giornaliero delle mail gratuite. */
const TEMPO_GIRO = 40_000;
const MAIL_PER_GIRO = 250;

export async function giroAvvisiScadenze(sql: Sql, oggi: string, tempo = TEMPO_GIRO): Promise<{ persone: number; avvisi: number; rimandate: number }> {
  const inizio = Date.now();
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
  if (!righe.length) return { persone: 0, avvisi: 0, rimandate: 0 };
  const fatti = await sql<{ user_id: string; tipo: string; ref_id: number; scadenza: string; soglia: number }>`
    select user_id, tipo, ref_id, scadenza::text as scadenza, soglia from avvisi_scadenze
    where scadenza between ${oggi}::date and ${oggi}::date + 30
  `;
  const giaFatti = new Set(fatti.map((f) => chiaveAvviso(f.user_id, f.tipo, Number(f.ref_id), f.scadenza.slice(0, 10), Number(f.soglia))));
  const persone = daAvvisare(righe, giaFatti, oggi);
  const { inviaMail } = await import("@/lib/mail.server");
  // Il tetto vero delle mail di oggi: se il contatore non risponde vale quello del giro.
  const { postiMailRimandabili } = await import("@/lib/mail-tetto.server");
  const postiMail = Math.min(MAIL_PER_GIRO, await postiMailRimandabili(sql).catch(() => MAIL_PER_GIRO));
  let fatte = 0;
  let avvisi = 0;
  let mail = 0;
  for (const [userId, voci] of persone) {
    if (Date.now() - inizio > tempo || mail >= postiMail) break;
    const frasi = voci.map((voce) => voce.frase);
    const titolo = frasi.length === 1 ? "Scadenza" : `${frasi.length} scadenze`;
    const corpo = frasi.join(" ");
    // Segno e notifica in un colpo solo: o entrano tutti e due o nessuno. Le soglie più larghe saltate si segnano come fatte.
    // Se un altro giro ha già segnato tutto (due chiamate insieme), qui non entra niente e non parte nessun doppione.
    let scritta: { id: number }[] = [];
    try {
      scritta = await sql<{ id: number }>`
        with segnate as (
          insert into avvisi_scadenze (user_id, tipo, ref_id, scadenza, soglia)
          select ${userId}, v.tipo, v.ref_id, v.scadenza::date, s.soglia
          from jsonb_to_recordset(${JSON.stringify(voci)}::jsonb) as v(tipo text, ref_id integer, scadenza text, soglia integer)
          cross join unnest(array[${SOGLIE[0]}, ${SOGLIE[1]}, ${SOGLIE[2]}]::integer[]) as s(soglia)
          where s.soglia >= v.soglia
          on conflict do nothing
          returning soglia
        )
        insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
        select null, ${titolo}, ${corpo}, 'sub', null, ${userId}, '/personale'
        where exists (select 1 from segnate)
        returning id
      `;
    } catch (reason) {
      console.error("[avvisi-scadenze] avviso non partito", reason instanceof Error ? reason.message : reason);
      continue;
    }
    if (!scritta[0]) continue;
    fatte += 1;
    avvisi += voci.length;
    try {
      await pushUsers(sql, [userId], titolo, corpo, "/personale");
    } catch (reason) {
      console.error("[avvisi-scadenze] push non partito", reason instanceof Error ? reason.message : reason);
    }
    const email = await sql<{ email: string }>`select email from "user" where id = ${userId} limit 1`;
    if (!email[0]?.email) continue;
    mail += 1;
    try {
      await inviaMail(
        {
          to: email[0].email,
          subject: `Tritone · ${titolo}`,
          text: `${frasi.join("\n")}\n\nAggiorna il documento in Tritone: https://tritoneapp.it/personale\n\n${piedeMail()}`,
        },
        { rimandabile: true },
      );
    } catch (reason) {
      console.error("[avvisi-scadenze] mail non partita", reason instanceof Error ? reason.message : reason);
    }
  }
  return { persone: fatte, avvisi, rimandate: persone.length - fatte };
}
