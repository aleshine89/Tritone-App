import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { requirePlatform } from "@/lib/fondale.functions";
import { pushUsers } from "@/lib/push.server";

/** Avviso al gestore: una foto nuova da guardare in «Foto per il catalogo». */
async function avvisaGestore(sql: Sql, specieId: string, autore: string) {
  const titolo = "Foto candidata per il catalogo";
  const corpo = `${autore} ha candidato una foto di ${specieId}.`;
  await sql`
    insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
    values (null, ${titolo}, ${corpo}, 'piattaforma', null, null, '/catalogo-foto')
  `;
  const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
  await pushUsers(sql, gestori.map((g) => g.user_id), titolo, corpo, "/catalogo-foto");
}

/**
 * Foto dei sub nel catalogo di Tritone (sua scelta del 15/12/2026).
 * - Il sub tocca «Candida per il catalogo» su una foto della sua immersione e sceglie la specie.
 * - Il telefono scarta prima le foto troppo piccole, scure o mosse.
 * - Il gestore le vede specie per specie e decide; al massimo 5 foto approvate per specie.
 * - Sotto la foto: «Foto di Nome C.». Il sub può ritirarla quando vuole.
 */

export const FOTO_PER_SPECIE = 5;

export type StatoFoto = "candidata" | "approvata" | "scartata" | "sostituita" | "ritirata";

async function specieValida(id: string): Promise<boolean> {
  const { specieNelCatalogo } = await import("@/lib/scubadex-catalogo");
  return specieNelCatalogo(id);
}

async function nomeAutore(sql: Sql, userId: string): Promise<string> {
  const righe = await sql<{ nome: string | null; cognome: string | null }>`select nome, cognome from profiles where user_id = ${userId}`;
  const nome = (righe[0]?.nome ?? "").trim();
  const cognome = (righe[0]?.cognome ?? "").trim();
  if (!nome && !cognome) return "un sub di Tritone";
  return [nome, cognome ? `${cognome.slice(0, 1).toUpperCase()}.` : ""].filter(Boolean).join(" ");
}

function testo(raw: unknown, max: number): string {
  return String(raw ?? "").trim().slice(0, max);
}

/** Il sub candida una foto del suo logbook per una specie del catalogo. */
export const candidaFoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const fotoId = Number(raw.fotoId);
    if (!Number.isInteger(fotoId) || fotoId <= 0) throw new Error("Foto non valida.");
    const specieId = testo(raw.specieId, 160);
    if (!specieId) throw new Error("Scegli la specie.");
    return { fotoId, specieId };
  })
  .handler(async ({ context, data }): Promise<{ stato: StatoFoto; nuova: boolean }> => {
    const sql = await getSql();
    if (!(await specieValida(data.specieId))) throw new Error("Questa specie non è nel catalogo.");
    const foto = await sql<{ file_data: string; file_type: string }>`
      select file_data, file_type from logbook_photos where id = ${data.fotoId} and user_id = ${context.userId}
    `;
    if (!foto[0]) throw new Error("Questa foto non è nel tuo logbook.");
    if (!foto[0].file_type.startsWith("image/")) throw new Error("Si possono candidare solo foto.");
    const gia = await sql<{ stato: StatoFoto }>`
      select stato from catalogo_foto where logbook_photo_id = ${data.fotoId} and specie_id = ${data.specieId}
    `;
    if (gia[0]) return { stato: gia[0].stato, nuova: false };
    const autore = await nomeAutore(sql, context.userId);
    await sql`
      insert into catalogo_foto (specie_id, user_id, autore, logbook_photo_id, file_data)
      values (${data.specieId}, ${context.userId}, ${autore}, ${data.fotoId}, ${foto[0].file_data})
      on conflict do nothing
    `;
    await avvisaGestore(sql, data.specieId, autore).catch(() => undefined);
    return { stato: "candidata", nuova: true };
  });

export type MiaFotoCatalogo = { id: number; specieId: string; stato: StatoFoto; data: string; logbookFotoId: number | null };

/** Le foto che il sub ha candidato, con lo stato. */
export const mieFotoCatalogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MiaFotoCatalogo[]> => {
    const sql = await getSql();
    const righe = await sql<{ id: number; specie_id: string; stato: StatoFoto; created_at: string; logbook_photo_id: number | null }>`
      select id, specie_id, stato, created_at::text as created_at, logbook_photo_id
      from catalogo_foto where user_id = ${context.userId} and stato <> 'ritirata'
      order by id desc limit 200
    `;
    return righe.map((r) => ({ id: Number(r.id), specieId: r.specie_id, stato: r.stato, data: r.created_at.slice(0, 10), logbookFotoId: r.logbook_photo_id == null ? null : Number(r.logbook_photo_id) }));
  });

/** Il sub ritira una sua foto: sparisce dal catalogo e dalle candidate. */
export const ritiraFotoCatalogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Foto non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`
      update catalogo_foto set stato = 'ritirata', principale = false, file_data = '', miniatura = '', deciso_at = now()
      where id = ${data.id} and user_id = ${context.userId}
    `;
    return { ok: true };
  });

/** Una foto intera: quelle approvate le vede chiunque, le altre solo chi l'ha caricata e il gestore. */
export const fotoTritone = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Foto non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ url: string; autore: string }> => {
    const sql = await getSql();
    const righe = await sql<{ file_data: string; autore: string; stato: StatoFoto; user_id: string }>`
      select file_data, autore, stato, user_id from catalogo_foto where id = ${data.id}
    `;
    const r = righe[0];
    if (!r || r.stato === "ritirata") return { url: "", autore: "" };
    if (r.stato !== "approvata" && r.user_id !== context.userId) await requirePlatform(sql, context.userId);
    return { url: r.file_data, autore: r.autore };
  });

/** La foto di Tritone da mostrare per una specie (la principale, altrimenti l'ultima approvata). */
export async function fotoTritoneDiSpecie(sql: Sql, specieId: string): Promise<{ id: number; mini: string; autore: string } | null> {
  const righe = await sql<{ id: number; miniatura: string; autore: string }>`
    select id, miniatura, autore from catalogo_foto
    where specie_id = ${specieId} and stato = 'approvata'
    order by principale desc, deciso_at desc nulls last, id desc
    limit 1
  `;
  const r = righe[0];
  return r ? { id: Number(r.id), mini: r.miniatura, autore: r.autore } : null;
}

/** Quante foto del sub sono nel catalogo (anche se poi sostituite: il riconoscimento resta). */
export const contoFotoCatalogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ entrate: number; attesa: number }> => {
    const sql = await getSql();
    const righe = await sql<{ entrate: number; attesa: number }>`
      select count(*) filter (where stato in ('approvata', 'sostituita'))::int as entrate,
             count(*) filter (where stato = 'candidata')::int as attesa
      from catalogo_foto where user_id = ${context.userId}
    `;
    return { entrate: Number(righe[0]?.entrate ?? 0), attesa: Number(righe[0]?.attesa ?? 0) };
  });

/* ---------- Gestore ---------- */

export type SpecieDaDecidere = {
  specieId: string;
  approvate: { id: number; mini: string; autore: string; principale: boolean }[];
  candidate: { id: number; autore: string; data: string }[];
};

export const fotoDaDecidere = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SpecieDaDecidere[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<{ id: number; specie_id: string; autore: string; stato: StatoFoto; miniatura: string; principale: boolean; created_at: string }>`
      select id, specie_id, autore, stato, miniatura, principale, created_at::text as created_at
      from catalogo_foto
      where stato in ('candidata', 'approvata')
        and specie_id in (select specie_id from catalogo_foto where stato = 'candidata')
      order by specie_id, id
    `;
    const perSpecie = new Map<string, SpecieDaDecidere>();
    for (const r of righe) {
      const s = perSpecie.get(r.specie_id) ?? { specieId: r.specie_id, approvate: [], candidate: [] };
      if (r.stato === "approvata") s.approvate.push({ id: Number(r.id), mini: r.miniatura, autore: r.autore, principale: Boolean(r.principale) });
      else s.candidate.push({ id: Number(r.id), autore: r.autore, data: r.created_at.slice(0, 10) });
      perSpecie.set(r.specie_id, s);
    }
    // Prima le specie senza foto, poi quelle con poche; le specie già piene in fondo.
    return [...perSpecie.values()].sort((a, b) => a.approvate.length - b.approvate.length || a.specieId.localeCompare(b.specieId));
  });

export const decidiFoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Foto non valida.");
    const azione = raw.azione;
    if (azione !== "approva" && azione !== "scarta" && azione !== "principale" && azione !== "togli") throw new Error("Azione non valida.");
    const sostituisce = Number(raw.sostituisce);
    const mini = testo(raw.mini, 120_000);
    return {
      id,
      azione: azione as "approva" | "scarta" | "principale" | "togli",
      sostituisce: Number.isInteger(sostituisce) && sostituisce > 0 ? sostituisce : null,
      mini: mini.startsWith("data:image/jpeg;base64,") ? mini : "",
    };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<{ specie_id: string; stato: StatoFoto }>`select specie_id, stato from catalogo_foto where id = ${data.id}`;
    const foto = righe[0];
    if (!foto) throw new Error("Foto non trovata.");
    if (data.azione === "scarta") {
      await sql`update catalogo_foto set stato = 'scartata', file_data = '', deciso_at = now() where id = ${data.id} and stato = 'candidata'`;
      return { ok: true };
    }
    if (data.azione === "togli") {
      await sql`update catalogo_foto set stato = 'sostituita', principale = false, file_data = '', miniatura = '', deciso_at = now() where id = ${data.id} and stato = 'approvata'`;
      await assicuraPrincipale(sql, foto.specie_id);
      return { ok: true };
    }
    if (data.azione === "principale") {
      if (foto.stato !== "approvata") throw new Error("Prima mettila nel catalogo.");
      await sql`update catalogo_foto set principale = (id = ${data.id}) where specie_id = ${foto.specie_id} and stato = 'approvata'`;
      return { ok: true };
    }
    // approva
    if (foto.stato !== "candidata") throw new Error("Questa foto è già stata decisa.");
    if (!data.mini) throw new Error("Miniatura mancante: riprova.");
    const piene = await sql<{ n: number }>`select count(*)::int as n from catalogo_foto where specie_id = ${foto.specie_id} and stato = 'approvata'`;
    if (Number(piene[0]?.n ?? 0) >= FOTO_PER_SPECIE) {
      if (!data.sostituisce) throw new Error(`Questa specie ha già ${FOTO_PER_SPECIE} foto: scegli quale sostituire.`);
      await sql`
        update catalogo_foto set stato = 'sostituita', principale = false, file_data = '', miniatura = '', deciso_at = now()
        where id = ${data.sostituisce} and specie_id = ${foto.specie_id} and stato = 'approvata'
      `;
    }
    await sql`update catalogo_foto set stato = 'approvata', miniatura = ${data.mini}, deciso_at = now() where id = ${data.id}`;
    await assicuraPrincipale(sql, foto.specie_id);
    return { ok: true };
  });

async function assicuraPrincipale(sql: Sql, specieId: string) {
  await sql`
    update catalogo_foto set principale = true
    where id = (
      select id from catalogo_foto where specie_id = ${specieId} and stato = 'approvata'
      order by deciso_at asc nulls last, id asc limit 1
    )
    and not exists (select 1 from catalogo_foto where specie_id = ${specieId} and stato = 'approvata' and principale)
  `;
}
