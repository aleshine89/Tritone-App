import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { pushSchoolPhone, pushUsers } from "@/lib/push.server";
import { annoMinimoSocio } from "@/lib/soci-regola";
import { asBool, asFlag, asText, canDesk, loadClubById, loadProfile, readClosedFile, requireStaff, todayRome } from "@/lib/fondale.functions";

// Soci: le funzioni del server di questa zona dell'app.
// Stavano in fondo a fondale.functions.ts: spostate qui il 2/1/2027 (pacchetto F) senza cambiarne una riga.
// Gli identificativi con cui i telefoni le chiamano restano quelli di prima (scripts/id-funzioni.mjs).

export type SocioVoce = {
  id: number;
  submissionId: number;
  numero: number;
  nota: string;
  anno: number;
  accettatoIl: string;
  nome: string;
  cognome: string;
  brevetto: string;
};

export type SchedaSocioInAttesa = {
  id: number;
  nome: string;
  cognome: string;
  giorno: string;
  anno: number;
  numeroPrecedente: number | null;
};

export type SocioRifiutato = {
  id: number;
  submissionId: number;
  numero: number | null;
  nota: string;
  nome: string;
  cognome: string;
  rifiutatoIl: string;
  anno: number;
  numeroPrecedente: number | null;
  brevetto: string;
};

export type ListaSoci = {
  anno: number;
  soci: SocioVoce[];
  inAttesa: SchedaSocioInAttesa[];
  rifiutati: SocioRifiutato[];
};

export type MioDiving = {
  clubId: number;
  submissionId: number;
  nome: string;
  numero: number;
  anno: number;
  accettatoIl: string;
  intestatario: string;
  verifica: string;
  hasLogo: boolean;
  mezzoNautico: boolean;
  comunicazioni: { id: number; titolo: string; corpo: string; quando: string; file: { id: number; nome: string }[] }[];
  /** Iscrizione dell'anno dopo già accettata (rinnovo fatto), mostrata dentro la scheda dell'anno in corso. */
  rinnovo: { submissionId: number; numero: number; anno: number; intestatario: string; verifica: string } | null;
};

export type StatoSchedaSocio = {
  stato: "in-attesa" | "accettato" | "rifiutato";
  numero: number | null;
  nota: string;
  anno: number | null;
  rimosso: boolean;
  numeroPrecedente: number | null;
};

function brevettoPrincipale(titolo: string | null, ente: string | null, livello: string | null): string {
  return [ente, livello || titolo].map((voce) => (voce ?? "").trim()).filter(Boolean).join(" ");
}

async function avvisaSocio(sql: Sql, userId: string, clubId: number, submissionId: number, title: string, body: string) {
  await sql`
    insert into notifications (submission_id, title, body, audience, club_id, user_id)
    values (${submissionId}, ${title}, ${body}, ${"sub"}, ${clubId}, ${userId})
  `;
  await pushUsers(sql, [userId], title, body);
}

function annoIscrizioneDi(valore: string | null | undefined, oggi: string): number {
  const corrente = Number(oggi.slice(0, 4));
  const n = Number(valore);
  if (n === corrente || n === corrente + 1) return n;
  return corrente;
}

async function numeroPrecedenteDi(sql: Sql, clubId: number, userId: string): Promise<number | null> {
  const righe = await sql<{ numero: number }>`
    select numero from soci
    where club_id = ${clubId} and user_id = ${userId} and numero is not null and stato = 'accettato'
    order by anno desc, accettato_il desc nulls last
    limit 1
  `;
  return righe[0]?.numero == null ? null : Number(righe[0].numero);
}

async function prossimoNumeroSocio(sql: Sql, clubId: number): Promise<number> {
  const righe = await sql<{ n: number }>`
    select coalesce(max(numero), 0)::int as n from soci where club_id = ${clubId}
  `;
  return Number(righe[0]?.n ?? 0) + 1;
}

async function numeroDaAssegnare(sql: Sql, clubId: number, userId: string, scelta: "nuovo" | "precedente"): Promise<number> {
  if (scelta === "precedente") {
    const precedente = await numeroPrecedenteDi(sql, clubId, userId);
    if (!precedente) throw new Error("Non c'è un numero precedente.");
    return precedente;
  }
  return prossimoNumeroSocio(sql, clubId);
}

async function scriviNumeroScheda(sql: Sql, submissionId: number, numero: number, anno: number) {
  await sql`
    update submissions
    set payload = jsonb_set(
          jsonb_set(coalesce(payload, '{}'::jsonb), '{numero_tessera}', to_jsonb(${String(numero)}::text), true),
          '{anno_iscrizione}', to_jsonb(${String(anno)}::text), true
        ),
        updated_at = now()
    where id = ${submissionId}
  `;
}

/* ---------- Trasloco dalla carta (26/12/2026): elenco dei soci da invitare ---------- */

export type SocioInvitato = {
  id: number;
  nome: string;
  cognome: string;
  email: string;
  telefono: string;
  invitatoIl: string | null;
  /** la scheda socio di questa persona è arrivata al centro */
  entrato: boolean;
};

export const sociInvitati = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ diving: string; clubId: number; persone: SocioInvitato[] }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const club = await loadClubById(sql, clubId);
    const rows = await sql<{ id: number; nome: string; cognome: string; email: string; telefono: string; invitato_il: string | null; entrato: boolean | string }>`
      select i.id, i.nome, i.cognome, i.email, i.telefono,
             to_char(i.invitato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as invitato_il,
             exists (
               select 1 from submissions sub
               join profiles p on p.user_id = sub.user_id
               left join "user" u on u.id = sub.user_id
               where sub.club_id = i.club_id and sub.form_key = 'scheda-socio' and sub.status = 'inviato'
                 and (
                   (i.email <> '' and lower(u.email) = i.email)
                   or lower(trim(i.cognome || ' ' || i.nome)) in (lower(trim(p.cognome || ' ' || p.nome)), lower(trim(p.nome || ' ' || p.cognome)))
                 )
             ) as entrato
      from soci_invitati i
      where i.club_id = ${clubId}
      order by lower(i.cognome), lower(i.nome)
    `;
    return {
      diving: club?.nome ?? "",
      clubId,
      persone: rows.map((r) => ({
        id: Number(r.id),
        nome: r.nome,
        cognome: r.cognome,
        email: r.email,
        telefono: r.telefono,
        invitatoIl: r.invitato_il,
        entrato: asBool(r.entrato),
      })),
    };
  });

export const caricaSociInvitati = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const persone = (input as { persone?: unknown } | null)?.persone;
    if (!Array.isArray(persone) || persone.length === 0) throw new Error("Nessun socio da caricare.");
    if (persone.length > 3000) throw new Error("Al massimo 3000 soci alla volta.");
    const testo = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
    return {
      persone: persone.map((raw) => {
        const r = (raw ?? {}) as Record<string, unknown>;
        const email = testo(r.email, 120).toLowerCase();
        return {
          nome: testo(r.nome, 60),
          cognome: testo(r.cognome, 120),
          email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : "",
          telefono: testo(r.telefono, 30).replace(/[^\d+ ]/g, ""),
        };
      }),
    };
  })
  .handler(async ({ context, data }): Promise<{ caricati: number; giaPresenti: number }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const buone = data.persone.filter((p) => (p.nome || p.cognome) && (p.email || p.telefono.replace(/\D/g, "").length >= 9));
    if (!buone.length) throw new Error("Nessun socio con nome e cellulare o mail.");
    const inseriti = await sql<{ id: number }>`
      insert into soci_invitati (club_id, nome, cognome, email, telefono)
      select ${clubId}, r->>'nome', r->>'cognome', r->>'email', r->>'telefono'
      from jsonb_array_elements(${JSON.stringify(buone)}::jsonb) as r
      on conflict do nothing
      returning id
    `;
    return { caricati: inseriti.length, giaPresenti: buone.length - inseriti.length };
  });

export const segnaSocioInvitato = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Socio non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    await sql`update soci_invitati set invitato_il = now() where id = ${data.id} and club_id = ${profile.clubId ?? 0}`;
    return { ok: true };
  });

export const togliSocioInvitato = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = (input ?? {}) as { id?: unknown; tutti?: unknown };
    if (raw.tutti === true) return { id: 0, tutti: true };
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Socio non valido.");
    return { id, tutti: false };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    if (data.tutti) await sql`delete from soci_invitati where club_id = ${clubId}`;
    else await sql`delete from soci_invitati where id = ${data.id} and club_id = ${clubId}`;
    return { ok: true };
  });

export const listaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ListaSoci> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const anno = Number(todayRome().slice(0, 4));
    const soci = await sql<{
      id: number;
      submission_id: number;
      numero: number;
      nota: string;
      anno: number;
      accettato_il: string;
      nome: string;
      cognome: string;
      titolo: string | null;
      ente: string | null;
      livello: string | null;
    }>`
      select s.id, s.submission_id, s.numero, s.nota, s.anno,
             to_char(s.accettato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as accettato_il,
             p.nome, p.cognome, b.titolo, b.ente, b.livello
      from soci s
      join profiles p on p.user_id = s.user_id
      left join lateral (
        select titolo, ente, livello
        from brevetti
        where user_id = s.user_id
        order by rilascio desc nulls last, created_at desc
        limit 1
      ) b on true
      where s.club_id = ${clubId} and s.stato = 'accettato' and s.rimosso_il is null
      order by s.anno desc, s.numero asc
    `;
    const inAttesa = await sql<{ id: number; nome: string; cognome: string; giorno: string; anno: string | null; numero_precedente: number | null }>`
      select sub.id, p.nome, p.cognome,
             to_char(sub.created_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno,
             sub.payload->>'anno_iscrizione' as anno,
             prec.numero as numero_precedente
      from submissions sub
      join profiles p on p.user_id = sub.user_id
      left join lateral (
        select numero from soci
        where club_id = sub.club_id and user_id = sub.user_id and numero is not null and stato = 'accettato'
        order by anno desc, accettato_il desc nulls last
        limit 1
      ) prec on true
      where sub.club_id = ${clubId}
        and sub.form_key = 'scheda-socio'
        and sub.status = 'inviato'
        and not exists (select 1 from soci so where so.submission_id = sub.id)
      order by sub.created_at desc
    `;
    const rifiutati = await sql<{
      id: number;
      submission_id: number;
      numero: number | null;
      nota: string;
      anno: number;
      rifiutato_il: string;
      nome: string;
      cognome: string;
      titolo: string | null;
      ente: string | null;
      livello: string | null;
      numero_precedente: number | null;
    }>`
      select so.id, so.submission_id, so.numero, so.nota, so.anno,
             to_char(coalesce(so.rifiutato_il, so.accettato_il) at time zone 'Europe/Rome', 'YYYY-MM-DD') as rifiutato_il,
             p.nome, p.cognome, b.titolo, b.ente, b.livello,
             prec.numero as numero_precedente
      from soci so
      join profiles p on p.user_id = so.user_id
      left join lateral (
        select titolo, ente, livello
        from brevetti
        where user_id = so.user_id
        order by rilascio desc nulls last, created_at desc
        limit 1
      ) b on true
      left join lateral (
        select numero from soci
        where club_id = so.club_id and user_id = so.user_id and numero is not null and stato = 'accettato'
        order by anno desc, accettato_il desc nulls last
        limit 1
      ) prec on true
      where so.club_id = ${clubId} and so.stato = 'rifiutato'
      order by so.rifiutato_il desc nulls last, so.id desc
    `;
    const oggi = todayRome();
    return {
      anno,
      soci: soci.map((row) => ({
        id: Number(row.id),
        submissionId: Number(row.submission_id),
        numero: Number(row.numero),
        nota: row.nota,
        anno: Number(row.anno),
        accettatoIl: row.accettato_il,
        nome: row.nome,
        cognome: row.cognome,
        brevetto: brevettoPrincipale(row.titolo, row.ente, row.livello),
      })),
      inAttesa: inAttesa.map((row) => ({
        id: Number(row.id),
        nome: row.nome,
        cognome: row.cognome,
        giorno: row.giorno,
        anno: annoIscrizioneDi(row.anno, oggi),
        numeroPrecedente: row.numero_precedente == null ? null : Number(row.numero_precedente),
      })),
      rifiutati: rifiutati.map((row) => ({
        id: Number(row.id),
        submissionId: Number(row.submission_id),
        numero: row.numero == null ? null : Number(row.numero),
        nota: row.nota,
        nome: row.nome,
        cognome: row.cognome,
        rifiutatoIl: row.rifiutato_il ?? "",
        anno: Number(row.anno),
        numeroPrecedente: row.numero_precedente == null ? null : Number(row.numero_precedente),
        brevetto: brevettoPrincipale(row.titolo, row.ente, row.livello),
      })),
    };
  });

export const mieiDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MioDiving[]> => {
    const sql = await getSql();
    const rows = await sql<{
      club_id: number;
      submission_id: number;
      nome: string;
      numero: number;
      anno: number;
      accettato_il: string;
      nome_socio: string;
      cognome_socio: string;
      has_logo: boolean | string | null;
      mezzo_nautico: boolean | string | null;
      socio_id: number;
      verifica: string | null;
    }>`
      select s.club_id, s.submission_id, c.nome, s.numero, s.anno,
             to_char(s.accettato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as accettato_il,
             coalesce(nullif(btrim(sub.payload->>'nome'), ''), p.nome) as nome_socio,
             coalesce(nullif(btrim(sub.payload->>'cognome'), ''), p.cognome) as cognome_socio,
             (c.logo_data is not null and c.logo_data <> '') as has_logo,
             c.mezzo_nautico,
             s.id as socio_id, s.verifica
      from soci s
      join club c on c.id = s.club_id
      join profiles p on p.user_id = s.user_id
      join submissions sub on sub.id = s.submission_id
      where s.user_id = ${context.userId} and s.stato = 'accettato' and s.rimosso_il is null and s.numero is not null
      order by s.anno desc, s.accettato_il desc
    `;
    const messaggi = await sql<{
      id: number;
      club_id: number;
      anno: number;
      titolo: string;
      testo: string;
      quando: string;
      file_id: number | null;
      file_name: string | null;
    }>`
      select c.id, c.club_id, c.anno, c.titolo, c.testo,
             to_char(c.creato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as quando,
             f.id as file_id, f.file_name
      from soci_comunicazioni_destinatari d
      join soci_comunicazioni c on c.id = d.comunicazione_id
      left join soci_comunicazioni_file f on f.comunicazione_id = c.id
      where d.user_id = ${context.userId}
      order by c.creato_il desc, f.id
    `;
    // Una scheda per diving (sua scelta del 18/12/2026): quella dell'anno in corso; se non c'è, la più recente.
    // Il rinnovo per l'anno dopo, se già accettato, va dentro la scheda dell'anno in corso.
    const annoOggi = Number(todayRome().slice(0, 4));
    const principali = new Map<number, (typeof rows)[number]>();
    const rinnovi = new Map<number, (typeof rows)[number]>();
    for (const row of rows) {
      const club = Number(row.club_id);
      const prima = principali.get(club);
      if (!prima) {
        principali.set(club, row);
        continue;
      }
      if (Number(row.anno) === annoOggi && Number(prima.anno) > annoOggi) {
        if (!rinnovi.has(club)) rinnovi.set(club, prima);
        principali.set(club, row);
      }
    }
    const scelte = [...principali.values()];
    const perScheda = new Map<number, MioDiving["comunicazioni"]>();
    const visti = new Map<number, MioDiving["comunicazioni"][number]>();
    for (const row of messaggi) {
      const id = Number(row.id);
      let voce = visti.get(id);
      if (!voce) {
        // le comunicazioni di tutti gli anni vanno nell'unica scheda del diving
        const scheda = principali.get(Number(row.club_id));
        if (!scheda) continue;
        voce = { id, titolo: row.titolo, corpo: row.testo, quando: row.quando, file: [] };
        visti.set(id, voce);
        const lista = perScheda.get(Number(scheda.submission_id)) ?? [];
        lista.push(voce);
        perScheda.set(Number(scheda.submission_id), lista);
      }
      if (row.file_id != null && row.file_name) voce.file.push({ id: Number(row.file_id), nome: row.file_name });
    }
    const intestatarioDi = (row: (typeof rows)[number]) => `${row.cognome_socio ?? ""} ${row.nome_socio ?? ""}`.replace(/\s+/g, " ").trim();
    return Promise.all(scelte.map(async (row) => {
      const intestatario = intestatarioDi(row);
      const dopo = rinnovi.get(Number(row.club_id));
      return {
        clubId: Number(row.club_id),
        submissionId: Number(row.submission_id),
        nome: row.nome,
        numero: Number(row.numero),
        anno: Number(row.anno),
        accettatoIl: row.accettato_il,
        intestatario,
        verifica: await assicuraVerifica(sql, Number(row.socio_id), row.verifica),
        hasLogo: asBool(row.has_logo),
        mezzoNautico: row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico),
        comunicazioni: perScheda.get(Number(row.submission_id)) ?? [],
        rinnovo: dopo
          ? {
              submissionId: Number(dopo.submission_id),
              numero: Number(dopo.numero),
              anno: Number(dopo.anno),
              intestatario: intestatarioDi(dopo),
              verifica: await assicuraVerifica(sql, Number(dopo.socio_id), dopo.verifica),
            }
          : null,
      };
    }));
  });

export const statoSchedaSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const submissionId = Number((input as { submissionId?: unknown } | null)?.submissionId);
    if (!Number.isInteger(submissionId) || submissionId <= 0) throw new Error("Modulo non valido.");
    return { submissionId };
  })
  .handler(async ({ context, data }): Promise<StatoSchedaSocio> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const schede = await sql<{ user_id: string; club_id: number | null; form_key: string; anno: string | null }>`
      select user_id, club_id, form_key, payload->>'anno_iscrizione' as anno from submissions where id = ${data.submissionId}
    `;
    const scheda = schede[0];
    if (!scheda || scheda.form_key !== "scheda-socio") throw new Error("Modulo non valido.");
    const mia = scheda.user_id === context.userId;
    const banco = await canDesk(sql, profile, scheda.club_id);
    if (!mia && !banco) throw new Error("Non puoi aprire questo modulo.");
    const precedente = scheda.club_id ? await numeroPrecedenteDi(sql, Number(scheda.club_id), scheda.user_id) : null;
    const righe = await sql<{ stato: string; numero: number | null; nota: string; anno: number; rimosso_il: string | null }>`
      select stato, numero, nota, anno, rimosso_il::text as rimosso_il
      from soci where submission_id = ${data.submissionId}
    `;
    const row = righe[0];
    if (!row) {
      return {
        stato: "in-attesa",
        numero: null,
        nota: "",
        anno: annoIscrizioneDi(scheda.anno, todayRome()),
        rimosso: false,
        numeroPrecedente: precedente,
      };
    }
    return {
      stato: row.stato === "rifiutato" ? "rifiutato" : "accettato",
      numero: row.numero == null ? null : Number(row.numero),
      nota: banco ? row.nota : "",
      anno: Number(row.anno),
      rimosso: Boolean(row.rimosso_il),
      numeroPrecedente: row.stato === "accettato" ? null : precedente,
    };
  });

export const decidiSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const submissionId = Number(raw.submissionId);
    const azione = raw.azione === "accetta" || raw.azione === "rifiuta" ? raw.azione : "";
    const nota = asText(raw.nota).trim().replace(/\s+/g, " ").slice(0, 200);
    const numeroScelta = raw.numeroScelta === "precedente" ? "precedente" : "nuovo";
    if (!Number.isInteger(submissionId) || submissionId <= 0 || !azione) throw new Error("Modulo non valido.");
    return { submissionId, azione, nota, numeroScelta };
  })
  .handler(async ({ context, data }): Promise<{ stato: "accettato" | "rifiutato"; numero: number | null }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const club = await loadClubById(sql, clubId);
    if (!club) throw new Error("Questo account non è collegato a un diving.");
    const schede = await sql<{ id: number; user_id: string; club_id: number | null; form_key: string; status: string; anno: string | null }>`
      select id, user_id, club_id, form_key, status, payload->>'anno_iscrizione' as anno from submissions where id = ${data.submissionId}
    `;
    const scheda = schede[0];
    if (!scheda || scheda.form_key !== "scheda-socio" || Number(scheda.club_id) !== clubId) throw new Error("Modulo non valido.");
    if (scheda.status !== "inviato") throw new Error("Il modulo non è ancora stato inviato.");
    const anno = annoIscrizioneDi(scheda.anno, todayRome());
    const gia = await sql<{ id: number; stato: string }>`select id, stato from soci where submission_id = ${scheda.id} limit 1`;
    if (gia[0]?.stato === "accettato") throw new Error("Questa scheda è già stata decisa.");
    if (data.azione === "rifiuta") {
      if (gia[0]) throw new Error("Questa scheda è già stata decisa.");
      await sql`
        insert into soci (club_id, user_id, submission_id, numero, nota, anno, stato, rifiutato_il)
        values (${clubId}, ${scheda.user_id}, ${scheda.id}, null, '', ${anno}, 'rifiutato', now())
      `;
      await avvisaSocio(sql, scheda.user_id, clubId, scheda.id, "Scheda socio rifiutata", `${club.nome} non ha accettato la Scheda socio.`);
      return { stato: "rifiutato", numero: null };
    }
    const attivo = await sql<{ id: number }>`
      select id from soci
      where club_id = ${clubId} and user_id = ${scheda.user_id} and anno = ${anno} and stato = 'accettato' and rimosso_il is null
      limit 1
    `;
    if (attivo[0]) throw new Error("Questa persona è già socio per questo anno.");
    const scelta = data.numeroScelta === "precedente" ? "precedente" : "nuovo";
    // Due staff che accettano insieme: il database non permette lo stesso numero nello stesso anno
    // (indice soci_numero_anno_idx). Se il numero nuovo è appena stato preso, si prende il successivo.
    let numero = 0;
    for (let tentativo = 0; ; tentativo += 1) {
      numero = await numeroDaAssegnare(sql, clubId, scheda.user_id, scelta);
      try {
        if (gia[0]?.stato === "rifiutato") {
          const aggiornato = await sql<{ id: number }>`
            update soci
            set numero = ${numero}, nota = ${data.nota}, anno = ${anno}, stato = 'accettato', accettato_il = now(), rimosso_il = null
            where id = ${gia[0].id} and stato = 'rifiutato'
            returning id
          `;
          if (!aggiornato[0]) throw new Error("Questa scheda è già stata decisa.");
        } else {
          await sql`
            insert into soci (club_id, user_id, submission_id, numero, nota, anno, stato, accettato_il)
            values (${clubId}, ${scheda.user_id}, ${scheda.id}, ${numero}, ${data.nota}, ${anno}, 'accettato', now())
          `;
        }
        break;
      } catch (reason) {
        const testo = reason instanceof Error ? reason.message : String(reason);
        if (!/duplicate|unique|23505/i.test(testo)) throw reason;
        if (/soci_scheda_idx/.test(testo)) throw new Error("Questa scheda è già stata decisa.");
        if (/soci_attivo_anno_idx/.test(testo)) throw new Error("Questa persona è già socio per questo anno.");
        if (scelta === "precedente") throw new Error("Quest'anno quel numero è già di un altro socio: scegli «Nuovo numero».");
        if (tentativo >= 4) throw new Error("Numero socio non assegnato: riprova.");
      }
    }
    await scriviNumeroScheda(sql, scheda.id, numero, anno);
    await avvisaSocio(
      sql,
      scheda.user_id,
      clubId,
      scheda.id,
      "Scheda socio accettata",
      `${club.nome} ti ha accettato come socio per il ${anno}. Numero scheda: ${numero}.`,
    );
    return { stato: "accettato", numero };
  });

export const aggiornaNotaSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const nota = asText(raw.nota).trim().replace(/\s+/g, " ").slice(0, 200);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Socio non valido.");
    return { id, nota };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const aggiornati = await sql<{ id: number }>`
      update soci
      set nota = ${data.nota}
      where id = ${data.id} and club_id = ${profile.clubId} and stato in ('accettato', 'rifiutato') and rimosso_il is null
      returning id
    `;
    if (!aggiornati[0]) throw new Error("Socio non valido.");
    return { ok: true };
  });

export const rimuoviSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Socio non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const anno = Number(todayRome().slice(0, 4));
    const aggiornati = await sql<{ id: number }>`
      update soci
      set rimosso_il = now()
      where id = ${data.id}
        and club_id = ${profile.clubId}
        and stato = 'accettato'
        and rimosso_il is null
        and anno = ${anno}
      returning id
    `;
    if (!aggiornati[0]) throw new Error("Puoi togliere un socio solo dall'anno in corso.");
    return { ok: true };
  });

/** Iscrizione all'anno dopo accettata per sbaglio: si annulla e la scheda torna «da decidere». Il numero torna libero. */
export const annullaSocioAnnoDopo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Socio non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const anno = Number(todayRome().slice(0, 4));
    const tolti = await sql<{ submission_id: number; user_id: string; anno: number }>`
      delete from soci
      where id = ${data.id} and club_id = ${profile.clubId} and stato = 'accettato' and anno > ${anno}
      returning submission_id, user_id, anno
    `;
    const tolto = tolti[0];
    if (!tolto) throw new Error("Si annulla solo un'iscrizione all'anno prossimo.");
    await sql`
      update submissions set payload = coalesce(payload, '{}'::jsonb) - 'numero_tessera', updated_at = now()
      where id = ${tolto.submission_id}
    `;
    const club = await loadClubById(sql, profile.clubId ?? 0);
    await avvisaSocio(sql, tolto.user_id, profile.clubId ?? 0, Number(tolto.submission_id), "Iscrizione socio annullata", `${club?.nome ?? ""} ha annullato l'accettazione per il ${tolto.anno}: la scheda torna da decidere.`);
    return { ok: true };
  });

export type ComunicazioneSoci = {
  id: number;
  titolo: string;
  testo: string;
  quando: string;
  anno: number;
  tutti: boolean;
  destinatari: number;
  file: { id: number; nome: string }[];
};

export type PaginaComunicazioniSoci = {
  anno: number;
  soci: { userId: string; numero: number; nome: string; cognome: string }[];
  inviate: ComunicazioneSoci[];
};

function allegatoComunicazione(file: unknown): { name: string; data: string } {
  const raw = file && typeof file === "object" ? (file as Record<string, unknown>) : {};
  const name = asText(raw.name).trim().replace(/[\\/]/g, "").slice(0, 120);
  const data = asText(raw.data).trim();
  const tipi: [string, string][] = [
    ["data:application/pdf;base64,", ".pdf"],
    ["data:image/jpeg;base64,", ".jpg"],
    ["data:image/jpg;base64,", ".jpg"],
    ["data:image/png;base64,", ".png"],
    ["data:image/webp;base64,", ".webp"],
    ["data:image/gif;base64,", ".gif"],
  ];
  const tipo = tipi.find(([prefix]) => data.startsWith(prefix));
  if (!name || !tipo) throw new Error("Allega un PDF o un'immagine.");
  if (data.length > 2_200_000) throw new Error("Ogni allegato può pesare al massimo 1,5 MB.");
  const ext = tipo[1];
  const gia = name.toLowerCase().endsWith(ext) || (ext === ".jpg" && /\.jpe?g$/i.test(name));
  const base = name.replace(/\.[^.]+$/, "") || "allegato";
  return { name: gia ? name : `${base.slice(0, 110)}${ext}`, data };
}

export const listaComunicazioniSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PaginaComunicazioniSoci> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const anno = Number(todayRome().slice(0, 4));
    const soci = await sql<{ user_id: string; numero: number; nome: string; cognome: string }>`
      select * from (
        select distinct on (s.user_id) s.user_id, s.numero, p.nome, p.cognome
        from soci s
        join profiles p on p.user_id = s.user_id
        where s.club_id = ${clubId} and s.anno >= ${annoMinimoSocio(todayRome())} and s.stato = 'accettato' and s.rimosso_il is null
        order by s.user_id, s.anno desc
      ) x
      order by cognome, nome
    `;
    const righe = await sql<{
      id: number;
      titolo: string;
      testo: string;
      quando: string;
      anno: number;
      tutti: boolean;
      destinatari: number;
      file_id: number | null;
      file_name: string | null;
    }>`
      select c.id, c.titolo, c.testo, c.tutti, c.anno,
             to_char(c.creato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as quando,
             (select count(*)::int from soci_comunicazioni_destinatari d where d.comunicazione_id = c.id) as destinatari,
             f.id as file_id, f.file_name
      from soci_comunicazioni c
      left join soci_comunicazioni_file f on f.comunicazione_id = c.id
      where c.club_id = ${clubId}
      order by c.creato_il desc, f.id
    `;
    const inviate: ComunicazioneSoci[] = [];
    const indice = new Map<number, ComunicazioneSoci>();
    for (const row of righe) {
      const id = Number(row.id);
      let voce = indice.get(id);
      if (!voce) {
        voce = {
          id,
          titolo: row.titolo,
          testo: row.testo,
          quando: row.quando,
          anno: Number(row.anno),
          tutti: asFlag(row.tutti),
          destinatari: Number(row.destinatari),
          file: [],
        };
        indice.set(id, voce);
        inviate.push(voce);
      }
      if (row.file_id != null && row.file_name) voce.file.push({ id: Number(row.file_id), nome: row.file_name });
    }
    return {
      anno,
      soci: soci.map((row) => ({
        userId: row.user_id,
        numero: Number(row.numero),
        nome: row.nome,
        cognome: row.cognome,
      })),
      inviate,
    };
  });

export const pubblicaComunicazioneSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const titolo = asText(raw.titolo).trim().replace(/\s+/g, " ").slice(0, 120);
    const testo = asText(raw.testo).trim().slice(0, 4000);
    const tutti = raw.tutti === true;
    const utenti = Array.isArray(raw.utenti) ? [...new Set(raw.utenti.map((voce) => asText(voce).trim()).filter(Boolean))].slice(0, 500) : [];
    const file = Array.isArray(raw.file) ? raw.file.slice(0, 4).map(allegatoComunicazione) : [];
    if (!titolo || !testo) throw new Error("Scrivi titolo e testo.");
    if (file.length > 4) throw new Error("Puoi allegare al massimo 4 file.");
    if (!tutti && utenti.length === 0) throw new Error("Scegli almeno un socio.");
    return { titolo, testo, tutti, utenti, file };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const club = await loadClubById(sql, clubId);
    if (!club) throw new Error("Questo account non è collegato a un diving.");
    const anno = Number(todayRome().slice(0, 4));
    const soci = await sql<{ user_id: string }>`
      select distinct user_id from soci
      where club_id = ${clubId} and anno >= ${annoMinimoSocio(todayRome())} and stato = 'accettato' and rimosso_il is null
    `;
    const ammessi = new Set(soci.map((row) => row.user_id));
    const destinatari = data.tutti ? [...ammessi] : data.utenti.filter((id) => ammessi.has(id));
    if (destinatari.length === 0) throw new Error(data.tutti ? "Non ci sono soci nell'anno in corso." : "Scegli almeno un socio.");
    const creati = await sql<{ id: number }>`
      insert into soci_comunicazioni (club_id, anno, titolo, testo, tutti, creato_da)
      values (${clubId}, ${anno}, ${data.titolo}, ${data.testo}, ${data.tutti}, ${context.userId})
      returning id
    `;
    const id = Number(creati[0]?.id);
    if (!id) throw new Error("Non riesco a pubblicare la comunicazione.");
    try {
      for (const file of data.file) {
        await sql`
          insert into soci_comunicazioni_file (comunicazione_id, file_name, file_data)
          values (${id}, ${file.name}, ${file.data})
        `;
      }
      for (const userId of destinatari) {
        await sql`
          insert into soci_comunicazioni_destinatari (comunicazione_id, user_id)
          values (${id}, ${userId})
        `;
      }
      const titoloAvviso = data.titolo.replace(/[«»]/g, "");
      const body = `${club.nome} ha pubblicato «${titoloAvviso}».\n${data.testo}`;
      for (const userId of destinatari) {
        await sql`
          insert into notifications (submission_id, title, body, audience, club_id, user_id, soci_comunicazione_id)
          values (null, ${"Comunicazione ai soci"}, ${body}, ${"sub"}, ${clubId}, ${userId}, ${id})
        `;
      }
      await pushUsers(sql, destinatari, "Comunicazione ai soci", body);
    } catch (error) {
      await sql`delete from soci_comunicazioni where id = ${id}`;
      throw error;
    }
    return { id };
  });

export const eliminaComunicazioneSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Comunicazione non trovata.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const esiste = await sql<{ id: number }>`
      select id from soci_comunicazioni where id = ${data.id} and club_id = ${profile.clubId} limit 1
    `;
    if (!esiste[0]) throw new Error("Comunicazione non trovata.");
    await sql`delete from notifications where soci_comunicazione_id = ${data.id}`;
    await sql`delete from soci_comunicazioni where id = ${data.id} and club_id = ${profile.clubId}`;
    return { ok: true };
  });

export const scaricaDocumentoSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Documento non disponibile.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ nome: string; data: string }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const righe = await sql<{ file_name: string; file_data: string; club_id: number; destinatario: string | null }>`
      select f.file_name, f.file_data, c.club_id, d.user_id as destinatario
      from soci_comunicazioni_file f
      join soci_comunicazioni c on c.id = f.comunicazione_id
      left join soci_comunicazioni_destinatari d on d.comunicazione_id = c.id and d.user_id = ${context.userId}
      where f.id = ${data.id}
      limit 1
    `;
    const file = righe[0];
    if (!file) throw new Error("Documento non disponibile.");
    const banco = await canDesk(sql, profile, file.club_id);
    if (!file.destinatario && !banco) throw new Error("Documento non disponibile.");
    return { nome: file.file_name, data: file.file_data };
  });

function tokenVerifica(): string {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
}

async function assicuraVerifica(sql: Sql, sociId: number, attuale: string | null): Promise<string> {
  const presente = (attuale ?? "").trim();
  if (/^[a-f0-9]{32,80}$/.test(presente)) return presente;
  for (let i = 0; i < 4; i++) {
    const token = tokenVerifica();
    const scritti = await sql<{ verifica: string }>`
      update soci set verifica = ${token}
      where id = ${sociId} and (verifica is null or verifica = '')
      returning verifica
    `;
    if (scritti[0]?.verifica) return scritti[0].verifica;
    const gia = await sql<{ verifica: string }>`select verifica from soci where id = ${sociId} limit 1`;
    if (gia[0]?.verifica) return gia[0].verifica;
  }
  return "";
}

export type TesseraSocioDato = {
  intestatario: string;
  numero: number;
  club: string;
  clubId: number;
  hasLogo: boolean;
  anno: number;
  verifica: string;
};

export const tesseraScheda = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const submissionId = Number((input as { submissionId?: unknown } | null)?.submissionId);
    if (!Number.isInteger(submissionId) || submissionId <= 0) throw new Error("Modulo non valido.");
    return { submissionId };
  })
  .handler(async ({ context, data }): Promise<TesseraSocioDato | null> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) return null;
    const righe = await sql<{
      user_id: string;
      club_id: number;
      numero: number | null;
      anno: number;
      rimosso_il: string | null;
      stato: string;
      club: string;
      has_logo: boolean | string | null;
      socio_id: number;
      verifica: string | null;
      nome_socio: string;
      cognome_socio: string;
    }>`
      select s.user_id, s.club_id, s.numero, s.anno, s.rimosso_il::text as rimosso_il, s.stato, c.nome as club,
             (c.logo_data is not null and c.logo_data <> '') as has_logo,
             s.id as socio_id, s.verifica,
             coalesce(nullif(btrim(sub.payload->>'nome'), ''), p.nome) as nome_socio,
             coalesce(nullif(btrim(sub.payload->>'cognome'), ''), p.cognome) as cognome_socio
      from soci s
      join submissions sub on sub.id = s.submission_id
      join club c on c.id = s.club_id
      join profiles p on p.user_id = s.user_id
      where s.submission_id = ${data.submissionId}
      limit 1
    `;
    const row = righe[0];
    if (!row || row.stato !== "accettato" || row.rimosso_il || row.numero == null) return null;
    const mia = row.user_id === context.userId;
    const banco = await canDesk(sql, profile, row.club_id);
    if (!mia && !banco) return null;
    const intestatario = `${row.cognome_socio ?? ""} ${row.nome_socio ?? ""}`.replace(/\s+/g, " ").trim();
    const numero = Number(row.numero);
    const anno = Number(row.anno);
    const verifica = await assicuraVerifica(sql, Number(row.socio_id), row.verifica);
    return { intestatario, numero, club: row.club, clubId: Number(row.club_id), hasLogo: asBool(row.has_logo), anno, verifica };
  });

/** 26/12/2026: il link della tessera si può cambiare (quello vecchio smette di funzionare). Solo il socio o lo staff del diving. */
export const rigeneraTessera = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const verifica = asText((input as { verifica?: unknown } | null)?.verifica).trim().toLowerCase();
    if (!/^[a-f0-9]{32,80}$/.test(verifica)) throw new Error("Tessera non trovata.");
    return { verifica };
  })
  .handler(async ({ context, data }): Promise<{ verifica: string }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const righe = await sql<{ id: number; user_id: string; club_id: number }>`
      select id, user_id, club_id from soci where verifica = ${data.verifica} limit 1
    `;
    const row = righe[0];
    if (!profile || !row) throw new Error("Tessera non trovata.");
    if (row.user_id !== context.userId && !(await canDesk(sql, profile, Number(row.club_id)))) throw new Error("Tessera non trovata.");
    const nuovo = tokenVerifica();
    await sql`update soci set verifica = ${nuovo} where id = ${row.id} and verifica = ${data.verifica}`;
    return { verifica: nuovo };
  });

export type VerificaTessera = {
  intestatario: string;
  numero: number;
  club: string;
  anno: number;
  attivo: boolean;
  logo: string;
};

export const verificaTessera = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const token = asText((input as { token?: unknown } | null)?.token).trim().toLowerCase();
    if (!/^[a-f0-9]{32,80}$/.test(token)) throw new Error("Tessera non trovata.");
    return { token };
  })
  .handler(async ({ data }): Promise<VerificaTessera | null> => {
    const sql = await getSql();
    const righe = await sql<{
      numero: number | null;
      anno: number;
      stato: string;
      rimosso_il: string | null;
      club: string;
      logo_data: string | null;
      nome_socio: string;
      cognome_socio: string;
    }>`
      select s.numero, s.anno, s.stato, s.rimosso_il::text as rimosso_il, c.nome as club, c.logo_data,
             coalesce(nullif(btrim(sub.payload->>'nome'), ''), p.nome) as nome_socio,
             coalesce(nullif(btrim(sub.payload->>'cognome'), ''), p.cognome) as cognome_socio
      from soci s
      join submissions sub on sub.id = s.submission_id
      join club c on c.id = s.club_id
      join profiles p on p.user_id = s.user_id
      where s.verifica = ${data.token}
      limit 1
    `;
    const row = righe[0];
    if (!row || row.numero == null) return null;
    const anno = Number(row.anno);
    const oggi = todayRome();
    const attivo = row.stato === "accettato" && !row.rimosso_il && oggi <= `${anno}-12-31`;
    const logo = row.logo_data && row.logo_data.startsWith("data:image/") ? row.logo_data : "";
    const pieno = `${row.cognome_socio ?? ""} ${row.nome_socio ?? ""}`.replace(/\s+/g, " ").trim();
    // 26/12/2026: una tessera non più attiva mostra solo le iniziali, non il nome intero.
    const intestatario = attivo
      ? pieno
      : pieno
          .split(" ")
          .filter(Boolean)
          .map((parte) => `${parte[0]?.toUpperCase() ?? ""}.`)
          .join(" ");
    return { intestatario, numero: Number(row.numero), club: row.club, anno, attivo, logo };
  });

export type AttivitaSoci = {
  id: number;
  clubId: number;
  club: string;
  titolo: string;
  giorno: string;
  orario: string;
  descrizione: string;
  /** miniatura per gli elenchi (circa 40 KB); l'immagine intera con immagineAttivitaSoci */
  miniatura: string;
  haImmagine: boolean;
  iscrizione: boolean;
  iscritto: boolean;
  possoIscrivermi: boolean;
  gestita: boolean;
  partecipanti: { nome: string; cognome: string }[];
};

export type PaginaAttivitaSoci = {
  puoCreare: boolean;
  attivita: AttivitaSoci[];
  /** ci sono attività passate da mostrare a richiesta */
  passate: boolean;
  /** (solo per le passate) ce ne sono altre più vecchie */
  ancora: boolean;
};

function quandoAttivita(giorno: string, orario: string): string {
  const [anno, mese, num] = giorno.split("-");
  return orario ? `${num}/${mese}/${anno} · ${orario}` : `${num}/${mese}/${anno}`;
}

async function avvisaScuolaAttivita(sql: Sql, clubId: number, title: string, body: string, url: string) {
  try {
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, link)
      values (null, ${title}, ${body}, ${"staff"}, ${clubId}, ${url})
    `;
    await pushSchoolPhone(sql, clubId, title, body, undefined, url, true);
  } catch {
    /* l'iscrizione resta anche se il telefono della scuola non riceve la notifica */
  }
}

async function avvisaSociAttivita(sql: Sql, clubId: number, title: string, body: string, url: string) {
  try {
    const soci = await sql<{ user_id: string }>`
      select distinct user_id from soci
      where club_id = ${clubId} and anno >= ${annoMinimoSocio(todayRome())} and stato = 'accettato' and rimosso_il is null
    `;
    const destinatari = soci.map((row) => row.user_id).filter(Boolean);
    if (!destinatari.length) return;
    for (const userId of destinatari) {
      await sql`
        insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
        values (null, ${title}, ${body}, ${"sub"}, ${clubId}, ${userId}, ${url})
      `;
    }
    await pushUsers(sql, destinatari, title, body, url, true);
  } catch {
    /* l'attività resta anche se un telefono non riceve la notifica */
  }
}

function immagineAttivita(value: unknown): string {
  const data = asText(value).trim();
  if (!data) return "";
  if (!/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/.test(data)) throw new Error("Allega un'immagine.");
  if (data.length > 2_200_000) throw new Error("Ogni allegato può pesare al massimo 1,5 MB.");
  return data;
}

function miniaturaAttivita(value: unknown): string {
  const data = asText(value).trim();
  if (!data) return "";
  if (!/^data:image\/jpeg;base64,/.test(data)) throw new Error("Allega un'immagine.");
  if (data.length > 120_000) throw new Error("Miniatura troppo grande.");
  return data;
}

/** Gruppo 4: le attività arrivano a pezzi. Prima quelle di oggi e in arrivo; le passate solo a richiesta. */
type ModoAttivita = { modo: "futuro"; id: number } | { modo: "passate"; salta: number; limite: number } | { modo: "mese"; mese: string };

function leggiModoAttivita(input: unknown): ModoAttivita {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  if (raw.passate === true) {
    const salta = Math.min(100_000, Math.max(0, Math.round(Number(raw.salta) || 0)));
    const limite = Math.min(200, Math.max(1, Math.round(Number(raw.limite) || 20)));
    return { modo: "passate", salta, limite };
  }
  const mese = asText(raw.mese).trim();
  if (/^\d{4}-\d{2}$/.test(mese)) return { modo: "mese", mese };
  const id = Number(raw.id);
  return { modo: "futuro", id: Number.isInteger(id) && id > 0 ? id : 0 };
}

function fineMese(mese: string): string {
  const [anno, numero] = mese.split("-").map(Number);
  const dopo = numero === 12 ? `${anno + 1}-01` : `${anno}-${String(numero + 1).padStart(2, "0")}`;
  return `${dopo}-01`;
}

export const listaAttivitaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => leggiModoAttivita(input))
  .handler(async ({ context, data }): Promise<PaginaAttivitaSoci> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const clubId = profile.clubId ?? 0;
    const banco = clubId > 0 && (await canDesk(sql, profile, clubId));
    const oggi = todayRome();
    const annoMinimo = annoMinimoSocio(oggi);
    const modo = data.modo;
    const id = data.modo === "futuro" ? data.id : 0;
    const salta = data.modo === "passate" ? data.salta : 0;
    const dal = data.modo === "mese" ? `${data.mese}-01` : oggi;
    const al = data.modo === "mese" ? fineMese(data.mese) : oggi;
    // una in più per sapere se ce ne sono altre
    const limite = data.modo === "passate" ? data.limite + 1 : 500;
    const righe = await sql<{
      id: number;
      club_id: number;
      club: string;
      titolo: string;
      giorno: string;
      orario: string;
      descrizione: string;
      miniatura: string;
      ha_immagine: boolean | string;
      iscrizione: boolean;
    }>`
      select a.id, a.club_id, c.nome as club, a.titolo, a.giorno::text as giorno, a.orario, a.descrizione,
             a.miniatura, (a.immagine <> '') as ha_immagine, a.iscrizione
      from soci_attivita a
      join club c on c.id = a.club_id
      where ((${banco} and a.club_id = ${clubId})
         or exists (
           select 1 from soci s
           where s.club_id = a.club_id and s.user_id = ${context.userId}
             and s.stato = 'accettato' and s.rimosso_il is null and s.anno >= ${annoMinimo}
         ))
        and (
          (${modo} = 'futuro' and (a.giorno >= ${oggi}::date or a.id = ${id}))
          or (${modo} = 'passate' and a.giorno < ${oggi}::date)
          or (${modo} = 'mese' and a.giorno >= ${dal}::date and a.giorno < ${al}::date)
        )
      order by (case when ${modo} = 'passate' then a.giorno end) desc nulls last,
               (case when ${modo} = 'passate' then a.orario end) desc nulls last,
               a.giorno asc, a.orario asc, a.id asc
      limit ${limite} offset ${salta}
    `;
    const ancora = data.modo === "passate" && righe.length > data.limite;
    const scelte = ancora ? righe.slice(0, data.limite) : righe;
    const ids = scelte.map((row) => Number(row.id));
    let passate = false;
    if (data.modo === "futuro") {
      const vecchie = await sql<{ c: boolean | string }>`
        select exists (
          select 1 from soci_attivita a
          where a.giorno < ${oggi}::date
            and ((${banco} and a.club_id = ${clubId})
              or exists (
                select 1 from soci s
                where s.club_id = a.club_id and s.user_id = ${context.userId}
                  and s.stato = 'accettato' and s.rimosso_il is null and s.anno >= ${annoMinimo}
              ))
        ) as c
      `;
      passate = asFlag(vecchie[0]?.c);
    }
    const mie = ids.length
      ? await sql<{ attivita_id: number }>`
          select i.attivita_id from soci_attivita_iscrizioni i
          where i.user_id = ${context.userId} and i.attivita_id = any(${ids}::int[])
        `
      : [];
    const societa = await sql<{ club_id: number }>`
      select distinct club_id from soci
      where user_id = ${context.userId} and stato = 'accettato' and rimosso_il is null and anno >= ${annoMinimo}
    `;
    const iscritto = new Set(mie.map((row) => Number(row.attivita_id)));
    const membro = new Set(societa.map((row) => Number(row.club_id)));
    const partecipanti = new Map<number, { nome: string; cognome: string }[]>();
    if (banco && ids.length) {
      const persone = await sql<{ attivita_id: number; nome: string; cognome: string }>`
        select i.attivita_id, p.nome, p.cognome
        from soci_attivita_iscrizioni i
        join soci_attivita a on a.id = i.attivita_id
        join profiles p on p.user_id = i.user_id
        where a.club_id = ${clubId} and i.attivita_id = any(${ids}::int[])
        order by p.cognome, p.nome
      `;
      for (const persona of persone) {
        const chiave = Number(persona.attivita_id);
        const lista = partecipanti.get(chiave) ?? [];
        lista.push({ nome: persona.nome, cognome: persona.cognome });
        partecipanti.set(chiave, lista);
      }
    }
    return {
      puoCreare: banco,
      passate,
      ancora,
      attivita: scelte.map((row) => ({
        id: Number(row.id),
        clubId: Number(row.club_id),
        club: row.club,
        titolo: row.titolo,
        giorno: String(row.giorno).slice(0, 10),
        orario: row.orario,
        descrizione: row.descrizione,
        miniatura: row.miniatura ?? "",
        haImmagine: asFlag(row.ha_immagine),
        iscrizione: asFlag(row.iscrizione),
        iscritto: iscritto.has(Number(row.id)),
        possoIscrivermi: membro.has(Number(row.club_id)),
        gestita: banco && Number(row.club_id) === clubId,
        partecipanti: banco && Number(row.club_id) === clubId ? (partecipanti.get(Number(row.id)) ?? []) : [],
      })),
    };
  });

/** L'immagine intera di un'attività: si scarica solo quando la si apre. */
export const immagineAttivitaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Attività non trovata.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ immagine: string }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const clubId = profile.clubId ?? 0;
    const banco = clubId > 0 && (await canDesk(sql, profile, clubId));
    const righe = await sql<{ immagine: string }>`
      select a.immagine from soci_attivita a
      where a.id = ${data.id}
        and ((${banco} and a.club_id = ${clubId})
          or exists (
            select 1 from soci s
            where s.club_id = a.club_id and s.user_id = ${context.userId}
              and s.stato = 'accettato' and s.rimosso_il is null and s.anno >= ${annoMinimoSocio(todayRome())}
          ))
      limit 1
    `;
    if (!righe[0]) throw new Error("Attività non trovata.");
    return { immagine: righe[0].immagine ?? "" };
  });

/**
 * Immagini caricate prima della miniatura: il telefono dello staff le rimpicciolisce una volta sola e le rimanda.
 * Si scrive solo se la miniatura manca ancora, così due telefoni insieme non fanno danni.
 */
export const riduciImmagineAttivita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Attività non trovata.");
    const immagine = immagineAttivita(raw.immagine);
    const miniatura = miniaturaAttivita(raw.miniatura);
    if (!immagine || !miniatura) throw new Error("Allega un'immagine.");
    return { id, immagine, miniatura };
  })
  .handler(async ({ context, data }): Promise<{ ok: boolean }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const fatte = await sql<{ id: number }>`
      update soci_attivita set immagine = ${data.immagine}, miniatura = ${data.miniatura}
      where id = ${data.id} and club_id = ${clubId} and miniatura = '' and immagine <> ''
      returning id
    `;
    return { ok: fatte.length > 0 };
  });

export const creaAttivitaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const titolo = asText(raw.titolo).trim().replace(/\s+/g, " ").slice(0, 120);
    const giorno = asText(raw.giorno).trim();
    const orario = asText(raw.orario).trim().slice(0, 5);
    const descrizione = asText(raw.descrizione).trim().slice(0, 2000);
    const iscrizione = raw.iscrizione === true;
    const immagine = immagineAttivita(raw.immagine);
    const miniatura = immagine ? miniaturaAttivita(raw.miniatura) : "";
    if (!titolo || !/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("Scrivi titolo e data.");
    if (orario && !/^\d{2}:\d{2}$/.test(orario)) throw new Error("Controlla l'orario.");
    return { titolo, giorno, orario, descrizione, iscrizione, immagine, miniatura };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const creati = await sql<{ id: number }>`
      insert into soci_attivita (club_id, titolo, giorno, orario, descrizione, immagine, miniatura, iscrizione)
      values (${clubId}, ${data.titolo}, ${data.giorno}, ${data.orario}, ${data.descrizione}, ${data.immagine}, ${data.miniatura}, ${data.iscrizione})
      returning id
    `;
    const id = Number(creati[0]?.id);
    if (!id) throw new Error("Non riesco a salvare l'attività.");
    const quando = quandoAttivita(data.giorno, data.orario);
    await avvisaSociAttivita(sql, clubId, data.titolo, quando, `/attivita-soci?id=${id}`);
    return { id };
  });

export const iscrivitiAttivitaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const azione = raw.azione === "disiscriviti" ? "disiscriviti" : raw.azione === "iscriviti" ? "iscriviti" : "";
    if (!Number.isInteger(id) || id <= 0 || !azione) throw new Error("Attività non trovata.");
    return { id, azione };
  })
  .handler(async ({ context, data }): Promise<{ iscritto: boolean }> => {
    const sql = await getSql();
    const righe = await sql<{ club_id: number; iscrizione: boolean; titolo: string }>`
      select club_id, iscrizione, titolo from soci_attivita where id = ${data.id} limit 1
    `;
    const attivita = righe[0];
    if (!attivita || !asFlag(attivita.iscrizione)) throw new Error("Attività non trovata.");
    const membro = await sql<{ id: number }>`
      select id from soci
      where club_id = ${attivita.club_id} and user_id = ${context.userId}
        and stato = 'accettato' and rimosso_il is null and anno >= ${annoMinimoSocio(todayRome())}
      limit 1
    `;
    if (!membro[0]) throw new Error("Non sei socio di questo diving.");
    const profilo = await loadProfile(sql, context.userId);
    const chi = `${profilo?.cognome ?? ""} ${profilo?.nome ?? ""}`.replace(/\s+/g, " ").trim() || "Un socio";
    const titoloAttivita = attivita.titolo.replace(/[«»]/g, "");
    if (data.azione === "disiscriviti") {
      const tolte = await sql<{ user_id: string }>`
        delete from soci_attivita_iscrizioni where attivita_id = ${data.id} and user_id = ${context.userId} returning user_id
      `;
      if (tolte[0]) {
        await avvisaScuolaAttivita(
          sql,
          Number(attivita.club_id),
          "Partecipazione annullata",
          `${chi} ha annullato la partecipazione a «${titoloAttivita}».`,
          `/attivita-soci?id=${data.id}`,
        );
      }
      return { iscritto: false };
    }
    const messi = await sql<{ user_id: string }>`
      insert into soci_attivita_iscrizioni (attivita_id, user_id)
      values (${data.id}, ${context.userId})
      on conflict do nothing
      returning user_id
    `;
    if (messi[0]) {
      await avvisaScuolaAttivita(
        sql,
        Number(attivita.club_id),
        "Iscrizione attività",
        `${chi} si è iscritto a «${titoloAttivita}».`,
        `/attivita-soci?id=${data.id}`,
      );
    }
    return { iscritto: true };
  });

export const aggiornaAttivitaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const titolo = asText(raw.titolo).trim().replace(/\s+/g, " ").slice(0, 120);
    const giorno = asText(raw.giorno).trim();
    const orario = asText(raw.orario).trim().slice(0, 5);
    const descrizione = asText(raw.descrizione).trim().slice(0, 2000);
    const iscrizione = raw.iscrizione === true;
    // senza «immagine» resta quella che c'è (gli elenchi non scaricano più l'immagine intera)
    const tieni = raw.immagine === undefined || raw.immagine === null;
    const immagine = tieni ? null : immagineAttivita(raw.immagine);
    const miniatura = immagine ? miniaturaAttivita(raw.miniatura) : "";
    if (!Number.isInteger(id) || id <= 0) throw new Error("Attività non trovata.");
    if (!titolo || !/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("Scrivi titolo e data.");
    if (orario && !/^\d{2}:\d{2}$/.test(orario)) throw new Error("Controlla l'orario.");
    return { id, titolo, giorno, orario, descrizione, iscrizione, immagine, miniatura };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const prima = await sql<{ titolo: string; giorno: string; orario: string; descrizione: string; iscrizione: boolean | string; immagine: string }>`
      select titolo, giorno::text as giorno, orario, descrizione, iscrizione, immagine
      from soci_attivita where id = ${data.id} and club_id = ${clubId} limit 1
    `;
    const vecchia = prima[0];
    if (!vecchia) throw new Error("Attività non trovata.");
    await sql`
      update soci_attivita
      set titolo = ${data.titolo}, giorno = ${data.giorno}, orario = ${data.orario},
          descrizione = ${data.descrizione}, iscrizione = ${data.iscrizione},
          immagine = coalesce(${data.immagine}, immagine),
          miniatura = case when ${data.immagine}::text is null then miniatura else ${data.miniatura} end
      where id = ${data.id} and club_id = ${clubId}
    `;
    const giornoPrima = String(vecchia.giorno).slice(0, 10);
    const cambiata =
      vecchia.titolo !== data.titolo ||
      giornoPrima !== data.giorno ||
      vecchia.orario !== data.orario ||
      vecchia.descrizione !== data.descrizione ||
      asFlag(vecchia.iscrizione) !== data.iscrizione ||
      (data.immagine !== null && vecchia.immagine !== data.immagine);
    if (cambiata) {
      await avvisaSociAttivita(
        sql,
        clubId,
        "Attività modificata",
        `${data.titolo}\n${quandoAttivita(data.giorno, data.orario)}`,
        `/attivita-soci?id=${data.id}`,
      );
    }
    return { ok: true };
  });

export const eliminaAttivitaSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Attività non trovata.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    const clubId = profile.clubId ?? 0;
    const prima = await sql<{ titolo: string; giorno: string; orario: string }>`
      select titolo, giorno::text as giorno, orario
      from soci_attivita where id = ${data.id} and club_id = ${clubId} limit 1
    `;
    const vecchia = prima[0];
    if (!vecchia) throw new Error("Attività non trovata.");
    const tolte = await sql<{ id: number }>`
      delete from soci_attivita where id = ${data.id} and club_id = ${clubId} returning id
    `;
    if (!tolte[0]) throw new Error("Attività non trovata.");
    const giorno = String(vecchia.giorno).slice(0, 10);
    await avvisaSociAttivita(
      sql,
      clubId,
      "Attività annullata",
      `${vecchia.titolo}\n${quandoAttivita(giorno, vecchia.orario)}`,
      "/attivita-soci",
    );
    return { ok: true };
  });

export type DocumentoSocioVoce = {
  id: number;
  kind: "medico" | "assicurazione";
  titolo: string;
  scadenza: string;
  nome: string;
  tipo: string;
  /** Caricato con l'iscrizione di un altro anno allo stesso diving e ancora valido. */
  altroAnno: number | null;
};

async function accessoSchedaSocio(sql: Sql, userId: string, submissionId: number): Promise<{ mia: boolean }> {
  const profile = await loadProfile(sql, userId);
  if (!profile) throw new Error("Completa prima il profilo.");
  const righe = await sql<{ user_id: string; club_id: number | null; form_key: string }>`
    select user_id, club_id, form_key from submissions where id = ${submissionId} limit 1
  `;
  const scheda = righe[0];
  if (!scheda || scheda.form_key !== "scheda-socio") throw new Error("Modulo non valido.");
  const mia = scheda.user_id === userId;
  const banco = scheda.club_id != null && (await canDesk(sql, profile, Number(scheda.club_id)));
  if (!mia && !banco) throw new Error("Modulo non valido.");
  return { mia };
}

export const listaDocumentiSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const submissionId = Number((input as { submissionId?: unknown } | null)?.submissionId);
    if (!Number.isInteger(submissionId) || submissionId <= 0) throw new Error("Modulo non valido.");
    return { submissionId };
  })
  .handler(async ({ context, data }): Promise<{ medico: DocumentoSocioVoce | null; assicurazione: DocumentoSocioVoce | null }> => {
    const sql = await getSql();
    await accessoSchedaSocio(sql, context.userId, data.submissionId);
    const righe = await sql<{ id: number; kind: string; titolo: string; scadenza: string; file_name: string; file_type: string }>`
      select id, kind, titolo, scadenza, file_name, file_type
      from soci_documenti
      where submission_id = ${data.submissionId}
    `;
    // Documenti ancora validi caricati con l'iscrizione di un altro anno allo stesso diving (rinnovo).
    const oggi = todayRome();
    const altri = await sql<{ id: number; kind: string; titolo: string; scadenza: string; file_name: string; file_type: string; anno: number }>`
      select d.id, d.kind, d.titolo, d.scadenza, d.file_name, d.file_type, s.anno
      from soci_documenti d
      join submissions sub on sub.id = d.submission_id
      join soci s on s.submission_id = d.submission_id and s.stato = 'accettato'
      join submissions qui on qui.id = ${data.submissionId}
      where d.submission_id <> ${data.submissionId}
        and d.user_id = qui.user_id
        and sub.club_id = qui.club_id
        and d.scadenza ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        and d.scadenza >= ${oggi}
      order by d.scadenza desc
    `;
    const voce = (kind: "medico" | "assicurazione"): DocumentoSocioVoce | null => {
      const row = righe.find((item) => item.kind === kind);
      const altro = row ? null : altri.find((item) => item.kind === kind);
      const scelto = row ?? altro;
      if (!scelto) return null;
      return {
        id: Number(scelto.id),
        kind,
        titolo: scelto.titolo,
        scadenza: /^\d{4}-\d{2}-\d{2}$/.test(scelto.scadenza) ? scelto.scadenza : "",
        nome: scelto.file_name,
        tipo: scelto.file_type,
        altroAnno: altro ? Number(altro.anno) : null,
      };
    };
    return { medico: voce("medico"), assicurazione: voce("assicurazione") };
  });

export const scaricaDocumentoSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Documento non disponibile.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ nome: string; tipo: string; data: string }> => {
    const sql = await getSql();
    const righe = await sql<{ submission_id: number; file_name: string; file_type: string; file_data: string }>`
      select submission_id, file_name, file_type, file_data from soci_documenti where id = ${data.id} limit 1
    `;
    const file = righe[0];
    if (!file) throw new Error("Documento non disponibile.");
    await accessoSchedaSocio(sql, context.userId, Number(file.submission_id));
    return { nome: file.file_name, tipo: file.file_type, data: file.file_data };
  });

export const salvaDocumentoSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const submissionId = Number(raw.submissionId);
    const kind = raw.kind === "medico" || raw.kind === "assicurazione" ? raw.kind : "";
    if (!Number.isInteger(submissionId) || submissionId <= 0 || !kind) throw new Error("Documento non valido.");
    // Certificato medico e assicurazione arrivano chiusi sul telefono (per il diving e per il socio): in chiaro non si accettano più.
    const file = readClosedFile(raw.file);
    const titolo = asText(raw.titolo).trim().slice(0, 120) || (kind === "medico" ? "Certificato medico" : "Assicurazione");
    const scadenza = asText(raw.scadenza).trim();
    if (scadenza && !/^\d{4}-\d{2}-\d{2}$/.test(scadenza)) throw new Error("Controlla la data: scadenza.");
    return { submissionId, kind, titolo, scadenza, file };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const accesso = await accessoSchedaSocio(sql, context.userId, data.submissionId);
    if (!accesso.mia) throw new Error("Solo il socio può allegare questo documento.");
    const salvati = await sql<{ id: number }>`
      insert into soci_documenti (submission_id, user_id, kind, titolo, scadenza, file_name, file_type, file_data)
      values (${data.submissionId}, ${context.userId}, ${data.kind}, ${data.titolo}, ${data.scadenza}, ${data.file.name}, ${data.file.type}, ${data.file.data})
      on conflict (submission_id, kind) do update
        set titolo = excluded.titolo,
            scadenza = excluded.scadenza,
            file_name = excluded.file_name,
            file_type = excluded.file_type,
            file_data = excluded.file_data,
            creato_il = now()
      returning id
    `;
    const id = Number(salvati[0]?.id);
    if (!id) throw new Error("Documento non salvato.");
    return { id };
  });

/** La chiave pubblica del diving di questa scheda socio, per chiudere i documenti sul telefono. */
export const chiaveCentroScheda = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const submissionId = Number((input as { submissionId?: unknown } | null)?.submissionId);
    if (!Number.isInteger(submissionId) || submissionId <= 0) throw new Error("Modulo non valido.");
    return { submissionId };
  })
  .handler(async ({ context, data }): Promise<{ pubblica: string }> => {
    const sql = await getSql();
    await accessoSchedaSocio(sql, context.userId, data.submissionId);
    const righe = await sql<{ chiave_pubblica: string | null }>`
      select c.chiave_pubblica from submissions s join club c on c.id = s.club_id where s.id = ${data.submissionId} limit 1
    `;
    return { pubblica: righe[0]?.chiave_pubblica ?? "" };
  });

export const togliDocumentoSocio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const submissionId = Number(raw.submissionId);
    const kind = raw.kind === "medico" || raw.kind === "assicurazione" ? raw.kind : "";
    if (!Number.isInteger(submissionId) || submissionId <= 0 || !kind) throw new Error("Documento non valido.");
    return { submissionId, kind };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const accesso = await accessoSchedaSocio(sql, context.userId, data.submissionId);
    if (!accesso.mia) throw new Error("Solo il socio può allegare questo documento.");
    await sql`delete from soci_documenti where submission_id = ${data.submissionId} and kind = ${data.kind} and user_id = ${context.userId}`;
    return { ok: true };
  });
