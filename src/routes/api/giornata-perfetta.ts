import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { giroGiornataPerfetta } from "@/lib/giornata.server";
import { fermaIlGiro } from "@/lib/giri.server";

// Lo chiama Vercel Cron il giovedì (vercel.json). Con CRON_SECRET impostato su Vercel serve quella chiave;
// senza, passa chi si presenta come Vercel Cron, al massimo una volta ogni dieci minuti (`fermaIlGiro`).
// Rifarlo non fa danni: un avviso a settimana al massimo.

export const Route = createFileRoute("/api/giornata-perfetta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const fermo = await fermaIlGiro(getSql, request, "giornata-perfetta");
        if (fermo) return fermo;
        const sql = await getSql();
        const esito = await giroGiornataPerfetta(sql);
        return Response.json(esito);
      },
    },
  },
});
