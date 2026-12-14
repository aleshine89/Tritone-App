import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { requireOwner, requireStaff } from "@/lib/fondale.functions";

/**
 * Mappa dei punti d'immersione (passo 1: la parte dei sub).
 * I sub vedono solo i punti visibili, senza fonti, voto della fonte né chi li ha modificati:
 * quelle cose le vede solo il gestore (sua regola del 13/12/2026).
 */

export type FormaPunto = "secca" | "relitto" | "parete" | "scogli" | "faraglioni";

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
  /** indicativa | fonte | diving | gps */
  posizione: string;
  /** id dei diving che ci vanno («Chi ci va?») */
  diving: number[];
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
  posizione: string;
  diving: (number | string)[] | null;
  visibile: boolean;
  creato_da_club: number | string | null;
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
    return { vista: raw.vista === "diving" ? ("diving" as const) : ("sub" as const) };
  })
  .handler(async ({ context, data }): Promise<MappaPunti> => {
    const sql = await getSql();
    // I diving vedono anche i punti da confermare (fonte debole): confermandoli li rendono visibili ai sub.
    const mioClubId = data.vista === "diving" ? (await requireStaff(sql, context.userId)).clubId : null;
    const tutti = mioClubId != null;
    const righe = await sql<RigaPunto>`
      select p.id, p.nome, p.zona, p.regione, p.lat, p.lon, p.forma, p.min_m, p.max_m, p.assetto,
             p.grotta, p.gorgonie, p.posidonia, p.entrata, p.note, p.quote, p.posizione, p.visibile, p.creato_da_club,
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
        posizione: r.posizione,
        diving: (r.diving ?? []).map(Number).filter((id) => attivi.has(id) || id === mioClubId),
        ...(tutti ? { nascosto: !r.visibile, mio: r.creato_da_club != null && Number(r.creato_da_club) === mioClubId } : {}),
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
    return { ok: true };
  });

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
  posizione: string;
  visibile: boolean;
  creato_da_club: number | null;
};

async function puntoDi(sql: Sql, id: number): Promise<RigaCompleta> {
  const righe = await sql<RigaCompleta>`
    select id, nome, zona, regione, lat, lon, forma, min_m, max_m, entrata, grotta, gorgonie, posidonia, assetto, note, posizione, visibile, creato_da_club
    from punti_immersione where id = ${id}
  `;
  if (!righe[0]) throw new Error("Punto non valido.");
  return righe[0];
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

function campiDa(raw: Record<string, unknown>): CampiPunto {
  const forma = FORME.find((f) => f === raw.forma);
  if (!forma) throw new Error("Scegli il tipo di punto.");
  const min = metri(raw.min);
  const max = metri(raw.max);
  if (min != null && max != null && min > max) throw new Error("La profondità minima è più grande della massima.");
  const entrata = ENTRATE.find((e) => e === raw.entrata) ?? "";
  const assetto = forma === "relitto" ? (ASSETTI.find((a) => a === raw.assetto) ?? "") : "";
  const note = typeof raw.note === "string" ? raw.note.replace(/\s+/g, " ").trim().slice(0, 600) : "";
  return { forma, min, max, entrata, grotta: raw.grotta === true, gorgonie: raw.gorgonie === true, posidonia: raw.posidonia === true, assetto, note };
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
    return { id: idPunto(raw.id), ...coordinate(raw), gps: raw.gps === true };
  })
  .handler(async ({ context, data }): Promise<{ proposta: boolean }> => {
    const sql = await getSql();
    const clubId = await clubDelloStaff(sql, context.userId);
    const punto = await puntoDi(sql, data.id);
    const altri = await sql<{ n: number }>`
      select count(*)::int as n from punti_diving where punto_id = ${data.id} and club_id <> ${clubId}
    `;
    if (Number(altri[0]?.n ?? 0) > 0 && Number(punto.creato_da_club) !== clubId) {
      await sql`
        insert into punti_proposte (punto_id, club_id, user_id, lat, lon, gps)
        values (${data.id}, ${clubId}, ${context.userId}, ${data.lat}, ${data.lon}, ${data.gps})
        on conflict (punto_id, club_id) where stato = 'aperta'
        do update set lat = excluded.lat, lon = excluded.lon, gps = excluded.gps, user_id = excluded.user_id, created_at = now()
      `;
      return { proposta: true };
    }
    const posizione = data.gps ? "gps" : "diving";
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
    return { id: idPunto(raw.id), nome, ...campiDa(raw) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const clubId = await clubDelloStaff(sql, context.userId);
    const punto = await puntoDi(sql, data.id);
    const nome = data.nome && Number(punto.creato_da_club) === clubId ? data.nome : punto.nome;
    await sql`
      update punti_immersione set
        nome = ${nome}, forma = ${data.forma}, min_m = ${data.min}, max_m = ${data.max}, entrata = ${data.entrata},
        grotta = ${data.grotta}, gorgonie = ${data.gorgonie}, posidonia = ${data.posidonia}, assetto = ${data.assetto},
        note = ${data.note}, updated_at = now()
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
    return { nome, ...campiDa(raw), ...coordinate(raw), gps: raw.gps === true, anche: raw.anche === true };
  })
  .handler(async ({ context, data }): Promise<{ id: number | null; doppioni: DoppioneVicino[] }> => {
    const sql = await getSql();
    const clubId = await clubDelloStaff(sql, context.userId);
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
    const club = (await sql<{ citta: string }>`select coalesce(citta, '') as citta from club where id = ${clubId}`)[0];
    const piuVicino = conDistanza.find((v) => v.metri <= 30000);
    const zona = piuVicino?.zona || club?.citta || "";
    const regione = piuVicino?.regione || "";
    const inseriti = await sql<{ id: number }>`
      insert into punti_immersione (nome, zona, regione, lat, lon, forma, min_m, max_m, entrata, grotta, gorgonie, posidonia, assetto, note,
                                    posizione, fonte_voto, visibile, creato_da_club, creato_da_user)
      values (${data.nome}, ${zona}, ${regione}, ${data.lat}, ${data.lon}, ${data.forma}, ${data.min}, ${data.max}, ${data.entrata},
              ${data.grotta}, ${data.gorgonie}, ${data.posidonia}, ${data.assetto}, ${data.note},
              ${data.gps ? "gps" : "diving"}, 'diving', true, ${clubId}, ${context.userId})
      returning id
    `;
    const id = Number(inseriti[0].id);
    await sql`insert into punti_diving (club_id, punto_id) values (${clubId}, ${id}) on conflict do nothing`;
    await registra(sql, id, context.userId, clubId, "crea", null, { nome: data.nome, lat: data.lat, lon: data.lon, forma: data.forma, min: data.min, max: data.max });
    return { id, doppioni: [] };
  });

/** Elimina un punto: solo quelli creati dal proprio diving (gli altri li toglie solo il gestore). */
export const eliminaPunto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idPunto(raw.id) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const clubId = await clubDelloStaff(sql, context.userId);
    const punto = await puntoDi(sql, data.id);
    if (Number(punto.creato_da_club) !== clubId) throw new Error("Potete spostarlo, non cancellarlo: i punti creati da altri li toglie solo il gestore.");
    await registra(sql, data.id, context.userId, clubId, "elimina", fotografia(punto), null);
    await sql`delete from punti_immersione where id = ${data.id}`;
    return { ok: true };
  });

// «Cerca info in rete»: solo il titolare. Gemini cerca su Google e propone i campi; il diving controlla e salva.
// Le fonti restano in punti_ricerche: le vede il gestore, non il diving né i sub.

export const RICERCHE_AL_GIORNO = 20;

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
    const fatte = await sql<{ n: number }>`select count(*)::int as n from punti_ricerche where club_id = ${clubId} and giorno = ${oggi}`;
    if (Number(fatte[0]?.n ?? 0) >= RICERCHE_AL_GIORNO) throw new Error("Avete fatto le 20 ricerche di oggi: domani ripartono.");
    const punto = data.id ? await puntoDi(sql, data.id) : null;
    const nome = punto?.nome ?? data.nome;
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
    for (const model of ["gemini-3.8-flash", "gemini-3.5-flash-lite"]) {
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
          continue;
        }
        const payload = (await risposta.json()) as {
          candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[];
        };
        const candidato = payload.candidates?.[0];
        const testo = candidato?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
        const inizio = testo.indexOf("{");
        const fine = testo.lastIndexOf("}");
        if (inizio < 0 || fine <= inizio) continue;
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
        // si prova col modello dopo
      }
    }
    throw new Error(ultimo);
  });
