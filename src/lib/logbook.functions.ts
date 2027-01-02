import { createServerFn } from "@tanstack/react-start";
import { miniFotoValida } from "@/lib/foto-mini";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { pushUsers } from "@/lib/push.server";
import { chiaveQuando, scriviUddf, type PuntoProfilo, type UddfRiga } from "@/lib/uddf";
import { campiCambiati, datiFirmati } from "@/lib/firme-logbook";
import { datiDaRiga, leggiRigaFirmata, registraFirma, togliFirmaPerCorrezione } from "@/lib/firme-logbook.server";
import { mettiNelCestino } from "@/lib/cestino.server";
import { asBool, asText, loadProfile, readStoredFile, requirePro, requireSpeciePro, todayRome } from "@/lib/fondale.functions";

// Logbook: le funzioni del server di questa zona dell'app.
// Stavano in fondale.functions.ts: spostate qui il 2/1/2027 (pacchetto F) senza cambiarne una riga.
// Gli identificativi con cui i telefoni le chiamano restano quelli di prima (scripts/id-funzioni.mjs).

export type LogEntry = {
  id: number;
  data: string;
  localita: string;
  punto: string;
  profondita: string;
  minuti: string;
  buddy: string;
  miscela: string;
  ossigeno: string;
  temperatura: string;
  visibilita: string;
  note: string;
  lat: string;
  lng: string;
  ora: string;
  foto: number;
  voce: number;
  condivisaDa: string;
  decompressione: "" | "si" | "no";
  profilo: PuntoProfilo[];
  profiloFoto: string;
  oraFine: string;
  centro: string;
  guidaNome: string;
  guidaFirma: string;
  profonditaPrevista: string;
  autorespiratore: string;
  brevetto: string;
  media: string;
  acqua: "" | "dolce" | "salata";
  muta: string;
  sottomuta: string;
  pesi: string;
  viaggioGruppoId: number | null;
  convalidaGuida: string;
  /** Com'è firmata (vedi firme-logbook.ts): «verificata» dal suo account, «sul_posto» sul telefono del sub, "" non firmata. */
  firmaTipo: "" | "verificata" | "sul_posto";
  /** Quando ha firmato la guida (ISO), se la firma è nel registro. */
  firmaIl: string;
  /** Se la firma è stata tolta per una correzione: quando (ISO) l'ultima volta. */
  correttaIl: string;
  /** Il punto d'immersione della mappa (passo 4), se collegato. */
  puntoId: number | null;
  puntoNome: string;
  /** Numero progressivo nel logbook (1 = la prima), contato dal server su tutte le immersioni. */
  numero?: number;
  /** Elenco leggero: la guida ha firmato; l'immagine della firma arriva con pezziPesantiImmersione. */
  firmata?: boolean;
  /** Elenco leggero: il profilo ha una foto; l'immagine intera arriva con pezziPesantiImmersione. */
  profiloConFoto?: boolean;
  /** La miniatura della foto del profilo, per l'elenco (vuota finché un telefono non la prepara). */
  profiloMini?: string;
  /** true = in questa riga la firma e la foto del profilo non ci sono: vanno lette a parte prima di mostrarle. */
  leggera?: boolean;
};

const MIXES = ["Aria", "Nitrox", "Trimix"] as const;

function readLog(input: unknown): Omit<LogEntry, "id" | "foto" | "voce" | "condivisaDa" | "viaggioGruppoId" | "convalidaGuida" | "firmaTipo" | "firmaIl" | "correttaIl"> & { id: number | null } {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const id = Number(raw.id);
  const data = asText(raw.data).slice(0, 10);
  const localita = asText(raw.localita).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Indica la data dell'immersione.");
  if (!localita) throw new Error("Indica la località.");
  // l'errore dice quale numero non va (25/12/2026)
  const ERRORI_NUMERO: Record<string, string> = {
    profondita: "Controlla la profondità massima: al massimo 400 m.",
    minuti: "Controlla i minuti: al massimo 600.",
    ossigeno: "Controlla la percentuale di ossigeno: al massimo 100.",
    temperatura: "Controlla la temperatura dell'acqua: al massimo 45 °C.",
    visibilita: "Controlla la visibilità: al massimo 80 m.",
    profonditaPrevista: "Controlla la profondità prevista: al massimo 400 m.",
    media: "Controlla la profondità media: al massimo 400 m.",
    pesi: "Controlla i pesi: al massimo 40 kg.",
  };
  const num = (key: string, max: number) => {
    const value = asText(raw[key]).trim().replace(",", ".");
    if (!value) return "";
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(value) || Number(value) > max) {
      throw new Error(ERRORI_NUMERO[key] ?? "Controlla profondità, tempo e gli altri numeri.");
    }
    return value;
  };
  const miscela = asText(raw.miscela);
  const lat = coord(raw.lat, -90, 90);
  const lng = coord(raw.lng, -180, 180);
  if ((lat && !lng) || (!lat && lng)) throw new Error("Servono sia latitudine sia longitudine.");
  const decompressione = asText(raw.decompressione);
  if (decompressione !== "" && decompressione !== "si" && decompressione !== "no") throw new Error("Scegli se c'è stata decompressione.");
  const ora = oraLog(raw.ora);
  const oraFine = oraLog(raw.oraFine);
  const firma = asText(raw.guidaFirma);
  const respiratori = ["Circuito aperto", "Rebreather", "Aria di superficie"];
  const autorespiratore = asText(raw.autorespiratore);
  const acqua = asText(raw.acqua);
  if (acqua !== "" && acqua !== "dolce" && acqua !== "salata") throw new Error("Scegli acqua dolce o salata.");
  return {
    id: Number.isInteger(id) && id > 0 ? id : null,
    data,
    localita: localita.slice(0, 120),
    punto: asText(raw.punto).trim().slice(0, 120),
    profondita: num("profondita", 400),
    minuti: num("minuti", 600),
    buddy: asText(raw.buddy).trim().slice(0, 80),
    miscela: MIXES.includes(miscela as (typeof MIXES)[number]) ? miscela : "Aria",
    ossigeno: num("ossigeno", 100),
    temperatura: num("temperatura", 45),
    visibilita: num("visibilita", 80),
    note: asText(raw.note).trim().slice(0, 2000),
    lat,
    lng,
    decompressione,
    ora,
    oraFine,
    centro: asText(raw.centro).trim().slice(0, 120),
    guidaNome: asText(raw.guidaNome).trim().slice(0, 120),
    guidaFirma: firma.startsWith("data:image/png;base64,") && firma.length < 300_000 ? firma : "",
    profonditaPrevista: num("profonditaPrevista", 400),
    autorespiratore: respiratori.includes(autorespiratore) ? autorespiratore : "",
    brevetto: asText(raw.brevetto).trim().slice(0, 120),
    media: num("media", 400),
    acqua,
    muta: asText(raw.muta).trim().slice(0, 80),
    sottomuta: asText(raw.sottomuta).trim().slice(0, 80),
    pesi: num("pesi", 40),
    profilo: profiloDi(raw.profilo),
    profiloFoto: fotoProfilo(raw.profiloFoto),
    profiloMini: miniProfilo(raw.profiloMini),
    puntoId: Number.isInteger(Number(raw.puntoId)) && Number(raw.puntoId) > 0 ? Number(raw.puntoId) : null,
    puntoNome: "",
  };
}

function oraLog(value: unknown): string {
  const text = asText(value).trim().slice(0, 5);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? text : "";
}

function coord(value: unknown, min: number, max: number): string {
  const text = asText(value).trim().replace(",", ".");
  if (!text) return "";
  if (!/^-?\d{1,3}(\.\d{1,6})?$/.test(text)) throw new Error("Coordinate non valide.");
  const number = Number(text);
  if (number < min || number > max) throw new Error("Coordinate non valide.");
  return text;
}

function toLog(row: {
  id: number;
  dive_date: string;
  site: string;
  point: string;
  depth_m: string;
  minutes: string;
  buddy: string;
  mix: string;
  oxygen: string;
  temp_c: string;
  visibility_m: string;
  notes: string;
  lat: string;
  lng: string;
  dive_time: string;
  foto: number;
  voce: number;
  condivisa_da: string;
  dive_profile: string;
  decompressione: string;
  ora_fine: string;
  centro: string;
  guida_nome: string;
  guida_firma: string;
  profondita_prevista: string;
  autorespiratore: string;
  brevetto: string;
  avg_m: string;
  acqua: string;
  muta: string;
  sottomuta: string;
  pesi: string;
  viaggio_gruppo_id: number | null;
  convalida_guida: string | null;
  punto_id?: number | null;
  punto_nome?: string | null;
  firma_tipo?: string | null;
  firma_il?: string | null;
  corretta_il?: string | null;
}): LogEntry {
  const pacchetto = pacchettoProfilo(row.dive_profile);
  const profilo = profiloDi(pacchetto.punti);
  return {
    id: Number(row.id),
    data: row.dive_date.slice(0, 10),
    localita: row.site,
    punto: row.point,
    profondita: row.depth_m,
    minuti: row.minutes,
    buddy: row.buddy,
    miscela: row.mix,
    ossigeno: row.oxygen,
    temperatura: row.temp_c,
    visibilita: row.visibility_m,
    note: row.notes,
    lat: row.lat ?? "",
    lng: row.lng ?? "",
    ora: (row.dive_time ?? "").slice(0, 5),
    foto: Number(row.foto ?? 0),
    voce: Number(row.voce ?? 0),
    condivisaDa: row.condivisa_da ?? "",
    decompressione: row.decompressione === "si" || row.decompressione === "no" ? row.decompressione : "",
    profilo,
    profiloFoto: pacchetto.foto,
    oraFine: (row.ora_fine ?? "").slice(0, 5),
    centro: row.centro ?? "",
    guidaNome: row.guida_nome ?? "",
    guidaFirma: row.guida_firma ?? "",
    profonditaPrevista: row.profondita_prevista ?? "",
    autorespiratore: row.autorespiratore ?? "",
    brevetto: row.brevetto ?? "",
    media: row.avg_m ?? "",
    acqua: row.acqua === "dolce" || row.acqua === "salata" ? row.acqua : "",
    muta: row.muta ?? "",
    sottomuta: row.sottomuta ?? "",
    pesi: row.pesi ?? "",
    viaggioGruppoId: row.viaggio_gruppo_id == null ? null : Number(row.viaggio_gruppo_id),
    convalidaGuida: row.convalida_guida ?? "",
    puntoId: row.punto_id == null ? null : Number(row.punto_id),
    puntoNome: row.punto_nome ?? "",
    firmaTipo: !row.guida_firma ? "" : row.firma_tipo === "verificata" ? "verificata" : "sul_posto",
    firmaIl: row.firma_il ?? "",
    correttaIl: row.corretta_il ?? "",
  };
}

export const ultimaDataLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ data: string }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{ dive_date: string }>`
      select dive_date::text as dive_date
      from logbook_entries
      where user_id = ${context.userId}
      order by dive_date desc, id desc
      limit 1
    `;
    const giorno = (rows[0]?.dive_date ?? "").slice(0, 10);
    return { data: /^\d{4}-\d{2}-\d{2}$/.test(giorno) ? giorno : "" };
  });

/** Quante immersioni chiede il logbook per volta: oltre, le più vecchie arrivano a pezzi. */
export const PAGINA_LOGBOOK = 500;

/**
 * I numeri del logbook contati dal server su tutte le immersioni (anche oltre le 500 dell'elenco).
 * La home chiede solo questi: niente più logbook intero per quattro numeri.
 */
export const riepilogoLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const anno = Number((input as { anno?: unknown } | null)?.anno);
    return { anno: Number.isInteger(anno) && anno >= 1950 && anno <= 2200 ? anno : new Date().getFullYear() };
  })
  .handler(async ({ context, data }): Promise<{ immersioni: number; minuti: number; media: number; massima: number; annoImmersioni: number; anno: number }> => {
    const sql = await getSql();
    const rows = await sql<{ immersioni: number; minuti: string | null; media: string | null; massima: string | null; anno_immersioni: number }>`
      with r as (
        select dive_date,
          case when replace(trim(minutes), ',', '.') ~ '^[0-9]+([.][0-9]+)?$' then replace(trim(minutes), ',', '.')::numeric end as minuti,
          case when replace(trim(depth_m), ',', '.') ~ '^[0-9]+([.][0-9]+)?$' then replace(trim(depth_m), ',', '.')::numeric end as metri
        from logbook_entries
        where user_id = ${context.userId}
      )
      select count(*)::int as immersioni,
        coalesce(sum(minuti), 0)::text as minuti,
        avg(metri) filter (where metri > 0)::text as media,
        max(metri)::text as massima,
        (count(*) filter (where extract(year from dive_date) = ${data.anno}))::int as anno_immersioni
      from r
    `;
    const riga = rows[0];
    return {
      immersioni: Number(riga?.immersioni ?? 0),
      minuti: Math.round(Number(riga?.minuti ?? 0)),
      media: Math.round(Number(riga?.media ?? 0)),
      massima: Number(riga?.massima ?? 0) || 0,
      annoImmersioni: Number(riga?.anno_immersioni ?? 0),
      anno: data.anno,
    };
  });

export const listLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const da = Number((input as { da?: unknown } | null)?.da ?? 0);
    // leggero: senza firma e senza foto del profilo (27/12/2026). Un'app non ancora aggiornata non lo chiede e riceve tutto come prima.
    return { da: Number.isInteger(da) && da > 0 ? da : 0, leggero: (input as { leggero?: unknown } | null)?.leggero === true };
  })
  .handler(async ({ context, data }): Promise<LogEntry[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{
      id: number;
      dive_date: string;
      site: string;
      point: string;
      depth_m: string;
      minutes: string;
      buddy: string;
      mix: string;
      oxygen: string;
      temp_c: string;
      visibility_m: string;
      notes: string;
      lat: string;
      lng: string;
      dive_time: string;
      foto: number;
      voce: number;
      condivisa_da: string;
      dive_profile: string;
      decompressione: string;
      ora_fine: string;
      centro: string;
      guida_nome: string;
      guida_firma: string;
      profondita_prevista: string;
      autorespiratore: string;
      brevetto: string;
      avg_m: string;
      acqua: string;
      muta: string;
      sottomuta: string;
      pesi: string;
      viaggio_gruppo_id: number | null;
      convalida_guida: string | null;
      punto_id: number | null;
      punto_nome: string | null;
      firma_tipo: string;
      firma_il: string | null;
      corretta_il: string | null;
      numero: number;
      firmata: boolean;
      profilo_con_foto: boolean;
      profilo_mini: string;
    }>`
      with numeri as (
        select id, row_number() over (order by dive_date asc, dive_time asc, id asc)::int as numero
        from logbook_entries
        where user_id = ${context.userId}
      )
      select (select n.numero from numeri n where n.id = logbook_entries.id) as numero, id, dive_date::text as dive_date, site, point, depth_m, minutes, buddy, mix, oxygen, temp_c, visibility_m, notes, lat, lng, dive_time, condivisa_da, decompressione,
        case when ${data.leggero} then coalesce(profilo_punti, '[]'::jsonb)::text else dive_profile end as dive_profile,
        ora_fine, centro, guida_nome, profondita_prevista, autorespiratore, brevetto, avg_m, acqua, muta, sottomuta, pesi, viaggio_gruppo_id, punto_id,
        case when ${data.leggero} then '' else guida_firma end as guida_firma,
        (guida_firma <> '') as firmata,
        coalesce(profilo_con_foto, false) as profilo_con_foto,
        coalesce(profilo_mini, '') as profilo_mini,
        firma_tipo,
        (select to_char(f.firmato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') from logbook_firme f where f.id = logbook_entries.firma_id) as firma_il,
        (select to_char(max(f.superata_il) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') from logbook_firme f where f.entry_id = logbook_entries.id and f.motivo like 'correzione%') as corretta_il,
        (select pi.nome from punti_immersione pi where pi.id = logbook_entries.punto_id) as punto_nome,
        (
          select trim(coalesce(p.cognome, '') || ' ' || coalesce(p.nome, ''))
          from logbook_convalide v
          join profiles p on p.user_id = v.to_user_id
          where v.entry_id = logbook_entries.id and v.stato = 'inviata'
          order by v.id desc
          limit 1
        ) as convalida_guida,
        (select count(*)::int from logbook_photos p where p.entry_id = logbook_entries.id) as foto,
        (select count(*)::int from logbook_voice v where v.entry_id = logbook_entries.id) as voce
      from logbook_entries
      where user_id = ${context.userId}
      order by dive_date desc, id desc
      limit ${PAGINA_LOGBOOK} offset ${data.da}
    `;
    return rows.map((row) => {
      const riga = { ...toLog(row), numero: Number(row.numero) || undefined, profiloMini: row.profilo_mini ?? "" };
      if (!data.leggero) return riga;
      const firmata = Boolean(row.firmata);
      const conFoto = Boolean(row.profilo_con_foto);
      return {
        ...riga,
        firmaTipo: !firmata ? ("" as const) : row.firma_tipo === "verificata" ? ("verificata" as const) : ("sul_posto" as const),
        firmata,
        profiloConFoto: conFoto,
        leggera: firmata || conFoto,
      };
    });
  });

/** La firma della guida e la foto del profilo di una sola immersione: l'elenco leggero non le porta. */
export const pezziPesantiImmersione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ guidaFirma: string; profiloFoto: string }> => {
    const sql = await getSql();
    const rows = await sql<{ dive_profile: string; guida_firma: string }>`
      select dive_profile, guida_firma from logbook_entries where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows[0]) throw new Error("Questa immersione non è nel tuo logbook.");
    return { guidaFirma: rows[0].guida_firma ?? "", profiloFoto: pacchettoProfilo(rows[0].dive_profile ?? "").foto };
  });

/** Il telefono ha preparato la miniatura della foto del profilo: la tiene il database, così l'elenco resta leggero. */
export const salvaMiniProfilo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: Number(raw.id), mini: miniProfilo(raw.mini) };
  })
  .handler(async ({ context, data }): Promise<{ ok: boolean }> => {
    if (!Number.isInteger(data.id) || data.id <= 0 || !data.mini) return { ok: false };
    const sql = await getSql();
    const rows = await sql<{ id: number }>`
      update logbook_entries set profilo_mini = ${data.mini}
      where id = ${data.id} and user_id = ${context.userId} and profilo_con_foto
      returning id
    `;
    return { ok: Boolean(rows[0]) };
  });

/** Il codice che il telefono dà a un'immersione nuova (vedi migrations/0089). */
function codiceClient(input: unknown): string | null {
  const raw = asText((input as { codice?: unknown } | null)?.codice).trim();
  return /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : null;
}

export const saveLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ ...readLog(input), codice: codiceClient(input) }))
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (data.decompressione !== "si" && data.decompressione !== "no") throw new Error("Scegli se c'è stata decompressione.");
    // Il punto della mappa: solo se esiste davvero, altrimenti l'immersione resta senza punto.
    const puntoId = data.puntoId
      ? Number((await sql<{ id: number }>`select id from punti_immersione where id = ${data.puntoId}`)[0]?.id ?? 0) || null
      : null;
    if (data.id) {
      const owned = await sql<{ id: number }>`
        select id from logbook_entries where id = ${data.id} and user_id = ${context.userId}
      `;
      if (!owned[0]) throw new Error("Questa immersione non è nel tuo logbook.");
      // Dopo la firma della guida i dati del libretto non si cambiano: si passa da «Correggi», che lascia traccia.
      const prima = await leggiRigaFirmata(sql, data.id);
      const giaFirmata = Boolean(prima?.guida_firma);
      if (giaFirmata && prima) {
        if (data.guidaFirma && data.guidaFirma !== prima.guida_firma) throw new Error("Questa immersione è già firmata.");
        if (campiCambiati(datiDaRiga(prima), datiFirmati(data)).length) {
          throw new Error("Immersione firmata dalla guida: per cambiare data, località, orari, profondità, miscela, brevetto o diving tocca «Correggi».");
        }
      }
      // Una foto del profilo già salvata non si perde se dal telefono arriva vuota: l'elenco leggero non la porta,
      // e nell'app non c'è un comando per toglierla (si può solo sostituire con un'altra).
      const fotoProfiloDaTenere = data.profiloFoto
        ? data.profiloFoto
        : pacchettoProfilo((await sql<{ dive_profile: string }>`select dive_profile from logbook_entries where id = ${data.id}`)[0]?.dive_profile ?? "").foto;
      await sql`
        update logbook_entries
        set dive_date = ${data.data},
            site = ${data.localita},
            point = ${data.punto},
            depth_m = ${data.profondita},
            minutes = ${data.minuti},
            buddy = ${data.buddy},
            mix = ${data.miscela},
            oxygen = ${data.ossigeno},
            temp_c = ${data.temperatura},
            visibility_m = ${data.visibilita},
            notes = ${data.note},
            lat = ${data.lat},
            lng = ${data.lng},
            decompressione = ${data.decompressione},
            dive_time = ${data.ora},
            ora_fine = ${data.oraFine},
            dive_profile = ${JSON.stringify(salvaProfilo(data.profilo, fotoProfiloDaTenere))},
            profilo_mini = case when ${data.profiloMini} <> '' then ${data.profiloMini} else profilo_mini end,
            centro = ${data.centro},
            guida_nome = ${data.guidaNome},
            profondita_prevista = ${data.profonditaPrevista},
            autorespiratore = ${data.autorespiratore},
            brevetto = ${data.brevetto},
            avg_m = ${data.media},
            acqua = ${data.acqua},
            muta = ${data.muta},
            sottomuta = ${data.sottomuta},
            pesi = ${data.pesi},
            punto_id = ${puntoId},
            guida_firma = case when ${data.guidaFirma} = '' then guida_firma else ${data.guidaFirma} end,
            updated_at = now()
        where id = ${data.id} and user_id = ${context.userId}
      `;
      if (data.guidaFirma && !giaFirmata) {
        await sql`update logbook_convalide set stato = 'sostituita' where entry_id = ${data.id} and stato = 'inviata'`;
        // Firma col dito sul telefono del sub: nessun account della guida, quindi «Firma sul posto».
        await registraFirma(sql, { entryId: data.id, tipo: "sul_posto", guidaUserId: null });
      }
      return { id: data.id };
    }
    const inserted = await sql<{ id: number }>`
      insert into logbook_entries (
        user_id, dive_date, site, point, depth_m, minutes, buddy, mix, oxygen, temp_c, visibility_m, notes, lat, lng, decompressione,
        dive_time, ora_fine, dive_profile, profilo_mini, centro, guida_nome, guida_firma, profondita_prevista, autorespiratore, brevetto, avg_m, acqua, muta, sottomuta, pesi, punto_id, codice_client
      ) values (
        ${context.userId}, ${data.data}, ${data.localita}, ${data.punto}, ${data.profondita},
        ${data.minuti}, ${data.buddy}, ${data.miscela}, ${data.ossigeno}, ${data.temperatura},
        ${data.visibilita}, ${data.note}, ${data.lat}, ${data.lng}, ${data.decompressione},
        ${data.ora}, ${data.oraFine}, ${JSON.stringify(salvaProfilo(data.profilo, data.profiloFoto))}, ${data.profiloMini}, ${data.centro}, ${data.guidaNome}, ${data.guidaFirma}, ${data.profonditaPrevista}, ${data.autorespiratore}, ${data.brevetto},
        ${data.media}, ${data.acqua}, ${data.muta}, ${data.sottomuta}, ${data.pesi}, ${puntoId}, ${data.codice}
      )
      on conflict (user_id, codice_client) where codice_client is not null do update set updated_at = logbook_entries.updated_at
      returning id
    `;
    const nuovoId = Number(inserted[0]?.id);
    if (data.guidaFirma && nuovoId) await registraFirma(sql, { entryId: nuovoId, tipo: "sul_posto", guidaUserId: null });
    return { id: nuovoId };
  });

export type CompagnoLogbook = { userId: string; nome: string; cognome: string; foto: string };

export type ImmersioneCopia = {
  data: string;
  localita: string;
  punto: string;
  profondita: string;
  minuti: string;
  buddy: string;
  miscela: string;
  ossigeno: string;
  temperatura: string;
  visibilita: string;
  note: string;
  lat: string;
  lng: string;
  ora: string;
  decompressione: "" | "si" | "no";
};

function leggiCopia(input: unknown): ImmersioneCopia {
  const base = readLog(input);
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const oraRaw = asText(raw.ora).trim();
  return {
    data: base.data,
    localita: base.localita,
    punto: base.punto,
    profondita: base.profondita,
    minuti: base.minuti,
    buddy: base.buddy,
    miscela: base.miscela,
    ossigeno: base.ossigeno,
    temperatura: base.temperatura,
    visibilita: base.visibilita,
    note: base.note,
    lat: base.lat,
    lng: base.lng,
    ora: /^([01]\d|2[0-3]):[0-5]\d$/.test(oraRaw) ? oraRaw : "",
    decompressione: base.decompressione,
  };
}

function copiaDaRiga(value: unknown): ImmersioneCopia {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  if (typeof value === "string") {
    try {
      return copiaDaRiga(JSON.parse(value));
    } catch {
      throw new Error("Immersione non valida.");
    }
  }
  return leggiCopia(row);
}

async function inserisciCopia(sql: Sql, userId: string, copia: ImmersioneCopia, da: string): Promise<number> {
  const inserted = await sql<{ id: number }>`
    insert into logbook_entries (
      user_id, dive_date, site, point, depth_m, minutes, buddy, mix, oxygen, temp_c, visibility_m, notes, lat, lng, dive_time, condivisa_da, decompressione
    ) values (
      ${userId}, ${copia.data}, ${copia.localita}, ${copia.punto}, ${copia.profondita},
      ${copia.minuti}, ${copia.buddy}, ${copia.miscela}, ${copia.ossigeno}, ${copia.temperatura},
      ${copia.visibilita}, ${copia.note}, ${copia.lat}, ${copia.lng}, ${copia.ora}, ${da.slice(0, 120)}, ${copia.decompressione}
    )
    returning id
  `;
  return Number(inserted[0]?.id);
}

export const cercaCompagni = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const q = asText((input as { q?: unknown } | null)?.q).trim().slice(0, 40);
    if (q.length < 3) throw new Error("Scrivi almeno tre lettere.");
    return { q };
  })
  .handler(async ({ context, data }): Promise<CompagnoLogbook[]> => {
    const sql = await getSql();
    const like = `%${data.q.replace(/[%_]/g, "")}%`;
    // Solo persone con cui c'è già un legame (sua scelta del 18/12/2026): stesso diving, soci dello stesso
    // diving, compagni di uscite passate, immersioni condivise. Niente più elenco di tutti gli utenti.
    const anno = Number(todayRome().slice(0, 4));
    const rows = await sql<{ user_id: string; nome: string | null; cognome: string | null; foto_data: string | null }>`
      with mio as (select club_id from profiles where user_id = ${context.userId}),
      vicini as (
        select p.user_id from profiles p join mio on mio.club_id is not null and p.club_id = mio.club_id
        union
        select altri.user_id from soci io
          join soci altri on altri.club_id = io.club_id and altri.stato = 'accettato' and altri.rimosso_il is null and altri.anno >= ${anno - 1}
          where io.user_id = ${context.userId} and io.stato = 'accettato' and io.rimosso_il is null and io.anno >= ${anno - 1}
        union
        select altri.user_id from soci altri join mio on mio.club_id is not null and altri.club_id = mio.club_id
          where altri.stato = 'accettato' and altri.rimosso_il is null and altri.anno >= ${anno - 1}
        union
        select r2.user_id from uscita_righe r1 join uscita_righe r2 on r2.uscita_id = r1.uscita_id
          where r1.user_id = ${context.userId} and r2.user_id is not null
        union
        select to_user_id from logbook_condivisioni where from_user_id = ${context.userId}
        union
        select from_user_id from logbook_condivisioni where to_user_id = ${context.userId}
      )
      select user_id, nome, cognome, foto_data
      from profiles
      where user_id <> ${context.userId}
        and user_id in (select user_id from vicini)
        and (
          nome ilike ${like}
          or cognome ilike ${like}
          or (coalesce(nome, '') || ' ' || coalesce(cognome, '')) ilike ${like}
          or (coalesce(cognome, '') || ' ' || coalesce(nome, '')) ilike ${like}
        )
      order by cognome nulls last, nome nulls last
      limit 12
    `;
    return rows.flatMap((row) => {
      const nome = (row.nome ?? "").trim();
      const cognome = (row.cognome ?? "").trim();
      if (!nome && !cognome) return [];
      const foto = row.foto_data?.startsWith("data:image/") ? row.foto_data : "";
      return [{ userId: row.user_id, nome, cognome, foto }];
    });
  });

export const cercaDivingGuida = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const q = asText((input as { q?: unknown } | null)?.q).trim().slice(0, 60);
    if (q.length < 2) throw new Error("Scrivi almeno due lettere.");
    return { q };
  })
  .handler(async ({ data }): Promise<{ id: number; nome: string; sede: string }[]> => {
    const sql = await getSql();
    const like = `%${data.q.replace(/[%_]/g, "")}%`;
    const rows = await sql<{ id: number; nome: string; sede: string }>`
      select id, nome, coalesce(sede, '') as sede
      from club
      where coalesce(stato, 'attiva') = 'attiva'
        and (nome ilike ${like} or sede ilike ${like} or citta ilike ${like})
      order by nome, id
      limit 12
    `;
    return rows.map((row) => ({ id: Number(row.id), nome: row.nome, sede: row.sede }));
  });

export const guideDelDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const clubId = Number((input as { clubId?: unknown } | null)?.clubId);
    if (!Number.isInteger(clubId) || clubId <= 0) throw new Error("Scegli il diving.");
    return { clubId };
  })
  .handler(async ({ context, data }): Promise<CompagnoLogbook[]> => {
    const sql = await getSql();
    const club = await sql<{ id: number }>`
      select id from club where id = ${data.clubId} and coalesce(stato, 'attiva') = 'attiva' limit 1
    `;
    if (!club[0]) return [];
    const rows = await sql<{ user_id: string; nome: string | null; cognome: string | null }>`
      select distinct p.user_id, p.nome, p.cognome
      from profiles p
      where p.user_id <> ${context.userId}
        and (
          p.user_id in (select owner_user_id from club where id = ${data.clubId} and owner_user_id is not null)
          or p.user_id in (select co_owner_user_id from club where id = ${data.clubId} and co_owner_user_id is not null)
          or p.user_id in (select user_id from staff_membri where club_id = ${data.clubId} and ruolo <> 'terra')
        )
      order by p.cognome nulls last, p.nome nulls last
    `;
    return rows.flatMap((row) => {
      const nome = (row.nome ?? "").trim();
      const cognome = (row.cognome ?? "").trim();
      if (!nome && !cognome) return [];
      return [{ userId: row.user_id, nome, cognome, foto: "" }];
    });
  });

export const condividiImmersione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const entryId = Number(raw.entryId);
    const ids = Array.isArray(raw.userIds) ? raw.userIds : [];
    const userIds = [...new Set(ids.map((id) => asText(id).trim()).filter(Boolean))].slice(0, 12);
    if (!Number.isInteger(entryId) || entryId <= 0) throw new Error("Immersione non valida.");
    if (!userIds.length) throw new Error("Seleziona almeno un compagno.");
    return { entryId, userIds };
  })
  .handler(async ({ context, data }): Promise<{ inviati: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const righe = await sql<{
      dive_date: string;
      site: string;
      point: string;
      depth_m: string;
      minutes: string;
      buddy: string;
      mix: string;
      oxygen: string;
      temp_c: string;
      visibility_m: string;
      notes: string;
      lat: string;
      lng: string;
      dive_time: string;
      decompressione: string;
    }>`
      select dive_date::text as dive_date, site, point, depth_m, minutes, buddy, mix, oxygen, temp_c, visibility_m, notes, lat, lng, dive_time, decompressione
      from logbook_entries
      where id = ${data.entryId} and user_id = ${context.userId}
    `;
    const riga = righe[0];
    if (!riga) throw new Error("Questa immersione non è nel tuo logbook.");
    const copia: ImmersioneCopia = {
      data: riga.dive_date.slice(0, 10),
      localita: riga.site,
      punto: riga.point,
      profondita: riga.depth_m,
      minuti: riga.minutes,
      buddy: riga.buddy,
      miscela: riga.mix,
      ossigeno: riga.oxygen,
      temperatura: riga.temp_c,
      visibilita: riga.visibility_m,
      note: riga.notes,
      lat: riga.lat ?? "",
      lng: riga.lng ?? "",
      ora: (riga.dive_time ?? "").slice(0, 5),
      decompressione: riga.decompressione === "si" || riga.decompressione === "no" ? riga.decompressione : "",
    };
    const da = `${profile.nome} ${profile.cognome}`.trim() || "Un subacqueo";
    const json = JSON.stringify(copia);
    const titolo = "Immersione condivisa";
    let inviati = 0;
    const avvisati: string[] = [];
    for (const userId of data.userIds) {
      if (userId === context.userId) continue;
      const destinatario = await sql<{ user_id: string }>`select user_id from profiles where user_id = ${userId} limit 1`;
      if (!destinatario[0]) continue;
      const gia = await sql<{ id: number }>`
        select id from logbook_condivisioni
        where entry_id = ${data.entryId} and to_user_id = ${userId} and stato = 'inviata'
        limit 1
      `;
      if (gia[0]) continue;
      const corpo = `Hai ricevuto un'immersione da ${da}. Vuoi salvarla nel tuo Logbook?`;
      const nota = await sql<{ id: number }>`
        insert into notifications (submission_id, title, body, audience, club_id, user_id)
        values (null, ${titolo}, ${corpo}, 'sub', null, ${userId})
        returning id
      `;
      const notificationId = Number(nota[0]?.id);
      await sql`
        insert into logbook_condivisioni (entry_id, from_user_id, to_user_id, from_name, stato, payload, notification_id)
        values (${data.entryId}, ${context.userId}, ${userId}, ${da}, 'inviata', ${json}::jsonb, ${notificationId || null})
      `;
      avvisati.push(userId);
      inviati += 1;
    }
    if (avvisati.length) {
      await pushUsers(sql, avvisati, titolo, `Hai ricevuto un'immersione da ${da}. Vuoi salvarla nel tuo Logbook?`, "/notifiche");
    }
    if (!inviati) throw new Error("Nessun compagno nuovo da avvisare.");
    return { inviati };
  });

export const chiediConvalida = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const entryId = Number(raw.entryId);
    const guidaUserId = asText(raw.guidaUserId).trim();
    if (!Number.isInteger(entryId) || entryId <= 0 || !guidaUserId) throw new Error("Scegli la guida.");
    return { entryId, guidaUserId };
  })
  .handler(async ({ context, data }): Promise<{ guida: string }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (data.guidaUserId === context.userId) throw new Error("Scegli un'altra persona.");
    const guida = await sql<{ nome: string | null; cognome: string | null }>`
      select nome, cognome from profiles where user_id = ${data.guidaUserId} limit 1
    `;
    if (!guida[0]) throw new Error("Questa guida non è su Tritone.");
    const righe = await sql<{ dive_date: string; site: string; point: string; depth_m: string; guida_firma: string; viaggio_gruppo_id: number | null }>`
      select dive_date::text as dive_date, site, point, depth_m, guida_firma, viaggio_gruppo_id
      from logbook_entries
      where id = ${data.entryId} and user_id = ${context.userId}
      limit 1
    `;
    const entry = righe[0];
    if (!entry) throw new Error("Questa immersione non è nel tuo logbook.");
    if (entry.viaggio_gruppo_id) throw new Error("Questa immersione arriva da un viaggio.");
    if ((entry.guida_firma ?? "").length > 0) throw new Error("Questa immersione è già convalidata.");
    const nomeGuida = `${(guida[0].cognome ?? "").trim()} ${(guida[0].nome ?? "").trim()}`.trim();
    const da = `${profile.nome} ${profile.cognome}`.trim() || "Un subacqueo";
    const quando = entry.dive_date.slice(0, 10);
    const dove = [entry.point || entry.site, entry.depth_m ? `${entry.depth_m} m` : ""].filter(Boolean).join(", ");
    const corpo = `${da} ti chiede di convalidare l'immersione del ${quando}${dove ? ` a ${dove}` : ""}.`;
    await sql`update logbook_convalide set stato = 'sostituita' where entry_id = ${data.entryId} and stato = 'inviata'`;
    const nota = await sql<{ id: number }>`
      insert into notifications (submission_id, title, body, audience, club_id, user_id)
      values (null, 'Convalida immersione', ${corpo}, 'sub', null, ${data.guidaUserId})
      returning id
    `;
    const notificationId = Number(nota[0]?.id);
    await sql`
      insert into logbook_convalide (entry_id, from_user_id, to_user_id, from_name, stato, notification_id)
      values (${data.entryId}, ${context.userId}, ${data.guidaUserId}, ${da}, 'inviata', ${notificationId || null})
    `;
    await pushUsers(sql, [data.guidaUserId], "Convalida immersione", corpo, "/notifiche");
    return { guida: nomeGuida };
  });

export const convalideInAttesa = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ id: number; da: string; testo: string }[]> => {
    const sql = await getSql();
    const rows = await sql<{ id: number; from_name: string; body: string | null; dive_date: string; site: string; point: string }>`
      select v.id, v.from_name, n.body, e.dive_date::text as dive_date, e.site, e.point
      from logbook_convalide v
      join logbook_entries e on e.id = v.entry_id
      left join notifications n on n.id = v.notification_id
      where v.to_user_id = ${context.userId} and v.stato = 'inviata'
      order by v.id desc
      limit 10
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      da: row.from_name,
      testo: row.body || `${row.from_name} ti chiede di convalidare l'immersione del ${row.dive_date.slice(0, 10)} a ${row.point || row.site}.`,
    }));
  });

export const firmaConvalida = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const firma = asText(raw.firma);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Richiesta non valida.");
    if (!firma.startsWith("data:image/png;base64,") || firma.length >= 300_000) throw new Error("Firma col dito.");
    return { id, firma };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{ entry_id: number; from_user_id: string }>`
      select entry_id, from_user_id from logbook_convalide
      where id = ${data.id} and to_user_id = ${context.userId} and stato = 'inviata'
      limit 1
    `;
    const richiesta = rows[0];
    if (!richiesta) throw new Error("Questa richiesta non è più in attesa.");
    const nome = `${profile.cognome} ${profile.nome}`.trim();
    const updated = await sql<{ id: number }>`
      update logbook_entries
      set guida_nome = ${nome}, guida_firma = ${data.firma}, updated_at = now()
      where id = ${richiesta.entry_id} and user_id = ${richiesta.from_user_id} and coalesce(guida_firma, '') = '' and viaggio_gruppo_id is null
      returning id
    `;
    if (!updated[0]) throw new Error("Questa immersione è già convalidata.");
    await sql`update logbook_convalide set stato = 'firmata' where id = ${data.id}`;
    // Firmata dalla guida dal suo account: «Firma verificata», con ora, browser e impronta nel registro.
    await registraFirma(sql, { entryId: richiesta.entry_id, tipo: "verificata", guidaUserId: context.userId, convalidaId: data.id });
    await sql`
      insert into notification_reads (notification_id, user_id)
      select notification_id, ${context.userId}
      from logbook_convalide
      where id = ${data.id} and notification_id is not null
      on conflict (notification_id, user_id) do nothing
    `;
    const corpo = `${nome} ha convalidato la tua immersione.`;
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
      values (null, 'Immersione convalidata', ${corpo}, 'sub', null, ${richiesta.from_user_id}, ${`/logbook?apri=${richiesta.entry_id}`})
    `;
    await pushUsers(sql, [richiesta.from_user_id], "Immersione convalidata", corpo, `/logbook?apri=${richiesta.entry_id}`);
    return { ok: true };
  });

/** «Correggi» un'immersione firmata: la firma si toglie (resta nel registro come «superata») e i dati tornano modificabili. */
export const correggiImmersioneFirmata = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Richiesta non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const tolta = await togliFirmaPerCorrezione(sql, data.id, context.userId);
    if (!tolta) throw new Error("Questa immersione non è firmata.");
    return { ok: true };
  });

export const leggiCondivisione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<ImmersioneCopia & { da: string }> => {
    const sql = await getSql();
    const rows = await sql<{ payload: unknown; from_name: string }>`
      select payload, from_name
      from logbook_condivisioni
      where id = ${data.id} and to_user_id = ${context.userId} and stato = 'inviata'
    `;
    const row = rows[0];
    if (!row) throw new Error("Questa immersione non è più in attesa.");
    return { ...copiaDaRiga(row.payload), da: row.from_name };
  });

export const accettaCondivisione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    const immersione = raw.immersione && typeof raw.immersione === "object" ? leggiCopia(raw.immersione) : null;
    return { id, immersione };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const rows = await sql<{ payload: unknown; from_name: string; notification_id: number | null }>`
      select payload, from_name, notification_id
      from logbook_condivisioni
      where id = ${data.id} and to_user_id = ${context.userId} and stato = 'inviata'
    `;
    const row = rows[0];
    if (!row) throw new Error("Questa immersione non è più in attesa.");
    const copia = data.immersione ?? copiaDaRiga(row.payload);
    if (copia.decompressione !== "si" && copia.decompressione !== "no") throw new Error("Scegli se c'è stata decompressione.");
    const savedId = await inserisciCopia(sql, context.userId, copia, row.from_name);
    await sql`
      update logbook_condivisioni
      set stato = 'salvata', saved_entry_id = ${savedId}
      where id = ${data.id} and to_user_id = ${context.userId}
    `;
    if (row.notification_id) {
      await sql`
        insert into notification_reads (notification_id, user_id)
        values (${row.notification_id}, ${context.userId})
        on conflict (notification_id, user_id) do nothing
      `;
    }
    return { id: savedId };
  });

export const rifiutaCondivisione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const rows = await sql<{ notification_id: number | null }>`
      update logbook_condivisioni
      set stato = 'rifiutata'
      where id = ${data.id} and to_user_id = ${context.userId} and stato = 'inviata'
      returning notification_id
    `;
    const row = rows[0];
    if (!row) throw new Error("Questa immersione non è più in attesa.");
    if (row.notification_id) {
      await sql`
        insert into notification_reads (notification_id, user_id)
        values (${row.notification_id}, ${context.userId})
        on conflict (notification_id, user_id) do nothing
      `;
    }
    return { ok: true };
  });

export const chiaviLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ data: string; ora: string }[]> => {
    const sql = await getSql();
    await requirePro(sql, context.userId);
    const rows = await sql<{ dive_date: string; dive_time: string }>`
      select dive_date::text as dive_date, dive_time
      from logbook_entries
      where user_id = ${context.userId}
    `;
    return rows.map((row) => ({ data: row.dive_date.slice(0, 10), ora: (row.dive_time ?? "").slice(0, 5) }));
  });

export const importaLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ immersioni: leggiImport(input) }))
  .handler(async ({ context, data }): Promise<{ inserite: number; saltate: number }> => {
    const sql = await getSql();
    await requirePro(sql, context.userId);
    let inserite = 0;
    let saltate = 0;
    const viste = new Set<string>();
    for (const riga of data.immersioni) {
      const chiave = chiaveQuando(riga.data, riga.ora);
      if (viste.has(chiave)) {
        saltate += 1;
        continue;
      }
      viste.add(chiave);
      const existing = await sql<{ id: number }>`
        select id from logbook_entries
        where user_id = ${context.userId} and dive_date = ${riga.data} and dive_time = ${riga.ora}
        limit 1
      `;
      if (existing[0]) {
        saltate += 1;
        continue;
      }
      await sql`
        insert into logbook_entries (
          user_id, dive_date, site, point, depth_m, minutes, buddy, mix, oxygen, temp_c, visibility_m, notes, lat, lng, dive_time, dive_profile
        ) values (
          ${context.userId}, ${riga.data}, ${riga.localita}, ${riga.punto}, ${riga.profondita},
          ${riga.minuti}, ${riga.buddy}, ${riga.miscela}, ${riga.ossigeno}, ${riga.temperatura},
          ${""}, ${riga.note}, ${riga.lat}, ${riga.lng}, ${riga.ora}, ${riga.profilo.length ? JSON.stringify(riga.profilo) : ""}
        )
      `;
      inserite += 1;
    }
    return { inserite, saltate };
  });

export const esportaLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as { tutto?: unknown; ids?: unknown }) : {};
    const tutto = raw.tutto === true;
    const ids = Array.isArray(raw.ids)
      ? [...new Set(raw.ids.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 2000)
      : [];
    if (!tutto && ids.length === 0) throw new Error("Scegli almeno un'immersione.");
    return { tutto, ids };
  })
  .handler(async ({ context, data }): Promise<{ xml: string; nome: string }> => {
    const sql = await getSql();
    // Base (gratis): checklist ed esportazione del logbook sono di tutti.
    const rows = await sql<{
      id: number;
      dive_date: string;
      site: string;
      point: string;
      depth_m: string;
      minutes: string;
      buddy: string;
      mix: string;
      oxygen: string;
      temp_c: string;
      notes: string;
      lat: string;
      lng: string;
      dive_time: string;
      dive_profile: string;
    }>`
      select id, dive_date::text as dive_date, site, point, depth_m, minutes, buddy, mix, oxygen, temp_c, notes, lat, lng, dive_time, dive_profile
      from logbook_entries
      where user_id = ${context.userId}
      order by dive_date, dive_time, id
      limit 5000
    `;
    const scelti = new Set(data.ids);
    const righe = rows.filter((row) => data.tutto || scelti.has(Number(row.id))).map(rigaUddf);
    if (!righe.length) throw new Error("Nessuna immersione da esportare.");
    return { xml: scriviUddf(righe), nome: "tritone-logbook.uddf" };
  });

function leggiImport(input: unknown): UddfRiga[] {
  const raw = input && typeof input === "object" ? (input as { immersioni?: unknown }).immersioni : null;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 2000) throw new Error("Scegli almeno un'immersione.");
  const out: UddfRiga[] = [];
  for (const item of raw) {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
    if (!row) continue;
    const data = asText(row.data).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) continue;
    const oraRaw = asText(row.ora).trim();
    const ora = /^([01]\d|2[0-3]):[0-5]\d$/.test(oraRaw) ? oraRaw : "";
    let lat = coordMorbida(row.lat, -90, 90);
    let lng = coordMorbida(row.lng, -180, 180);
    if (!lat || !lng) {
      lat = "";
      lng = "";
    }
    const miscela = asText(row.miscela);
    out.push({
      data,
      ora,
      localita: asText(row.localita).trim().slice(0, 120) || "Sito non indicato",
      punto: asText(row.punto).trim().slice(0, 120),
      profondita: numLog(row.profondita, 400),
      minuti: numLog(row.minuti, 1440),
      lat,
      lng,
      buddy: asText(row.buddy).trim().slice(0, 80),
      miscela: miscela === "Nitrox" || miscela === "Trimix" ? miscela : "Aria",
      ossigeno: numLog(row.ossigeno, 100),
      temperatura: numLog(row.temperatura, 45),
      note: asText(row.note).trim().slice(0, 2000),
      profilo: profiloDi(row.profilo),
    });
  }
  if (!out.length) throw new Error("Scegli almeno un'immersione.");
  return out;
}

function numLog(value: unknown, max: number): string {
  const text = asText(value).trim().replace(",", ".");
  if (!text || !/^\d{1,4}(\.\d{1,2})?$/.test(text) || Number(text) > max) return "";
  return text;
}

function coordMorbida(value: unknown, min: number, max: number): string {
  try {
    return coord(value, min, max);
  } catch {
    return "";
  }
}

function fotoProfilo(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  return text.startsWith("data:image/jpeg;base64,") && text.length < 220_000 ? text : "";
}

/** La miniatura della foto del profilo: una piccola JPEG (o WebP) preparata dal telefono. */
function miniProfilo(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  return /^data:image\/(jpeg|webp);base64,/.test(text) && text.length < 24_000 ? text : "";
}

function pacchettoProfilo(value: string): { punti: unknown; foto: string } {
  const parsed = profiloJson(value);
  if (Array.isArray(parsed)) return { punti: parsed, foto: "" };
  if (parsed && typeof parsed === "object") {
    const obj = parsed as { punti?: unknown; foto?: unknown };
    return { punti: obj.punti, foto: fotoProfilo(obj.foto) };
  }
  return { punti: [], foto: "" };
}

function salvaProfilo(punti: PuntoProfilo[], foto: string): PuntoProfilo[] | { punti: PuntoProfilo[]; foto: string } {
  const pulita = fotoProfilo(foto);
  return pulita ? { punti, foto: pulita } : punti;
}

function profiloDi(value: unknown): PuntoProfilo[] {
  if (!Array.isArray(value)) return [];
  const punti: PuntoProfilo[] = [];
  for (const item of value.slice(0, 800)) {
    if (!item || typeof item !== "object") continue;
    const t = Number((item as { t?: unknown }).t);
    const d = Number((item as { d?: unknown }).d);
    if (!Number.isFinite(t) || !Number.isFinite(d) || t < 0 || t > 200_000 || d < 0 || d > 400) continue;
    const punto: PuntoProfilo = { t: Math.round(t), d: Math.round(d * 100) / 100 };
    const c = Number((item as { c?: unknown }).c);
    if (Number.isFinite(c) && c >= -2 && c <= 45) punto.c = Math.round(c * 10) / 10;
    punti.push(punto);
  }
  return punti;
}

function rigaUddf(row: {
  dive_date: string;
  site: string;
  point: string;
  depth_m: string;
  minutes: string;
  buddy: string;
  mix: string;
  oxygen: string;
  temp_c: string;
  notes: string;
  lat: string;
  lng: string;
  dive_time: string;
  dive_profile: string;
}): UddfRiga {
  return {
    data: row.dive_date.slice(0, 10),
    ora: (row.dive_time ?? "").slice(0, 5),
    localita: row.site || "Sito non indicato",
    punto: row.point ?? "",
    profondita: row.depth_m ?? "",
    minuti: row.minutes ?? "",
    lat: row.lat ?? "",
    lng: row.lng ?? "",
    buddy: row.buddy ?? "",
    miscela: row.mix === "Nitrox" || row.mix === "Trimix" ? row.mix : "Aria",
    ossigeno: row.oxygen ?? "",
    temperatura: row.temp_c ?? "",
    note: row.notes ?? "",
    profilo: profiloDi(pacchettoProfilo(row.dive_profile).punti),
  };
}

function profiloJson(value: string): unknown {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

export const deleteLogbook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; cestino: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const righe = await sql<{ dive_date: unknown; site: string | null; point: string | null }>`
      select dive_date, site, point from logbook_entries where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!righe[0]) throw new Error("Questa immersione non è nel tuo logbook.");
    const quando = righe[0].dive_date instanceof Date ? righe[0].dive_date.toISOString().slice(0, 10) : String(righe[0].dive_date ?? "").slice(0, 10);
    // Le firme della guida restano finché resta l'immersione (informativa privacy): con l'immersione vanno nel cestino
    // per 30 giorni e poi se ne vanno (25/12/2026).
    const voce = await mettiNelCestino(sql, {
      userId: context.userId,
      tipo: "immersione",
      titolo: [quando.split("-").reverse().join("/"), righe[0].site, righe[0].point].filter(Boolean).join(" · "),
      eliminatoDa: [profile.nome, profile.cognome].filter(Boolean).join(" "),
      parti: [
        { tabella: "logbook_photos", dove: (p) => `entry_id = ${p(data.id)} and user_id = ${p(context.userId)}` },
        { tabella: "logbook_voice", dove: (p) => `entry_id = ${p(data.id)} and user_id = ${p(context.userId)}` },
        { tabella: "logbook_firme", dove: (p) => `entry_id = ${p(data.id)} and sub_user_id = ${p(context.userId)}` },
        { tabella: "logbook_entries", dove: (p) => `id = ${p(data.id)} and user_id = ${p(context.userId)}` },
      ],
    });
    return { ok: true, cestino: voce.id };
  });

export type LogPhoto = {
  id: number;
  name: string;
  data: string;
  /** Con «leggere»: vero se `data` è la miniatura (la foto intera si chiede con getLogPhoto). */
  mini?: boolean;
};

export const listLogPhotos = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    // leggere: le miniature al posto delle foto intere (27/12/2026). Un'app non ancora aggiornata non lo chiede e riceve tutto come prima.
    return { id, leggere: (input as { leggere?: unknown } | null)?.leggere === true };
  })
  .handler(async ({ context, data }): Promise<LogPhoto[]> => {
    const sql = await getSql();
    const owned = await sql<{ id: number }>`
      select id from logbook_entries where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!owned[0]) throw new Error("Questa immersione non è nel tuo logbook.");
    if (data.leggere) {
      // Una foto senza miniatura (caricata prima del 27/12/2026) arriva intera: il telefono prepara la miniatura e la manda.
      const leggere = await sql<{ id: number; file_name: string; dato: string; ha_mini: boolean }>`
        select id, file_name,
          case when coalesce(mini, '') <> '' then mini else file_data end as dato,
          coalesce(mini, '') <> '' as ha_mini
        from logbook_photos
        where entry_id = ${data.id} and user_id = ${context.userId}
        order by id
      `;
      return leggere.map((row) => ({ id: Number(row.id), name: row.file_name, data: row.dato, mini: asBool(row.ha_mini) }));
    }
    const rows = await sql<{ id: number; file_name: string; file_data: string }>`
      select id, file_name, file_data
      from logbook_photos
      where entry_id = ${data.id} and user_id = ${context.userId}
      order by id
    `;
    return rows.map((row) => ({ id: Number(row.id), name: row.file_name, data: row.file_data }));
  });

/** Una foto del logbook, intera: si chiede quando serve (anteprima, ritocco, riconoscimento, candidatura, cartolina). */
export const getLogPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Foto non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<string> => {
    const sql = await getSql();
    const rows = await sql<{ file_data: string }>`
      select file_data from logbook_photos where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows[0]) throw new Error("Questa foto non è nel tuo logbook.");
    return rows[0].file_data;
  });

/** Il telefono ha preparato la miniatura di una foto caricata prima che le miniature esistessero. */
export const salvaMiniFotoLog = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { id: Number(raw.id), mini: miniFotoValida(raw.mini) };
  })
  .handler(async ({ context, data }): Promise<{ ok: boolean }> => {
    if (!Number.isInteger(data.id) || data.id <= 0 || !data.mini) return { ok: false };
    const sql = await getSql();
    const rows = await sql<{ id: number }>`
      update logbook_photos set mini = ${data.mini}
      where id = ${data.id} and user_id = ${context.userId} and coalesce(mini, '') = ''
      returning id
    `;
    return { ok: Boolean(rows[0]) };
  });

export const addLogPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const entryId = Number(raw.entryId);
    if (!Number.isInteger(entryId) || entryId <= 0) throw new Error("Immersione non valida.");
    const file = readStoredFile(raw.file);
    if (!file.type.startsWith("image/")) throw new Error("Qui si aggiungono solo foto.");
    return { entryId, file, mini: miniFotoValida(raw.mini) };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const owned = await sql<{ id: number }>`
      select id from logbook_entries where id = ${data.entryId} and user_id = ${context.userId}
    `;
    if (!owned[0]) throw new Error("Questa immersione non è nel tuo logbook.");
    const count = await sql<{ n: number }>`
      select count(*)::int as n from logbook_photos where entry_id = ${data.entryId} and user_id = ${context.userId}
    `;
    if (Number(count[0]?.n ?? 0) >= 12) throw new Error("Puoi aggiungere fino a 12 foto per immersione.");
    const inserted = await sql<{ id: number }>`
      insert into logbook_photos (entry_id, user_id, file_name, file_type, file_data, mini)
      values (${data.entryId}, ${context.userId}, ${data.file.name}, ${data.file.type}, ${data.file.data}, ${data.mini})
      returning id
    `;
    return { id: Number(inserted[0]?.id) };
  });

export const deleteLogPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Foto non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const rows = await sql<{ id: number }>`
      delete from logbook_photos where id = ${data.id} and user_id = ${context.userId} returning id
    `;
    if (!rows[0]) throw new Error("Questa foto non è nel tuo logbook.");
    return { ok: true };
  });

export type LogVoice = {
  type: string;
  data: string;
};

function readVoiceFile(value: unknown): LogVoice {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const type = asText(raw.type).split(";")[0].trim().slice(0, 40);
  const data = asText(raw.data);
  if (!type.startsWith("audio/") || !data.startsWith("data:audio/") || data.length > 2_800_000) {
    throw new Error("La nota vocale non è valida, oppure supera i 2 minuti.");
  }
  return { type, data };
}

export const getLogVoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<LogVoice | null> => {
    const sql = await getSql();
    const rows = await sql<{ file_type: string; file_data: string }>`
      select file_type, file_data
      from logbook_voice
      where entry_id = ${data.id} and user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row) return null;
    return { type: row.file_type, data: row.file_data };
  });

export const saveLogVoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const entryId = Number(raw.entryId);
    if (!Number.isInteger(entryId) || entryId <= 0) throw new Error("Immersione non valida.");
    return { entryId, file: readVoiceFile(raw.file) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requireSpeciePro(sql, context.userId);
    const owned = await sql<{ id: number }>`
      select id from logbook_entries where id = ${data.entryId} and user_id = ${context.userId}
    `;
    if (!owned[0]) throw new Error("Questa immersione non è nel tuo logbook.");
    await sql`
      insert into logbook_voice (entry_id, user_id, file_type, file_data)
      values (${data.entryId}, ${context.userId}, ${data.file.type}, ${data.file.data})
      on conflict (entry_id) do update
      set user_id = ${context.userId}, file_type = ${data.file.type}, file_data = ${data.file.data}, created_at = now()
    `;
    return { ok: true };
  });

export const deleteLogVoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Immersione non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`delete from logbook_voice where entry_id = ${data.id} and user_id = ${context.userId}`;
    return { ok: true };
  });
