import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { giroAvvisiPiano } from "@/lib/avvisi-piano.server";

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
        const piano = await giroAvvisiPiano(sql, oggiRoma());
        return Response.json({ piano });
      },
    },
  },
});
