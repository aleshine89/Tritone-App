import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { miniFotoValida } from "@/lib/foto-mini";
import { requireSpeciePro } from "@/lib/fondale.functions";
import { specieNelCatalogo } from "@/lib/scubadex-catalogo";

export type SpecieMia = {
  id: string;
  nome: string;
  foto: string;
  note: string;
  giorno: string;
  luogo: string;
  /** Con «leggera»: vero se `foto` è la miniatura (la foto intera si chiede con fotoSpecieMia). */
  mini?: boolean;
  /** Con «leggera»: la specie ha una foto che qui non c'è, il telefono la chiede a parte. */
  daChiedere?: boolean;
};

/** Con «leggera», le foto ancora senza miniatura viaggiano intere solo fino a qui, per non passare il limite di una risposta. */
const TETTO_FOTO_INTERE = 2_500_000;

export type VistaScubadex = { id: string; giorno: string };

export type PaginaScubadex = {
  viste: VistaScubadex[];
  proprie: SpecieMia[];
  anno: number;
};

function idSpecie(value: unknown): string {
  const id = typeof value === "string" ? value.trim() : "";
  if (!id || id.length > 160) throw new Error("Specie non valida.");
  return id;
}

async function specieConsentita(userId: string, id: string): Promise<boolean> {
  if (specieNelCatalogo(id)) return true;
  if (!id.startsWith("mia:")) return false;
  const sql = await getSql();
  const rows = await sql<{ id: string }>`select id from scubadex_proprie where id = ${id} and user_id = ${userId} limit 1`;
  return Boolean(rows[0]);
}

async function segna(userId: string, id: string, giorno: string) {
  const sql = await getSql();
  const data = /^\d{4}-\d{2}-\d{2}$/.test(giorno) ? giorno : new Date().toISOString().slice(0, 10);
  await sql`
    insert into scubadex_viste (user_id, specie_id, vista_il)
    values (${userId}, ${id}, ${data})
    on conflict (user_id, specie_id) do update
    set vista_il = coalesce(scubadex_viste.vista_il, excluded.vista_il)
  `;
}

export const listVisteScubadex = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<string[]> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const rows = await sql<{ specie_id: string }>`
      select specie_id from scubadex_viste where user_id = ${context.userId}
    `;
    return rows.map((row) => row.specie_id);
  });

export const toggleVistaScubadex = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => ({ id: idSpecie(data?.id) }))
  .handler(async ({ context, data }): Promise<{ vista: boolean }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    if (!(await specieConsentita(context.userId, data.id))) throw new Error("Specie non in catalogo.");
    const tolte = await sql<{ specie_id: string }>`
      delete from scubadex_viste
      where user_id = ${context.userId} and specie_id = ${data.id}
      returning specie_id
    `;
    if (tolte.length) return { vista: false };
    await segna(context.userId, data.id, "");
    return { vista: true };
  });

export const paginaScubadex = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as { leggera?: unknown; senzaFoto?: unknown }) : {};
    // leggera: le miniature al posto delle foto intere; senzaFoto: solo i nomi (27/12/2026).
    // Un'app non ancora aggiornata non li chiede e riceve tutto come prima.
    return { leggera: raw.leggera === true, senzaFoto: raw.senzaFoto === true };
  })
  .handler(async ({ context, data }): Promise<PaginaScubadex> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const viste = await sql<{ specie_id: string; vista_il: string | null }>`
      select specie_id, vista_il::text as vista_il from scubadex_viste where user_id = ${context.userId}
    `;
    let proprie: SpecieMia[];
    if (data.leggera || data.senzaFoto) {
      const righe = await sql<{ id: string; nome: string; foto: string; ha_mini: boolean; ha_foto: boolean; note: string; giorno: string | null; luogo: string }>`
        select id, nome,
          case when ${data.senzaFoto} then '' when coalesce(foto_mini, '') <> '' then foto_mini else foto end as foto,
          coalesce(foto_mini, '') <> '' as ha_mini,
          foto <> '' as ha_foto,
          note, giorno::text as giorno, luogo
        from scubadex_proprie
        where user_id = ${context.userId}
        order by created_at desc
      `;
      let intere = 0;
      proprie = righe.map((row): SpecieMia => {
        const base = { id: row.id, nome: row.nome, note: row.note, giorno: row.giorno ?? "", luogo: row.luogo };
        if (data.senzaFoto || !row.ha_foto) return { ...base, foto: "" };
        if (row.ha_mini) return { ...base, foto: row.foto, mini: true };
        // Foto caricata prima delle miniature: arriva intera finché ci sta, poi il telefono la chiede a parte.
        // In tutti e due i casi il telefono prepara la miniatura e la lascia qui per la prossima volta.
        intere += row.foto.length;
        if (intere > TETTO_FOTO_INTERE) return { ...base, foto: "", daChiedere: true };
        return { ...base, foto: row.foto };
      });
    } else {
      const righe = await sql<{ id: string; nome: string; foto: string; note: string; giorno: string | null; luogo: string }>`
        select id, nome, foto, note, giorno::text as giorno, luogo
        from scubadex_proprie
        where user_id = ${context.userId}
        order by created_at desc
      `;
      proprie = righe.map((row) => ({
        id: row.id,
        nome: row.nome,
        foto: row.foto,
        note: row.note,
        giorno: row.giorno ?? "",
        luogo: row.luogo,
      }));
    }
    return {
      viste: viste.map((row) => ({ id: row.specie_id, giorno: row.vista_il ?? "" })),
      proprie,
      anno: Number(new Date().toISOString().slice(0, 4)),
    };
  });

/** La foto intera di una specie aggiunta dal subacqueo: si chiede aprendo la scheda. */
export const fotoSpecieMia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => ({ id: idSpecie(data?.id) }))
  .handler(async ({ context, data }): Promise<string> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const rows = await sql<{ foto: string }>`
      select foto from scubadex_proprie where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows[0]) throw new Error("Specie non trovata.");
    return rows[0].foto;
  });

/** Il telefono ha preparato la miniatura di una foto caricata prima che le miniature esistessero. */
export const salvaMiniSpecieMia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: typeof raw.id === "string" ? raw.id.trim().slice(0, 160) : "", mini: miniFotoValida(raw.mini) };
  })
  .handler(async ({ context, data }): Promise<{ ok: boolean }> => {
    if (!data.id || !data.mini) return { ok: false };
    const sql = await getSql();
    const rows = await sql<{ id: string }>`
      update scubadex_proprie set foto_mini = ${data.mini}
      where id = ${data.id} and user_id = ${context.userId} and foto <> '' and coalesce(foto_mini, '') = ''
      returning id
    `;
    return { ok: Boolean(rows[0]) };
  });

export const aggiungiSpecieMia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const nome = String(raw.nome ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    const note = String(raw.note ?? "").trim().slice(0, 400);
    const luogo = String(raw.luogo ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    const giorno = String(raw.giorno ?? "").slice(0, 10);
    const foto = String(raw.foto ?? "");
    if (nome.length < 2) throw new Error("Indica il nome della specie.");
    if (giorno && !/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("Controlla la data.");
    if (foto && (!foto.startsWith("data:image/") || foto.length > 1_600_000)) throw new Error("La foto non è adatta.");
    return { nome, note, luogo, giorno, foto, mini: foto ? miniFotoValida(raw.mini) : "" };
  })
  .handler(async ({ context, data }): Promise<{ id: string }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const id = `mia:${crypto.randomUUID()}`;
    await sql`
      insert into scubadex_proprie (id, user_id, nome, foto, foto_mini, note, giorno, luogo)
      values (${id}, ${context.userId}, ${data.nome}, ${data.foto}, ${data.mini}, ${data.note}, ${data.giorno || null}, ${data.luogo})
    `;
    await segna(context.userId, id, data.giorno);
    return { id };
  });

/**
 * Dal Riconosci: segna la specie come vista nello Scubadex e, se chiesto,
 * la aggiunge all'ultima immersione del logbook.
 */
export const tieniSpecieRiconosciuta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: idSpecie(raw.id), ultimaImmersione: raw.ultimaImmersione === true };
  })
  .handler(async ({ context, data }): Promise<{ immersione: { data: string; luogo: string } | null }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    if (!(await specieConsentita(context.userId, data.id))) throw new Error("Specie non in catalogo.");
    if (!data.ultimaImmersione) {
      await segna(context.userId, data.id, "");
      return { immersione: null };
    }
    const ultime = await sql<{ id: number; data: string; luogo: string }>`
      select id, dive_date::text as data, coalesce(nullif(trim(site), ''), '') as luogo
      from logbook_entries
      where user_id = ${context.userId}
      order by dive_date desc, id desc
      limit 1
    `;
    const ultima = ultime[0];
    if (!ultima) throw new Error("Nel logbook non c'è ancora nessuna immersione.");
    await sql`
      insert into logbook_specie (entry_id, user_id, specie_id)
      values (${ultima.id}, ${context.userId}, ${data.id})
      on conflict do nothing
    `;
    await segna(context.userId, data.id, ultima.data.slice(0, 10));
    return { immersione: { data: ultima.data.slice(0, 10), luogo: ultima.luogo } };
  });

export const leggiSpecieImmersione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { entryId?: unknown } | null)?.entryId);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { entryId: id };
  })
  .handler(async ({ context, data }): Promise<string[]> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const rows = await sql<{ specie_id: string }>`
      select specie_id from logbook_specie
      where entry_id = ${data.entryId} and user_id = ${context.userId}
      order by specie_id
    `;
    return rows.map((row) => row.specie_id);
  });

export const salvaSpecieImmersione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const entryId = Number(raw.entryId);
    const giorno = String(raw.giorno ?? "").slice(0, 10);
    const ids = Array.isArray(raw.ids) ? [...new Set(raw.ids.map((id) => String(id).trim()).filter(Boolean))].slice(0, 40) : [];
    if (!Number.isInteger(entryId) || entryId <= 0) throw new Error("Immersione non valida.");
    return { entryId, giorno, ids };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const owned = await sql<{ id: number }>`
      select id from logbook_entries where id = ${data.entryId} and user_id = ${context.userId}
    `;
    if (!owned[0]) throw new Error("Questa immersione non è nel tuo logbook.");
    const valide: string[] = [];
    for (const id of data.ids) {
      if (await specieConsentita(context.userId, id)) valide.push(id);
    }
    await sql`delete from logbook_specie where entry_id = ${data.entryId} and user_id = ${context.userId}`;
    for (const id of valide) {
      await sql`
        insert into logbook_specie (entry_id, user_id, specie_id)
        values (${data.entryId}, ${context.userId}, ${id})
        on conflict do nothing
      `;
      await segna(context.userId, id, data.giorno);
    }
    return { ok: true };
  });

/** Le specie viste nelle immersioni di un anno (per «Il tuo anno sott'acqua», gratis per tutti: sono dati del subacqueo stesso). */
export const specieDellAnno = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const anno = Number((input as { anno?: unknown } | null)?.anno);
    if (!Number.isInteger(anno) || anno < 2000 || anno > 2100) throw new Error("Anno non valido.");
    return { anno };
  })
  .handler(async ({ context, data }): Promise<{ id: string; nome: string }[]> => {
    const sql = await getSql();
    const rows = await sql<{ specie_id: string; nome: string | null }>`
      select distinct ls.specie_id, sp.nome
      from logbook_specie ls
      join logbook_entries e on e.id = ls.entry_id and e.user_id = ${context.userId}
      left join scubadex_proprie sp on sp.id = ls.specie_id and sp.user_id = ${context.userId}
      where ls.user_id = ${context.userId} and left(e.dive_date::text, 4) = ${String(data.anno)}
    `;
    return rows.map((row) => ({ id: row.specie_id, nome: row.nome ?? "" }));
  });
