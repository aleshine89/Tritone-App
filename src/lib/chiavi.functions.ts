import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";

/**
 * Chiavi dei documenti (gruppo 3, 18/12/2026).
 * - chiavi_copia: la copia di sicurezza delle chiavi del telefono, chiusa sul telefono col codice di recupero.
 *   Il server non vede mai il codice né le chiavi: solo testo cifrato (vedi copia-chiavi.ts).
 * - chiavi_pubbliche: la chiave pubblica personale, per ricevere la chiave del centro.
 * - chiavi_centro_staff: la chiave del centro chiusa per ogni persona dello staff dal telefono di chi già ce l'ha.
 */

export type StatoChiavi = {
  copia: { sale: string; giri: number; chiaveChiusa: string; impronta: string; confermata: boolean; codiceCambiato: string } | null;
  pubblica: string | null;
  centro: { clubId: number; pubblica: string; titolare: boolean } | null;
  bustaCentro: { busta: string; pubblicaCentro: string } | null;
  staffSenzaChiave: { userId: string; pubblica: string }[];
};

const MAX_PORTACHIAVI = 400_000;

function testo(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

type Squadra = { clubId: number; pubblica: string; titolare: boolean };

/** Il diving di cui la persona è titolare o staff adesso (profiles.club_id), con la sua chiave pubblica. */
async function squadraDi(sql: Sql, userId: string): Promise<Squadra | null> {
  const righe = await sql<{ id: number; chiave_pubblica: string | null; owner_user_id: string | null; co_owner_user_id: string | null; staff: number }>`
    select c.id, c.chiave_pubblica, c.owner_user_id, c.co_owner_user_id,
      (select count(*)::int from staff_membri m where m.club_id = c.id and m.user_id = ${userId} and coalesce(m.ruolo, 'guida') <> 'terra') as staff
    from profiles p join club c on c.id = p.club_id
    where p.user_id = ${userId}
    limit 1
  `;
  const riga = righe[0];
  if (!riga || !riga.chiave_pubblica) return null;
  const titolare = riga.owner_user_id === userId || riga.co_owner_user_id === userId;
  if (!titolare && Number(riga.staff) === 0) return null;
  return { clubId: Number(riga.id), pubblica: riga.chiave_pubblica, titolare };
}

export const statoChiavi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StatoChiavi> => {
    const sql = await getSql();
    const userId = context.userId;
    const copie = await sql<{ sale: string; giri: number; chiave_chiusa: string; impronta: string; codice_confermato_il: string | null; codice_cambiato_il: string }>`
      select sale, giri, chiave_chiusa, impronta, codice_confermato_il, codice_cambiato_il::text from chiavi_copia where user_id = ${userId}
    `;
    const pubbliche = await sql<{ pubblica: string }>`select pubblica from chiavi_pubbliche where user_id = ${userId}`;
    const pubblica = pubbliche[0]?.pubblica ?? null;
    const squadra = await squadraDi(sql, userId);
    let bustaCentro: StatoChiavi["bustaCentro"] = null;
    let staffSenzaChiave: StatoChiavi["staffSenzaChiave"] = [];
    if (squadra) {
      const mie = await sql<{ busta: string; pubblica_centro: string }>`
        select busta, pubblica_centro from chiavi_centro_staff
        where club_id = ${squadra.clubId} and user_id = ${userId} and pubblica_centro = ${squadra.pubblica}
          and pubblica_persona = ${pubblica ?? ""}
      `;
      if (mie[0]) bustaCentro = { busta: mie[0].busta, pubblicaCentro: mie[0].pubblica_centro };
      // chi della squadra ha una chiave personale ma non ha ancora la chiave del centro chiusa per lui
      const senza = await sql<{ user_id: string; pubblica: string }>`
        with squadra as (
          select owner_user_id as user_id from club where id = ${squadra.clubId} and owner_user_id is not null
          union select co_owner_user_id from club where id = ${squadra.clubId} and co_owner_user_id is not null
          union select user_id from staff_membri where club_id = ${squadra.clubId} and coalesce(ruolo, 'guida') <> 'terra'
        )
        select k.user_id, k.pubblica
        from squadra s join chiavi_pubbliche k on k.user_id = s.user_id
        where s.user_id <> ${userId}
          and not exists (
            select 1 from chiavi_centro_staff w
            where w.club_id = ${squadra.clubId} and w.user_id = k.user_id
              and w.pubblica_centro = ${squadra.pubblica} and w.pubblica_persona = k.pubblica
          )
        limit 50
      `;
      staffSenzaChiave = senza.map((riga) => ({ userId: riga.user_id, pubblica: riga.pubblica }));
    }
    const copia = copie[0];
    return {
      copia: copia
        ? {
            sale: copia.sale,
            giri: Number(copia.giri),
            chiaveChiusa: copia.chiave_chiusa,
            impronta: copia.impronta,
            confermata: Boolean(copia.codice_confermato_il),
            codiceCambiato: copia.codice_cambiato_il,
          }
        : null,
      pubblica,
      centro: squadra,
      bustaCentro,
      staffSenzaChiave,
    };
  });

export const leggiPortachiaviCopia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ portachiavi: string } | null> => {
    const sql = await getSql();
    const righe = await sql<{ portachiavi: string }>`select portachiavi from chiavi_copia where user_id = ${context.userId}`;
    return righe[0] ? { portachiavi: righe[0].portachiavi } : null;
  });

/**
 * Salva la copia. Tre casi:
 * - prima copia (sul server non c'è): servono sale, giri, chiave chiusa, impronta e portachiavi;
 * - aggiornamento del portachiavi: deve tornare l'impronta di quella che c'è, altrimenti il telefono ha una copia vecchia;
 * - codice nuovo: stessa impronta, sale e chiave chiusa nuovi (la chiave della copia non cambia).
 * «sostituisci» serve solo quando la persona ha perso il codice e sceglie di ricominciare.
 */
export const salvaCopiaChiavi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const portachiavi = testo(raw.portachiavi, MAX_PORTACHIAVI);
    const impronta = testo(raw.impronta, 100);
    const sale = testo(raw.sale, 100);
    const chiaveChiusa = testo(raw.chiaveChiusa, 400);
    const giri = Number(raw.giri ?? 0);
    if (!impronta) throw new Error("Copia non valida.");
    if (sale && (!chiaveChiusa || !Number.isInteger(giri) || giri < 100_000)) throw new Error("Copia non valida.");
    return { portachiavi, impronta, sale, chiaveChiusa, giri, sostituisci: raw.sostituisci === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const righe = await sql<{ impronta: string }>`select impronta from chiavi_copia where user_id = ${context.userId}`;
    const presente = righe[0];
    if (!presente || data.sostituisci) {
      if (!data.sale || !data.portachiavi) throw new Error("Copia non valida.");
      await sql`
        insert into chiavi_copia (user_id, sale, giri, chiave_chiusa, portachiavi, impronta)
        values (${context.userId}, ${data.sale}, ${data.giri}, ${data.chiaveChiusa}, ${data.portachiavi}, ${data.impronta})
        on conflict (user_id) do update set
          sale = excluded.sale, giri = excluded.giri, chiave_chiusa = excluded.chiave_chiusa,
          portachiavi = excluded.portachiavi, impronta = excluded.impronta,
          aggiornata_il = now(), codice_cambiato_il = now(), codice_confermato_il = null
      `;
      return { ok: true };
    }
    if (presente.impronta !== data.impronta) throw new Error("COPIA_VECCHIA");
    if (data.portachiavi) {
      await sql`update chiavi_copia set portachiavi = ${data.portachiavi}, aggiornata_il = now() where user_id = ${context.userId}`;
    }
    if (data.sale) {
      await sql`
        update chiavi_copia set sale = ${data.sale}, giri = ${data.giri}, chiave_chiusa = ${data.chiaveChiusa},
          codice_cambiato_il = now(), codice_confermato_il = null
        where user_id = ${context.userId}
      `;
    }
    return { ok: true };
  });

/** La persona ha riscritto giusto il codice: non glielo richiediamo più. */
export const confermaCodiceRecupero = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`update chiavi_copia set codice_confermato_il = now() where user_id = ${context.userId}`;
    return { ok: true };
  });

export const registraChiavePubblica = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const pubblica = testo((input as { pubblica?: unknown } | null)?.pubblica, 400);
    if (pubblica.length < 40) throw new Error("Chiave non valida.");
    return { pubblica };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`
      insert into chiavi_pubbliche (user_id, pubblica) values (${context.userId}, ${data.pubblica})
      on conflict (user_id) do update set pubblica = excluded.pubblica, aggiornata_il = now()
    `;
    return { ok: true };
  });

/** Il telefono che ha la chiave del centro la passa, chiusa, a chi della squadra non ce l'ha. */
export const passaChiaveCentro = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = (input as { buste?: unknown } | null)?.buste;
    if (!Array.isArray(raw) || raw.length > 50) throw new Error("Chiavi non valide.");
    const buste = raw.map((item) => {
      const riga = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      return { userId: testo(riga.userId, 120), pubblica: testo(riga.pubblica, 400), busta: testo(riga.busta, 2000) };
    });
    if (buste.some((item) => !item.userId || !item.pubblica || !item.busta)) throw new Error("Chiavi non valide.");
    return { buste };
  })
  .handler(async ({ context, data }): Promise<{ passate: number }> => {
    const sql = await getSql();
    const squadra = await squadraDi(sql, context.userId);
    if (!squadra) throw new Error("Non sei nello staff di questo diving.");
    let passate = 0;
    for (const item of data.buste) {
      // solo a chi è della squadra e solo per la sua chiave pubblica di adesso
      const ok = await sql<{ n: number }>`
        select count(*)::int as n from chiavi_pubbliche k
        where k.user_id = ${item.userId} and k.pubblica = ${item.pubblica}
          and (
            exists (select 1 from staff_membri m where m.club_id = ${squadra.clubId} and m.user_id = k.user_id and coalesce(m.ruolo, 'guida') <> 'terra')
            or exists (select 1 from club c where c.id = ${squadra.clubId} and (c.owner_user_id = k.user_id or c.co_owner_user_id = k.user_id))
          )
      `;
      if (Number(ok[0]?.n ?? 0) === 0) continue;
      // lo staff scrive solo dove manca o è vecchia; il titolare può sempre rifarla
      const scritte = await sql<{ user_id: string }>`
        insert into chiavi_centro_staff (club_id, user_id, pubblica_centro, pubblica_persona, busta, da_user_id)
        values (${squadra.clubId}, ${item.userId}, ${squadra.pubblica}, ${item.pubblica}, ${item.busta}, ${context.userId})
        on conflict (club_id, user_id) do update set
          pubblica_centro = excluded.pubblica_centro, pubblica_persona = excluded.pubblica_persona,
          busta = excluded.busta, da_user_id = excluded.da_user_id, creata_il = now()
        where ${squadra.titolare}
          or chiavi_centro_staff.pubblica_centro <> excluded.pubblica_centro
          or chiavi_centro_staff.pubblica_persona <> excluded.pubblica_persona
        returning user_id
      `;
      passate += scritte.length;
    }
    return { passate };
  });

/** La chiave del centro ricevuta non era quella giusta: la tolgo, così il prossimo telefono con la chiave la rifà. */
export const chiaveCentroSbagliata = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`
      delete from chiavi_centro_staff
      where user_id = ${context.userId} and club_id = (select club_id from profiles where user_id = ${context.userId})
    `;
    return { ok: true };
  });

/**
 * Cassaforte del telefono (18/12/2026). La chiave che apre le chiavi lasciate su questo telefono
 * da chi è uscito: sta solo sul server, una per persona e telefono. «crea» la fa nascere se manca.
 */
function telefonoValido(input: unknown): string {
  const id = testo((input as { telefonoId?: unknown } | null)?.telefonoId, 80);
  if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("Telefono non valido.");
  return id;
}

export const chiaveCassaforte = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ telefonoId: telefonoValido(input), crea: Boolean((input as { crea?: unknown } | null)?.crea) }))
  .handler(async ({ context, data }): Promise<{ chiave: string | null; userId: string }> => {
    const sql = await getSql();
    const userId = context.userId;
    // chiavi di telefoni non usati da più di un anno: via
    await sql`delete from chiavi_telefono where user_id = ${userId} and usato_il < now() - interval '365 days'`;
    const righe = await sql<{ chiave: string }>`
      update chiavi_telefono set usato_il = now() where user_id = ${userId} and telefono_id = ${data.telefonoId} returning chiave
    `;
    if (righe[0]) return { chiave: righe[0].chiave, userId };
    if (!data.crea) return { chiave: null, userId };
    const byte = crypto.getRandomValues(new Uint8Array(32));
    const chiave = btoa(String.fromCharCode(...byte));
    const nuove = await sql<{ chiave: string }>`
      insert into chiavi_telefono (user_id, telefono_id, chiave) values (${userId}, ${data.telefonoId}, ${chiave})
      on conflict (user_id, telefono_id) do update set usato_il = now()
      returning chiave
    `;
    return { chiave: nuove[0]?.chiave ?? chiave, userId };
  });

/** «Togli le mie chiavi da questo telefono»: la cassaforte di questo telefono non si apre più. */
export const togliCassaforte = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ telefonoId: telefonoValido(input) }))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`delete from chiavi_telefono where user_id = ${context.userId} and telefono_id = ${data.telefonoId}`;
    return { ok: true };
  });
