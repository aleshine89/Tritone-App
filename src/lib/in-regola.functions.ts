// «Sei in regola?» (1/1/2027): una richiesta sola che raccoglie quello che oggi è sparso tra Registro, Staff,
// documenti delle persone, schede istruttore o guida e registro attrezzatura. Solo lettura, solo per il titolare.
import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { oggiRoma } from "@/lib/format";
import { requireOwner } from "@/lib/fondale.functions";
import { giudica, type PersonaStaff, type SchedaStaff, type SeiInRegola } from "@/lib/in-regola";
import { nomePezzo, ultimiInterventi } from "@/lib/attrezzatura-pezzi";

/** Minuscole, senza accenti e senza spazi doppi: per riconoscere la stessa persona scritta in due modi. */
function piega(testo: string): string {
  return testo.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export const seiInRegola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SeiInRegola> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    const clubId = Number(club.id);
    const oggi = oggiRoma();

    // 1) uscite di giorni passati col registro ancora aperto
    const uscite = await sql<{ data: string; localita: string; punto: string; imbarcazione: string }>`
      select data::text as data, localita, punto, imbarcazione
      from uscite
      where club_id = ${clubId} and chiusa_dopo is null and data < ${oggi}::date
      order by data, id
      limit 200
    `;

    // 2) chi va in acqua per il diving: titolari e staff, non lo staff a terra (come nel report dei controlli)
    const persone = await sql<{ user_id: string; nome: string; cognome: string }>`
      select p.user_id, p.nome, p.cognome
      from profiles p
      join club c on c.id = ${clubId}
      where p.user_id = c.owner_user_id
         or p.user_id = c.co_owner_user_id
         or exists (select 1 from staff_membri m where m.club_id = c.id and m.user_id = p.user_id and m.ruolo <> 'terra')
      order by p.cognome, p.nome
    `;
    const ids = persone.map((persona) => persona.user_id).filter(Boolean);
    const documenti = ids.length
      ? await sql.query<{ user_id: string; kind: string; scadenza: string | null }>(
          `select user_id, kind, scadenza::text as scadenza
           from documenti_personali
           where kind in ('medico', 'assicurazione') and user_id = any($1::text[])`,
          [ids],
        )
      : [];
    const brevetti = ids.length
      ? await sql.query<{ user_id: string; scadenza: string | null }>(`select user_id, scadenza::text as scadenza from brevetti where user_id = any($1::text[])`, [ids])
      : [];
    // le schede istruttore o guida inviate a questo diving, dalla più recente: solo le date che servono, niente dati sanitari
    const schede = await sql.query<{
      user_id: string;
      cognome: string | null;
      nome: string | null;
      inviata: string;
      soccorso: string | null;
      infortuni_centro: string | null;
      infortuni_scadenza: string | null;
    }>(
      `select s.user_id, s.payload->>'cognome' as cognome, s.payload->>'nome' as nome,
              to_char(s.created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as inviata,
              s.payload->>'scadenza_soccorso' as soccorso,
              s.payload->>'infortuni_centro' as infortuni_centro,
              s.payload->>'infortuni_scadenza' as infortuni_scadenza
       from submissions s
       where s.club_id = $1 and s.form_key = 'scheda-istruttore' and s.status = 'inviato'
       order by s.created_at desc, s.id desc
       limit 500`,
      [clubId],
    );
    const nomePiegato = (riga: { cognome: string | null; nome: string | null }) => piega(`${riga.cognome ?? ""}|${riga.nome ?? ""}`);
    const nomiDelloStaff = new Set(persone.map(nomePiegato));
    const schedaDi = (persona: { user_id: string; cognome: string; nome: string }): SchedaStaff | null => {
      const suo = nomePiegato(persona);
      // prima la scheda col suo nome (il titolare può averla compilata per lui); se no quella che ha inviato lui,
      // purché non sia intestata a un'altra persona dello staff
      const riga =
        schede.find((voce) => nomePiegato(voce) === suo) ??
        schede.find((voce) => voce.user_id === persona.user_id && !nomiDelloStaff.has(nomePiegato(voce)));
      if (!riga) return null;
      return {
        inviataIl: riga.inviata,
        scadenzaSoccorso: riga.soccorso ?? "",
        infortuniDelCentro: (riga.infortuni_centro ?? "") !== "no",
        infortuniScadenza: riga.infortuni_scadenza ?? "",
      };
    };
    const staff: PersonaStaff[] = persone.map((persona) => ({
      nome: `${persona.nome} ${persona.cognome}`.replace(/\s+/g, " ").trim(),
      brevetti: brevetti.filter((riga) => riga.user_id === persona.user_id).map((riga) => riga.scadenza),
      medico: documenti.filter((riga) => riga.user_id === persona.user_id && riga.kind === "medico").map((riga) => riga.scadenza),
      polizza: documenti.filter((riga) => riga.user_id === persona.user_id && riga.kind === "assicurazione").map((riga) => riga.scadenza),
      scheda: schedaDi(persona),
    }));

    // 3) gli interventi del registro attrezzatura: l'ultimo di ogni pezzo si sceglie come nella pagina del registro
    //    (stessa categoria e stessa matricola = stesso pezzo), così qui e lì si contano le stesse cose
    const interventi = await sql.query<{
      id: number;
      categoria: string | null;
      marca: string | null;
      modello: string | null;
      matricola: string | null;
      data_intervento: string | null;
      tipo: string | null;
      esito: string | null;
      scadenza: string | null;
      created_at: string;
    }>(
      `select s.id, s.payload->>'categoria' as categoria, s.payload->>'marca' as marca, s.payload->>'modello' as modello,
              s.payload->>'matricola' as matricola, s.payload->>'data_intervento' as data_intervento,
              s.payload->>'tipo_intervento' as tipo, s.payload->>'esito' as esito, s.payload->>'prossima_scadenza' as scadenza,
              to_char(s.created_at at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS') as created_at
       from submissions s
       where s.club_id = $1 and s.form_key = 'registro-attrezzatura' and s.status = 'inviato'
       order by s.created_at desc, s.id desc
       limit 5000`,
      [clubId],
    );
    const giorno = (value: string | null) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? (value as string) : "");
    const pezzi = ultimiInterventi(
      interventi.map((riga) => ({
        id: Number(riga.id),
        categoria: riga.categoria ?? "",
        marca: riga.marca ?? "",
        modello: riga.modello ?? "",
        matricola: riga.matricola ?? "",
        dataIntervento: giorno(riga.data_intervento),
        tipo: riga.tipo ?? "",
        esito: riga.esito ?? "",
        scadenza: giorno(riga.scadenza),
        createdAt: riga.created_at,
      })),
    );

    return giudica(oggi, {
      registri: uscite.map((uscita) => ({
        data: uscita.data.slice(0, 10),
        dove: [uscita.localita, uscita.punto].filter(Boolean).join(" · ") || uscita.imbarcazione || "",
      })),
      staff,
      // il nome come nel registro, con la matricola accanto: dieci bombole uguali si distinguono da quella
      attrezzi: pezzi.map((pezzo) => ({ nome: [nomePezzo(pezzo), pezzo.matricola].filter(Boolean).join(" · "), esito: pezzo.esito, tipo: pezzo.tipo, scadenza: pezzo.scadenza })),
    });
  });
