import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { SENZA_FOTO_TENUTO, SPECIE_TENUTE } from "@/lib/memoria-durate";
import { leggiMemoria, scriviMemoria } from "@/lib/memoria-servizi.server";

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
  /** Segnalate in zona (GBIF entro 2 km e nudibranchi del Conero da Nudi Pixel), prima le più segnalate. */
  inZona: { id: string; fonte: "gbif" | "nudipixel" }[];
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
    const base = await sql<{ specie_id: string; fonte: string; record: number }>`
      select specie_id, fonte, record from punti_specie_base where punto_id = ${data.id}
      order by record desc, specie_id
    `;
    // Solo quello che un sub vede davvero: le specie piccole o da spiaggia (conchiglie, gamberetti minuscoli...)
    // restano solo se sono state segnalate almeno 3 volte.
    const { CATALOGO_SCUBADEX } = await import("@/lib/scubadex-catalogo");
    const gruppo = new Map(CATALOGO_SCUBADEX.map((s) => [s.id, s.raggruppamento]));
    const PICCOLE = new Set(["Gastropoda", "Bivalvia", "Scaphopoda", "Copepoda", "Branchiopoda", "Cirripedi", "Bryozoa", "Polyplacophora", "Malacostraca", "Taliacei", "Polychaeta"]);
    const visibile = (b: { specie_id: string; fonte: string; record: number }) =>
      b.fonte === "nudipixel" || (gruppo.get(b.specie_id) !== "Aves" && (!PICCOLE.has(gruppo.get(b.specie_id) ?? "") || Number(b.record) >= 3));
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
      inZona: base
        .filter((b) => visibile(b) && !dalLogbook.has(b.specie_id))
        .filter((b, i, tutte) => tutte.findIndex((x) => x.specie_id === b.specie_id) === i)
        .map((b) => ({ id: b.specie_id, fonte: b.fonte === "nudipixel" ? ("nudipixel" as const) : ("gbif" as const) })),
      mie: mie.map((r) => r.specie_id),
    };
  });

/* ---------- Miglioramenti del 15/12/2026 (suo «Si falle») ---------- */

export type FotoVisti = {
  url: string;
  /** Miniatura già pronta (foto dei sub di Tritone); per iNaturalist si ricava da url. */
  mini?: string;
  autore: string;
  /** Foto di un sub di Tritone: la foto intera si chiede a parte con fotoTritone. */
  tritoneId?: number;
};

/** Foto di iNaturalist nelle schede delle specie e nel riconoscimento: solo CC0 e CC BY, sempre col credito (sua regola del 26/12/2026). */
export const LICENZE_LIBERE = new Set(["cc0", "cc-by"]);
// Solo licenze che permettono l'uso in un'app a pagamento (niente «NC»). In «Visti qui» resta anche CC BY-SA, com'era.
const LICENZE_OK = new Set([...LICENZE_LIBERE, "cc-by-sa"]);
const cacheFoto = new Map<string, FotoVisti>();

type FotoINat = { license_code?: string | null; attribution?: string; medium_url?: string; url?: string };

function fotoBuona(f: FotoINat | undefined): FotoVisti | null {
  if (!f?.license_code || !LICENZE_OK.has(f.license_code.toLowerCase())) return null;
  const raw = f.medium_url || f.url || "";
  try {
    const host = new URL(raw).hostname;
    if (host !== "inaturalist-open-data.s3.amazonaws.com" && host !== "static.inaturalist.org") return null;
  } catch {
    return null;
  }
  return { url: raw.replace("/square.", "/medium.").replace("/small.", "/medium."), autore: (f.attribution || "iNaturalist").replace(/\s+/g, " ").trim().slice(0, 160) };
}

async function leggiJson(url: string): Promise<unknown | null> {
  try {
    const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Tritone/1.0" }, signal: AbortSignal.timeout(6000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Foto di una specie per «Visti qui», per tutti (anche senza Pro), con l'autore da citare. */
export const fotoVisti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const nome = String((input as { nome?: unknown } | null)?.nome ?? "").trim().slice(0, 80);
    if (!/^[A-Za-z][A-Za-z .'-]{2,78}$/.test(nome)) throw new Error("Specie non valida.");
    return { nome };
  })
  .handler(async ({ data }): Promise<FotoVisti> => {
    // Prima le foto dei sub approvate dal gestore (sua scelta del 15/12/2026).
    const { fotoTritoneDiSpecie } = await import("@/lib/catalogo-foto.functions");
    const nostra = await fotoTritoneDiSpecie(await getSql(), data.nome);
    if (nostra) return { url: "", mini: nostra.mini, autore: nostra.autore, tritoneId: nostra.id };
    const chiave = data.nome.toLowerCase();
    const giaVista = cacheFoto.get(chiave);
    if (giaVista) return giaVista;
    // La foto trovata vale per tutti i server, 90 giorni: iNaturalist si interroga una volta per specie.
    const sqlMemoria = await getSql();
    const tenuta = await leggiMemoria<FotoVisti>(sqlMemoria, `specie:visti:1:${chiave}`);
    if (tenuta && typeof tenuta.valore?.url === "string" && typeof tenuta.valore.autore === "string") {
      const foto = { url: tenuta.valore.url, autore: tenuta.valore.autore };
      if (cacheFoto.size >= 3000) cacheFoto.clear();
      cacheFoto.set(chiave, foto);
      return foto;
    }
    type Taxon = { id: number; name?: string; default_photo?: FotoINat; taxon_photos?: { photo?: FotoINat }[] };
    const cerca = (await leggiJson(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(data.nome)}&per_page=5&is_active=true`)) as { results?: Taxon[] } | null;
    const taxon = (cerca?.results ?? []).find((x) => x.name?.toLowerCase() === chiave);
    let foto = fotoBuona(taxon?.default_photo);
    if (!foto && taxon) {
      // La foto principale ha una licenza che non va bene: cerco tra le altre foto della specie.
      const pieno = (await leggiJson(`https://api.inaturalist.org/v1/taxa/${taxon.id}`)) as { results?: Taxon[] } | null;
      for (const tp of pieno?.results?.[0]?.taxon_photos ?? []) {
        foto = fotoBuona(tp.photo);
        if (foto) break;
      }
    }
    if (!foto) {
      // Ultima prova: una foto di un'osservazione verificata con licenza libera (CC0, CC BY, CC BY-SA).
      const oss = (await leggiJson(
        `https://api.inaturalist.org/v1/observations?taxon_name=${encodeURIComponent(data.nome)}&photo_license=cc0,cc-by,cc-by-sa&quality_grade=research&photos=true&per_page=5&order_by=votes`,
      )) as { results?: { photos?: FotoINat[] }[] } | null;
      for (const o of oss?.results ?? []) {
        for (const f of o.photos ?? []) {
          foto = fotoBuona(f);
          if (foto) break;
        }
        if (foto) break;
      }
    }
    const esito = foto ?? { url: "", autore: "" };
    if (cerca) {
      if (cacheFoto.size >= 3000) cacheFoto.clear();
      cacheFoto.set(chiave, esito);
      // «Nessuna foto libera» si tiene solo una settimana: magari nel frattempo ne arriva una.
      await scriviMemoria(sqlMemoria, `specie:visti:1:${chiave}`, esito, esito.url ? SPECIE_TENUTE : SENZA_FOTO_TENUTO);
    }
    return esito;
  });

function normale(testo: string): string {
  return testo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** «Eri qui?» anche senza GPS: punti il cui nome somiglia a quello scritto nell'immersione. */
export const puntiPerNome = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const testi = [raw.punto, raw.localita].map((v) => normale(String(v ?? "")).slice(0, 80)).filter((v) => v.length >= 4);
    return { testi };
  })
  .handler(async ({ data }): Promise<PuntoVicino[]> => {
    if (!data.testi.length) return [];
    const sql = await getSql();
    const righe = await sql<{ id: number; nome: string; zona: string }>`
      select id, nome, zona from punti_immersione where visibile
    `;
    for (const testo of data.testi) {
      // Il nome del punto sta dentro quello scritto («secca del casello sud»), o viceversa («due sorelle»).
      // Prima il nome uguale, poi il nome più lungo contenuto nel testo, poi il testo contenuto nel nome.
      const trovati = righe
        .map((r) => {
          const n = normale(r.nome);
          const voto = n.length < 4 ? 0 : n === testo ? 3000 : testo.includes(n) ? 2000 + n.length : testo.length >= 6 && n.includes(testo) ? 1000 - n.length : 0;
          return { r, voto };
        })
        .filter((x) => x.voto > 0)
        .sort((a, b) => b.voto - a.voto)
        .slice(0, 3)
        .map(({ r }) => ({ id: Number(r.id), nome: r.nome, zona: r.zona, metri: -1 }));
      if (trovati.length) return trovati; // prima il campo «Punto», poi la località
    }
    return [];
  });

/** «L'ho vista» dalla scheda di «Visti qui» (Pro, come il resto dello Scubadex). */
export const segnaVistaQui = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = String((input as { id?: unknown } | null)?.id ?? "").trim().slice(0, 160);
    if (!id) throw new Error("Specie non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const { requireSpeciePro } = await import("@/lib/fondale.functions");
    await requireSpeciePro(sql, context.userId);
    const { specieNelCatalogo } = await import("@/lib/scubadex-catalogo");
    if (!specieNelCatalogo(data.id)) throw new Error("Specie non in catalogo.");
    await sql`
      insert into scubadex_viste (user_id, specie_id, vista_il)
      values (${context.userId}, ${data.id}, current_date)
      on conflict (user_id, specie_id) do nothing
    `;
    return { ok: true };
  });

/* ---------- Mesi delle specie «Segnalate in zona» (suo «Si mettili» del 16/12/2026) ---------- */

/** Per ogni specie segnalata in zona, quante segnalazioni GBIF mese per mese (gennaio = 0). */
export type MesiInZona = Record<string, number[]>;

const ZONA_RILEGGI_GIORNI = 180;

async function mesiDaGbif(lat: number, lon: number, nomi: string[]): Promise<MesiInZona | null> {
  const conta: MesiInZona = {};
  const voluti = new Set(nomi);
  for (let i = 0; i < nomi.length; i += 60) {
    const gruppo = nomi.slice(i, i + 60);
    for (let offset = 0, pagine = 0; pagine < 10; offset += 300, pagine++) {
      const url =
        `https://api.gbif.org/v1/occurrence/search?geoDistance=${lat.toFixed(5)},${lon.toFixed(5)},2km&hasCoordinate=true` +
        `&license=CC0_1_0&license=CC_BY_4_0&limit=300&offset=${offset}&` +
        gruppo.map((n) => `scientificName=${encodeURIComponent(n)}`).join("&");
      const j = (await leggiJson(url)) as { results?: { species?: string; month?: number; coordinateUncertaintyInMeters?: number }[]; endOfRecords?: boolean } | null;
      if (!j?.results) return null;
      for (const o of j.results) {
        const nome = o.species ?? "";
        const m = Number(o.month);
        if (!voluti.has(nome) || !(m >= 1 && m <= 12)) continue;
        if (Number(o.coordinateUncertaintyInMeters) > 2000) continue;
        (conta[nome] ??= Array.from({ length: 12 }, () => 0))[m - 1]++;
      }
      if (j.endOfRecords) break;
    }
  }
  return conta;
}

export const mesiInZona = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Punto non valido.");
    return { id };
  })
  .handler(async ({ data }): Promise<MesiInZona> => {
    const sql = await getSql();
    const leggi = async () => {
      const righe = await sql<{ specie_id: string; mesi: number[] | null }>`
        select specie_id, mesi from punti_specie_base where punto_id = ${data.id} and mesi is not null
      `;
      const fuori: MesiInZona = {};
      for (const r of righe) if (Array.isArray(r.mesi) && r.mesi.length === 12) fuori[r.specie_id] = r.mesi.map(Number);
      return fuori;
    };
    const letto = await sql<{ ok: boolean }>`
      select letto_il > now() - make_interval(days => ${ZONA_RILEGGI_GIORNI}) as ok from punti_zona_mesi where punto_id = ${data.id}
    `;
    if (letto[0]?.ok) return leggi();
    const punto = (await sql<{ lat: number; lon: number }>`select lat, lon from punti_immersione where id = ${data.id}`)[0];
    if (!punto) return {};
    const nomi = (await sql<{ specie_id: string }>`
      select distinct specie_id from punti_specie_base where punto_id = ${data.id} and specie_id ~ '^[A-Z][a-z]+ [a-z]'
    `).map((r) => r.specie_id).slice(0, 240);
    if (!nomi.length) return {};
    const conta = await mesiDaGbif(Number(punto.lat), Number(punto.lon), nomi);
    if (!conta) return leggi(); // GBIF non risponde: si riprova alla prossima apertura
    const tutti: MesiInZona = {};
    for (const nome of nomi) tutti[nome] = conta[nome] ?? Array.from({ length: 12 }, () => 0);
    await sql`
      update punti_specie_base b
      set mesi = array(select x::int from jsonb_array_elements_text(j.value) as x)
      from jsonb_each(${JSON.stringify(tutti)}::jsonb) as j
      where b.punto_id = ${data.id} and b.specie_id = j.key
    `;
    await sql`
      insert into punti_zona_mesi (punto_id) values (${data.id})
      on conflict (punto_id) do update set letto_il = now()
    `;
    return leggi();
  });
