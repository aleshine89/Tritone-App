import type { Sql } from "@/lib/db";
import { fineScuola, GIORNI_TOLLERANZA, piuGiorni } from "@/lib/abbonamento";
import { pushUsers } from "@/lib/push.server";
import { piedeMail } from "@/lib/venditore";

/**
 * Avvisi di scadenza del piano dei diving (25/12/2026, punto 1 del controllo).
 * Ogni mattina: al titolare e al co-titolare notifica, push e mail a 30, 7 e 1 giorno dalla fine
 * della prova o del piano, e il giorno dopo la scadenza (inizio dei 14 giorni di tolleranza).
 * Ricorda cosa ha già mandato: se un giorno salta, il giorno dopo manda solo l'avviso più urgente.
 */
const SOGLIE = [30, 7, 1, 0] as const;

function giorniTra(da: string, a: string): number {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${da}T12:00:00Z`)) / 86_400_000);
}

function giorno(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function testoAvvisoPiano(soglia: number, prova: boolean, fine: string, nome: string): { titolo: string; corpo: string } {
  const cosa = prova ? "La prova gratuita" : "Il piano";
  if (soglia === 0) {
    const fino = giorno(piuGiorni(fine, GIORNI_TOLLERANZA));
    return {
      titolo: prova ? "Prova del diving finita" : "Piano del diving scaduto",
      corpo: `${cosa} di ${nome} è finit${prova ? "a" : "o"} il ${giorno(fine)}. Fino al ${fino} vedete tutto e ricevete le schede, ma non potete creare uscite nuove. Rinnova dal Profilo.`,
    };
  }
  const quando = soglia === 1 ? "domani" : `tra ${soglia} giorni`;
  return {
    titolo: prova ? "La prova del diving sta per finire" : "Il piano del diving sta per scadere",
    corpo: `${cosa} di ${nome} finisce ${quando}, il ${giorno(fine)}. Rinnova dal Profilo per non fermarti.`,
  };
}

export async function giroAvvisiPiano(sql: Sql, oggi: string): Promise<{ avvisi: number }> {
  const club = await sql<{ id: number; nome: string; piano: string | null; prova_fino: string | null; attivo_fino: string | null; owner_user_id: string | null; co_owner_user_id: string | null }>`
    select c.id, c.nome, c.piano, c.prova_fino::text as prova_fino, c.attivo_fino::text as attivo_fino, c.owner_user_id, c.co_owner_user_id
    from club c
    where c.stato = 'attiva' and c.piano in ('trial', 'active')
      and not exists (select 1 from profiles g where g.role = 'piattaforma' and (g.user_id = c.owner_user_id or g.user_id = c.co_owner_user_id))
      and not exists (select 1 from pagamenti pg where pg.club_id = c.id and pg.tipo in ('scuola', 'diving') and not pg.applicato and (pg.stato = 'pagato' or (pg.metodo = 'bonifico' and pg.creato_il > now() - interval '30 days')))
  `;
  let avvisi = 0;
  for (const c of club) {
    const fine = fineScuola(c.piano, c.prova_fino, c.attivo_fino);
    if (!fine) continue;
    const mancano = giorniTra(oggi, fine);
    // giorno dopo la scadenza → soglia 0; poi niente (oltre la tolleranza il diving è chiuso)
    if (mancano > 30 || mancano < -GIORNI_TOLLERANZA) continue;
    const soglia = mancano < 0 ? 0 : SOGLIE.filter((s) => s > 0 && mancano <= s).sort((a, b) => a - b)[0];
    if (soglia == null) continue;
    const presa = await sql<{ club_id: number }>`
      insert into avvisi_piano (club_id, scadenza, soglia) values (${c.id}, ${fine}, ${soglia})
      on conflict do nothing returning club_id
    `;
    if (!presa[0]) continue;
    // Le soglie più larghe non ancora mandate non partono più: si segnano come fatte.
    for (const s of SOGLIE) {
      if (s > soglia) await sql`insert into avvisi_piano (club_id, scadenza, soglia) values (${c.id}, ${fine}, ${s}) on conflict do nothing`;
    }
    const prova = c.piano === "trial";
    const { titolo, corpo } = testoAvvisoPiano(soglia, prova, fine, c.nome);
    const titolari = [c.owner_user_id, c.co_owner_user_id].filter((id): id is string => Boolean(id));
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, link)
      values (null, ${titolo}, ${corpo}, 'owner', ${c.id}, '/piano?tipo=struttura')
    `;
    try {
      await pushUsers(sql, titolari, titolo, corpo, "/piano?tipo=struttura");
    } catch (reason) {
      console.error("[avvisi-piano] push non partito", reason instanceof Error ? reason.message : reason);
    }
    const email = await sql<{ email: string }>`select email from "user" where id = any(${titolari}::text[])`;
    const { inviaMail } = await import("@/lib/mail.server");
    for (const riga of email) {
      if (!riga.email) continue;
      try {
        await inviaMail({ to: riga.email, subject: `Tritone · ${titolo}`, text: `${corpo}\n\nRinnova qui: https://tritoneapp.it/piano?tipo=struttura\n\n${piedeMail()}` });
      } catch (reason) {
        console.error("[avvisi-piano] mail non partita", reason instanceof Error ? reason.message : reason);
      }
    }
    avvisi += 1;
  }
  return { avvisi };
}
