import type { Sql } from "@/lib/db";
import { proApertoDi } from "@/lib/fondale.functions";
import { letturaPunto } from "@/lib/mare-memoria.server";
import type { GiornoMare } from "@/lib/mare.functions";
import { giornoRoma, giovediDelGiro, pianoLetture, piuGiorni, sceltaMigliore, testoAvviso, weekendDa } from "@/lib/giornata-scelta";
import { pushUsers } from "@/lib/push.server";

// «Giornata perfetta» (sua scelta del 13-14/12/2026): il giovedì Tritone guarda sabato e domenica
// nei punti preferiti di chi l'ha accesa (solo Pro) e, se un giorno arriva al voto scelto, manda UN avviso.
//
// 27/12/2026 (pacchetto B): il giro non deve arrivare ai 60 secondi concessi alla funzione, altrimenti viene
// chiuso a metà e gli ultimi iscritti restano senza risposta senza che nessuno lo sappia. Per questo:
// - i punti si leggono 5 alla volta e ogni punto una volta sola, anche se è il preferito di più persone;
// - a un certo punto il giro smette di aspettare le letture e di mandare avvisi;
// - chi è stato guardato si segna (`ultimo_controllo`); chi resta viene guardato il venerdì mattina (`/api/ogni-mattina`).

const MAX_PUNTI_UTENTE = 15;
const MAX_PUNTI_GIRO = 120;
/** Letture del mare in parallelo. */
const INSIEME = 5;
/** Dopo questo tempo il giro non aspetta più le letture del mare. */
const TEMPO_LETTURE = 38_000;
/** Dopo questo tempo il giro non comincia più niente di nuovo. */
const TEMPO_GIRO = 50_000;

type Lettura = { copertura: boolean; giorni: GiornoMare[] };
type Punto = { id: number; nome: string; lat: number; lon: number };

export type OpzioniGiro = {
  /** tempo in tutto, in millisecondi */
  tempo?: number;
  /** tempo per le letture del mare, in millisecondi */
  tempoLetture?: number;
  /** come si legge il mare di un punto (nelle prove è finto) */
  leggi?: (lat: number, lon: number) => Promise<Lettura>;
};

export type EsitoGiro = { controllati: number; avvisi: number; rimandati: number };

const SCADUTO = Symbol("scaduto");

function entro<T>(lavoro: Promise<T>, ms: number): Promise<T | typeof SCADUTO> {
  let sveglia: ReturnType<typeof setTimeout> | undefined;
  const tempo = new Promise<typeof SCADUTO>((resolve) => {
    sveglia = setTimeout(() => resolve(SCADUTO), Math.max(0, ms));
  });
  return Promise.race([lavoro, tempo]).finally(() => clearTimeout(sveglia));
}

/** Legge il mare dei punti, alcuni insieme, fino a `fine`. Un punto non letto in tempo non entra nel risultato. */
async function leggiPunti(punti: Punto[], leggi: NonNullable<OpzioniGiro["leggi"]>, fine: number): Promise<Map<number, GiornoMare[]>> {
  const letture = new Map<number, GiornoMare[]>();
  let prossimo = 0;
  const operaio = async () => {
    for (;;) {
      const punto = punti[prossimo];
      prossimo += 1;
      if (!punto) return;
      const resta = fine - Date.now();
      if (resta <= 0) return;
      try {
        const lettura = await entro(leggi(punto.lat, punto.lon), resta);
        if (lettura === SCADUTO) return;
        letture.set(punto.id, lettura.copertura ? lettura.giorni : []);
      } catch {
        // Lettura fallita: per questa settimana il punto vale «nessun dato», come prima.
        letture.set(punto.id, []);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(INSIEME, punti.length) }, operaio));
  return letture;
}

/**
 * Il giro del giovedì, e la ripresa del venerdì per chi giovedì non è stato guardato.
 * Rifarlo non fa danni: chi è già stato guardato in questo giro non si riguarda, e l'avviso è al massimo uno a settimana.
 */
export async function giroGiornataPerfetta(sql: Sql, adesso = new Date(), opzioni: OpzioniGiro = {}): Promise<EsitoGiro> {
  const inizio = Date.now();
  const tempo = opzioni.tempo ?? TEMPO_GIRO;
  // Con un tempo più corto (la ripresa del venerdì) resta lo stesso margine per mandare gli avvisi.
  const tempoLetture = opzioni.tempoLetture ?? (opzioni.tempo == null ? TEMPO_LETTURE : Math.max(1_000, tempo - (TEMPO_GIRO - TEMPO_LETTURE)));
  const fineLetture = inizio + Math.min(tempoLetture, tempo);
  const leggi = opzioni.leggi ?? letturaPunto;
  const oggi = giornoRoma(adesso);
  const giro = giovediDelGiro(oggi);
  const weekend = weekendDa(oggi);
  // Prima chi aspetta da più tempo: se un giro non basta, non restano indietro sempre gli stessi.
  const iscritti = await sql<{ user_id: string; voto_min: number }>`
    select user_id, voto_min from giornata_perfetta
    where acceso and (ultimo_invio is null or ultimo_invio <= ${piuGiorni(oggi, -6)})
      and (ultimo_controllo is null or ultimo_controllo < ${giro}::date)
    order by ultimo_controllo asc nulls first, user_id
  `;
  if (!iscritti.length) return { controllati: 0, avvisi: 0, rimandati: 0 };

  const segna = (userId: string) => sql`update giornata_perfetta set ultimo_controllo = ${oggi} where user_id = ${userId}`;

  // Chi non ha Pro è guardato e basta: niente letture per lui.
  const conPro: { user_id: string; voto_min: number }[] = [];
  let nonArrivati = 0;
  for (const iscritto of iscritti) {
    if (Date.now() - inizio > tempo) {
      nonArrivati += 1;
      continue;
    }
    if (await proApertoDi(sql, iscritto.user_id)) conPro.push(iscritto);
    else await segna(iscritto.user_id);
  }

  const righe = conPro.length
    ? await sql<{ user_id: string; id: number; nome: string; lat: number; lon: number }>`
        select user_id, id, nome, lat, lon from (
          select f.user_id, p.id, p.nome, p.lat, p.lon, row_number() over (partition by f.user_id order by p.id) as k
          from punti_preferiti f join punti_immersione p on p.id = f.punto_id
          where f.user_id = any(${conPro.map((i) => i.user_id)}::text[])
        ) x
        where k <= ${MAX_PUNTI_UTENTE}
        order by user_id, id
      `
    : [];
  const puntiDi = new Map<string, Punto[]>();
  const punto = new Map<number, Punto>();
  for (const riga of righe) {
    const p = { id: Number(riga.id), nome: riga.nome, lat: Number(riga.lat), lon: Number(riga.lon) };
    punto.set(p.id, p);
    puntiDi.set(riga.user_id, [...(puntiDi.get(riga.user_id) ?? []), p]);
  }

  // Chi non ha punti preferiti è guardato e basta.
  const conPunti = conPro.filter((i) => (puntiDi.get(i.user_id) ?? []).length > 0);
  for (const iscritto of conPro) {
    if (!puntiDi.has(iscritto.user_id)) await segna(iscritto.user_id);
  }

  const piano = pianoLetture(conPunti.map((i) => ({ userId: i.user_id, punti: (puntiDi.get(i.user_id) ?? []).map((p) => p.id) })), MAX_PUNTI_GIRO);
  const letture = await leggiPunti(piano.daLeggere.map((id) => punto.get(id)).filter((p): p is Punto => Boolean(p)), leggi, fineLetture);

  const dentro = new Set(piano.dentro);
  let avvisi = 0;
  let controllati = 0;
  let rimandati = piano.fuori.length + nonArrivati;
  for (const iscritto of conPunti) {
    if (!dentro.has(iscritto.user_id)) continue;
    const punti = puntiDi.get(iscritto.user_id) ?? [];
    // Un punto non letto in tempo, o il tempo del giro finito: questa persona si guarda nel giro dopo.
    if (Date.now() - inizio > tempo || punti.some((p) => !letture.has(p.id))) {
      rimandati += 1;
      continue;
    }
    controllati += 1;
    const conGiorni = punti.map((p) => ({ ...p, giorni: letture.get(p.id) ?? [] }));
    const { migliore, altri } = sceltaMigliore(conGiorni, Number(iscritto.voto_min), weekend);
    if (!migliore) {
      await segna(iscritto.user_id);
      continue;
    }
    const { title, body, link } = testoAvviso(migliore, altri);
    // Avviso e segno insieme: o entrano tutti e due o nessuno. Se un altro giro è arrivato prima, qui non entra niente.
    const scritta = await sql<{ id: number }>`
      with presa as (
        update giornata_perfetta set ultimo_invio = ${oggi}, ultimo_controllo = ${oggi}
        where user_id = ${iscritto.user_id} and (ultimo_controllo is null or ultimo_controllo < ${giro}::date)
        returning user_id
      )
      insert into notifications (submission_id, title, body, audience, user_id, link)
      select null, ${title}, ${body}, 'sub', user_id, ${link} from presa
      returning id
    `;
    if (!scritta[0]) continue;
    avvisi += 1;
    try {
      await pushUsers(sql, [iscritto.user_id], title, body, link);
    } catch (reason) {
      console.error("[giornata-perfetta] push non partito", reason instanceof Error ? reason.message : reason);
    }
  }
  return { controllati, avvisi, rimandati };
}
