import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { requireOwner, requirePlatform, requireStaff } from "@/lib/fondale.functions";
import { pushUsers } from "@/lib/push.server";
import { LIMITI_GEMINI, MSG_GEMINI_FERMO, MSG_PUNTI_FINITE, MSG_PUNTO_IN_CORSO, MSG_RICERCHE_FERME } from "@/lib/gemini-limiti";
import { contaRichiestaGemini, fineInCorso, iniziaInCorso, rendiGettone, tettoOppureFerma } from "@/lib/gemini-limiti.server";
import { campiDaRicerca, listaCampiRicerca, type CampoRicerca, type PropostaRicerca, type ValoriPunto } from "@/lib/punti-ricerca";

/**
 * Mappa dei punti d'immersione (passo 1: la parte dei sub).
 * I sub vedono solo i punti visibili, senza fonti, voto della fonte né chi li ha modificati:
 * quelle cose le vede solo il gestore (sua regola del 13/12/2026).
 */

export type FormaPunto = "secca" | "relitto" | "parete" | "scogli" | "faraglioni";

/**
 * «Cosa c'è» (sua scelta del 14/12/2026): oltre a grotta, gorgonie e posidonia,
 * le cose del fondale (finiscono nel disegno) e com'è il punto. Gli animali no: li dice «Visti qui».
 */
export const COSE_FONDALE = ["arco", "coralligeno", "anfore", "ancore", "statua"] as const;
export const COSE_COME = ["principianti", "corrente", "foto", "notturna", "amp", "boa"] as const;
const COSE: readonly string[] = [...COSE_FONDALE, ...COSE_COME];
/** Fino a 5 specie del catalogo scelte dal diving, finché i logbook non bastano. */
export const MAX_SPECIE_TIPICHE = 5;

function listaTesti(v: unknown): string[] {
  let x = v;
  if (typeof x === "string") {
    try {
      x = JSON.parse(x);
    } catch {
      return [];
    }
  }
  return Array.isArray(x) ? x.filter((e): e is string => typeof e === "string") : [];
}

export type QuotePunto = Record<string, number | number[] | (number | number[])[]>;

export type PuntoMappa = {
  id: number;
  nome: string;
  zona: string;
  regione: string;
  lat: number;
  lon: number;
  forma: FormaPunto;
  min: number | null;
  max: number | null;
  assetto: string;
  grotta: boolean;
  gorgonie: boolean;
  posidonia: boolean;
  entrata: string;
  note: string;
  quote: QuotePunto | null;
  /** chiavi di COSE_FONDALE e COSE_COME */
  cose: string[];
  /** id del catalogo Scubadex, scelte dal diving */
  specieTipiche: string[];
  /** indicativa | fonte | diving | gps */
  posizione: string;
  /** id dei diving che ci vanno («Chi ci va?») */
  diving: number[];
  /** i campi nati da «Cerca info in rete» (ricerca con l'IA), controllati dal diving: si dice a chi legge la scheda */
  daRicerca: CampoRicerca[];
  /** solo nella vista diving: punto ancora da confermare, i sub non lo vedono */
  nascosto?: boolean;
  /** solo nella vista diving: creato dal mio diving */
  mio?: boolean;
};

export type DivingMappa = { id: number; nome: string; citta: string };

export type MappaPunti = {
  punti: PuntoMappa[];
  preferiti: number[];
  diving: DivingMappa[];
  /** il diving di chi guarda, nella vista diving */
  mioClub: DivingMappa | null;
};

type RigaPunto = {
  id: number;
  nome: string;
  zona: string;
  regione: string;
  lat: number | string;
  lon: number | string;
  forma: FormaPunto;
  min_m: number | string | null;
  max_m: number | string | null;
  assetto: string;
  grotta: boolean;
  gorgonie: boolean;
  posidonia: boolean;
  entrata: string;
  note: string;
  quote: QuotePunto | string | null;
  cose: unknown;
  specie_tipiche: unknown;
  posizione: string;
  diving: (number | string)[] | null;
  visibile: boolean;
  creato_da_club: number | string | null;
  da_ricerca: unknown;
};

const numero = (v: number | string | null): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

function quoteDi(v: QuotePunto | string | null): QuotePunto | null {
  if (v == null) return null;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as QuotePunto;
    } catch {
      return null;
    }
  }
  return v;
}

export const listaPunti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { vista: raw.vista === "diving" ? ("diving" as const) : raw.vista === "gestore" ? ("gestore" as const) : ("sub" as const) };
  })
  .handler(async ({ context, data }): Promise<MappaPunti> => {
    const sql = await getSql();
    // I diving vedono anche i punti da confermare (fonte debole): confermandoli li rendono visibili ai sub.
    const mioClubId = data.vista === "diving" ? (await requireStaff(sql, context.userId)).clubId : null;
    if (data.vista === "gestore") await requirePlatform(sql, context.userId);
    // Diving e gestore vedono anche i punti nascosti.
    const tutti = mioClubId != null || data.vista === "gestore";
    const righe = await sql<RigaPunto>`
      select p.id, p.nome, p.zona, p.regione, p.lat, p.lon, p.forma, p.min_m, p.max_m, p.assetto,
             p.grotta, p.gorgonie, p.posidonia, p.entrata, p.note, p.quote, p.cose, p.specie_tipiche, p.posizione, p.visibile, p.creato_da_club, p.da_ricerca,
             coalesce(array_agg(d.club_id) filter (where d.club_id is not null), '{}') as diving
      from punti_immersione p
      left join punti_diving d on d.punto_id = p.id
      where p.visibile or ${tutti}
      group by p.id
      order by p.id
    `;
    const mioClub = mioClubId != null
      ? (await sql<{ id: number; nome: string; citta: string }>`select id, nome, coalesce(citta, '') as citta from club where id = ${mioClubId}`)[0] ?? null
      : null;
    const preferiti = await sql<{ punto_id: number }>`
      select punto_id from punti_preferiti where user_id = ${context.userId}
    `;
    const idDiving = [...new Set(righe.flatMap((r) => (r.diving ?? []).map(Number)))];
    const diving = idDiving.length
      ? await sql<{ id: number; nome: string; citta: string }>`
          select id, nome, coalesce(citta, '') as citta from club
          where id = any(${idDiving}::int[]) and coalesce(stato, 'attiva') = 'attiva'
          order by nome
        `
      : [];
    const attivi = new Set(diving.map((d) => Number(d.id)));
    return {
      punti: righe.map((r) => ({
        id: Number(r.id),
        nome: r.nome,
        zona: r.zona,
        regione: r.regione,
        lat: Number(r.lat),
        lon: Number(r.lon),
        forma: r.forma,
        min: numero(r.min_m),
        max: numero(r.max_m),
        assetto: r.assetto,
        grotta: Boolean(r.grotta),
        gorgonie: Boolean(r.gorgonie),
        posidonia: Boolean(r.posidonia),
        entrata: r.entrata,
        note: r.note,
        quote: quoteDi(r.quote),
        cose: listaTesti(r.cose),
        specieTipiche: listaTesti(r.specie_tipiche),
        posizione: r.posizione,
        diving: (r.diving ?? []).map(Number).filter((id) => attivi.has(id) || id === mioClubId),
        daRicerca: listaCampiRicerca(r.da_ricerca),
        ...(tutti ? { nascosto: !r.visibile, mio: data.vista === "gestore" || (r.creato_da_club != null && Number(r.creato_da_club) === mioClubId) } : {}),
      })),
      preferiti: preferiti.map((r) => Number(r.punto_id)),
      diving: diving.map((d) => ({ id: Number(d.id), nome: d.nome, citta: d.citta })),
      mioClub: mioClub ? { id: Number(mioClub.id), nome: mioClub.nome, citta: mioClub.citta } : null,
    };
  });

function idPunto(raw: unknown): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new Error("Punto non valido.");
  return id;
}

/** La stella: accende o spegne un preferito. */
export const preferitoPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id), acceso: raw.acceso === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    if (data.acceso) {
      await sql`
        insert into punti_preferiti (user_id, punto_id)
        select ${context.userId}, id from punti_immersione where id = ${data.id} and visibile
        on conflict do nothing
      `;
    } else {
      await sql`delete from punti_preferiti where user_id = ${context.userId} and punto_id = ${data.id}`;
    }
    return { ok: true };
  });

const TIPI_SEGNALAZIONE = ["posizione", "non_esiste", "profondita"] as const;
export type TipoSegnalazione = (typeof TIPI_SEGNALAZIONE)[number];

/** «Segnala un errore»: posizione sbagliata (con il punto giusto), il punto non esiste, profondità sbagliate (con quelle giuste). */
export const segnalaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const tipo = TIPI_SEGNALAZIONE.find((t) => t === raw.tipo);
    if (!tipo) throw new Error("Segnalazione non valida.");
    const nota = typeof raw.nota === "string" ? raw.nota.replace(/\s+/g, " ").trim().slice(0, 300) : "";
    const lat = Number(raw.lat);
    const lon = Number(raw.lon);
    const conPunto = tipo === "posizione" && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    if (tipo === "posizione" && !conPunto) throw new Error("Sposta il segnaposto dove sta davvero il punto.");
    if (tipo === "profondita" && !nota) throw new Error("Scrivi le profondità giuste.");
    return { id: idPunto(raw.id), tipo, nota, lat: conPunto ? lat : null, lon: conPunto ? lon : null };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const esiste = await sql<{ id: number }>`select id from punti_immersione where id = ${data.id} and visibile`;
    if (!esiste[0]) throw new Error("Punto non valido.");
    await sql`
      insert into punti_segnalazioni (punto_id, user_id, tipo, nota, lat, lon)
      values (${data.id}, ${context.userId}, ${data.tipo}, ${data.nota}, ${data.lat}, ${data.lon})
      on conflict (punto_id, user_id, tipo) where stato = 'aperta'
      do update set nota = excluded.nota, lat = excluded.lat, lon = excluded.lon, created_at = now()
    `;
    // Sua regola del 13/12: a 5 sub diversi che dicono «non esiste» arriva un avviso al gestore, che decide (il punto resta visibile).
    if (data.tipo === "non_esiste") {
      const conta = await sql<{ n: number; nome: string; zona: string }>`
        select count(distinct s.user_id)::int as n, p.nome, p.zona from punti_segnalazioni s join punti_immersione p on p.id = s.punto_id
        where s.punto_id = ${data.id} and s.tipo = 'non_esiste' and s.stato = 'aperta' group by p.nome, p.zona
      `;
      const riga = conta[0];
      if (riga && Number(riga.n) >= SOGLIA_NON_ESISTE) {
        const body = `«${riga.nome}» (${riga.zona}): ${SOGLIA_NON_ESISTE} sub dicono che non esiste. Decidi tu se eliminarlo o lasciarlo.`;
        const nuovo = await sql<{ id: number }>`
          insert into notifications (submission_id, title, body, audience, club_id, user_id)
          select null, ${TITOLO_AVVISO_PUNTO}, ${body}, 'piattaforma', null, null
          where not exists (select 1 from notifications where audience = 'piattaforma' and title = ${TITOLO_AVVISO_PUNTO} and body = ${body})
          returning id
        `;
        if (nuovo[0]) {
          const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
          await pushUsers(sql, gestori.map((g) => g.user_id), TITOLO_AVVISO_PUNTO, body, "/punti-gestore").catch(() => undefined);
        }
      }
    }
    return { ok: true };
  });

export const SOGLIA_NON_ESISTE = 5;
export const TITOLO_AVVISO_PUNTO = "Punto da controllare";

// ---------------------------------------------------------------------------------------------
// Passo 2: i diving (titolare e staff). Ogni cambiamento va in punti_modifiche con chi l'ha fatto.

const FORME = ["secca", "relitto", "parete", "scogli", "faraglioni"] as const;
const ENTRATE = ["", "barca", "riva", "entrambe"] as const;
const ASSETTI = ["", "dritto", "inclinato", "capovolto", "spezzato", "pezzi"] as const;

export type CampiPunto = {
  forma: FormaPunto;
  min: number | null;
  max: number | null;
  entrata: string;
  grotta: boolean;
  gorgonie: boolean;
  posidonia: boolean;
  assetto: string;
  note: string;
  /** null = non mandati: restano come sono */
  cose: string[] | null;
  specieTipiche: string[] | null;
};

type RigaCompleta = {
  id: number;
  nome: string;
  zona: string;
  regione: string;
  lat: number;
  lon: number;
  forma: FormaPunto;
  min_m: number | null;
  max_m: number | null;
  entrata: string;
  grotta: boolean;
  gorgonie: boolean;
  posidonia: boolean;
  assetto: string;
  note: string;
  cose: unknown;
  specie_tipiche: unknown;
  posizione: string;
  visibile: boolean;
  creato_da_club: number | null;
  da_ricerca: unknown;
};

async function puntoDi(sql: Sql, id: number): Promise<RigaCompleta> {
  const righe = await sql<RigaCompleta>`
    select id, nome, zona, regione, lat, lon, forma, min_m, max_m, entrata, grotta, gorgonie, posidonia, assetto, note, cose, specie_tipiche, posizione, visibile, creato_da_club, da_ricerca
    from punti_immersione where id = ${id}
  `;
  if (!righe[0]) throw new Error("Punto non valido.");
  return righe[0];
}

/** I dati del punto che la ricerca in rete può proporre, come li legge campiDaRicerca. */
function valoriDi(r: RigaCompleta): ValoriPunto {
  return {
    forma: r.forma,
    min: numero(r.min_m),
    max: numero(r.max_m),
    entrata: r.entrata,
    assetto: r.assetto,
    grotta: Boolean(r.grotta),
    gorgonie: Boolean(r.gorgonie),
    posidonia: Boolean(r.posidonia),
    note: r.note,
  };
}

/**
 * L'ultima proposta di «Cerca info in rete»: per un punto che c'è già, oppure (punto nuovo) quella cercata per nome
 * dallo stesso diving nelle ultime 24 ore.
 */
async function ultimaProposta(sql: Sql, cerca: { puntoId: number } | { clubId: number | null; nome: string }): Promise<PropostaRicerca | null> {
  let righe: { proposta: unknown }[] = [];
  if ("puntoId" in cerca) {
    righe = await sql<{ proposta: unknown }>`select proposta from punti_ricerche where punto_id = ${cerca.puntoId} order by created_at desc limit 1`;
  } else if (cerca.clubId != null) {
    righe = await sql<{ proposta: unknown }>`
      select proposta from punti_ricerche
      where punto_id is null and club_id = ${cerca.clubId} and lower(nome) = lower(${cerca.nome}) and created_at > now() - interval '1 day'
      order by created_at desc limit 1
    `;
  }
  const proposta = righe[0]?.proposta;
  if (!proposta) return null;
  try {
    const letta: unknown = typeof proposta === "string" ? JSON.parse(proposta) : proposta;
    return letta && typeof letta === "object" && !Array.isArray(letta) ? (letta as PropostaRicerca) : null;
  } catch {
    return null;
  }
}

function fotografia(r: RigaCompleta) {
  return {
    nome: r.nome,
    lat: Number(r.lat),
    lon: Number(r.lon),
    forma: r.forma,
    min: numero(r.min_m),
    max: numero(r.max_m),
    entrata: r.entrata,
    grotta: Boolean(r.grotta),
    gorgonie: Boolean(r.gorgonie),
    posidonia: Boolean(r.posidonia),
    assetto: r.assetto,
    note: r.note,
    cose: listaTesti(r.cose),
    specieTipiche: listaTesti(r.specie_tipiche),
    posizione: r.posizione,
    visibile: Boolean(r.visibile),
  };
}

async function registra(sql: Sql, puntoId: number, userId: string, clubId: number | null, azione: string, prima: unknown, dopo: unknown) {
  await sql`
    insert into punti_modifiche (punto_id, user_id, club_id, azione, prima, dopo)
    values (${puntoId}, ${userId}, ${clubId}, ${azione}, ${prima == null ? null : JSON.stringify(prima)}::jsonb, ${dopo == null ? null : JSON.stringify(dopo)}::jsonb)
  `;
}

type Attore = { clubId: number | null; gestore: boolean };

/** Chi fa il cambiamento: il diving (titolare o staff) oppure il gestore della piattaforma. */
async function attore(sql: Sql, userId: string, come: unknown): Promise<Attore> {
  if (come === "gestore") {
    await requirePlatform(sql, userId);
    return { clubId: null, gestore: true };
  }
  return { clubId: await clubDelloStaff(sql, userId), gestore: false };
}

async function clubDelloStaff(sql: Sql, userId: string): Promise<number> {
  const profilo = await requireStaff(sql, userId);
  if (profilo.clubId == null) throw new Error("Questa utenza non è collegata a una scuola.");
  return profilo.clubId;
}

function metri(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 200) throw new Error("Profondità non valida.");
  return Math.round(n * 10) / 10;
}

/** Tiene solo le specie che esistono nel catalogo (caricato solo sul server, quando serve). */
async function specieDelCatalogo(ids: string[] | null): Promise<string[] | null> {
  if (ids == null) return null;
  const { specieNelCatalogo } = await import("@/lib/scubadex-catalogo");
  return ids.filter((id) => specieNelCatalogo(id));
}

function campiDa(raw: Record<string, unknown>): CampiPunto {
  const forma = FORME.find((f) => f === raw.forma);
  if (!forma) throw new Error("Scegli il tipo di punto.");
  const min = metri(raw.min);
  const max = metri(raw.max);
  if (min != null && max != null && min > max) throw new Error("La profondità minima è più grande della massima.");
  const entrata = ENTRATE.find((e) => e === raw.entrata) ?? "";
  const assetto = forma === "relitto" ? (ASSETTI.find((a) => a === raw.assetto) ?? "") : "";
  const note = typeof raw.note === "string" ? raw.note.replace(/\s+/g, " ").trim().slice(0, 600) : "";
  const cose = Array.isArray(raw.cose) ? [...new Set(listaTesti(raw.cose).filter((c) => COSE.includes(c)))] : null;
  let specieTipiche: string[] | null = null;
  if (Array.isArray(raw.specieTipiche)) {
    specieTipiche = [...new Set(listaTesti(raw.specieTipiche).map((id) => id.trim().slice(0, 120)).filter(Boolean))];
    if (specieTipiche.length > MAX_SPECIE_TIPICHE) throw new Error("Al massimo 5 specie tipiche.");
  }
  return { forma, min, max, entrata, grotta: raw.grotta === true, gorgonie: raw.gorgonie === true, posidonia: raw.posidonia === true, assetto, note, cose, specieTipiche };
}

function coordinate(raw: Record<string, unknown>): { lat: number; lon: number } {
  const lat = Number(raw.lat);
  const lon = Number(raw.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error("Posizione non valida.");
  return { lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 };
}

/** «Ci andiamo» / «Non ci andiamo più». Scegliere un punto da confermare lo rende visibile ai sub. */
export const ciAndiamo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id), acceso: raw.acceso === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const clubId = await clubDelloStaff(sql, context.userId);
    const punto = await puntoDi(sql, data.id);
    if (data.acceso) {
      await sql`insert into punti_diving (club_id, punto_id) values (${clubId}, ${data.id}) on conflict do nothing`;
      if (!punto.visibile) {
        await sql`update punti_immersione set visibile = true, updated_at = now() where id = ${data.id}`;
        await registra(sql, data.id, context.userId, clubId, "conferma", { visibile: false }, { visibile: true });
      }
    } else {
      await sql`delete from punti_diving where club_id = ${clubId} and punto_id = ${data.id}`;
    }
    return { ok: true };
  });

/** Sposta un punto. Se lo usa anche un altro diving, la posizione nuova diventa una proposta per il gestore. */
export const spostaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id), ...coordinate(raw), gps: raw.gps === true, come: raw.come };
  })
  .handler(async ({ context, data }): Promise<{ proposta: boolean }> => {
    const sql = await getSql();
    const chi = await attore(sql, context.userId, data.come);
    const clubId = chi.clubId;
    const punto = await puntoDi(sql, data.id);
    const altri = chi.gestore ? [{ n: 0 }] : await sql<{ n: number }>`
      select count(*)::int as n from punti_diving where punto_id = ${data.id} and club_id <> ${clubId}
    `;
    if (clubId != null && Number(altri[0]?.n ?? 0) > 0 && Number(punto.creato_da_club) !== clubId) {
      await sql`
        insert into punti_proposte (punto_id, club_id, user_id, lat, lon, gps)
        values (${data.id}, ${clubId}, ${context.userId}, ${data.lat}, ${data.lon}, ${data.gps})
        on conflict (punto_id, club_id) where stato = 'aperta'
        do update set lat = excluded.lat, lon = excluded.lon, gps = excluded.gps, user_id = excluded.user_id, created_at = now()
      `;
      return { proposta: true };
    }
    const posizione = data.gps ? "gps" : chi.gestore ? punto.posizione : "diving";
    await sql`
      update punti_immersione set lat = ${data.lat}, lon = ${data.lon}, posizione = ${posizione}, updated_at = now() where id = ${data.id}
    `;
    await registra(sql, data.id, context.userId, clubId, "sposta", { lat: Number(punto.lat), lon: Number(punto.lon), posizione: punto.posizione }, { lat: data.lat, lon: data.lon, posizione });
    return { proposta: false };
  });

/** Corregge le informazioni di un punto (forma, profondità, cosa c'è, note). Il nome lo cambia solo chi l'ha creato. */
export const modificaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const nome = typeof raw.nome === "string" ? raw.nome.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    return { id: idPunto(raw.id), nome, come: raw.come, ...campiDa(raw) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const chi = await attore(sql, context.userId, data.come);
    const clubId = chi.clubId;
    const punto = await puntoDi(sql, data.id);
    data.specieTipiche = await specieDelCatalogo(data.specieTipiche);
    const nome = data.nome.length >= 3 && (chi.gestore || Number(punto.creato_da_club) === clubId) ? data.nome : punto.nome;
    // I campi che restano uguali a quello che aveva proposto la ricerca in rete tengono il segno; quelli riscritti a mano lo perdono.
    const daRicerca = campiDaRicerca({ proposta: await ultimaProposta(sql, { puntoId: data.id }), nuovo: data, vecchio: valoriDi(punto), prima: listaCampiRicerca(punto.da_ricerca) });
    await sql`
      update punti_immersione set
        da_ricerca = ${JSON.stringify(daRicerca)}::jsonb,
        nome = ${nome}, forma = ${data.forma}, min_m = ${data.min}, max_m = ${data.max}, entrata = ${data.entrata},
        grotta = ${data.grotta}, gorgonie = ${data.gorgonie}, posidonia = ${data.posidonia}, assetto = ${data.assetto},
        note = ${data.note}, cose = coalesce(${data.cose == null ? null : JSON.stringify(data.cose)}::jsonb, cose), specie_tipiche = coalesce(${data.specieTipiche == null ? null : JSON.stringify(data.specieTipiche)}::jsonb, specie_tipiche), updated_at = now()
      where id = ${data.id}
    `;
    const dopo = await puntoDi(sql, data.id);
    await registra(sql, data.id, context.userId, clubId, "modifica", fotografia(punto), fotografia(dopo));
    return { ok: true };
  });

export type DoppioneVicino = { id: number; nome: string; metri: number };

function distanzaMetri(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(x));
}

/**
 * Crea un punto nuovo. Prima controlla se entro 500 m c'è già un punto (sua regola del 13/12/2026):
 * in quel caso risponde coi doppioni e il diving conferma che è un altro punto.
 */
export const creaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const nome = typeof raw.nome === "string" ? raw.nome.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    if (nome.length < 3) throw new Error("Scrivi il nome del punto.");
    return { nome, ...campiDa(raw), ...coordinate(raw), gps: raw.gps === true, anche: raw.anche === true, come: raw.come };
  })
  .handler(async ({ context, data }): Promise<{ id: number | null; doppioni: DoppioneVicino[] }> => {
    const sql = await getSql();
    const clubId = (await attore(sql, context.userId, data.come)).clubId;
    data.specieTipiche = await specieDelCatalogo(data.specieTipiche);
    const vicini = await sql<{ id: number; nome: string; lat: number; lon: number; zona: string; regione: string }>`
      select id, nome, lat, lon, zona, regione from punti_immersione
      where lat between ${data.lat - 0.05} and ${data.lat + 0.05} and lon between ${data.lon - 0.07} and ${data.lon + 0.07}
    `;
    const conDistanza = vicini
      .map((v) => ({ ...v, metri: distanzaMetri(data, { lat: Number(v.lat), lon: Number(v.lon) }) }))
      .sort((a, b) => a.metri - b.metri);
    const doppioni = conDistanza.filter((v) => v.metri <= 500).map((v) => ({ id: Number(v.id), nome: v.nome, metri: Math.round(v.metri) }));
    if (doppioni.length && !data.anche) return { id: null, doppioni };
    const stesso = conDistanza.find((v) => v.nome.toLowerCase() === data.nome.toLowerCase() && v.metri <= 2000);
    if (stesso) throw new Error("C'è già un punto con questo nome qui vicino: apritelo e spostatelo invece di crearne un altro.");
    // Zona e regione: quelle del punto più vicino entro 30 km, altrimenti la città del diving.
    const club = clubId != null ? (await sql<{ citta: string }>`select coalesce(citta, '') as citta from club where id = ${clubId}`)[0] : undefined;
    const piuVicino = conDistanza.find((v) => v.metri <= 30000);
    const zona = piuVicino?.zona || club?.citta || "";
    const regione = piuVicino?.regione || "";
    // Punto nuovo compilato con «Cerca info in rete»: si segnano i campi rimasti uguali alla proposta.
    const daRicerca = campiDaRicerca({ proposta: await ultimaProposta(sql, { clubId, nome: data.nome }), nuovo: data });
    const inseriti = await sql<{ id: number }>`
      insert into punti_immersione (nome, zona, regione, lat, lon, forma, min_m, max_m, entrata, grotta, gorgonie, posidonia, assetto, note, cose, specie_tipiche,
                                    posizione, fonte_voto, visibile, creato_da_club, creato_da_user, da_ricerca)
      values (${data.nome}, ${zona}, ${regione}, ${data.lat}, ${data.lon}, ${data.forma}, ${data.min}, ${data.max}, ${data.entrata},
              ${data.grotta}, ${data.gorgonie}, ${data.posidonia}, ${data.assetto}, ${data.note},
              ${JSON.stringify(data.cose ?? [])}::jsonb, ${JSON.stringify(data.specieTipiche ?? [])}::jsonb,
              ${data.gps ? "gps" : clubId != null ? "diving" : "indicativa"}, ${clubId != null ? "diving" : "gestore"}, true, ${clubId}, ${context.userId}, ${JSON.stringify(daRicerca)}::jsonb)
      returning id
    `;
    const id = Number(inseriti[0].id);
    if (clubId != null) await sql`insert into punti_diving (club_id, punto_id) values (${clubId}, ${id}) on conflict do nothing`;
    await registra(sql, id, context.userId, clubId, "crea", null, { nome: data.nome, lat: data.lat, lon: data.lon, forma: data.forma, min: data.min, max: data.max });
    return { id, doppioni: [] };
  });

/** Elimina un punto: solo quelli creati dal proprio diving (gli altri li toglie solo il gestore). */
export const eliminaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id), come: raw.come };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const chi = await attore(sql, context.userId, data.come);
    const punto = await puntoDi(sql, data.id);
    if (!chi.gestore && Number(punto.creato_da_club) !== chi.clubId) throw new Error("Potete spostarlo, non cancellarlo: i punti creati da altri li toglie solo il gestore.");
    await eliminaConStorico(sql, data.id, context.userId, chi.clubId, "elimina");
    return { ok: true };
  });

/** Cancella un punto tenendo nello storico la riga intera e i diving che ci andavano, così il gestore può rimetterlo. */
async function eliminaConStorico(sql: Sql, id: number, userId: string, clubId: number | null, azione: "elimina" | "unisci", dopo: unknown = null) {
  const righe = await sql<{ riga: Record<string, unknown> }>`select to_jsonb(p) as riga from punti_immersione p where id = ${id}`;
  if (!righe[0]) throw new Error("Punto non valido.");
  const diving = await sql<{ club_id: number }>`select club_id from punti_diving where punto_id = ${id}`;
  const riga = typeof righe[0].riga === "string" ? (JSON.parse(righe[0].riga) as Record<string, unknown>) : righe[0].riga;
  await registra(sql, id, userId, clubId, azione, { ...riga, diving: diving.map((d) => Number(d.club_id)) }, dopo);
  await sql`delete from punti_immersione where id = ${id}`;
}

// «Cerca info in rete»: solo il titolare. Gemini cerca su Google e propone i campi; il diving controlla e salva.
// Le fonti restano in punti_ricerche: le vede il gestore, non il diving né i sub.

/** Ricerche per persona al giorno: il numero sta in gemini-limiti.ts (LIMITI_GEMINI), con il tetto di tutta l'app. */
export const RICERCHE_AL_GIORNO = LIMITI_GEMINI.puntiPersona;

export type InfoTrovate = {
  trovato: boolean;
  forma: FormaPunto | null;
  min: number | null;
  max: number | null;
  entrata: string;
  assetto: string;
  grotta: boolean | null;
  gorgonie: boolean | null;
  posidonia: boolean | null;
  note: string;
};

function chiaveGemini(): string | null {
  const key = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "").replace(/\s+/g, "").replace(/^["']|["']$/g, "");
  return key.length >= 20 ? key : null;
}

function infoDa(raw: Record<string, unknown>): InfoTrovate {
  const num = (v: unknown) => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
    return Number.isFinite(n) && n >= 0 && n <= 200 ? Math.round(n * 10) / 10 : null;
  };
  const bool = (v: unknown) => (v === true || v === "true" ? true : v === false || v === "false" ? false : null);
  const forma = FORME.find((f) => f === raw.forma) ?? null;
  let min = num(raw.min);
  let max = num(raw.max);
  if (min != null && max != null && min > max) [min, max] = [max, min];
  return {
    trovato: raw.trovato === true || raw.trovato === "true",
    forma,
    min,
    max,
    entrata: ENTRATE.find((e) => e === raw.entrata) ?? "",
    assetto: forma === "relitto" ? (ASSETTI.find((a) => a === raw.assetto) ?? "") : "",
    grotta: bool(raw.grotta),
    gorgonie: bool(raw.gorgonie),
    posidonia: bool(raw.posidonia),
    note: typeof raw.note === "string" ? raw.note.replace(/\s+/g, " ").trim().slice(0, 400) : "",
  };
}

export const cercaInfoPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = raw.id == null ? null : idPunto(raw.id);
    const nome = typeof raw.nome === "string" ? raw.nome.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    if (!id && nome.length < 3) throw new Error("Scrivi il nome del punto.");
    return { id, nome, ...(id ? { lat: 0, lon: 0 } : coordinate(raw)) };
  })
  .handler(async ({ context, data }): Promise<InfoTrovate> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    const clubId = Number(club.id);
    const apiKey = chiaveGemini();
    if (!apiKey) throw new Error("Manca la chiave di Gemini. Aggiungila nei segreti dell'app, con il nome GEMINI_API_KEY.");
    const oggi = (await sql<{ g: string }>`select ((now() at time zone 'Europe/Rome')::date)::text as g`)[0].g;
    const punto = data.id ? await puntoDi(sql, data.id) : null;
    const nome = punto?.nome ?? data.nome;
    // Già cercato negli ultimi 30 giorni: si riusa quello che si era trovato, senza una ricerca nuova.
    if (data.id) {
      const prima = await sql<{ proposta: unknown }>`
        select proposta from punti_ricerche
        where punto_id = ${data.id} and created_at > now() - interval '30 days'
        order by created_at desc limit 1
      `;
      const proposta = prima[0]?.proposta;
      if (proposta) return infoDa((typeof proposta === "string" ? JSON.parse(proposta) : proposta) as Record<string, unknown>);
    }
    // Una ricerca alla volta per lo stesso punto.
    const inCorso = data.id ? `punto:${data.id}` : `nome:${nome.toLowerCase()}`;
    if (!(await iniziaInCorso(sql, inCorso))) throw new Error(MSG_PUNTO_IN_CORSO);
    try {
      return await cercaConGemini(sql, apiKey, { userId: context.userId, clubId, id: data.id, lat: data.lat, lon: data.lon, nome, punto, oggi });
    } finally {
      await fineInCorso(sql, inCorso).catch(() => undefined);
    }
  });

async function cercaConGemini(
  sql: Sql,
  apiKey: string,
  { userId, clubId, id, lat, lon, nome, punto, oggi }: { userId: string; clubId: number; id: number | null; lat: number; lon: number; nome: string; punto: RigaCompleta | null; oggi: string },
): Promise<InfoTrovate> {
    // Tetti (gruppo 4): si contano i tentativi, prima di chiedere. Le ricerche in rete hanno anche un tetto per tutta l'app.
    await tettoOppureFerma(sql, `punti:${userId}`, LIMITI_GEMINI.puntiPersona, MSG_PUNTI_FINITE);
    try {
      await tettoOppureFerma(sql, "ricerche-web", LIMITI_GEMINI.ricercheWebGiorno, MSG_RICERCHE_FERME);
    } catch (reason) {
      await rendiGettone(sql, `punti:${userId}`).catch(() => undefined);
      throw reason;
    }
    const data = { id, lat, lon };
    const context = { userId };
    const dove = punto ? `${punto.zona}, ${punto.regione}, Italia (lat ${Number(punto.lat).toFixed(4)}, lon ${Number(punto.lon).toFixed(4)})` : `Italia (lat ${data.lat.toFixed(4)}, lon ${data.lon.toFixed(4)})`;
    const richiesta = [
      `Cerca in rete informazioni sul punto d'immersione subacquea «${nome}», ${dove}.`,
      "Usa siti di diving, aree marine protette, parchi, forum di subacquei. Non inventare: se un dato non lo trovi scritto, mettilo a null.",
      "Rispondi solo con un oggetto JSON con queste chiavi:",
      'trovato (true se hai trovato pagine che parlano proprio di questo punto), forma ("secca" | "relitto" | "parete" | "scogli" | "faraglioni" | null),',
      'min e max (profondità in metri, numeri o null), entrata ("barca" | "riva" | "entrambe" | ""),',
      'assetto (solo per i relitti: "dritto" | "inclinato" | "capovolto" | "spezzato" | "pezzi" | ""),',
      "grotta, gorgonie, posidonia (true, false o null se non si sa),",
      "note (in italiano, al massimo 300 caratteri, solo fatti trovati: cosa si vede, storia del relitto, ormeggio; niente nomi di diving).",
    ].join("\n");
    let ultimo = "Non ho trovato niente adesso. Riprova tra poco.";
    // Il secondo modello solo se il primo non c'è più (404): niente catene di richieste.
    for (const model of ["gemini-3.8-flash", "gemini-3.5-flash-lite"]) {
      try {
        await contaRichiestaGemini(sql);
      } catch {
        ultimo = MSG_GEMINI_FERMO;
        break;
      }
      try {
        const risposta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          signal: AbortSignal.timeout(40000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: richiesta }] }],
            tools: [{ google_search: {} }],
            generationConfig: { temperature: 0 },
          }),
        });
        if (!risposta.ok) {
          if (risposta.status === 429) {
            ultimo = "Gemini ha finito le richieste per oggi.";
            break;
          }
          if (risposta.status === 404) continue;
          break;
        }
        const payload = (await risposta.json()) as {
          candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[];
        };
        const candidato = payload.candidates?.[0];
        const testo = candidato?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
        const inizio = testo.indexOf("{");
        const fine = testo.lastIndexOf("}");
        if (inizio < 0 || fine <= inizio) break;
        const info = infoDa(JSON.parse(testo.slice(inizio, fine + 1)) as Record<string, unknown>);
        const fonti = (candidato?.groundingMetadata?.groundingChunks ?? [])
          .map((c) => ({ uri: c.web?.uri ?? "", titolo: c.web?.title ?? "" }))
          .filter((f) => f.uri)
          .slice(0, 8);
        await sql`
          insert into punti_ricerche (club_id, user_id, punto_id, nome, giorno, proposta, fonti)
          values (${clubId}, ${context.userId}, ${data.id}, ${nome}, ${oggi}, ${JSON.stringify(info)}::jsonb, ${JSON.stringify(fonti)}::jsonb)
        `;
        return info;
      } catch {
        // rete o risposta illeggibile: non si richiede, si riprova a mano
        break;
      }
    }
    throw new Error(ultimo);
}

// ---------------------------------------------------------------------------------------------
// Passo 3: la pagina del gestore. Solo lui vede chi ha cambiato cosa e le fonti.

export type VoceStorico = {
  id: number;
  puntoId: number;
  nomePunto: string;
  azione: string;
  chi: string;
  diving: string;
  quando: string;
  annullata: boolean;
  cosa: string[];
  esiste: boolean;
};

export type PuntoDaDecidere = {
  id: number;
  nome: string;
  zona: string;
  lat: number;
  lon: number;
  visibile: boolean;
  nonEsiste: number;
  posizioni: { id: number; lat: number; lon: number; metri: number }[];
  profondita: { id: number; nota: string; attuale: string }[];
};

export type PropostaSposta = { id: number; puntoId: number; nome: string; diving: string; lat: number; lon: number; gps: boolean; metri: number; quando: string };
export type RicercaFatta = { id: number; nome: string; diving: string; quando: string; trovato: boolean; fonti: { uri: string; titolo: string }[] };
export type NumeriPunti = {
  totale: number;
  visibili: number;
  nascosti: number;
  conDiving: number;
  diving: number;
  preferiti: number;
  piuScelti: { id: number; nome: string; zona: string; diving: number; preferiti: number }[];
  nessuno: number;
  nessunoEsempi: { id: number; nome: string; zona: string }[];
  regioni: { regione: string; n: number }[];
};
export type Doppione = { a: { id: number; nome: string; diving: number }; b: { id: number; nome: string; diving: number }; metri: number };
export type PaginaGestore = {
  daDecidere: PuntoDaDecidere[];
  proposte: PropostaSposta[];
  storico: VoceStorico[];
  ricerche: RicercaFatta[];
  numeri: NumeriPunti;
  doppioni: Doppione[];
};

const NOMI_CAMPO: Record<string, string> = {
  nome: "nome",
  forma: "tipo",
  min: "profondità minima",
  max: "profondità massima",
  entrata: "entrata",
  grotta: "grotta",
  gorgonie: "gorgonie",
  posidonia: "posidonia",
  assetto: "com'è il relitto",
  note: "note",
  cose: "cosa c'è",
  specieTipiche: "specie tipiche",
  visibile: "visibile ai sub",
};

function oggetto(v: unknown): Record<string, unknown> | null {
  if (!v) return null;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return typeof v === "object" ? (v as Record<string, unknown>) : null;
}

function cosaCambia(azione: string, prima: Record<string, unknown> | null, dopo: Record<string, unknown> | null): string[] {
  const valore = (v: unknown) => (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length) ? "—" : v === true ? "sì" : v === false ? "no" : Array.isArray(v) ? v.join(", ") : String(v));
  if (azione === "sposta" && prima && dopo) {
    const m = distanzaMetri({ lat: Number(prima.lat), lon: Number(prima.lon) }, { lat: Number(dopo.lat), lon: Number(dopo.lon) });
    return [`spostato di ${m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`}${dopo.posizione === "gps" ? " col GPS" : ""}`];
  }
  if (azione === "modifica" && prima && dopo) {
    return Object.keys(NOMI_CAMPO)
      .filter((k) => JSON.stringify(prima[k] ?? null) !== JSON.stringify(dopo[k] ?? null))
      .map((k) => (k === "note" ? "note cambiate" : `${NOMI_CAMPO[k]}: ${valore(prima[k])} → ${valore(dopo[k])}`));
  }
  if (azione === "crea" && dopo) return [[valore(dopo.forma), dopo.min != null || dopo.max != null ? `${valore(dopo.min)}–${valore(dopo.max)} m` : ""].filter(Boolean).join(", ")];
  if (azione === "unisci" && dopo) return [`unito a «${valore(dopo.nome)}»`];
  if (azione === "annulla" && dopo) return [`annullata la modifica del ${valore(dopo.quando)}`];
  return [];
}

export const paginaGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PaginaGestore> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);

    const segnalazioni = await sql<{ id: number; punto_id: number; user_id: string; tipo: string; nota: string; lat: number | null; lon: number | null; nome: string; zona: string; plat: number; plon: number; min_m: number | null; max_m: number | null; visibile: boolean }>`
      select s.id, s.punto_id, s.user_id, s.tipo, s.nota, s.lat, s.lon, p.nome, p.zona, p.lat as plat, p.lon as plon, p.min_m, p.max_m, p.visibile
      from punti_segnalazioni s join punti_immersione p on p.id = s.punto_id
      where s.stato = 'aperta'
      order by s.created_at desc
    `;
    const perPunto = new Map<number, PuntoDaDecidere & { utentiNo: Set<string> }>();
    for (const s of segnalazioni) {
      const pid = Number(s.punto_id);
      let voce = perPunto.get(pid);
      if (!voce) {
        voce = { id: pid, nome: s.nome, zona: s.zona, lat: Number(s.plat), lon: Number(s.plon), visibile: Boolean(s.visibile), nonEsiste: 0, posizioni: [], profondita: [], utentiNo: new Set() };
        perPunto.set(pid, voce);
      }
      if (s.tipo === "non_esiste") voce.utentiNo.add(s.user_id);
      if (s.tipo === "posizione" && s.lat != null && s.lon != null) {
        voce.posizioni.push({ id: Number(s.id), lat: Number(s.lat), lon: Number(s.lon), metri: Math.round(distanzaMetri({ lat: Number(s.plat), lon: Number(s.plon) }, { lat: Number(s.lat), lon: Number(s.lon) })) });
      }
      if (s.tipo === "profondita") {
        const min = numero(s.min_m);
        const max = numero(s.max_m);
        voce.profondita.push({ id: Number(s.id), nota: s.nota, attuale: min != null && max != null ? `${min}–${max} m` : max != null ? `fino a ${max} m` : "non detta" });
      }
    }
    const daDecidere = [...perPunto.values()]
      .map(({ utentiNo, ...v }) => ({ ...v, nonEsiste: utentiNo.size }))
      .sort((a, b) => b.nonEsiste - a.nonEsiste || b.posizioni.length + b.profondita.length - (a.posizioni.length + a.profondita.length));

    const proposteRighe = await sql<{ id: number; punto_id: number; nome: string; diving: string; lat: number; lon: number; gps: boolean; plat: number; plon: number; quando: string }>`
      select r.id, r.punto_id, p.nome, coalesce(c.nome, '') as diving, r.lat, r.lon, r.gps, p.lat as plat, p.lon as plon, to_char(r.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') as quando
      from punti_proposte r join punti_immersione p on p.id = r.punto_id left join club c on c.id = r.club_id
      where r.stato = 'aperta' order by r.created_at desc
    `;
    const proposte = proposteRighe.map((r) => ({
      id: Number(r.id),
      puntoId: Number(r.punto_id),
      nome: r.nome,
      diving: r.diving,
      lat: Number(r.lat),
      lon: Number(r.lon),
      gps: Boolean(r.gps),
      metri: Math.round(distanzaMetri({ lat: Number(r.plat), lon: Number(r.plon) }, { lat: Number(r.lat), lon: Number(r.lon) })),
      quando: r.quando,
    }));

    const storicoRighe = await sql<{ id: number; punto_id: number; azione: string; prima: unknown; dopo: unknown; annullata: boolean; quando: string; nome_ora: string | null; chi: string | null; diving: string | null }>`
      select m.id, m.punto_id, m.azione, m.prima, m.dopo, m.annullata, to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') as quando,
             p.nome as nome_ora, nullif(trim(coalesce(pr.nome, '') || ' ' || coalesce(pr.cognome, '')), '') as chi, c.nome as diving
      from punti_modifiche m
      left join punti_immersione p on p.id = m.punto_id
      left join profiles pr on pr.user_id = m.user_id
      left join club c on c.id = m.club_id
      order by m.created_at desc, m.id desc
      limit 150
    `;
    const storico = storicoRighe.map((r) => {
      const prima = oggetto(r.prima);
      const dopo = oggetto(r.dopo);
      return {
        id: Number(r.id),
        puntoId: Number(r.punto_id),
        nomePunto: r.nome_ora ?? String(prima?.nome ?? dopo?.nome ?? "punto eliminato"),
        azione: r.azione,
        chi: r.chi ?? "",
        diving: r.diving ?? "",
        quando: r.quando,
        annullata: Boolean(r.annullata),
        cosa: cosaCambia(r.azione, prima, dopo),
        esiste: r.nome_ora != null,
      };
    });

    const ricercheRighe = await sql<{ id: number; nome: string; diving: string; quando: string; proposta: unknown; fonti: unknown }>`
      select r.id, r.nome, coalesce(c.nome, '') as diving, to_char(r.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') as quando, r.proposta, r.fonti
      from punti_ricerche r left join club c on c.id = r.club_id order by r.created_at desc limit 40
    `;
    const ricerche = ricercheRighe.map((r) => {
      const fonti = typeof r.fonti === "string" ? (JSON.parse(r.fonti) as unknown) : r.fonti;
      return {
        id: Number(r.id),
        nome: r.nome,
        diving: r.diving,
        quando: r.quando,
        trovato: oggetto(r.proposta)?.trovato === true,
        fonti: Array.isArray(fonti) ? (fonti as { uri: string; titolo: string }[]).slice(0, 8) : [],
      };
    });

    const punti = await sql<{ id: number; nome: string; zona: string; regione: string; lat: number; lon: number; visibile: boolean; diving: number; preferiti: number }>`
      select p.id, p.nome, p.zona, p.regione, p.lat, p.lon, p.visibile,
             (select count(*)::int from punti_diving d where d.punto_id = p.id) as diving,
             (select count(*)::int from punti_preferiti f where f.punto_id = p.id) as preferiti
      from punti_immersione p
    `;
    const lista = punti.map((p) => ({ ...p, id: Number(p.id), lat: Number(p.lat), lon: Number(p.lon), diving: Number(p.diving), preferiti: Number(p.preferiti) }));
    const visibili = lista.filter((p) => p.visibile);
    const perRegione = new Map<string, number>();
    for (const p of visibili) perRegione.set(p.regione || "—", (perRegione.get(p.regione || "—") ?? 0) + 1);
    const nessuno = visibili.filter((p) => p.diving === 0 && p.preferiti === 0);
    const numeri: NumeriPunti = {
      totale: lista.length,
      visibili: visibili.length,
      nascosti: lista.length - visibili.length,
      conDiving: lista.filter((p) => p.diving > 0).length,
      diving: Number((await sql<{ n: number }>`select count(distinct club_id)::int as n from punti_diving`)[0]?.n ?? 0),
      preferiti: Number((await sql<{ n: number }>`select count(*)::int as n from punti_preferiti`)[0]?.n ?? 0),
      piuScelti: [...lista]
        .filter((p) => p.diving + p.preferiti > 0)
        .sort((a, b) => b.diving * 3 + b.preferiti - (a.diving * 3 + a.preferiti))
        .slice(0, 10)
        .map((p) => ({ id: p.id, nome: p.nome, zona: p.zona, diving: p.diving, preferiti: p.preferiti })),
      nessuno: nessuno.length,
      nessunoEsempi: nessuno.slice(0, 12).map((p) => ({ id: p.id, nome: p.nome, zona: p.zona })),
      regioni: [...perRegione.entries()].map(([regione, n]) => ({ regione, n })).sort((a, b) => b.n - a.n),
    };

    // Possibili doppioni: due punti a meno di 150 m (sua regola: si uniscono).
    const doppioni: Doppione[] = [];
    const diversi = new Set((await sql<{ a: number; b: number }>`select a, b from punti_diversi`).map((r) => `${Number(r.a)}-${Number(r.b)}`));
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        const a = lista[i];
        const b = lista[j];
        if (Math.abs(a.lat - b.lat) > 0.002 || Math.abs(a.lon - b.lon) > 0.003) continue;
        if (diversi.has(`${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`)) continue;
        const metri = distanzaMetri(a, b);
        if (metri < DOPPIONE_METRI) doppioni.push({ a: { id: a.id, nome: a.nome, diving: a.diving }, b: { id: b.id, nome: b.nome, diving: b.diving }, metri: Math.round(metri) });
      }
    }
    doppioni.sort((x, y) => x.metri - y.metri);

    return { daDecidere, proposte, storico, ricerche, numeri, doppioni: doppioni.slice(0, 40) };
  });

export const DOPPIONE_METRI = 150;

/** Il gestore decide su un punto segnalato dai sub. */
export const decidiSegnalazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const azione = ["usa_posizione", "elimina", "lascia", "chiudi_posizione", "chiudi_profondita"].find((a) => a === raw.azione);
    if (!azione) throw new Error("Scelta non valida.");
    return { puntoId: idPunto(raw.puntoId), azione, segnalazioneId: raw.segnalazioneId == null ? null : idPunto(raw.segnalazioneId) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const punto = await puntoDi(sql, data.puntoId);
    if (data.azione === "usa_posizione") {
      const s = (await sql<{ lat: number; lon: number }>`select lat, lon from punti_segnalazioni where id = ${data.segnalazioneId} and punto_id = ${data.puntoId}`)[0];
      if (!s) throw new Error("Segnalazione non valida.");
      await sql`update punti_immersione set lat = ${Number(s.lat)}, lon = ${Number(s.lon)}, updated_at = now() where id = ${data.puntoId}`;
      await registra(sql, data.puntoId, context.userId, null, "sposta", { lat: Number(punto.lat), lon: Number(punto.lon), posizione: punto.posizione }, { lat: Number(s.lat), lon: Number(s.lon), posizione: punto.posizione });
      await sql`update punti_segnalazioni set stato = 'chiusa' where punto_id = ${data.puntoId} and tipo = 'posizione' and stato = 'aperta'`;
    } else if (data.azione === "elimina") {
      await eliminaConStorico(sql, data.puntoId, context.userId, null, "elimina");
    } else if (data.azione === "lascia") {
      await sql`update punti_segnalazioni set stato = 'chiusa' where punto_id = ${data.puntoId} and tipo = 'non_esiste' and stato = 'aperta'`;
    } else if (data.azione === "chiudi_posizione") {
      await sql`update punti_segnalazioni set stato = 'chiusa' where punto_id = ${data.puntoId} and tipo = 'posizione' and stato = 'aperta'`;
    } else {
      await sql`update punti_segnalazioni set stato = 'chiusa' where punto_id = ${data.puntoId} and tipo = 'profondita' and stato = 'aperta'`;
    }
    return { ok: true };
  });

/** Spostamento proposto da un diving su un punto condiviso: il gestore accetta o rifiuta. */
export const decidiProposta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id), accetta: raw.accetta === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const r = (await sql<{ punto_id: number; club_id: number; lat: number; lon: number; gps: boolean }>`
      select punto_id, club_id, lat, lon, gps from punti_proposte where id = ${data.id} and stato = 'aperta'
    `)[0];
    if (!r) throw new Error("Proposta già decisa.");
    if (data.accetta) {
      const punto = await puntoDi(sql, Number(r.punto_id));
      const posizione = r.gps ? "gps" : "diving";
      await sql`update punti_immersione set lat = ${Number(r.lat)}, lon = ${Number(r.lon)}, posizione = ${posizione}, updated_at = now() where id = ${punto.id}`;
      await registra(sql, Number(punto.id), context.userId, Number(r.club_id), "sposta", { lat: Number(punto.lat), lon: Number(punto.lon), posizione: punto.posizione }, { lat: Number(r.lat), lon: Number(r.lon), posizione });
    }
    await sql`update punti_proposte set stato = ${data.accetta ? "accettata" : "rifiutata"} where id = ${data.id}`;
    return { ok: true };
  });

/** Mostra o nasconde un punto ai sub (solo il gestore). */
export const visibilitaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id), visibile: raw.visibile === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const punto = await puntoDi(sql, data.id);
    if (Boolean(punto.visibile) === data.visibile) return { ok: true };
    await sql`update punti_immersione set visibile = ${data.visibile}, updated_at = now() where id = ${data.id}`;
    await registra(sql, data.id, context.userId, null, data.visibile ? "mostra" : "nascondi", { visibile: !data.visibile }, { visibile: data.visibile });
    return { ok: true };
  });

/** Unisce due punti doppi: resta «tieni», i diving e le stelle di «togli» passano a lui. */
export const unisciPunti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const tieni = idPunto(raw.tieni);
    const togli = idPunto(raw.togli);
    if (tieni === togli) throw new Error("Scegli due punti diversi.");
    return { tieni, togli };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const tieni = await puntoDi(sql, data.tieni);
    await puntoDi(sql, data.togli);
    await sql`insert into punti_diving (club_id, punto_id) select club_id, ${data.tieni} from punti_diving where punto_id = ${data.togli} on conflict do nothing`;
    await sql`insert into punti_preferiti (user_id, punto_id) select user_id, ${data.tieni} from punti_preferiti where punto_id = ${data.togli} on conflict do nothing`;
    await eliminaConStorico(sql, data.togli, context.userId, null, "unisci", { nome: tieni.nome, id: data.tieni });
    return { ok: true };
  });

/** «Annulla»: rimette il punto com'era prima di quella modifica. Resta nello storico anche l'annullamento. */
export const annullaModifica = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const m = (await sql<{ punto_id: number; azione: string; prima: unknown; dopo: unknown; annullata: boolean; quando: string }>`
      select punto_id, azione, prima, dopo, annullata, to_char(created_at, 'DD/MM HH24:MI') as quando from punti_modifiche where id = ${data.id}
    `)[0];
    if (!m) throw new Error("Modifica non trovata.");
    if (m.annullata) throw new Error("Questa modifica è già stata annullata.");
    const pid = Number(m.punto_id);
    const prima = oggetto(m.prima);
    const esiste = (await sql<{ id: number }>`select id from punti_immersione where id = ${pid}`)[0];
    if (m.azione === "elimina" || m.azione === "unisci") {
      if (esiste) throw new Error("Il punto c'è già.");
      if (!prima) throw new Error("Non ho com'era prima.");
      const { diving, ...riga } = prima as Record<string, unknown> & { diving?: number[] };
      await sql`insert into punti_immersione select * from jsonb_populate_record(null::punti_immersione, ${JSON.stringify(riga)}::jsonb)`;
      for (const club of diving ?? []) await sql`insert into punti_diving (club_id, punto_id) values (${club}, ${pid}) on conflict do nothing`;
    } else {
      if (!esiste) throw new Error("Il punto non c'è più: prima rimetti il punto.");
      if (m.azione === "crea") {
        await eliminaConStorico(sql, pid, context.userId, null, "elimina");
      } else if (m.azione === "sposta" && prima) {
        await sql`update punti_immersione set lat = ${Number(prima.lat)}, lon = ${Number(prima.lon)}, posizione = ${String(prima.posizione ?? "indicativa")}, updated_at = now() where id = ${pid}`;
      } else if ((m.azione === "conferma" || m.azione === "mostra" || m.azione === "nascondi") && prima) {
        await sql`update punti_immersione set visibile = ${prima.visibile === true}, updated_at = now() where id = ${pid}`;
      } else if (m.azione === "modifica" && prima) {
        const c = campiDa(prima);
        // Si torna ai dati di prima: il segno «dalla ricerca in rete» resta solo sui campi che tornano uguali alla proposta o che non cambiano.
        const adesso = await puntoDi(sql, pid);
        const daRicerca = campiDaRicerca({ proposta: await ultimaProposta(sql, { puntoId: pid }), nuovo: c, vecchio: valoriDi(adesso), prima: listaCampiRicerca(adesso.da_ricerca) });
        await sql`
          update punti_immersione set da_ricerca = ${JSON.stringify(daRicerca)}::jsonb, nome = ${String(prima.nome ?? "")}, forma = ${c.forma}, min_m = ${c.min}, max_m = ${c.max}, entrata = ${c.entrata},
            grotta = ${c.grotta}, gorgonie = ${c.gorgonie}, posidonia = ${c.posidonia}, assetto = ${c.assetto}, note = ${c.note},
            cose = coalesce(${c.cose == null ? null : JSON.stringify(c.cose)}::jsonb, cose), specie_tipiche = coalesce(${c.specieTipiche == null ? null : JSON.stringify(c.specieTipiche)}::jsonb, specie_tipiche), updated_at = now()
          where id = ${pid}
        `;
      } else {
        throw new Error("Questa modifica non si può annullare.");
      }
    }
    await sql`update punti_modifiche set annullata = true where id = ${data.id}`;
    if (m.azione !== "crea") await registra(sql, pid, context.userId, null, "annulla", null, { quando: m.quando, azione: m.azione });
    return { ok: true };
  });

/** «Sono due punti diversi»: la coppia non viene più proposta come doppione. */
export const segnaDiversi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const a = idPunto(raw.a);
    const b = idPunto(raw.b);
    if (a === b) throw new Error("Scegli due punti diversi.");
    return { a: Math.min(a, b), b: Math.max(a, b) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    await sql`insert into punti_diversi (a, b) values (${data.a}, ${data.b}) on conflict do nothing`;
    return { ok: true };
  });
