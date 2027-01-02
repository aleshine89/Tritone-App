import type { getSql } from "@/lib/db";
import { chiaveCitta, scegliCitta, type PuntoCitta } from "@/lib/citta-posizione";
import { LUOGHI_TENUTI, LUOGHI_VUOTI } from "@/lib/memoria-durate";
import { scriviMemoria } from "@/lib/memoria-servizi.server";

type Sql = Awaited<ReturnType<typeof getSql>>;

/**
 * Chiede a Nominatim dove sta una città e tiene la risposta in memoria (90 giorni; un giorno se non la trova).
 * Nominatim è gratuito e chiede due cose: tenere in memoria le risposte e non superare una richiesta al secondo
 * da tutta l'app. Chi chiama guarda prima la memoria e prende il turno («luoghi»): qui c'è solo la richiesta.
 * Torna `null` se il servizio non ha risposto (non si tiene niente, si riprova un'altra volta);
 * `{ punto: null }` se ha risposto ma la città non c'è.
 */
export async function chiediCitta(sql: Sql | null, domanda: string): Promise<{ punto: PuntoCitta | null } | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", domanda);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  const res = await fetch(url, {
    headers: { "User-Agent": "Tritone/1.0 (tritoneapp.it)", "Accept-Language": "it" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const punto = scegliCitta(await res.json());
  if (sql) await scriviMemoria(sql, chiaveCitta(domanda), { punto }, punto ? LUOGHI_TENUTI : LUOGHI_VUOTI);
  return { punto };
}
