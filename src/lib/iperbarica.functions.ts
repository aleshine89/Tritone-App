import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requireOwner } from "@/lib/fondale.functions";
import { LUOGHI_TENUTI, LUOGHI_VUOTI } from "@/lib/memoria-durate";
import { leggiMemoria, prendiTurno, scriviMemoria } from "@/lib/memoria-servizi.server";
import { troppiTentativi } from "@/lib/tentativi.server";

// La camera iperbarica più vicina al diving (1/1/2027): l'app la propone, il titolare la sceglie e la corregge,
// e da lì esce sul cartello delle emergenze. Qui: dove sta il diving (dalla città) e il salvataggio della scelta.

export type PuntoDiving = { lat: number; lon: number; nome: string };

/** Ricerche nuove, cioè non ancora in memoria, che una persona può fare in un minuto. */
const RICERCHE_AL_MINUTO = 20;

/** Dove sta una città, per misurare le distanze. Con «Ancona» Nominatim risponde prima con la provincia: si prende la città. */
export const doveStaLaCitta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const pulisci = (valore: unknown) => String(valore ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    const citta = pulisci(raw.citta);
    if (citta.length < 2) throw new Error("Manca la città del diving.");
    return { citta, provincia: pulisci(raw.provincia) };
  })
  .handler(async ({ data, context }): Promise<PuntoDiving | null> => {
    // Nominatim è gratuito e chiede due cose: tenere in memoria le risposte e non superare una richiesta
    // al secondo da tutta l'app (lo stesso turno della ricerca dei luoghi delle Condizioni).
    const sql = await getSql().catch(() => null);
    const q = data.provincia && !data.citta.toLowerCase().includes(data.provincia.toLowerCase()) ? `${data.citta}, ${data.provincia}` : data.citta;
    const chiave = `citta:1:${q.toLowerCase()}`;
    const tenuto = sql ? await leggiMemoria<{ punto: PuntoDiving | null }>(sql, chiave) : null;
    if (tenuto && tenuto.valore && typeof tenuto.valore === "object") return tenuto.valore.punto ?? null;
    if (await troppiTentativi(`luoghi:${context.userId}`, RICERCHE_AL_MINUTO, 1)) {
      throw new Error("Troppe ricerche in poco tempo. Aspetta un minuto e riprova.");
    }
    if (sql && !(await prendiTurno(sql, "luoghi"))) {
      throw new Error("La ricerca dei luoghi è occupata. Riprova tra qualche secondo.");
    }
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", q);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    const res = await fetch(url, {
      headers: { "User-Agent": "Tritone/1.0 (tritoneapp.it)", "Accept-Language": "it" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const lista = (await res.json()) as { display_name?: string; lat?: string; lon?: string; place_rank?: number }[];
    const buone = lista.filter((voce) => Number.isFinite(Number(voce.lat)) && Number.isFinite(Number(voce.lon)));
    // Province e regioni hanno un rango più basso (fino a 12): la città, il paese o la frazione ne hanno uno dal 13 in su.
    const scelta = buone.find((voce) => Number(voce.place_rank) >= 13) ?? buone[0];
    const punto: PuntoDiving | null = scelta
      ? { lat: Number(scelta.lat), lon: Number(scelta.lon), nome: String(scelta.display_name ?? "").split(",").slice(0, 2).join(",").trim() }
      : null;
    if (sql) await scriviMemoria(sql, chiave, { punto }, punto ? LUOGHI_TENUTI : LUOGHI_VUOTI);
    return punto;
  });

/** Il titolare sceglie (o toglie, con i campi vuoti) la camera iperbarica che esce sul cartello delle emergenze. */
export const salvaCameraIperbarica = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const pulisci = (valore: unknown, lungo: number) => String(valore ?? "").trim().replace(/\s+/g, " ").slice(0, lungo);
    const nome = pulisci(raw.nome, 160);
    const telefono = pulisci(raw.telefono, 120);
    if (telefono && !nome) throw new Error("Scrivi il nome della camera iperbarica.");
    if (nome && !/\d{5,}/.test(telefono.replace(/[\s./-]/g, ""))) throw new Error("Scrivi il numero di telefono della camera iperbarica.");
    return { nome, telefono };
  })
  .handler(async ({ data, context }): Promise<{ nome: string; telefono: string }> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    await sql`update club set iperbarica_nome = ${data.nome}, iperbarica_telefono = ${data.telefono} where id = ${club.id}`;
    return data;
  });
