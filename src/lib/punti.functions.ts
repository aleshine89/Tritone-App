import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";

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
};

export type DivingMappa = { id: number; nome: string; citta: string };

export type MappaPunti = {
  punti: PuntoMappa[];
  preferiti: number[];
  diving: DivingMappa[];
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
  .handler(async ({ context }): Promise<MappaPunti> => {
    const sql = await getSql();
    const righe = await sql<RigaPunto>`
      select p.id, p.nome, p.zona, p.regione, p.lat, p.lon, p.forma, p.min_m, p.max_m, p.assetto,
             p.grotta, p.gorgonie, p.posidonia, p.entrata, p.note, p.quote, p.posizione,
             coalesce(array_agg(d.club_id) filter (where d.club_id is not null), '{}') as diving
      from punti_immersione p
      left join punti_diving d on d.punto_id = p.id
      where p.visibile
      group by p.id
      order by p.id
    `;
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
        diving: (r.diving ?? []).map(Number).filter((id) => attivi.has(id)),
      })),
      preferiti: preferiti.map((r) => Number(r.punto_id)),
      diving: diving.map((d) => ({ id: Number(d.id), nome: d.nome, citta: d.citta })),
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
