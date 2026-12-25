import { createFileRoute } from "@tanstack/react-router";

// La versione pubblicata (26/12/2026): chi tiene l'app aperta per giorni si accorge della nuova e si aggiorna
// da solo, mai mentre sta scrivendo (pwa.tsx).
export const Route = createFileRoute("/api/versione")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(
          { v: process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "locale" },
          { headers: { "cache-control": "no-store" } },
        ),
    },
  },
});
