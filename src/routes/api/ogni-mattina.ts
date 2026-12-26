import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { giroAvvisiPiano } from "@/lib/avvisi-piano.server";
import { giroAvvisiScadenze } from "@/lib/avvisi-scadenze.server";
import { resocontoSettimana, segnalaErrore } from "@/lib/errori.server";

// Lo chiama Vercel Cron ogni mattina alle 7 (vercel.json). Con CRON_SECRET impostato su Vercel serve quella chiave;
// senza, passa solo la chiamata di Vercel Cron. Rifarlo non fa danni: ogni avviso parte una volta sola.
function ammesso(request: Request): boolean {
  const segreto = process.env.CRON_SECRET;
  if (segreto) return request.headers.get("authorization") === `Bearer ${segreto}`;
  return (request.headers.get("user-agent") ?? "").startsWith("vercel-cron/");
}

function oggiRoma(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const Route = createFileRoute("/api/ogni-mattina")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!ammesso(request)) return new Response("Non autorizzato", { status: 401 });
        const sql = await getSql();
        const oggi = oggiRoma();
        const esito: Record<string, unknown> = {};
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
        return Response.json(esito);
      },
    },
  },
});
