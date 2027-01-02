import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { chiediCitta } from "@/lib/citta-posizione.server";
import { chiaveCitta, domandaCitta, pulisciLuogo, type PuntoCitta } from "@/lib/citta-posizione";
import { getSql } from "@/lib/db";
import { requireOwner } from "@/lib/fondale.functions";
import { leggiMemoria, prendiTurno } from "@/lib/memoria-servizi.server";
import { troppiTentativi } from "@/lib/tentativi.server";

// La camera iperbarica più vicina al diving (1/1/2027): l'app la propone, il titolare la sceglie e la corregge,
// e da lì esce sul cartello delle emergenze. Qui: dove sta il diving (dalla città) e il salvataggio della scelta.

export type PuntoDiving = PuntoCitta;

/** Ricerche nuove, cioè non ancora in memoria, che una persona può fare in un minuto. */
const RICERCHE_AL_MINUTO = 20;

/** Dove sta una città, per misurare le distanze. Con «Ancona» Nominatim risponde prima con la provincia: si prende la città. */
export const doveStaLaCitta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const citta = pulisciLuogo(raw.citta);
    if (citta.length < 2) throw new Error("Manca la città del diving.");
    return { citta, provincia: pulisciLuogo(raw.provincia) };
  })
  .handler(async ({ data, context }): Promise<PuntoDiving | null> => {
    // Nominatim è gratuito e chiede due cose: tenere in memoria le risposte e non superare una richiesta
    // al secondo da tutta l'app (lo stesso turno della ricerca dei luoghi delle Condizioni).
    const sql = await getSql().catch(() => null);
    const q = domandaCitta(data.citta, data.provincia);
    const chiave = chiaveCitta(q);
    const tenuto = sql ? await leggiMemoria<{ punto: PuntoDiving | null }>(sql, chiave) : null;
    if (tenuto && tenuto.valore && typeof tenuto.valore === "object") return tenuto.valore.punto ?? null;
    if (await troppiTentativi(`luoghi:${context.userId}`, RICERCHE_AL_MINUTO, 1)) {
      throw new Error("Troppe ricerche in poco tempo. Aspetta un minuto e riprova.");
    }
    if (sql && !(await prendiTurno(sql, "luoghi"))) {
      throw new Error("La ricerca dei luoghi è occupata. Riprova tra qualche secondo.");
    }
    // la richiesta, la scelta della città tra le risposte e la memoria stanno in citta-posizione (le usa anche la mappa dei diving)
    const risposta = await chiediCitta(sql, q);
    return risposta ? risposta.punto : null;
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
