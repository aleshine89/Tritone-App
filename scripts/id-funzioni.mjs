// Gli identificativi delle funzioni del server (2/1/2027, pacchetto F).
//
// Il telefono chiama una funzione del server con un identificativo che TanStack Start calcola dal file in cui sta
// e dal suo nome: sha256 di «percorso del file--nome». Chi ha l'app aperta con la versione di prima continua a
// usare gli identificativi di prima: se una funzione cambia file, il suo cambia, e quel telefono la chiamerebbe a vuoto
// finché non ricarica.
//
// src/lib/fondale.functions.ts era un file solo di dodicimila righe e lo si spezza per argomento, una zona per volta.
// Le funzioni dei file nati da lì tengono l'identificativo che avevano là: per i telefoni non è cambiato niente.
//
// Quando si stacca un'altra zona: aggiungere il file nuovo a FILE_SPEZZATI. Nient'altro.
// Nota: in questi file due funzioni non possono chiamarsi come una di fondale.functions.ts (avrebbero lo stesso
// identificativo; TanStack Start se ne accorge e ne rinomina una, senza errori, ma è meglio non arrivarci).
import { createHash } from "node:crypto";

/** Il file dove le funzioni stavano tutte fino al 2/1/2027. */
export const FILE_DI_PRIMA = "src/lib/fondale.functions.ts";

/** I file nati spezzando quello grande. */
export const FILE_SPEZZATI = ["src/lib/soci.functions.ts", "src/lib/logbook.functions.ts", "src/lib/uscite.functions.ts", "src/lib/gestore.functions.ts"];

/**
 * La regola data a TanStack Start (`serverFns.generateFunctionId` in vite.config.ts).
 * @param {{ filename: string, functionName: string }} dati il file (dalla radice del progetto) e il nome della funzione
 * @returns {string | undefined} l'identificativo di prima per le funzioni dei file spezzati; `undefined` per tutte le altre,
 *   che TanStack Start calcola come ha sempre fatto
 */
export function idFunzione({ filename, functionName }) {
  const file = filename.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!FILE_SPEZZATI.includes(file)) return undefined;
  return createHash("sha256").update(`${FILE_DI_PRIMA}--${functionName}`).digest("hex");
}
