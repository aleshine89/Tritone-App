import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { pushUsers } from "@/lib/push.server";
import { formByKey } from "@/lib/forms";
import { attivitaValida, moduliRichiesti } from "@/lib/attivita-moduli";
import { mesiCompiuti } from "@/lib/format";
import { abbonamentoDi, asBool, asPayload, asText, eStaffTerra, eTitolare, loadClubById, loadProfile, metriIndicati, oggettoPayload, periodoIndicato, requireScuolaAperta, requireScuolaPiena, requireStaff, schedaCopreGiorno, testoCampo, todayRome, type DocRow } from "@/lib/fondale.functions";

// Uscite: le funzioni del server di questa zona dell'app.
// Stavano in fondale.functions.ts: spostate qui il 2/1/2027 (pacchetto F) senza cambiarne una riga.
// Gli identificativi con cui i telefoni le chiamano restano quelli di prima (scripts/id-funzioni.mjs).

function statoDocumento(rows: DocRow[], userId: string, kind: string, oggi: string): "ok" | "assente" | "scaduto" {
  const mine = rows.filter((row) => row.user_id === userId && row.kind === kind);
  if (!mine.length) return "assente";
  const dates = mine.map((row) => (row.scadenza ?? "").slice(0, 10)).filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
  if (!dates.length) return "ok";
  const latest = dates.sort().at(-1) ?? "";
  return latest < oggi ? "scaduto" : "ok";
}

function motivoGuida(rows: DocRow[], userId: string, oggi: string): string {
  const medico = statoDocumento(rows, userId, "medico", oggi);
  const polizza = statoDocumento(rows, userId, "assicurazione", oggi);
  const motivi: string[] = [];
  if (medico === "assente") motivi.push("Certificato medico assente");
  if (medico === "scaduto") motivi.push("Certificato medico scaduto");
  if (polizza === "assente") motivi.push("Polizza assente");
  if (polizza === "scaduto") motivi.push("Polizza scaduta");
  return motivi.join(". ");
}

export type GuidaUscita = {
  userId: string;
  nome: string;
  cognome: string;
  puoUscire: boolean;
  motivo: string;
};

export type CandidatoUscita = {
  userId: string;
  nome: string;
  cognome: string;
  didattica: string;
  livello: string;
  numero: string;
  fonte: "" | "area" | "modulo";
  dataBrevetto: string;
  nomeBrevetto: string;
  profondita: number | null;
  didatticaSpecifica: string;
  periodoInizio: string;
  periodoFine: string;
  /** ha mandato la Scheda partecipante (prova o corso): sull'uscita sale come allievo, senza brevetto */
  allievo?: boolean;
};

export type RigaUscita = {
  id: number;
  userId: string | null;
  cognome: string;
  nome: string;
  didattica: string;
  livello: string;
  numeroBrevetto: string;
  allievo: boolean;
  orarioFine: string;
  profondita: string;
  autorespiratore: string;
  miscela: string;
  percentualeO2: string;
  metriBrevetto: number | null;
  /** era a bordo ma non è entrato in acqua: niente rientro */
  nonImmerso: boolean;
};

export type GruppoUscita = {
  id: number;
  guidaUserId: string | null;
  guidaNome: string;
  passaggio: boolean;
  motivoRapporto: string;
  righe: RigaUscita[];
  /** uscita in programma, ma la guida ora è staff a terra: il titolare deve cambiarla */
  guidaDaCambiare?: boolean;
};

export type UscitaGiorno = {
  id: number;
  data: string;
  localita: string;
  punto: string;
  imbarcazione: string;
  imbarcazioneId: number | null;
  guidaUserId: string | null;
  guidaNome: string;
  orarioInizio: string;
  /** legge 70, art. 12 c.3: chi è responsabile quando non c'è una guida in acqua */
  responsabile: string;
  motivoRapporto: string;
  chiusaPrima: string | null;
  chiusaDopo: string | null;
  /** la prima volta che il registro è stato chiuso (resta anche se lo riaprono) */
  primaChiusura: string | null;
  riapertoDa: string;
  riapertoIl: string | null;
  viaggioId: number | null;
  gruppi: GruppoUscita[];
  righe: RigaUscita[];
};

function rigaUscita(item: {
  id: number;
  user_id: string | null;
  cognome: string;
  nome: string;
  didattica: string;
  livello: string;
  numero_brevetto: string;
  allievo: boolean;
  orario_fine: string;
  profondita: string;
  autorespiratore: string;
  miscela: string;
  percentuale_o2: string;
  non_immerso?: boolean | null;
}): RigaUscita {
  return {
    id: Number(item.id),
    userId: item.user_id,
    cognome: item.cognome,
    nome: item.nome,
    didattica: item.didattica,
    livello: item.livello,
    numeroBrevetto: item.numero_brevetto,
    allievo: Boolean(item.allievo),
    orarioFine: item.orario_fine,
    profondita: item.profondita,
    autorespiratore: item.autorespiratore,
    miscela: item.miscela,
    percentualeO2: item.percentuale_o2,
    metriBrevetto: null,
    nonImmerso: Boolean(item.non_immerso),
  };
}

async function loadUscita(sql: Sql, clubId: number, id: number): Promise<UscitaGiorno> {
  const rows = await sql<{
    id: number;
    data: string;
    localita: string;
    punto: string;
    imbarcazione: string;
    imbarcazione_id: number | null;
    guida_user_id: string | null;
    guida_nome: string;
    orario_inizio: string;
    motivo_rapporto: string;
    chiusa_prima: string | null;
    chiusa_dopo: string | null;
    viaggio_id: number | null;
    responsabile: string | null;
    prima_chiusura: string | null;
    riaperto_da: string | null;
    riaperto_il: string | null;
  }>`
    select id, data::text as data, localita, punto, imbarcazione, imbarcazione_id, guida_user_id, guida_nome, orario_inizio, motivo_rapporto, viaggio_id, responsabile,
           to_char(chiusa_prima at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI') as chiusa_prima,
           to_char(chiusa_dopo at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI') as chiusa_dopo,
           to_char(prima_chiusura at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI') as prima_chiusura,
           riaperto_da,
           to_char(riaperto_il at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI') as riaperto_il
    from uscite where id = ${id} and club_id = ${clubId}
  `;
  const row = rows[0];
  if (!row) throw new Error("Uscita non trovata.");
  const gruppiRows = await sql<{
    id: number;
    guida_user_id: string | null;
    guida_nome: string;
    passaggio: boolean;
    motivo_rapporto: string;
  }>`
    select id, guida_user_id, guida_nome, passaggio, motivo_rapporto
    from uscita_gruppi where uscita_id = ${id} order by id
  `;
  const righeRows = await sql<{
    id: number;
    gruppo_id: number | null;
    user_id: string | null;
    cognome: string;
    nome: string;
    didattica: string;
    livello: string;
    numero_brevetto: string;
    allievo: boolean;
    orario_fine: string;
    profondita: string;
    autorespiratore: string;
    miscela: string;
    percentuale_o2: string;
    non_immerso: boolean;
  }>`
    select id, gruppo_id, user_id, cognome, nome, didattica, livello, numero_brevetto, allievo, orario_fine, profondita, autorespiratore, miscela, percentuale_o2, non_immerso
    from uscita_righe where uscita_id = ${id} order by cognome, nome, id
  `;
  const gruppi: GruppoUscita[] = gruppiRows.map((gruppo) => ({
    id: Number(gruppo.id),
    guidaUserId: gruppo.guida_user_id,
    // In barca il gruppo senza guida si chiama «Supporto Logistico» (prima «Solo passaggio», che resta scritto così nel database).
    guidaNome: gruppo.passaggio && row.imbarcazione_id != null ? "Supporto Logistico" : gruppo.guida_nome || (gruppo.passaggio ? "Solo passaggio" : "Guida"),
    passaggio: Boolean(gruppo.passaggio),
    motivoRapporto: gruppo.motivo_rapporto,
    righe: righeRows.filter((item) => Number(item.gruppo_id) === Number(gruppo.id)).map(rigaUscita),
  }));
  const assegnate = new Set(gruppi.flatMap((gruppo) => gruppo.righe.map((item) => item.id)));
  const orfane = righeRows.filter((item) => !assegnate.has(Number(item.id))).map(rigaUscita);
  if (orfane.length) {
    if (gruppi[0]) gruppi[0].righe.push(...orfane);
    else {
      gruppi.push({
        id: 0,
        guidaUserId: row.guida_user_id,
        guidaNome: row.guida_nome || "Guida",
        passaggio: !row.guida_user_id,
        motivoRapporto: row.motivo_rapporto,
        righe: orfane,
      });
    }
  }
  const righe = gruppi.flatMap((gruppo) => gruppo.righe);
  const giorno = row.data.slice(0, 10);
  // uscite di oggi o in programma, ancora aperte: se la guida è passata allo staff a terra va cambiata
  const guideGruppi = [...new Set(gruppi.flatMap((gruppo) => (gruppo.guidaUserId && !gruppo.passaggio ? [gruppo.guidaUserId] : [])))];
  if (guideGruppi.length && giorno >= todayRome() && !row.chiusa_prima) {
    const aTerra = await sql.query<{ user_id: string }>(
      `select m.user_id from staff_membri m join club c on c.id = m.club_id
       where m.club_id = $1 and m.ruolo = 'terra' and m.user_id = any($2::text[])
         and m.user_id is distinct from c.owner_user_id and m.user_id is distinct from c.co_owner_user_id`,
      [clubId, guideGruppi],
    );
    const terra = new Set(aTerra.map((item) => item.user_id));
    for (const gruppo of gruppi) {
      if (gruppo.guidaUserId && terra.has(gruppo.guidaUserId)) gruppo.guidaDaCambiare = true;
    }
  }
  const utenti = [...new Set(righe.flatMap((item) => (item.userId ? [item.userId] : [])))];
  if (utenti.length) {
    const schede = await sql.query<{ user_id: string; payload: unknown; dive_date: string | null }>(
      `select distinct on (user_id) user_id, payload, dive_date::text as dive_date
       from submissions
       where club_id = $1 and status = 'inviato' and form_key = 'registro-immersione'
         and user_id = any($2::text[])
       order by user_id, created_at desc, id desc`,
      [clubId, utenti],
    );
    const metriDi = new Map(
      schede
        .filter((scheda) => schedaCopreGiorno(scheda.payload, scheda.dive_date, giorno))
        .map((scheda) => [scheda.user_id, metriIndicati(testoCampo(oggettoPayload(scheda.payload), "profondita_massima"))]),
    );
    for (const item of righe) {
      item.metriBrevetto = item.userId ? (metriDi.get(item.userId) ?? null) : null;
    }
  }
  return {
    id: Number(row.id),
    data: row.data.slice(0, 10),
    localita: row.localita,
    punto: row.punto,
    imbarcazione: row.imbarcazione,
    imbarcazioneId: row.imbarcazione_id == null ? null : Number(row.imbarcazione_id),
    guidaUserId: row.guida_user_id,
    guidaNome: gruppi.map((gruppo) => gruppo.guidaNome).filter(Boolean).join(", ") || row.guida_nome,
    orarioInizio: row.orario_inizio,
    responsabile: row.responsabile ?? "",
    motivoRapporto: row.motivo_rapporto,
    chiusaPrima: row.chiusa_prima,
    chiusaDopo: row.chiusa_dopo,
    primaChiusura: row.prima_chiusura,
    riapertoDa: row.riaperto_da ?? "",
    riapertoIl: row.riaperto_il,
    viaggioId: row.viaggio_id == null ? null : Number(row.viaggio_id),
    gruppi,
    righe,
  };
}

/** Titolari e staff che possono fare da guida, con il motivo se non sono in regola (certificato medico e polizza). */
async function guideInRegolaDelDiving(sql: Sql, clubId: number | string | null): Promise<GuidaUscita[]> {
  const people = await sql<{ user_id: string; nome: string; cognome: string }>`
    select p.user_id, p.nome, p.cognome
    from profiles p
    where p.user_id in (
        select owner_user_id from club where id = ${clubId}
        union
        select co_owner_user_id from club where id = ${clubId}
      )
       or p.user_id in (select user_id from staff_membri where club_id = ${clubId} and ruolo <> 'terra')
    order by p.cognome, p.nome
  `;
  const ids = people.map((person) => person.user_id);
  const docs = ids.length
    ? await sql.query<DocRow>(
        `select user_id, kind, scadenza::text as scadenza from documenti_personali where user_id = any($1::text[]) and kind in ('medico', 'assicurazione')`,
        [ids],
      )
    : [];
  const oggi = todayRome();
  return people.map((person) => {
    const motivo = motivoGuida(docs, person.user_id, oggi);
    return {
      userId: person.user_id,
      nome: person.nome,
      cognome: person.cognome,
      puoUscire: motivo === "",
      motivo,
    };
  });
}

export const listGuideUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<GuidaUscita[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    return guideInRegolaDelDiving(sql, profile.clubId);
  });

export type PreparaDiving = { barche: number; guidaInRegola: boolean; staff: number };

/** Home del titolare: a che punto sono i primi passi (lista «Prepara il diving»). Solo conti, nessun nome. */
export const preparaDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PreparaDiving> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const conti = await sql<{ barche: number; staff: number }>`
      select
        (select count(*)::int from imbarcazioni where club_id = ${profile.clubId}) as barche,
        (select count(*)::int from staff_membri m join club c on c.id = m.club_id
          where m.club_id = ${profile.clubId}
            and m.user_id is distinct from c.owner_user_id and m.user_id is distinct from c.co_owner_user_id) as staff
    `;
    const guide = await guideInRegolaDelDiving(sql, profile.clubId);
    return {
      barche: Number(conti[0]?.barche ?? 0),
      guidaInRegola: guide.some((guida) => guida.puoUscire),
      staff: Number(conti[0]?.staff ?? 0),
    };
  });

type VoceBrevetto = {
  nome: string;
  didattica: string;
  livello: string;
  numero: string;
  fonte: "area" | "modulo";
  data: string;
  profondita: number | null;
  ordine: number;
};

function metriNelTesto(value: string): number | null {
  if (!value.trim()) return null;
  const found: number[] = [];
  const aggiungi = (raw: string | undefined) => {
    const n = metriIndicati(raw ?? "");
    if (n != null) found.push(n);
  };
  for (const match of value.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:m\b|metri\b)/gi)) aggiungi(match[1]);
  for (const match of value.matchAll(/profondit[àa](?:\s+(?:massima|massimo|max|consentita|raggiungibile))?\s*[:=]?\s*(\d+(?:[.,]\d+)?)/gi)) aggiungi(match[1]);
  if (!found.length) return null;
  return Math.max(...found);
}

function dataModuloBrevetto(dive: string | null | undefined, creato: string | null | undefined, payload: unknown): string {
  const rilascio = testoCampo(oggettoPayload(payload), "data_rilascio");
  const date = [dive?.slice(0, 10) ?? "", creato?.slice(0, 10) ?? "", rilascio].filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value));
  return date.sort().at(-1) ?? "";
}

function scegliModuloBrevetto<T extends { id: number; payload: unknown; dive_date?: string | null; giorno?: string | null }>(righe: T[]): T | null {
  if (!righe.length) return null;
  return [...righe].sort((a, b) => {
    const data = dataModuloBrevetto(b.dive_date, b.giorno, b.payload).localeCompare(dataModuloBrevetto(a.dive_date, a.giorno, a.payload));
    if (data !== 0) return data;
    return Number(b.id) - Number(a.id);
  })[0] ?? null;
}

function campiModuloBrevetto(payload: unknown): { didattica: string; livello: string; numero: string; profondita: number | null } {
  const source = oggettoPayload(payload);
  return {
    didattica: testoCampo(source, "didattica"),
    livello: testoCampo(source, "livello"),
    numero: testoCampo(source, "numero_brevetto"),
    profondita: metriIndicati(testoCampo(source, "profondita_massima")),
  };
}

function campiSchedaSubacqueo(payload: unknown): { cognome: string; nome: string; didattica: string; livello: string; numero: string } | null {
  const source = oggettoPayload(payload);
  const cognome = testoCampo(source, "cognome");
  const nome = testoCampo(source, "nome");
  if (!cognome && !nome) return null;
  let didattica = testoCampo(source, "didattica");
  const specifica = testoCampo(source, "didattica_specifica");
  if ((didattica === "Altro" || didattica === "Altra") && specifica) didattica = specifica;
  return {
    cognome,
    nome,
    didattica,
    livello: testoCampo(source, "livello"),
    numero: testoCampo(source, "numero_brevetto"),
  };
}

function scegliBrevetto(voci: VoceBrevetto[]): VoceBrevetto | null {
  if (!voci.length) return null;
  const conProfondita = voci.filter((voce) => voce.profondita != null);
  const pool = conProfondita.length ? conProfondita : voci;
  return [...pool].sort((a, b) => {
    const da = a.profondita ?? -1;
    const db = b.profondita ?? -1;
    if (db !== da) return db - da;
    if (a.fonte !== b.fonte) return a.fonte === "area" ? -1 : 1;
    return b.ordine - a.ordine;
  })[0] ?? null;
}

function specificaDidattica(payload: unknown): string {
  const source = oggettoPayload(payload);
  if (testoCampo(source, "didattica") !== "Altro") return "";
  return testoCampo(source, "didattica_specifica");
}

export const listCandidatiUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ delGiorno: CandidatoUscita[]; archivio: CandidatoUscita[] }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const uscite = await sql<{ data: string }>`
      select data::text as data from uscite where id = ${data.id} and club_id = ${profile.clubId} limit 1
    `;
    const giorno = uscite[0]?.data?.slice(0, 10) ?? "";
    const ultimeSchede = giorno
      ? await sql<{ user_id: string; payload: unknown; dive_date: string | null }>`
          select distinct on (s.user_id) s.user_id, s.payload, s.dive_date::text as dive_date
          from submissions s
          where s.club_id = ${profile.clubId}
            and s.status = 'inviato'
            and s.form_key = 'registro-immersione'
          order by s.user_id, s.created_at desc, s.id desc
        `
      : [];
    const giornoRows = ultimeSchede.filter((row) => schedaCopreGiorno(row.payload, row.dive_date, giorno));
    // «Cosa vieni a fare?»: chi fa una prova o un corso manda la Scheda partecipante, non la Scheda subacqueo
    const ultimePartecipanti = giorno
      ? await sql<{ user_id: string; payload: unknown; dive_date: string | null }>`
          select distinct on (s.user_id) s.user_id, s.payload, s.dive_date::text as dive_date
          from submissions s
          where s.club_id = ${profile.clubId}
            and s.status = 'inviato'
            and s.form_key = 'scheda-partecipante'
          order by s.user_id, s.created_at desc, s.id desc
        `
      : [];
    const conScheda = new Set(giornoRows.map((row) => row.user_id));
    const allievi: CandidatoUscita[] = ultimePartecipanti
      .filter((row) => !conScheda.has(row.user_id) && schedaCopreGiorno(row.payload, row.dive_date, giorno))
      .flatMap((row) => {
        const dati = oggettoPayload(row.payload);
        const cognome = testoCampo(dati, "cognome");
        const nome = testoCampo(dati, "nome");
        if (!cognome && !nome) return [];
        const periodo = periodoIndicato(row.payload);
        const cosa = testoCampo(dati, "attivita") === "corso" ? testoCampo(dati, "corso_nome") || "Corso" : "Prova subacquea";
        return [
          {
            userId: row.user_id,
            nome,
            cognome,
            didattica: "",
            livello: cosa,
            numero: "",
            fonte: "modulo" as const,
            dataBrevetto: "",
            nomeBrevetto: "",
            profondita: null,
            didatticaSpecifica: "",
            periodoInizio: periodo?.inizio ?? "",
            periodoFine: periodo?.fine ?? "",
            allievo: true,
          },
        ];
      });
    const archivioRows = await sql<{
      user_id: string;
      nome: string;
      cognome: string;
    }>`
      select distinct on (p.user_id) p.user_id, p.nome, p.cognome
      from submissions s
      join profiles p on p.user_id = s.user_id
      where s.club_id = ${profile.clubId} and s.status = 'inviato'
      order by p.user_id
    `;
    const ids = [...new Set([...giornoRows.map((row) => row.user_id), ...archivioRows.map((row) => row.user_id)])];
    const carte = ids.length
      ? await sql.query<{
          user_id: string;
          id: number;
          titolo: string;
          ente: string;
          livello: string;
          numero: string;
          note: string;
          giorno: string | null;
        }>(
          `select user_id, id, titolo, ente, livello, numero, note,
                  coalesce(rilascio::text, to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD')) as giorno
           from brevetti
           where user_id = any($1::text[])`,
          [ids],
        )
      : [];
    const moduli = ids.length
      ? await sql.query<{ user_id: string; id: number; payload: unknown; dive_date: string | null; giorno: string | null }>(
          `select user_id, id, payload, dive_date::text as dive_date, to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno
           from submissions
           where club_id = $1 and status = 'inviato' and form_key = 'brevetto-esperienza' and user_id = any($2::text[])`,
          [profile.clubId, ids],
        )
      : [];
    const schede = ids.length
      ? await sql.query<{ user_id: string; payload: unknown }>(
          `select distinct on (user_id) user_id, payload
           from submissions
           where club_id = $1 and status = 'inviato'
             and form_key in ('registro-immersione', 'scheda-cliente')
             and user_id = any($2::text[])
           order by user_id, case when dive_date::text = $3 then 0 else 1 end, id desc`,
          [profile.clubId, ids, giorno],
        )
      : [];
    const specificaDi = new Map(schede.map((row) => [row.user_id, specificaDidattica(row.payload)]));
    const carteDi = new Map<string, typeof carte>();
    for (const row of carte) {
      const list = carteDi.get(row.user_id);
      if (list) list.push(row);
      else carteDi.set(row.user_id, [row]);
    }
    const moduliDi = new Map<string, typeof moduli>();
    for (const row of moduli) {
      const list = moduliDi.get(row.user_id);
      if (list) list.push(row);
      else moduliDi.set(row.user_id, [row]);
    }
    const persona = (row: { user_id: string; nome: string; cognome: string }): CandidatoUscita | null => {
      const modulo = scegliModuloBrevetto(moduliDi.get(row.user_id) ?? []);
      if (modulo) {
        const campi = campiModuloBrevetto(modulo.payload);
        return {
          userId: row.user_id,
          nome: row.nome,
          cognome: row.cognome,
          didattica: campi.didattica,
          livello: campi.livello,
          numero: campi.numero,
          fonte: "modulo",
          dataBrevetto: dataModuloBrevetto(modulo.dive_date, modulo.giorno, modulo.payload),
          nomeBrevetto: campi.livello || campi.didattica || "Brevetto",
          profondita: campi.profondita,
          didatticaSpecifica: specificaDi.get(row.user_id) ?? "",
          periodoInizio: "",
          periodoFine: "",
        };
      }
      const voci: VoceBrevetto[] = [
        ...(carteDi.get(row.user_id) ?? []).map((carta) => ({
          nome: carta.titolo.trim() || carta.livello.trim() || carta.ente.trim() || "Brevetto",
          didattica: carta.ente || carta.titolo,
          livello: carta.livello || (carta.ente ? carta.titolo : ""),
          numero: carta.numero,
          fonte: "area" as const,
          data: carta.giorno?.slice(0, 10) ?? "",
          profondita: [carta.note, carta.titolo, carta.livello].reduce<number | null>((best, text) => {
            const n = metriNelTesto(text ?? "");
            if (n == null) return best;
            return best == null || n > best ? n : best;
          }, null),
          ordine: Number(carta.id),
        })),
        ...(moduliDi.get(row.user_id) ?? []).map((modulo) => {
          const payload = oggettoPayload(modulo.payload);
          const didattica = testoCampo(payload, "didattica");
          const livello = testoCampo(payload, "livello");
          const rilascio = testoCampo(payload, "data_rilascio");
          return {
            nome: livello || didattica || "Brevetto",
            didattica,
            livello,
            numero: testoCampo(payload, "numero_brevetto"),
            fonte: "modulo" as const,
            data: /^\d{4}-\d{2}-\d{2}$/.test(rilascio) ? rilascio : (modulo.giorno?.slice(0, 10) ?? ""),
            profondita: metriIndicati(testoCampo(payload, "profondita_massima")),
            ordine: Number(modulo.id),
          };
        }),
      ];
      const scelta = scegliBrevetto(voci);
      if (!scelta) return null;
      return {
        userId: row.user_id,
        nome: row.nome,
        cognome: row.cognome,
        didattica: scelta.didattica,
        livello: scelta.livello,
        numero: scelta.numero,
        fonte: scelta.fonte,
        dataBrevetto: scelta.data,
        nomeBrevetto: scelta.nome,
        profondita: scelta.profondita,
        didatticaSpecifica: specificaDi.get(row.user_id) ?? "",
        periodoInizio: "",
        periodoFine: "",
      };
    };
    const ordina = (items: CandidatoUscita[]) =>
      items.sort((a, b) => `${a.cognome} ${a.nome}`.localeCompare(`${b.cognome} ${b.nome}`, "it"));
    const presenti = (rows: { user_id: string; nome: string; cognome: string }[]) =>
      ordina(rows.flatMap((row) => {
        const item = persona(row);
        return item ? [item] : [];
      }));
    const delGiorno = ordina(giornoRows.flatMap((row) => {
      const campi = campiSchedaSubacqueo(row.payload);
      if (!campi) return [];
      const periodo = periodoIndicato(row.payload);
      const item: CandidatoUscita = {
        userId: row.user_id,
        nome: campi.nome,
        cognome: campi.cognome,
        didattica: campi.didattica,
        livello: campi.livello,
        numero: campi.numero,
        fonte: "modulo",
        dataBrevetto: "",
        nomeBrevetto: campi.livello || campi.didattica || "Brevetto",
        profondita: metriIndicati(testoCampo(oggettoPayload(row.payload), "profondita_massima")),
        didatticaSpecifica: "",
        periodoInizio: periodo?.inizio ?? "",
        periodoFine: periodo?.fine ?? "",
      };
      return [item];
    }));
    return {
      delGiorno: ordina([...delGiorno, ...allievi]),
      archivio: presenti(archivioRows),
    };
  });

export type RigaFoglio = {
  cognome: string;
  nome: string;
  didattica: string;
  livello: string;
  numeroBrevetto: string;
  allievo: boolean;
  profonditaMassima: number | null;
  /** Nome della guida del gruppo, o «Supporto Logistico»: lo skipper fa l'appello per gruppi. */
  gruppo: string;
};

export type FoglioBarca = {
  data: string;
  uscita: string;
  ora: string;
  righe: RigaFoglio[];
};

async function profonditaDei(sql: Sql, clubId: number, userIds: string[]): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>();
  if (!userIds.length) return out;
  const carte = await sql.query<{
    user_id: string;
    id: number;
    titolo: string;
    ente: string;
    livello: string;
    numero: string;
    note: string;
  }>(
    `select user_id, id, titolo, ente, livello, numero, note from brevetti where user_id = any($1::text[])`,
    [userIds],
  );
  const moduli = await sql.query<{ user_id: string; id: number; payload: unknown }>(
    `select user_id, id, payload from submissions
     where club_id = $1 and status = 'inviato' and form_key = 'brevetto-esperienza' and user_id = any($2::text[])`,
    [clubId, userIds],
  );
  const carteDi = new Map<string, typeof carte>();
  for (const row of carte) {
    const list = carteDi.get(row.user_id);
    if (list) list.push(row);
    else carteDi.set(row.user_id, [row]);
  }
  const moduliDi = new Map<string, typeof moduli>();
  for (const row of moduli) {
    const list = moduliDi.get(row.user_id);
    if (list) list.push(row);
    else moduliDi.set(row.user_id, [row]);
  }
  for (const userId of userIds) {
    const voci: VoceBrevetto[] = [
      ...(carteDi.get(userId) ?? []).map((carta) => ({
        nome: carta.titolo.trim() || "Brevetto",
        didattica: carta.ente,
        livello: carta.livello,
        numero: carta.numero,
        fonte: "area" as const,
        data: "",
        profondita: [carta.note, carta.titolo, carta.livello].reduce<number | null>((best, text) => {
          const n = metriNelTesto(text ?? "");
          if (n == null) return best;
          return best == null || n > best ? n : best;
        }, null),
        ordine: Number(carta.id),
      })),
      ...(moduliDi.get(userId) ?? []).map((modulo) => {
        const payload = oggettoPayload(modulo.payload);
        return {
          nome: "Brevetto",
          didattica: "",
          livello: "",
          numero: "",
          fonte: "modulo" as const,
          data: "",
          profondita: metriIndicati(testoCampo(payload, "profondita_massima")),
          ordine: Number(modulo.id),
        };
      }),
    ];
    out.set(userId, scegliBrevetto(voci)?.profondita ?? null);
  }
  return out;
}

export const listaFoglioBarca = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<FoglioBarca> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const uscita = await loadUscita(sql, clubId, data.id);
    const ids = [...new Set(uscita.righe.flatMap((row) => (row.userId && !row.allievo ? [row.userId] : [])))];
    const profondita = await profonditaDei(sql, clubId, ids);
    return {
      data: uscita.data,
      uscita: [uscita.imbarcazione, uscita.localita, uscita.punto].filter(Boolean).join(" · "),
      ora: uscita.orarioInizio,
      righe: uscita.gruppi.flatMap((gruppo) =>
        gruppo.righe.map((row) => ({
          cognome: row.cognome,
          nome: row.nome,
          didattica: row.didattica,
          livello: row.livello,
          numeroBrevetto: row.numeroBrevetto,
          allievo: row.allievo,
          profonditaMassima: row.userId && !row.allievo ? (profondita.get(row.userId) ?? null) : null,
          gruppo: gruppo.guidaNome,
        })),
      ),
    };
  });

function boundsSettimana(oggi: string): { dal: string; al: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(oggi);
  if (!match) return { dal: oggi, al: oggi };
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const weekday = date.getUTCDay();
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + (weekday === 0 ? -6 : 1 - weekday));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const iso = (value: Date) => value.toISOString().slice(0, 10);
  return { dal: iso(monday), al: iso(sunday) };
}

const GIORNI_CORTI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"] as const;

const MESI_CORTI = ["Gen", "Feb", "Mar.", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"] as const;

function isoUtc(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function dataUtc(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return new Date(Date.UTC(1970, 0, 1));
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function boundsPeriodo(oggi: string, periodo: "giorno" | "settimana" | "mese" | "anno"): { dal: string; al: string } {
  if (periodo === "giorno") return { dal: oggi, al: oggi };
  if (periodo === "settimana") return boundsSettimana(oggi);
  const date = dataUtc(oggi);
  if (periodo === "mese") {
    const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
    return { dal: isoUtc(start), al: isoUtc(end) };
  }
  const year = date.getUTCFullYear();
  return { dal: `${year}-01-01`, al: `${year}-12-31` };
}

function periodoPrima(dal: string, periodo: "giorno" | "settimana" | "mese" | "anno"): { dal: string; al: string } {
  const start = dataUtc(dal);
  if (periodo === "giorno") {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() - 1);
    const iso = isoUtc(day);
    return { dal: iso, al: iso };
  }
  if (periodo === "settimana") {
    const monday = new Date(start);
    monday.setUTCDate(monday.getUTCDate() - 7);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return { dal: isoUtc(monday), al: isoUtc(sunday) };
  }
  if (periodo === "mese") {
    const prevStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1));
    const prevEnd = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 0));
    return { dal: isoUtc(prevStart), al: isoUtc(prevEnd) };
  }
  const year = start.getUTCFullYear() - 1;
  return { dal: `${year}-01-01`, al: `${year}-12-31` };
}

function dentro(giorno: string, dal: string, al: string): boolean {
  const day = giorno.slice(0, 10);
  return day >= dal && day <= al;
}

function minutiTra(inizio: string, fine: string): number | null {
  const a = /^(\d{2}):(\d{2})/.exec(inizio.trim());
  const b = /^(\d{2}):(\d{2})/.exec(fine.trim());
  if (!a || !b) return null;
  const da = Number(a[1]) * 60 + Number(a[2]);
  const aFine = Number(b[1]) * 60 + Number(b[2]);
  if (aFine < da) return null;
  return aFine - da;
}

function variazione(ora: number, prima: number): number | null {
  if (prima === 0) return ora === 0 ? 0 : null;
  return Math.round(((ora - prima) / prima) * 100);
}

function indiceSettimana(iso: string): number {
  const day = dataUtc(iso).getUTCDay();
  return day === 0 ? 6 : day - 1;
}

export type GraficiScuola = {
  dal: string;
  al: string;
  immersioni: number;
  subacquei: number;
  uscite: number;
  moduli: number;
  minuti: number;
  delta: { immersioni: number | null; subacquei: number | null; uscite: number | null; moduli: number | null; minuti: number | null };
  barre: { chiave: string; uscite: number }[];
  torta: { ricreative: number; tecniche: number };
  guide: { nome: string; immersioni: number }[];
  sociAnni: { anno: number; n: number }[];
  sociMesi: { chiave: string; n: number }[];
};

export const graficiScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): { periodo: "giorno" | "settimana" | "mese" | "anno" } => {
    const periodo = (input as { periodo?: unknown } | null)?.periodo;
    if (periodo !== "giorno" && periodo !== "settimana" && periodo !== "mese" && periodo !== "anno") throw new Error("Periodo non valido.");
    return { periodo };
  })
  .handler(async ({ context, data }): Promise<GraficiScuola> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const club = await loadClubById(sql, profile.clubId!);
    if (!club) throw new Error("Solo titolare e staff vedono le statistiche.");
    const oggi = todayRome();
    const corrente = boundsPeriodo(oggi, data.periodo);
    const prima = periodoPrima(corrente.dal, data.periodo);
    const uscite = await sql<{ id: number; data: string }>`
      select id, data::text as data
      from uscite
      where club_id = ${club.id} and data between ${prima.dal}::date and ${corrente.al}::date
    `;
    const righe = await sql<{
      data: string;
      orario_inizio: string;
      guida_nome: string | null;
      passaggio: boolean | string | null;
      user_id: string | null;
      cognome: string | null;
      nome: string | null;
      orario_fine: string | null;
    }>`
      select u.data::text as data, u.orario_inizio, g.guida_nome, g.passaggio, r.user_id, r.cognome, r.nome, r.orario_fine
      from uscita_righe r
      join uscite u on u.id = r.uscita_id
      left join uscita_gruppi g on g.id = r.gruppo_id
      where u.club_id = ${club.id} and u.data between ${prima.dal}::date and ${corrente.al}::date
    `;
    const moduli = await sql<{ giorno: string; n: number }>`
      select to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno, count(*)::int as n
      from submissions
      where club_id = ${club.id}
        and status = 'inviato'
        and (created_at at time zone 'Europe/Rome')::date between ${prima.dal}::date and ${corrente.al}::date
      group by 1
    `;
    const tipi = await sql<{ tipo: string; n: number }>`
      select coalesce(payload->>'tipo_attivita', '') as tipo, count(*)::int as n
      from submissions
      where club_id = ${club.id}
        and status = 'inviato'
        and form_key in ('registro-immersione', 'scheda-cliente')
        and dive_date between ${corrente.dal}::date and ${corrente.al}::date
      group by 1
    `;

    function misura(dal: string, al: string) {
      const fogli = uscite.filter((row) => dentro(row.data, dal, al));
      const persone = righe.filter((row) => dentro(row.data, dal, al));
      const visti = new Set<string>();
      let minuti = 0;
      for (const row of persone) {
        const nome = `${row.cognome ?? ""} ${row.nome ?? ""}`.trim().toLowerCase();
        const chiave = (row.user_id ?? "").trim() || nome;
        if (chiave) visti.add(chiave);
        const tratto = minutiTra(row.orario_inizio ?? "", row.orario_fine ?? "");
        if (tratto != null) minuti += tratto;
      }
      const moduliN = moduli.reduce((sum, row) => (dentro(row.giorno, dal, al) ? sum + Number(row.n) : sum), 0);
      return { immersioni: persone.length, subacquei: visti.size, uscite: fogli.length, moduli: moduliN, minuti };
    }

    const ora = misura(corrente.dal, corrente.al);
    const scorso = misura(prima.dal, prima.al);
    const perGiorno = new Map<string, number>();
    for (const row of uscite) {
      const day = row.data.slice(0, 10);
      if (!dentro(day, corrente.dal, corrente.al)) continue;
      perGiorno.set(day, (perGiorno.get(day) ?? 0) + 1);
    }
    let barre: { chiave: string; uscite: number }[];
    if (data.periodo === "anno") {
      barre = MESI_CORTI.map((chiave, index) => {
        const mese = String(index + 1).padStart(2, "0");
        let n = 0;
        for (const [day, count] of perGiorno) if (day.slice(5, 7) === mese) n += count;
        return { chiave, uscite: n };
      });
    } else if (data.periodo === "mese") {
      const giorni = dataUtc(corrente.al).getUTCDate();
      barre = Array.from({ length: giorni }, (_, index) => {
        const day = String(index + 1).padStart(2, "0");
        const iso = `${corrente.dal.slice(0, 8)}${day}`;
        return { chiave: String(index + 1), uscite: perGiorno.get(iso) ?? 0 };
      });
    } else if (data.periodo === "settimana") {
      barre = GIORNI_CORTI.map((chiave, index) => {
        const date = dataUtc(corrente.dal);
        date.setUTCDate(date.getUTCDate() + index);
        return { chiave, uscite: perGiorno.get(isoUtc(date)) ?? 0 };
      });
    } else {
      barre = [{ chiave: GIORNI_CORTI[indiceSettimana(corrente.dal)] ?? "Lun", uscite: perGiorno.get(corrente.dal) ?? 0 }];
    }
    const guideConteggio = new Map<string, { nome: string; immersioni: number }>();
    for (const row of righe) {
      if (!dentro(row.data, corrente.dal, corrente.al) || asBool(row.passaggio)) continue;
      const nome = (row.guida_nome ?? "").trim();
      if (!nome) continue;
      const chiave = nome.toLocaleLowerCase("it");
      const voce = guideConteggio.get(chiave) ?? { nome, immersioni: 0 };
      voce.immersioni += 1;
      guideConteggio.set(chiave, voce);
    }
    const guide = [...guideConteggio.values()].sort((a, b) => b.immersioni - a.immersioni || a.nome.localeCompare(b.nome, "it")).slice(0, 8);
    const torta = { ricreative: 0, tecniche: 0 };
    for (const row of tipi) {
      if (row.tipo === "Ricreativa") torta.ricreative += Number(row.n) || 0;
      if (row.tipo === "Tecnica") torta.tecniche += Number(row.n) || 0;
    }
    const annoSoci = Number(oggi.slice(0, 4));
    const sociRighe = await sql<{ anno: number; mese: number; n: number }>`
      select anno, extract(month from accettato_il at time zone 'Europe/Rome')::int as mese, count(*)::int as n
      from soci
      where club_id = ${club.id} and stato = 'accettato' and rimosso_il is null and accettato_il is not null
      group by anno, mese
    `;
    const perAnno = new Map<number, number>();
    const perMese = new Map<number, number>();
    for (const row of sociRighe) {
      const anno = Number(row.anno);
      const n = Number(row.n) || 0;
      perAnno.set(anno, (perAnno.get(anno) ?? 0) + n);
      if (anno === annoSoci) perMese.set(Number(row.mese), n);
    }
    const sociAnni = [...perAnno.entries()].sort((a, b) => a[0] - b[0]).map(([anno, n]) => ({ anno, n }));
    const sociMesi = MESI_CORTI.map((chiave, index) => ({ chiave, n: perMese.get(index + 1) ?? 0 }));
    return {
      dal: corrente.dal,
      al: corrente.al,
      ...ora,
      delta: {
        immersioni: variazione(ora.immersioni, scorso.immersioni),
        subacquei: variazione(ora.subacquei, scorso.subacquei),
        uscite: variazione(ora.uscite, scorso.uscite),
        moduli: variazione(ora.moduli, scorso.moduli),
        minuti: variazione(ora.minuti, scorso.minuti),
      },
      barre,
      torta,
      guide,
      sociAnni,
      sociMesi,
    };
  });

/** Elenco delle uscite. Senza periodo: le ultime 40 più tutte quelle ancora aperte (la home).
 *  Con un periodo (dal–al, al massimo un anno): tutte le uscite di quei giorni, più quelle ancora aperte. */
export const listUscite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as { dal?: unknown; al?: unknown }) : {};
    const dal = asText(raw.dal).slice(0, 10);
    const al = asText(raw.al).slice(0, 10);
    const iso = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
    if (!dal && !al) return { dal: "", al: "" };
    if (!iso.test(dal) || !iso.test(al) || dal > al) throw new Error("Periodo non valido.");
    const giorni = (Date.parse(`${al}T00:00:00Z`) - Date.parse(`${dal}T00:00:00Z`)) / 86_400_000;
    if (giorni > 400) throw new Error("Scegli al massimo un anno.");
    return { dal, al };
  })
  .handler(async ({ context, data }): Promise<{ id: number; data: string; localita: string; imbarcazione: string; orarioInizio: string; guidaNome: string; persone: number; fase: "prima" | "dopo" | "chiusa"; viaggioId: number | null }[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaAperta(sql, profile);
    const periodo = Boolean(data.dal);
    const rows = await sql<{
      id: number;
      data: string;
      localita: string;
      imbarcazione: string;
      orario_inizio: string;
      guida_nome: string;
      persone: number;
      chiusa_prima: string | null;
      chiusa_dopo: string | null;
      viaggio_id: number | null;
    }>`
      select u.id, u.data::text as data, u.localita, u.imbarcazione, u.orario_inizio,
             coalesce(
               (select string_agg(case when g.passaggio and u.imbarcazione_id is not null then 'Supporto Logistico' else g.guida_nome end, ', ' order by g.id)
                from uscita_gruppi g where g.uscita_id = u.id),
               u.guida_nome
             ) as guida_nome,
             (select count(*)::int from uscita_righe r where r.uscita_id = u.id) as persone,
             u.chiusa_prima::text as chiusa_prima, u.chiusa_dopo::text as chiusa_dopo, u.viaggio_id
      from uscite u
      where u.club_id = ${profile.clubId}
        and (
          u.chiusa_dopo is null
          or (${periodo} and u.data between ${periodo ? data.dal : "1900-01-01"}::date and ${periodo ? data.al : "1900-01-01"}::date)
          or (not ${periodo} and u.id in (select id from uscite where club_id = ${profile.clubId} order by data desc, id desc limit 40))
        )
      order by u.data desc, u.id desc
      limit 3000
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      data: row.data.slice(0, 10),
      localita: row.localita,
      imbarcazione: row.imbarcazione,
      orarioInizio: row.orario_inizio ?? "",
      guidaNome: row.guida_nome,
      persone: Number(row.persone),
      fase: row.chiusa_dopo ? "chiusa" : row.chiusa_prima ? "dopo" : "prima",
      viaggioId: row.viaggio_id == null ? null : Number(row.viaggio_id),
    }));
  });

/* ---------- Al pontile: chi ha mandato i moduli del giorno (sua scelta del 15/12/2026) ---------- */

export type ModuliUscita = { chiavi: string[]; persone: { userId: string; mancanti: string[] }[] };

type ModuloInviato = { id: number; user_id: string; form_key: string; payload: unknown; giorno: string; dive_date: string | null };

/** I moduli buoni per quel giorno, persona per persona, e l'attività scritta nel più recente («Cosa vieni a fare?»). */
type ModuliDelGiorno = { fatte: Map<string, Set<string>>; attivitaDi: Map<string, string> };

/**
 * I moduli del giorno che valgono per quel giorno, persona per persona.
 * Con `ids` guarda solo quelle persone (l'uscita); senza, tutto il diving (la home).
 */
async function moduliValidiNelGiorno(sql: Sql, clubId: number, giorno: string, ids: string[] | null): Promise<ModuliDelGiorno> {
  // qui servono solo periodo e giorno d'immersione: bastano quelli del riassunto (migrazione 0104)
  const inviate = ids
    ? await sql.query<ModuloInviato>(
        `select id, user_id, form_key, riassunto as payload, dive_date::text as dive_date, to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno
         from submissions
         where club_id = $1 and status = 'inviato' and user_id = any($2::text[]) and created_at > $3::date - interval '60 days'`,
        [clubId, ids, giorno],
      )
    : // tutto il diving: il database scarta già i moduli che di sicuro non valgono per quel giorno
      await sql.query<ModuloInviato>(
        `select id, user_id, form_key, riassunto as payload, dive_date::text as dive_date, to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno
         from submissions
         where club_id = $1 and status = 'inviato' and user_id is not null and created_at > $2::date - interval '60 days'
           and (riassunto->>'data_fine' >= $3 or left(dive_date::text, 10) = $3 or left(riassunto->>'data_immersione', 10) = $3
                or to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') = $3)`,
        [clubId, giorno, giorno],
      );
  const fatte = new Map<string, Set<string>>();
  const attivitaDi = new Map<string, string>();
  const piuRecente = new Map<string, number>();
  for (const row of inviate) {
    const key = row.form_key === "scheda-cliente" ? "registro-immersione" : row.form_key;
    // La Scheda subacqueo vale come per l'elenco «del giorno» dell'uscita; gli altri moduli per periodo o giorno d'invio.
    const periodo = periodoIndicato(asPayload(row.payload));
    const vale = key === "registro-immersione"
      ? schedaCopreGiorno(row.payload, row.dive_date, giorno)
      : periodo ? periodo.inizio <= giorno && giorno <= periodo.fine : row.giorno === giorno;
    if (!vale) continue;
    const set = fatte.get(row.user_id) ?? new Set<string>();
    set.add(key);
    fatte.set(row.user_id, set);
    const attivita = attivitaValida(asPayload(row.payload).attivita);
    if (attivita && Number(row.id) > (piuRecente.get(row.user_id) ?? 0)) {
      piuRecente.set(row.user_id, Number(row.id));
      attivitaDi.set(row.user_id, attivita);
    }
  }
  return { fatte, attivitaDi };
}

async function moduliMancantiUscita(sql: Sql, clubId: number, uscitaId: number): Promise<ModuliUscita & { data: string }> {
  const uscite = await sql<{ data: string }>`select data::text as data from uscite where id = ${uscitaId} and club_id = ${clubId}`;
  if (!uscite[0]) throw new Error("Uscita non trovata.");
  const giorno = uscite[0].data.slice(0, 10);
  const { moduliDelGiornoSub } = await import("@/lib/moduli-oggi");
  const chiavi = moduliDelGiornoSub().map((form) => form.key);
  const righe = await sql<{ user_id: string }>`
    select distinct user_id from uscita_righe where uscita_id = ${uscitaId} and user_id is not null
  `;
  const ids = righe.map((r) => r.user_id).filter(Boolean);
  if (!ids.length) return { data: giorno, chiavi, persone: [] };
  const { fatte, attivitaDi } = await moduliValidiNelGiorno(sql, clubId, giorno, ids);
  return {
    data: giorno,
    chiavi,
    // a ognuno i moduli della sua attività; chi è su un'uscita è in mare, quindi anche il refresh vuole la Scheda subacqueo
    persone: ids.map((userId) => ({ userId, mancanti: moduliRichiesti(attivitaDi.get(userId), true).filter((k) => !fatte.get(userId)?.has(k)) })),
  };
}

export type ModuliDiOggi = { giorno: string; chiavi: string[]; persone: { userId: string; nome: string; mancanti: string[] }[] };

/**
 * Home del diving (27/12/2026): chi ha i moduli a posto per oggi, anche prima di comporre la barca.
 * Conta chi ha mandato al diving almeno un modulo per oggi e chi è già in un'uscita di oggi.
 */
async function moduliMancantiOggi(sql: Sql, clubId: number): Promise<ModuliDiOggi> {
  const giorno = todayRome();
  const { moduliDelGiornoSub } = await import("@/lib/moduli-oggi");
  const chiavi = moduliDelGiornoSub().map((form) => form.key);
  const { fatte, attivitaDi } = await moduliValidiNelGiorno(sql, clubId, giorno, null);
  const aBordo = await sql<{ user_id: string }>`
    select distinct r.user_id
    from uscita_righe r join uscite u on u.id = r.uscita_id
    where u.club_id = ${clubId} and u.data::text = ${giorno} and r.user_id is not null
  `;
  const inMare = new Set<string>(aBordo.map((r) => r.user_id).filter(Boolean));
  const ids = new Set<string>(inMare);
  for (const [userId, set] of fatte) if (chiavi.some((k) => set.has(k))) ids.add(userId);
  if (!ids.size) return { giorno, chiavi, persone: [] };
  const nomi = await sql.query<{ user_id: string; nome: string; cognome: string }>(
    `select user_id, nome, cognome from profiles where user_id = any($1::text[])`,
    [[...ids]],
  );
  const nomeDi = new Map(nomi.map((r) => [r.user_id, `${r.cognome ?? ""} ${r.nome ?? ""}`.trim()]));
  const persone = [...ids]
    .map((userId) => ({ userId, nome: nomeDi.get(userId) || "—", mancanti: moduliRichiesti(attivitaDi.get(userId), inMare.has(userId)).filter((k) => !fatte.get(userId)?.has(k)) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
  return { giorno, chiavi, persone };
}

/** Avviso sul telefono a chi non ha ancora mandato i moduli. Al massimo uno ogni 2 ore a persona. */
async function mandaPromemoriaModuli(
  sql: Sql,
  clubId: number,
  persone: { userId: string; mancanti: string[] }[],
  perQuando: string,
): Promise<{ avvisati: number; giaAvvisati: number }> {
  const club = await loadClubById(sql, clubId);
  let avvisati = 0;
  let giaAvvisati = 0;
  for (const persona of persone) {
    if (!persona.mancanti.length) continue;
    const titoli = persona.mancanti.map((k) => formByKey(k)?.title ?? k).join(", ");
    const corpo = `${club?.nome ?? "Il diving"}: ${perQuando} ${persona.mancanti.length === 1 ? "manca" : "mancano"} ${titoli}.`;
    const recente = await sql<{ id: number }>`
      select id from notifications
      where user_id = ${persona.userId} and audience = 'sub' and title = 'Moduli da inviare' and club_id = ${clubId}
        and created_at > now() - interval '2 hours'
      limit 1
    `;
    if (recente[0]) {
      giaAvvisati += 1;
      continue;
    }
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
      values (null, 'Moduli da inviare', ${corpo}, 'sub', ${clubId}, ${persona.userId}, '/moduli')
    `;
    await pushUsers(sql, [persona.userId], "Moduli da inviare", corpo, "/moduli");
    avvisati += 1;
  }
  return { avvisati, giaAvvisati };
}

export const moduliUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<ModuliUscita> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaAperta(sql, profile);
    const { chiavi, persone } = await moduliMancantiUscita(sql, Number(profile.clubId), data.id);
    return { chiavi, persone };
  });

/** Avviso sul telefono a chi non ha ancora mandato i moduli per questa uscita. Al massimo uno ogni 2 ore a persona. */
export const promemoriaModuliUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ avvisati: number; giaAvvisati: number }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaAperta(sql, profile);
    const clubId = Number(profile.clubId);
    const stato = await moduliMancantiUscita(sql, clubId, data.id);
    const [a, m, g] = stato.data.split("-");
    return mandaPromemoriaModuli(sql, clubId, stato.persone, `per l'uscita del ${g}/${m}/${a}`);
  });

/** Home del diving: chi ha mandato i moduli per oggi e chi no. */
export const moduliDiOggi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ModuliDiOggi> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaAperta(sql, profile);
    return moduliMancantiOggi(sql, Number(profile.clubId));
  });

/** Dalla home del diving: avviso a chi oggi non ha ancora mandato tutti i moduli. Al massimo uno ogni 2 ore a persona. */
export const promemoriaModuliOggi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ avvisati: number; giaAvvisati: number }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaAperta(sql, profile);
    const clubId = Number(profile.clubId);
    const stato = await moduliMancantiOggi(sql, clubId);
    const [a, m, g] = stato.giorno.split("-");
    return mandaPromemoriaModuli(sql, clubId, stato.persone, `per oggi, ${g}/${m}/${a},`);
  });

export type LuogoDiving = { id: number; tipo: "partenza" | "punto"; nome: string };

/** Posti fissi del diving (porti di partenza e punti di immersione), salvati dallo staff col «+». */
export const listaLuoghi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<LuogoDiving[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const rows = await sql<{ id: number; tipo: string; nome: string }>`
      select id, tipo, nome from luoghi_diving where club_id = ${profile.clubId} order by lower(nome)
    `;
    return rows.map((row) => ({ id: Number(row.id), tipo: row.tipo === "punto" ? "punto" : "partenza", nome: row.nome }));
  });

export const aggiungiLuogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = (input ?? {}) as { tipo?: unknown; nome?: unknown };
    const tipo = raw.tipo === "punto" ? "punto" : raw.tipo === "partenza" ? "partenza" : null;
    const nome = asText(raw.nome).trim().replace(/\s+/g, " ").slice(0, 120);
    if (!tipo) throw new Error("Tipo di posto non valido.");
    if (nome.length < 2) throw new Error("Scrivi il nome del posto.");
    return { tipo, nome };
  })
  .handler(async ({ context, data }): Promise<LuogoDiving[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await sql`
      insert into luoghi_diving (club_id, tipo, nome) values (${profile.clubId}, ${data.tipo}, ${data.nome})
      on conflict (club_id, tipo, lower(nome)) do nothing
    `;
    const rows = await sql<{ id: number; tipo: string; nome: string }>`
      select id, tipo, nome from luoghi_diving where club_id = ${profile.clubId} order by lower(nome)
    `;
    return rows.map((row) => ({ id: Number(row.id), tipo: row.tipo === "punto" ? "punto" : "partenza", nome: row.nome }));
  });

export const togliLuogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Posto non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<LuogoDiving[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await sql`delete from luoghi_diving where id = ${data.id} and club_id = ${profile.clubId}`;
    const rows = await sql<{ id: number; tipo: string; nome: string }>`
      select id, tipo, nome from luoghi_diving where club_id = ${profile.clubId} order by lower(nome)
    `;
    return rows.map((row) => ({ id: Number(row.id), tipo: row.tipo === "punto" ? "punto" : "partenza", nome: row.nome }));
  });

export const getUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaAperta(sql, profile);
    if (!profile.clubId) throw new Error("Nessuna scuola.");
    return loadUscita(sql, profile.clubId, data.id);
  });

export const creaUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const data = asText(raw.data).slice(0, 10);
    const localita = asText(raw.localita).trim().slice(0, 120);
    const punto = asText(raw.punto).trim().slice(0, 120);
    const orarioInizio = asText(raw.orarioInizio).trim().slice(0, 8);
    const daRiva = raw.daRiva === true;
    const imbarcazioneId = Number(raw.imbarcazioneId);
    const guideIds = [...new Set((Array.isArray(raw.guideIds) ? raw.guideIds : []).map((item) => asText(item).trim()).filter(Boolean))];
    const passaggio = raw.passaggio === true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Controlla la data.");
    if (!localita) throw new Error("Scrivi la località.");
    if (!/^\d{2}:\d{2}$/.test(orarioInizio)) throw new Error("Scrivi l'orario di inizio.");
    if (!daRiva && (!Number.isInteger(imbarcazioneId) || imbarcazioneId <= 0)) throw new Error("Scegli l'imbarcazione.");
    if (!guideIds.length && !passaggio) throw new Error("Scegli almeno una guida, oppure il Supporto Logistico.");
    // legge 70/2026, art. 12 c.3: senza guida in acqua il registro riporta comunque chi è responsabile
    const responsabile = guideIds.length ? "" : asText(raw.responsabile).trim().replace(/\s+/g, " ").slice(0, 120);
    if (!guideIds.length && responsabile.length < 3) throw new Error("Scrivi il nome del responsabile dell'uscita.");
    return { data, localita, punto, orarioInizio, daRiva, imbarcazioneId: daRiva ? 0 : imbarcazioneId, guideIds, passaggio, responsabile };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await requireScuolaPiena(sql, profile);
    const clubId = profile.clubId ?? 0;
    const club = await loadClubById(sql, clubId);
    const nautico = club ? (club.mezzo_nautico == null ? true : asBool(club.mezzo_nautico)) : true;
    // Club senza barca: solo uscite da riva, ma con le guide (sua richiesta del 9/12).
    if (!nautico && !data.daRiva) throw new Error("Questa scuola non ha un mezzo nautico.");
    let imbarcazione = "Da riva";
    let imbarcazioneId: number | null = null;
    if (!data.daRiva) {
      const barche = await sql<{ id: number; nome: string }>`
        select id, nome from imbarcazioni where id = ${data.imbarcazioneId} and club_id = ${clubId} limit 1
      `;
      const barca = barche[0];
      if (!barca) throw new Error("Questa barca non è di questo diving.");
      imbarcazione = barca.nome;
      imbarcazioneId = Number(barca.id);
    }
    const persone = await listGuideRows(sql, clubId);
    for (const userId of data.guideIds) {
      if (!persone.some((person) => person.userId === userId) && (await eStaffTerra(sql, clubId, userId))) {
        throw new Error("Una persona scelta è staff a terra, non guida. Il titolare può cambiarlo nel Profilo, nella lista dello staff.");
      }
    }
    const scelte = data.guideIds.map((userId) => {
      const guida = persone.find((person) => person.userId === userId);
      if (!guida) throw new Error("Una guida non è dello staff.");
      if (!guida.puoUscire) throw new Error(`${guida.cognome} ${guida.nome} non può uscire. ${guida.motivo}.`);
      return guida;
    });
    const nomi = [
      ...scelte.map((guida) => `${guida.cognome} ${guida.nome}`.trim()),
      ...(data.passaggio ? ["Solo passaggio"] : []),
    ];
    const rows = await sql<{ id: number }>`
      insert into uscite (club_id, data, localita, punto, imbarcazione, imbarcazione_id, guida_user_id, guida_nome, orario_inizio, created_by, responsabile)
      values (${clubId}, ${data.data}, ${data.localita}, ${data.punto}, ${imbarcazione}, ${imbarcazioneId}, ${null}, ${nomi.join(", ")}, ${data.orarioInizio}, ${context.userId}, ${data.responsabile})
      returning id
    `;
    const id = Number(rows[0]?.id);
    if (!id) throw new Error("Non riesco ad aprire l'uscita.");
    for (const guida of scelte) {
      const nome = `${guida.cognome} ${guida.nome}`.trim();
      await sql`
        insert into uscita_gruppi (uscita_id, guida_user_id, guida_nome, passaggio)
        values (${id}, ${guida.userId}, ${nome}, ${false})
      `;
    }
    if (data.passaggio) {
      await sql`
        insert into uscita_gruppi (uscita_id, guida_user_id, guida_nome, passaggio)
        values (${id}, ${null}, ${"Solo passaggio"}, ${true})
      `;
    }
    return { id };
  });

export const eliminaGiornata = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const rows = await sql<{ data: string; chiusa_dopo: string | null; viaggio_id: number | null }>`
      select data::text as data, chiusa_dopo::text as chiusa_dopo, viaggio_id from uscite where id = ${data.id} and club_id = ${clubId}
    `;
    const row = rows[0];
    if (!row) throw new Error("Uscita non trovata.");
    if (row.viaggio_id && !mesiCompiuti(row.data.slice(0, 10), todayRome())) {
      throw new Error("Il registro di un viaggio resta per sei mesi.");
    }
    if (!row.chiusa_dopo) {
      await sql`delete from uscite where id = ${data.id} and club_id = ${clubId}`;
      return { ok: true };
    }
    const club = await loadClubById(sql, clubId);
    if (!club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare può cancellare un registro già chiuso.");
    await sql`delete from uscite where id = ${data.id} and club_id = ${clubId}`;
    return { ok: true };
  });

async function listGuideRows(sql: Sql, clubId: number): Promise<GuidaUscita[]> {
  const people = await sql<{ user_id: string; nome: string; cognome: string }>`
    select p.user_id, p.nome, p.cognome
    from profiles p
    where p.user_id in (
        select owner_user_id from club where id = ${clubId}
        union
        select co_owner_user_id from club where id = ${clubId}
      )
       or p.user_id in (select user_id from staff_membri where club_id = ${clubId} and ruolo <> 'terra')
    order by p.cognome, p.nome
  `;
  const ids = people.map((person) => person.user_id);
  const docs = ids.length
    ? await sql.query<DocRow>(
        `select user_id, kind, scadenza::text as scadenza from documenti_personali where user_id = any($1::text[]) and kind in ('medico', 'assicurazione')`,
        [ids],
      )
    : [];
  const oggi = todayRome();
  return people.map((person) => {
    const motivo = motivoGuida(docs, person.user_id, oggi);
    return { userId: person.user_id, nome: person.nome, cognome: person.cognome, puoUscire: motivo === "", motivo };
  });
}

async function uscitaAperta(sql: Sql, clubId: number, id: number, fase: "prima" | "dopo") {
  const rows = await sql<{ chiusa_prima: string | null; chiusa_dopo: string | null }>`
    select chiusa_prima::text as chiusa_prima, chiusa_dopo::text as chiusa_dopo
    from uscite where id = ${id} and club_id = ${clubId}
  `;
  const row = rows[0];
  if (!row) throw new Error("Uscita non trovata.");
  if (fase === "prima" && row.chiusa_prima) throw new Error("La partenza è già segnata.");
  if (fase === "dopo" && !row.chiusa_prima) throw new Error("Prima tocca «Tutti a bordo: si parte».");
  if (fase === "dopo" && row.chiusa_dopo) throw new Error("Il registro è già chiuso.");
}

export const aggiungiPartecipante = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const userId = asText(raw.userId).trim();
    const cognome = asText(raw.cognome).trim().slice(0, 80);
    const nome = asText(raw.nome).trim().slice(0, 80);
    const didattica = asText(raw.didattica).trim().slice(0, 80);
    const livello = asText(raw.livello).trim().slice(0, 80);
    const numero = asText(raw.numero).trim().slice(0, 80);
    const allievo = raw.allievo === true;
    const gruppoId = Number(raw.gruppoId);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    if (!Number.isInteger(gruppoId) || gruppoId <= 0) throw new Error("Scegli la guida.");
    if (!userId && !allievo && (!cognome || !nome || !numero)) throw new Error("Servono cognome, nome e numero di brevetto.");
    if (allievo && (!cognome || !nome)) throw new Error("Per un allievo servono cognome e nome.");
    return { id, gruppoId, userId, cognome, nome, didattica, livello, numero, allievo };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    await uscitaAperta(sql, clubId, data.id, "prima");
    const gruppi = await sql<{ id: number }>`
      select id from uscita_gruppi where id = ${data.gruppoId} and uscita_id = ${data.id} limit 1
    `;
    if (!gruppi[0]) throw new Error("Questa guida non è sull'uscita.");
    let cognome = data.cognome;
    let nome = data.nome;
    let didattica = data.didattica;
    let livello = data.livello;
    let numero = data.numero;
    let userId: string | null = data.userId || null;
    if (userId) {
      const people = await sql<{ nome: string; cognome: string }>`
        select nome, cognome from profiles where user_id = ${userId} limit 1
      `;
      const person = people[0];
      if (!person) throw new Error("Subacqueo non trovato.");
      cognome = person.cognome;
      nome = person.nome;
      if (!data.allievo) {
        const uscite = await sql<{ data: string }>`
          select data::text as data from uscite where id = ${data.id} and club_id = ${clubId} limit 1
        `;
        const giorno = uscite[0]?.data?.slice(0, 10) ?? "";
        const schede = giorno
          ? await sql<{ payload: unknown; dive_date: string | null }>`
              select payload, dive_date::text as dive_date from submissions
              where club_id = ${clubId} and user_id = ${userId} and status = 'inviato'
                and form_key = 'registro-immersione'
              order by created_at desc, id desc
              limit 1
            `
          : [];
        const ultima = schede[0] && schedaCopreGiorno(schede[0].payload, schede[0].dive_date, giorno) ? schede[0] : null;
        const scheda = ultima ? campiSchedaSubacqueo(ultima.payload) : null;
        if (scheda) {
          if (scheda.cognome) cognome = scheda.cognome;
          if (scheda.nome) nome = scheda.nome;
          didattica = scheda.didattica;
          livello = scheda.livello;
          numero = scheda.numero;
        } else {
          const inviati = await sql<{ id: number; payload: unknown; dive_date: string | null; giorno: string | null }>`
            select id, payload, dive_date::text as dive_date, to_char(created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno
            from submissions
            where club_id = ${clubId} and user_id = ${userId} and status = 'inviato' and form_key = 'brevetto-esperienza'
          `;
          const modulo = scegliModuloBrevetto(inviati);
          if (modulo) {
            const campi = campiModuloBrevetto(modulo.payload);
            didattica = campi.didattica;
            livello = campi.livello;
            numero = campi.numero;
          } else {
            const cards = await sql<{ ente: string | null; livello: string | null; numero: string | null }>`
              select ente, livello, numero from brevetti where user_id = ${userId} order by id desc limit 1
            `;
            const carta = cards[0];
            if (carta?.numero) {
              didattica = carta.ente ?? "";
              livello = carta.livello ?? "";
              numero = carta.numero;
            } else if (data.numero) {
              didattica = data.didattica;
              livello = data.livello;
              numero = data.numero;
            } else {
              throw new Error("Questo subacqueo non ha un brevetto in archivio. Aggiungilo come allievo.");
            }
          }
        }
      }
    }
    const gia = await sql<{ id: number }>`
      select id from uscita_righe
      where uscita_id = ${data.id}
        and (
          (${userId}::text is not null and user_id = ${userId})
          or (lower(cognome) = lower(${cognome}) and lower(nome) = lower(${nome}))
        )
      limit 1
    `;
    if (gia[0]) throw new Error("Questa persona è già su un'altra guida di questa uscita.");
    await sql`
      insert into uscita_righe (uscita_id, gruppo_id, user_id, cognome, nome, didattica, livello, numero_brevetto, allievo)
      values (${data.id}, ${data.gruppoId}, ${userId}, ${cognome}, ${nome}, ${didattica}, ${livello}, ${data.allievo ? "" : numero}, ${data.allievo})
    `;
    return loadUscita(sql, clubId, data.id);
  });

export const togliPartecipante = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const rigaId = Number(raw.rigaId);
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(rigaId) || rigaId <= 0) throw new Error("Riga non valida.");
    return { id, rigaId };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    await uscitaAperta(sql, clubId, data.id, "prima");
    await sql`delete from uscita_righe where id = ${data.rigaId} and uscita_id = ${data.id}`;
    return loadUscita(sql, clubId, data.id);
  });

export const chiudiVerifica = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    if (!Array.isArray(raw.motivi)) throw new Error("Dati mancanti.");
    const motivi = raw.motivi.map((item) => {
      const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      const gruppoId = Number(row.gruppoId);
      if (!Number.isInteger(gruppoId) || gruppoId <= 0) throw new Error("Guida non valida.");
      return { gruppoId, motivo: asText(row.motivo).trim().slice(0, 400) };
    });
    return { id, motivi };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    await uscitaAperta(sql, clubId, data.id, "prima");
    const uscita = await loadUscita(sql, clubId, data.id);
    if (!uscita.gruppi.length) throw new Error("Su questa uscita non ci sono guide.");
    if (!uscita.righe.length) throw new Error("Aggiungi almeno un subacqueo.");
    if (uscita.righe.some((row) => !row.allievo && !row.numeroBrevetto.trim())) throw new Error("Manca il numero di brevetto di un partecipante.");
    const note: string[] = [];
    for (const gruppo of uscita.gruppi) {
      if (!gruppo.righe.length) throw new Error(`A ${gruppo.guidaNome} non hai assegnato nessuno. Toglila, oppure aggiungi i subacquei.`);
      // Il Supporto Logistico in barca non ha guida in acqua: niente limite di sei.
      const supportoLogistico = gruppo.passaggio && uscita.imbarcazioneId != null;
      if (gruppo.righe.length > 6 && !supportoLogistico) {
        const motivo = data.motivi.find((item) => item.gruppoId === gruppo.id)?.motivo ?? "";
        if (motivo.length < 8) throw new Error(`Oltre 6 subacquei per ${gruppo.guidaNome}. Scrivi perché, almeno una frase.`);
        await sql`update uscita_gruppi set motivo_rapporto = ${motivo} where id = ${gruppo.id} and uscita_id = ${data.id}`;
        note.push(`${gruppo.guidaNome}: ${motivo}`);
      }
    }
    await sql`
      update uscite set motivo_rapporto = ${note.join(" ")}, chiusa_prima = now()
      where id = ${data.id} and club_id = ${clubId}
    `;
    return loadUscita(sql, clubId, data.id);
  });

export const chiudiRegistro = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Array.isArray(raw.righe)) throw new Error("Dati mancanti.");
    const righe = raw.righe.map((item) => {
      const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      const rigaId = Number(row.id);
      if (!Number.isInteger(rigaId) || rigaId <= 0) throw new Error("Riga non valida.");
      return {
        id: rigaId,
        orarioFine: asText(row.orarioFine).trim().slice(0, 8),
        profondita: asText(row.profondita).trim().slice(0, 10),
        autorespiratore: asText(row.autorespiratore).trim().slice(0, 40),
        miscela: asText(row.miscela).trim().slice(0, 40),
        percentualeO2: asText(row.percentualeO2).trim().slice(0, 8),
        nonImmerso: row.nonImmerso === true,
      };
    });
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id, righe };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    await uscitaAperta(sql, clubId, data.id, "dopo");
    const nomi = await sql<{ id: number; cognome: string; nome: string }>`
      select id, cognome, nome from uscita_righe where uscita_id = ${data.id}
    `;
    for (const row of data.righe) {
      if (row.nonImmerso) {
        await sql`
          update uscita_righe
          set non_immerso = true, orario_fine = '', profondita = '', autorespiratore = '', miscela = '', percentuale_o2 = ''
          where id = ${row.id} and uscita_id = ${data.id}
        `;
        continue;
      }
      const mancano: string[] = [];
      if (!/^\d{2}:\d{2}$/.test(row.orarioFine)) mancano.push("orario di fine");
      if (!row.profondita) mancano.push("profondità");
      if (!row.autorespiratore) mancano.push("autorespiratore");
      if (!row.miscela) mancano.push("miscela");
      if (mancano.length) {
        const who = nomi.find((item) => Number(item.id) === row.id);
        const persona = who ? `${who.cognome} ${who.nome}` : "un partecipante";
        throw new Error(`A ${persona} manca ${mancano.join(", ")}.`);
      }
      await sql`
        update uscita_righe
        set orario_fine = ${row.orarioFine}, profondita = ${row.profondita}, autorespiratore = ${row.autorespiratore},
            miscela = ${row.miscela}, percentuale_o2 = ${row.percentualeO2}, non_immerso = false
        where id = ${row.id} and uscita_id = ${data.id}
      `;
    }
    const uscita = await loadUscita(sql, clubId, data.id);
    if (uscita.righe.length !== data.righe.length) throw new Error("Il registro non è completo.");
    await sql`update uscite set chiusa_dopo = now(), prima_chiusura = coalesce(prima_chiusura, now()) where id = ${data.id} and club_id = ${clubId}`;
    return loadUscita(sql, clubId, data.id);
  });

export type VerbaleUscita = {
  cosa: string;
  racconto: string;
  chi: string;
  fatto: string;
  ora: string;
  firma: string;
  /** quando è stato cambiato l'ultima volta sul server (ISO): serve per non sovrascrivere un verbale più nuovo */
  aggiornato?: string;
  /** lo può cambiare chi lo legge (chi l'ha scritto o il titolare) */
  puoModificare?: boolean;
};

/** Il verbale sul server è più nuovo della copia che il telefono voleva salvare. */
export const VERBALE_CAMBIATO = "Sul server c'è un verbale più nuovo di quello salvato su questo telefono.";

const COSE_VERBALE = ["difficolta", "separazione", "ossigeno", "altro"] as const;

const FATTI_VERBALI = ["osservato", "ossigeno", "118", "terra"] as const;

export const leggiVerbale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<VerbaleUscita | null> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const rows = await sql<{ cosa: string; racconto: string; chi: string; fatto: string; ora: string; firma: string; aggiornato: string; creato_da: string }>`
      select v.cosa, v.racconto, v.chi, v.fatto, v.ora, v.firma, v.creato_da,
             to_char(v.aggiornato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as aggiornato
      from verbali_uscita v
      join uscite u on u.id = v.uscita_id
      where v.uscita_id = ${data.id} and u.club_id = ${clubId}
    `;
    const riga = rows[0];
    if (!riga) return null;
    const club = await loadClubById(sql, clubId);
    const { creato_da: autore, ...verbale } = riga;
    return { ...verbale, puoModificare: autore === context.userId || Boolean(club && eTitolare(club, context.userId)) };
  });

export const salvaVerbale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const cosa = asText(raw.cosa).trim();
    const racconto = asText(raw.racconto).trim().slice(0, 2000);
    const chi = asText(raw.chi).trim().slice(0, 1000);
    const fatto = asText(raw.fatto).trim().slice(0, 200);
    const ora = asText(raw.ora).trim().slice(0, 8);
    const firma = asText(raw.firma).trim();
    // «base»: la versione del verbale che il telefono aveva visto ("" = nessun verbale); «forza»: salva comunque la propria
    const base = asText(raw.base).trim().slice(0, 40);
    const forza = raw.forza === true;
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    if (!COSE_VERBALE.includes(cosa as (typeof COSE_VERBALE)[number])) throw new Error("Manca cosa è successo.");
    if (racconto.length < 2) throw new Error("Racconta in due righe cosa è successo.");
    if (!chi) throw new Error("Manca chi era coinvolto.");
    const fatti = fatto.split(",").filter(Boolean);
    if (!fatti.length || fatti.some((voce) => !FATTI_VERBALI.includes(voce as (typeof FATTI_VERBALI)[number]))) throw new Error("Manca cosa avete fatto.");
    if (!/^\d{2}:\d{2}$/.test(ora)) throw new Error("Manca l'ora.");
    if (!firma.startsWith("data:image/png;base64,") || firma.length > 400_000) throw new Error("Manca la firma della guida.");
    return { id, cosa, racconto, chi, fatto, ora, firma, base, forza };
  })
  .handler(async ({ context, data }): Promise<VerbaleUscita> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const uscite = await sql<{ id: number }>`select id from uscite where id = ${data.id} and club_id = ${clubId}`;
    if (!uscite[0]) throw new Error("Uscita non trovata.");
    const club = await loadClubById(sql, clubId);
    const titolare = Boolean(club && eTitolare(club, context.userId));
    const prima = await sql<{ creato_da: string; aggiornato: string }>`
      select creato_da, to_char(aggiornato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as aggiornato
      from verbali_uscita where uscita_id = ${data.id}
    `;
    const esistente = prima[0];
    let salvato: { aggiornato: string }[];
    if (!esistente) {
      salvato = await sql<{ aggiornato: string }>`
        insert into verbali_uscita (uscita_id, club_id, creato_da, cosa, racconto, chi, fatto, ora, firma, aggiornato_il)
        values (${data.id}, ${clubId}, ${context.userId}, ${data.cosa}, ${data.racconto}, ${data.chi}, ${data.fatto}, ${data.ora}, ${data.firma}, now())
        on conflict (uscita_id) do nothing
        returning to_char(aggiornato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as aggiornato
      `;
      // un altro telefono l'ha scritto un attimo prima: lo si decide come per un verbale più nuovo
      if (!salvato[0]) throw new Error(VERBALE_CAMBIATO);
    } else {
      // Dopo il primo salvataggio il verbale lo cambia solo chi l'ha scritto o il titolare (18/12/2026).
      if (esistente.creato_da !== context.userId && !titolare) throw new Error("Il verbale lo modifica solo chi l'ha scritto o il titolare.");
      // Una copia rimasta sul telefono senza rete non sovrascrive un verbale cambiato dopo.
      if (!data.forza && data.base !== esistente.aggiornato) throw new Error(VERBALE_CAMBIATO);
      // la versione di prima resta
      await sql`
        insert into verbali_uscita_versioni (uscita_id, club_id, creato_da, cosa, racconto, chi, fatto, ora, firma, valido_fino, sostituito_da)
        select uscita_id, club_id, creato_da, cosa, racconto, chi, fatto, ora, firma, now(), ${context.userId}
        from verbali_uscita where uscita_id = ${data.id}
      `;
      salvato = await sql<{ aggiornato: string }>`
        update verbali_uscita set
          cosa = ${data.cosa}, racconto = ${data.racconto}, chi = ${data.chi}, fatto = ${data.fatto}, ora = ${data.ora}, firma = ${data.firma},
          aggiornato_il = clock_timestamp()
        where uscita_id = ${data.id}
        returning to_char(aggiornato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as aggiornato
      `;
    }
    return {
      cosa: data.cosa,
      racconto: data.racconto,
      chi: data.chi,
      fatto: data.fatto,
      ora: data.ora,
      firma: data.firma,
      aggiornato: salvato[0]?.aggiornato ?? "",
      puoModificare: true,
    };
  });

export const riapriRegistro = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const rows = await sql<{ chiusa_dopo: string | null }>`
      select chiusa_dopo::text as chiusa_dopo from uscite where id = ${data.id} and club_id = ${clubId}
    `;
    if (!rows[0]) throw new Error("Uscita non trovata.");
    if (!rows[0].chiusa_dopo) throw new Error("Questo registro non è chiuso.");
    const chi = `${profile.nome} ${profile.cognome}`.trim().slice(0, 120);
    await sql`
      update uscite
      set prima_chiusura = coalesce(prima_chiusura, chiusa_dopo), riaperto_da = ${chi}, riaperto_il = now(),
          chiusa_prima = null, chiusa_dopo = null
      where id = ${data.id} and club_id = ${clubId}
    `;
    return loadUscita(sql, clubId, data.id);
  });

/* ---------- Appello condiviso tra le guide (gruppo 2, 18/12/2026) ---------- */

export type RientroAppello = { orarioFine: string; profondita: string; autorespiratore: string; miscela: string; percentualeO2: string };

export type ComuneAppello = { orarioFine: string; profondita: string; autorespiratore: string; gas: string; o2: string; he: string };

export type VoceAppello = { rigaId: number; su: string; nonImmerso: boolean; diverso: boolean; rientro: RientroAppello | null; quando: number };

export type StatoAppello = { voci: VoceAppello[]; comune: { valore: ComuneAppello; quando: number } | null; chiusa: boolean };

function testoCorto(value: unknown, max: number): string {
  return asText(value).trim().slice(0, max);
}

function leggiRientroAppello(value: unknown): RientroAppello | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    orarioFine: testoCorto(raw.orarioFine, 8),
    profondita: testoCorto(raw.profondita, 10),
    autorespiratore: testoCorto(raw.autorespiratore, 40),
    miscela: testoCorto(raw.miscela, 40),
    percentualeO2: testoCorto(raw.percentualeO2, 8),
  };
}

function leggiComuneAppello(value: unknown): ComuneAppello | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    orarioFine: testoCorto(raw.orarioFine, 8),
    profondita: testoCorto(raw.profondita, 10),
    autorespiratore: testoCorto(raw.autorespiratore, 40),
    gas: testoCorto(raw.gas, 20),
    o2: testoCorto(raw.o2, 4),
    he: testoCorto(raw.he, 4),
  };
}

/** Il telefono manda le persone che la guida ha toccato (con l'ora del tocco) e riceve lo stato di tutti.
 *  Per ogni persona vince il tocco più recente: due guide non si cancellano a vicenda. */
export const sincronizzaAppello = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    const elenco = Array.isArray(raw.voci) ? raw.voci.slice(0, 300) : [];
    const voci = elenco.map((item) => {
      const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      const rigaId = Number(row.rigaId);
      const quando = Number(row.quando);
      if (!Number.isInteger(rigaId) || rigaId <= 0 || !Number.isFinite(quando) || quando <= 0) throw new Error("Appello non valido.");
      const su = testoCorto(row.su, 8);
      return {
        rigaId,
        su: /^[0-9]{2}:[0-9]{2}$/.test(su) ? su : "",
        nonImmerso: row.nonImmerso === true,
        diverso: row.diverso === true,
        rientro: row.diverso === true ? leggiRientroAppello(row.rientro) : null,
        quando: Math.round(quando),
      };
    });
    const comuneRaw = raw.comune && typeof raw.comune === "object" ? (raw.comune as Record<string, unknown>) : null;
    const comuneValore = comuneRaw ? leggiComuneAppello(comuneRaw.valore) : null;
    const comuneQuando = comuneRaw ? Math.round(Number(comuneRaw.quando)) : 0;
    const comune = comuneValore && Number.isFinite(comuneQuando) && comuneQuando > 0 ? { valore: comuneValore, quando: comuneQuando } : null;
    return { id, voci, comune };
  })
  .handler(async ({ context, data }): Promise<StatoAppello> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const uscite = await sql<{ chiusa_prima: string | null; chiusa_dopo: string | null }>`
      select chiusa_prima::text as chiusa_prima, chiusa_dopo::text as chiusa_dopo from uscite where id = ${data.id} and club_id = ${clubId}
    `;
    const uscita = uscite[0];
    if (!uscita) throw new Error("Uscita non trovata.");
    if (data.voci.length || data.comune) {
      if (uscita.chiusa_dopo) throw new Error("Il registro è già chiuso.");
      if (!uscita.chiusa_prima) throw new Error("Prima tocca «Tutti a bordo: si parte».");
      // Un telefono con l'orologio avanti non deve vincere per sempre.
      const limite = Date.now() + 60_000;
      for (const voce of data.voci) {
        const quando = Math.min(voce.quando, limite);
        await sql`
          insert into uscita_appello (riga_id, uscita_id, ora_su, non_immerso, diverso, rientro, quando, scritto_da, scritto_il)
          select r.id, r.uscita_id, ${voce.su}, ${voce.nonImmerso}, ${voce.diverso}, ${voce.rientro ? JSON.stringify(voce.rientro) : null}::jsonb, ${quando}, ${context.userId}, now()
          from uscita_righe r where r.id = ${voce.rigaId} and r.uscita_id = ${data.id}
          on conflict (riga_id) do update set
            ora_su = excluded.ora_su, non_immerso = excluded.non_immerso, diverso = excluded.diverso, rientro = excluded.rientro,
            quando = excluded.quando, scritto_da = excluded.scritto_da, scritto_il = excluded.scritto_il
          where uscita_appello.quando < excluded.quando
        `;
      }
      if (data.comune) {
        const quando = Math.min(data.comune.quando, limite);
        await sql`
          update uscite set rientro_comune = ${JSON.stringify(data.comune.valore)}::jsonb, rientro_comune_quando = ${quando}
          where id = ${data.id} and club_id = ${clubId} and rientro_comune_quando < ${quando}
        `;
      }
    }
    const righe = await sql<{ riga_id: number; ora_su: string; non_immerso: boolean; diverso: boolean; rientro: unknown; quando: string | number }>`
      select a.riga_id, a.ora_su, a.non_immerso, a.diverso, a.rientro, a.quando
      from uscita_appello a join uscita_righe r on r.id = a.riga_id
      where a.uscita_id = ${data.id} and r.uscita_id = ${data.id}
    `;
    const testa = await sql<{ rientro_comune: unknown; rientro_comune_quando: string | number }>`
      select rientro_comune, rientro_comune_quando from uscite where id = ${data.id}
    `;
    const valore = leggiComuneAppello(typeof testa[0]?.rientro_comune === "string" ? JSON.parse(testa[0].rientro_comune as string) : testa[0]?.rientro_comune);
    return {
      voci: righe.map((row) => ({
        rigaId: Number(row.riga_id),
        su: row.ora_su,
        nonImmerso: Boolean(row.non_immerso),
        diverso: Boolean(row.diverso),
        rientro: leggiRientroAppello(typeof row.rientro === "string" ? JSON.parse(row.rientro) : row.rientro),
        quando: Number(row.quando),
      })),
      comune: valore ? { valore, quando: Number(testa[0]?.rientro_comune_quando ?? 0) } : null,
      chiusa: Boolean(uscita.chiusa_dopo),
    };
  });

export const aggiornaIntestazioneUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const data = asText(raw.data).slice(0, 10);
    const localita = asText(raw.localita).trim().slice(0, 120);
    const punto = asText(raw.punto).trim().slice(0, 120);
    const orarioInizio = asText(raw.orarioInizio).trim().slice(0, 8);
    const daRiva = raw.daRiva === true;
    const imbarcazioneId = Number(raw.imbarcazioneId);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Controlla la data.");
    if (!localita) throw new Error("Scrivi la località.");
    if (!/^\d{2}:\d{2}$/.test(orarioInizio)) throw new Error("Scrivi l'orario di inizio.");
    if (!daRiva && (!Number.isInteger(imbarcazioneId) || imbarcazioneId <= 0)) throw new Error("Scegli l'imbarcazione.");
    return { id, data, localita, punto, orarioInizio, daRiva, imbarcazioneId: daRiva ? 0 : imbarcazioneId };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const club = await loadClubById(sql, clubId);
    const nautico = club ? (club.mezzo_nautico == null ? true : asBool(club.mezzo_nautico)) : true;
    if (!nautico && !data.daRiva) throw new Error("Questa scuola non ha un mezzo nautico.");
    const aperte = await sql<{ chiusa_dopo: string | null }>`
      select chiusa_dopo::text as chiusa_dopo from uscite where id = ${data.id} and club_id = ${clubId}
    `;
    if (!aperte[0]) throw new Error("Uscita non trovata.");
    if (aperte[0].chiusa_dopo) throw new Error("Il registro è già chiuso.");
    let imbarcazione = "Da riva";
    let imbarcazioneId: number | null = null;
    if (!data.daRiva) {
      const barche = await sql<{ id: number; nome: string }>`
        select id, nome from imbarcazioni where id = ${data.imbarcazioneId} and club_id = ${clubId} limit 1
      `;
      const barca = barche[0];
      if (!barca) throw new Error("Questa barca non è di questo diving.");
      imbarcazione = barca.nome;
      imbarcazioneId = Number(barca.id);
    }
    await sql`
      update uscite
      set data = ${data.data}, localita = ${data.localita}, punto = ${data.punto},
          orario_inizio = ${data.orarioInizio}, imbarcazione = ${imbarcazione}, imbarcazione_id = ${imbarcazioneId}
      where id = ${data.id} and club_id = ${clubId}
    `;
    return loadUscita(sql, clubId, data.id);
  });

export const listImbarcazioni = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ id: number; nome: string }[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const rows = await sql<{ id: number; nome: string }>`
      select id, nome from imbarcazioni where club_id = ${profile.clubId} order by nome
    `;
    return rows.map((row) => ({ id: Number(row.id), nome: row.nome }));
  });

export const aggiungiImbarcazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const nome = asText((input as { nome?: unknown } | null)?.nome).trim().replace(/\s+/g, " ").slice(0, 60);
    if (nome.length < 2) throw new Error("Scrivi il nome della barca.");
    if (nome.toLowerCase() === "da riva") throw new Error("Da riva c'è già, non va registrata.");
    return { nome };
  })
  .handler(async ({ context, data }): Promise<{ id: number; nome: string }[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare registra le imbarcazioni.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    const gia = await sql<{ id: number }>`
      select id from imbarcazioni where club_id = ${club.id} and lower(nome) = lower(${data.nome}) limit 1
    `;
    if (gia[0]) throw new Error("Questa barca c'è già.");
    await sql`insert into imbarcazioni (club_id, nome) values (${club.id}, ${data.nome})`;
    const rows = await sql<{ id: number; nome: string }>`
      select id, nome from imbarcazioni where club_id = ${club.id} order by nome
    `;
    return rows.map((row) => ({ id: Number(row.id), nome: row.nome }));
  });

export const togliImbarcazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Barca non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ id: number; nome: string }[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare toglie le imbarcazioni.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    await sql`delete from imbarcazioni where id = ${data.id} and club_id = ${club.id}`;
    const rows = await sql<{ id: number; nome: string }>`
      select id, nome from imbarcazioni where club_id = ${club.id} order by nome
    `;
    return rows.map((row) => ({ id: Number(row.id), nome: row.nome }));
  });

export const aggiungiGruppoUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const guidaUserId = asText(raw.guidaUserId).trim();
    if (!Number.isInteger(id) || id <= 0) throw new Error("Uscita non valida.");
    if (!guidaUserId) throw new Error("Scegli la guida.");
    return { id, guidaUserId };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const club = await loadClubById(sql, clubId);
    // Anche i club senza barca possono aggiungere guide alle uscite da riva.
    void club;
    await uscitaAperta(sql, clubId, data.id, "prima");
    const presenti = await sql<{ guida_user_id: string | null; passaggio: boolean }>`
      select guida_user_id, passaggio from uscita_gruppi where uscita_id = ${data.id}
    `;
    if (data.guidaUserId === "passaggio") {
      if (presenti.some((row) => row.passaggio)) throw new Error("Il Supporto Logistico c'è già.");
      await sql`
        insert into uscita_gruppi (uscita_id, guida_user_id, guida_nome, passaggio)
        values (${data.id}, ${null}, ${"Solo passaggio"}, ${true})
      `;
    } else {
      if (presenti.some((row) => row.guida_user_id === data.guidaUserId)) throw new Error("Questa guida è già sull'uscita.");
      const persone = await listGuideRows(sql, clubId);
      const guida = persone.find((person) => person.userId === data.guidaUserId);
      if (!guida && (await eStaffTerra(sql, clubId, data.guidaUserId))) {
        throw new Error("Questa persona è staff a terra, non guida. Il titolare può cambiarlo nel Profilo, nella lista dello staff.");
      }
      if (!guida) throw new Error("Questa guida non è dello staff.");
      if (!guida.puoUscire) throw new Error(`${guida.cognome} ${guida.nome} non può uscire. ${guida.motivo}.`);
      const nome = `${guida.cognome} ${guida.nome}`.trim();
      await sql`
        insert into uscita_gruppi (uscita_id, guida_user_id, guida_nome, passaggio)
        values (${data.id}, ${guida.userId}, ${nome}, ${false})
      `;
    }
    const uscita = await loadUscita(sql, clubId, data.id);
    await sql`update uscite set guida_nome = ${uscita.guidaNome} where id = ${data.id} and club_id = ${clubId}`;
    return uscita;
  });

export const togliGruppoUscita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const gruppoId = Number(raw.gruppoId);
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(gruppoId) || gruppoId <= 0) throw new Error("Guida non valida.");
    return { id, gruppoId };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    await uscitaAperta(sql, clubId, data.id, "prima");
    const quanti = await sql<{ n: number }>`
      select count(*)::int as n from uscita_gruppi where uscita_id = ${data.id}
    `;
    if (Number(quanti[0]?.n ?? 0) <= 1) throw new Error("Sull'uscita deve restare almeno una guida.");
    const righe = await sql<{ n: number }>`
      select count(*)::int as n from uscita_righe where uscita_id = ${data.id} and gruppo_id = ${data.gruppoId}
    `;
    if (Number(righe[0]?.n ?? 0) > 0) throw new Error("Prima togli i subacquei di questa guida.");
    await sql`delete from uscita_gruppi where id = ${data.gruppoId} and uscita_id = ${data.id}`;
    const uscita = await loadUscita(sql, clubId, data.id);
    await sql`update uscite set guida_nome = ${uscita.guidaNome} where id = ${data.id} and club_id = ${clubId}`;
    return uscita;
  });

// cambia la guida di un gruppo: i subacquei restano nel gruppo (sua richiesta del 20/12/2026)
export const cambiaGuidaGruppo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const gruppoId = Number(raw.gruppoId);
    const guidaUserId = asText(raw.guidaUserId).trim();
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(gruppoId) || gruppoId <= 0) throw new Error("Guida non valida.");
    if (!guidaUserId) throw new Error("Scegli la guida.");
    return { id, gruppoId, guidaUserId };
  })
  .handler(async ({ context, data }): Promise<UscitaGiorno> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    await uscitaAperta(sql, clubId, data.id, "prima");
    const gruppi = await sql<{ id: number; guida_user_id: string | null; passaggio: boolean }>`
      select id, guida_user_id, passaggio from uscita_gruppi where uscita_id = ${data.id}
    `;
    const gruppo = gruppi.find((row) => Number(row.id) === data.gruppoId);
    if (!gruppo) throw new Error("Gruppo non trovato.");
    if (gruppo.passaggio) throw new Error("Il Supporto Logistico non ha una guida da cambiare.");
    if (gruppo.guida_user_id === data.guidaUserId) throw new Error("È già la guida di questo gruppo.");
    if (gruppi.some((row) => Number(row.id) !== data.gruppoId && row.guida_user_id === data.guidaUserId)) {
      throw new Error("Questa guida ha già un gruppo su questa uscita. Sposta i subacquei nel suo gruppo, poi togli questo.");
    }
    const persone = await listGuideRows(sql, clubId);
    const guida = persone.find((person) => person.userId === data.guidaUserId);
    if (!guida && (await eStaffTerra(sql, clubId, data.guidaUserId))) {
      throw new Error("Questa persona è staff a terra, non guida. Il titolare può cambiarlo nel Profilo, nella lista dello staff.");
    }
    if (!guida) throw new Error("Questa guida non è dello staff.");
    if (!guida.puoUscire) throw new Error(`${guida.cognome} ${guida.nome} non può uscire. ${guida.motivo}.`);
    const nome = `${guida.cognome} ${guida.nome}`.trim();
    await sql`
      update uscita_gruppi set guida_user_id = ${guida.userId}, guida_nome = ${nome}
      where id = ${data.gruppoId} and uscita_id = ${data.id}
    `;
    const uscita = await loadUscita(sql, clubId, data.id);
    await sql`update uscite set guida_nome = ${uscita.guidaNome} where id = ${data.id} and club_id = ${clubId}`;
    return uscita;
  });
