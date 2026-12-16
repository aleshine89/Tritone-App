import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { giroGiornataPerfetta } from "@/lib/giornata.server";

// Lo chiama Vercel Cron il giovedì (vercel.json). Con CRON_SECRET impostato su Vercel serve quella chiave;
// senza, passa solo la chiamata di Vercel Cron. Rifarlo non fa danni: un avviso a settimana al massimo.
function ammesso(request: Request): boolean {
  const segreto = process.env.CRON_SECRET;
  if (segreto) return request.headers.get("authorization") === `Bearer ${segreto}`;
  return (request.headers.get("user-agent") ?? "").startsWith("vercel-cron/");
}

export const Route = createFileRoute("/api/giornata-perfetta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!ammesso(request)) return new Response("Non autorizzato", { status: 401 });
        const sql = await getSql();
        const esito = await giroGiornataPerfetta(sql);
        return Response.json(esito);
      },
    },
  },
});
