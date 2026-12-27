import { getSql } from "@/lib/db";
import { chiaveLettura, leggiPunto, type LetturaMare } from "@/lib/mare.functions";
import { MARE_TENUTO } from "@/lib/memoria-durate";
import { leggiMemoria, scriviMemoria } from "@/lib/memoria-servizi.server";

/** Una lettura del mare vale 3 ore: nella memoria di questo server e in quella condivisa del database. */
const DURATA = MARE_TENUTO * 1000;
const MEMORIA_MASSIMA = 400;
type LetturaTenuta = { at: number; lettura: LetturaMare };
const memoria = new Map<string, LetturaTenuta>();

function tieni(chiave: string, voce: LetturaTenuta): void {
  if (memoria.size >= MEMORIA_MASSIMA) {
    // Prima escono le letture scadute (comprese quelle dei giorni passati); se non basta, si riparte da capo.
    for (const [nome, tenuta] of memoria) if (Date.now() - tenuta.at >= DURATA) memoria.delete(nome);
    if (memoria.size >= MEMORIA_MASSIMA) memoria.clear();
  }
  memoria.set(chiave, voce);
}

function valida(voce: unknown): voce is LetturaTenuta {
  const tenuta = voce as LetturaTenuta | null;
  return Boolean(
    tenuta &&
      typeof tenuta.at === "number" &&
      Date.now() - tenuta.at < DURATA &&
      tenuta.lettura?.copertura === true &&
      Array.isArray(tenuta.lettura.giorni),
  );
}

/**
 * Il mare di un punto, senza le misure di chi guarda (le aggiunge leggiMare). Cerca prima nella memoria di
 * questo server, poi in quella condivisa (database), e solo alla fine chiede a Copernicus. Così un punto
 * appena letto da un altro server, o dal giro di «Giornata perfetta», non si legge due volte.
 * Come prima, si tiene solo una lettura con copertura.
 */
export async function letturaPunto(lat: number, lon: number): Promise<LetturaMare> {
  const chiave = chiaveLettura(lat, lon);
  const tenuto = memoria.get(chiave);
  if (tenuto && Date.now() - tenuto.at < DURATA) return tenuto.lettura;
  const sql = await getSql().catch(() => null);
  const condivisa = sql ? await leggiMemoria<unknown>(sql, `mare:${chiave}`) : null;
  if (condivisa && valida(condivisa.valore)) {
    tieni(chiave, condivisa.valore);
    return condivisa.valore.lettura;
  }
  const lettura = await leggiPunto(lat, lon);
  if (lettura.copertura) {
    const voce = { at: Date.now(), lettura };
    tieni(chiave, voce);
    if (sql) await scriviMemoria(sql, `mare:${chiave}`, voce, MARE_TENUTO);
  }
  return lettura;
}
