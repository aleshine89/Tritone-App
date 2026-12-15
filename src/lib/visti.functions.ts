import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";

/**
 * Passo 4 della mappa (sue scelte del 14/12/2026): il logbook collegato ai punti d'immersione
 * e «Visti qui» nella scheda del punto.
 * Regole dei numeri: logbook di tutti, ultimi 3 anni, anonimi; una specie compare solo se
 * l'hanno segnata almeno 3 sub diversi in quel punto; sotto 5 immersioni nel mese niente numero.
 */

export const VISTI_MIN_SUB = 3;
export const VISTI_MIN_IMMERSIONI = 5;
export const ERI_QUI_METRI = 1500;

export type PuntoVicino = { id: number; nome: string; zona: string; metri: number };

function numeroCoord(raw: unknown, max: number): number {
  const n = Number(String(raw ?? "").replace(",", "."));
  if (!Number.isFinite(n) || Math.abs(n) > max) throw new Error("Coordinate non valide.");
  return n;
}

/** «Eri alla …?»: i punti visibili più vicini a dove è stata segnata l'immersione. */
export const puntiVicini = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { lat: numeroCoord(raw.lat, 90), lng: numeroCoord(raw.lng, 180) };
  })
  .handler(async ({ data }): Promise<PuntoVicino[]> => {
    const sql = await getSql();
    const gradi = ERI_QUI_METRI / 111000 + 0.01;
    const righe = await sql<{ id: number; nome: string; zona: string; metri: number }>`
      select id, nome, zona,
        round(111320 * sqrt(power(lat - ${data.lat}, 2) + power((lon - ${data.lng}) * cos(radians(${data.lat})), 2)))::int as metri
      from punti_immersione
      where visibile
        and lat between ${data.lat - gradi} and ${data.lat + gradi}
        and lon between ${data.lng - gradi * 1.5} and ${data.lng + gradi * 1.5}
      order by metri
      limit 3
    `;
    return righe.filter((r) => Number(r.metri) <= ERI_QUI_METRI).map((r) => ({ id: Number(r.id), nome: r.nome, zona: r.zona, metri: Number(r.metri) }));
  });

/** Ricerca per nome o zona, per scegliere il punto nell'immersione. */
export const cercaPuntiLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const q = String((input as { q?: unknown } | null)?.q ?? "").trim().slice(0, 60);
    if (q.length < 2) throw new Error("Scrivi almeno due lettere.");
    return { q };
  })
  .handler(async ({ data }): Promise<PuntoVicino[]> => {
    const sql = await getSql();
    const like = `%${data.q.replace(/[%_]/g, "")}%`;
    const righe = await sql<{ id: number; nome: string; zona: string }>`
      select id, nome, zona from punti_immersione
      where visibile and (nome ilike ${like} or zona ilike ${like} or regione ilike ${like})
      order by (nome ilike ${like}) desc, nome
      limit 10
    `;
    return righe.map((r) => ({ id: Number(r.id), nome: r.nome, zona: r.zona, metri: -1 }));
  });

export type SpecieVistaQui = {
  id: string;
  /** Immersioni con questa specie, mese per mese (gennaio = 0). */
  mesi: number[];
};

export type VistiQui = {
  /** Immersioni nel punto con almeno una specie segnata, mese per mese. */
  immersioni: number[];
  specie: SpecieVistaQui[];
  /** Segnalate entro 2 km (GBIF). */
  inZona: string[];
  /** Nudibranchi sulla costa del Conero (Nudi Pixel). */
  costa: string[];
  /** Specie già nello Scubadex di chi guarda. */
  mie: string[];
};

export const vistiQui = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Punto non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<VistiQui> => {
    const sql = await getSql();
    // Contano solo le immersioni in cui il sub ha segnato almeno una specie:
    // chi non le segna (o non ha Pro) non abbassa i numeri.
    const tot = await sql<{ mese: number; n: number }>`
      select extract(month from e.dive_date)::int - 1 as mese, count(*)::int as n
      from logbook_entries e
      where e.punto_id = ${data.id}
        and e.dive_date >= current_date - interval '3 years'
        and exists (select 1 from logbook_specie s where s.entry_id = e.id)
      group by 1
    `;
    const righe = await sql<{ specie_id: string; mese: number; n: number }>`
      with valide as (
        select s.specie_id
        from logbook_specie s
        join logbook_entries e on e.id = s.entry_id
        where e.punto_id = ${data.id} and e.dive_date >= current_date - interval '3 years'
        group by s.specie_id
        having count(distinct e.user_id) >= ${VISTI_MIN_SUB}
      )
      select s.specie_id, extract(month from e.dive_date)::int - 1 as mese, count(distinct e.id)::int as n
      from logbook_specie s
      join logbook_entries e on e.id = s.entry_id
      where e.punto_id = ${data.id}
        and e.dive_date >= current_date - interval '3 years'
        and s.specie_id in (select specie_id from valide)
        and s.specie_id not like 'mia:%'
      group by 1, 2
    `;
    const base = await sql<{ specie_id: string; fonte: string }>`
      select specie_id, fonte from punti_specie_base where punto_id = ${data.id} order by specie_id
    `;
    const mie = await sql<{ specie_id: string }>`
      select specie_id from scubadex_viste where user_id = ${context.userId}
    `;
    const immersioni = Array.from({ length: 12 }, () => 0);
    for (const r of tot) immersioni[Number(r.mese)] = Number(r.n);
    const perSpecie = new Map<string, number[]>();
    for (const r of righe) {
      const mesi = perSpecie.get(r.specie_id) ?? Array.from({ length: 12 }, () => 0);
      mesi[Number(r.mese)] = Number(r.n);
      perSpecie.set(r.specie_id, mesi);
    }
    const dalLogbook = new Set(perSpecie.keys());
    return {
      immersioni,
      specie: [...perSpecie].map(([id, mesi]) => ({ id, mesi })),
      inZona: base.filter((b) => b.fonte === "gbif" && !dalLogbook.has(b.specie_id)).map((b) => b.specie_id),
      costa: base.filter((b) => b.fonte === "nudipixel" && !dalLogbook.has(b.specie_id)).map((b) => b.specie_id),
      mie: mie.map((r) => r.specie_id),
    };
  });
