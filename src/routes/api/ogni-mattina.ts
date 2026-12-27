import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { giroAvvisiPiano } from "@/lib/avvisi-piano.server";
import { giroAvvisiScadenze } from "@/lib/avvisi-scadenze.server";
import { resocontoSettimana, segnalaErrore } from "@/lib/errori.server";
import { giroGiornataPerfetta } from "@/lib/giornata.server";
import { fermaIlGiro } from "@/lib/giri.server";
import { pulisciMemoria } from "@/lib/memoria-servizi.server";
import { pulisciRigheVecchie } from "@/lib/pulizia.server";

/** La funzione ha 60 secondi: i giri di questa chiamata, tutti insieme, si fermano prima. */
const TEMPO_CHIAMATA = 52_000;

// Lo chiama Vercel Cron ogni mattina alle 7 (vercel.json). Con CRON_SECRET impostato su Vercel serve quella chiave;
// senza, passa chi si presenta come Vercel Cron, al massimo una volta ogni dieci minuti (`fermaIlGiro`).
// Rifarlo non fa danni: ogni avviso parte una volta sola.

function oggiRoma(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const Route = createFileRoute("/api/ogni-mattina")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const fermo = await fermaIlGiro(getSql, request, "ogni-mattina");
        if (fermo) return fermo;
        const partenza = Date.now();
        const sql = await getSql();
        const oggi = oggiRoma();
        const esito: Record<string, unknown> = {};
        // Le risposte scadute dei servizi gratuiti (luoghi, mare, specie) escono dalla memoria condivisa.
        await pulisciMemoria(sql);
        // Righe che non servono più a nessuno: sessioni e codici scaduti, tentativi vecchi, cestino oltre i 30 giorni.
        esito.pulizia = await pulisciRigheVecchie(sql);
        // Ogni giro va da solo: se uno si rompe, gli altri partono lo stesso e il gestore viene avvisato.
        try {
          esito.piano = await giroAvvisiPiano(sql, oggi);
        } catch (reason) {
          await segnalaErrore(reason, "avvisi del piano");
          esito.piano = "errore";
        }
        try {
          const scadenze = await giroAvvisiScadenze(sql, oggi);
          esito.scadenze = scadenze;
          // Il giro si è fermato prima della fine (tempo o tetto delle mail): chi resta parte domani, ma il gestore lo deve sapere.
          if (scadenze.rimandate > 0 && scadenze.persone > 0) {
            await segnalaErrore(new Error(`Promemoria delle scadenze: ${scadenze.rimandate} persone rimandate a domani.`), "promemoria delle scadenze", true);
          }
        } catch (reason) {
          await segnalaErrore(reason, "promemoria delle scadenze");
          esito.scadenze = "errore";
        }
        if (new Date(`${oggi}T12:00:00Z`).getUTCDay() === 1) {
          try {
            await resocontoSettimana(sql);
            esito.resoconto = true;
          } catch (reason) {
            await segnalaErrore(reason, "resoconto della settimana");
          }
        }
        // Venerdì: «Giornata perfetta» guarda chi giovedì non è stato guardato (giro fermato dal tempo, o iscritto dopo).
        if (new Date(`${oggi}T12:00:00Z`).getUTCDay() === 5) {
          try {
            const resta = Math.max(3_000, TEMPO_CHIAMATA - (Date.now() - partenza));
            const ripresa = await giroGiornataPerfetta(sql, new Date(), { tempo: resta });
            esito.giornata = ripresa;
            if (ripresa.rimandati > 0) {
              await segnalaErrore(new Error(`Giornata perfetta: ${ripresa.rimandati} persone non guardate questa settimana.`), "giornata perfetta", true);
            }
          } catch (reason) {
            await segnalaErrore(reason, "giornata perfetta");
            esito.giornata = "errore";
          }
        }
        return Response.json(esito);
      },
    },
  },
});
