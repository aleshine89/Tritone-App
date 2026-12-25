import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSql } from "@/lib/db";
import { chiudiPagamentoStripe } from "@/lib/pagamenti.functions";

/**
 * Conferma diretta di Stripe (25/12/2026): se chi paga con carta chiude la pagina prima di tornare all'app,
 * il pagamento viene registrato lo stesso. Serve il segreto STRIPE_WEBHOOK_SECRET in Vercel (whsec_...).
 * Senza segreto risponde 503 e non fa niente.
 */
function firmaValida(corpo: string, intestazione: string, segreto: string): boolean {
  const parti = Object.fromEntries(
    intestazione.split(",").map((pezzo) => {
      const i = pezzo.indexOf("=");
      return [pezzo.slice(0, i).trim(), pezzo.slice(i + 1).trim()];
    }),
  ) as Record<string, string>;
  const quando = Number(parti.t);
  if (!Number.isFinite(quando) || Math.abs(Date.now() / 1000 - quando) > 300) return false;
  const attesa = createHmac("sha256", segreto).update(`${parti.t}.${corpo}`).digest("hex");
  const firme = intestazione
    .split(",")
    .map((pezzo) => pezzo.trim())
    .filter((pezzo) => pezzo.startsWith("v1="))
    .map((pezzo) => pezzo.slice(3));
  return firme.some((firma) => firma.length === attesa.length && timingSafeEqual(Buffer.from(firma), Buffer.from(attesa)));
}

type Evento = {
  type?: string;
  data?: { object?: { id?: string; payment_status?: string; metadata?: { pagamento?: string; user?: string } } };
};

export const Route = createFileRoute("/api/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const segreto = process.env.STRIPE_WEBHOOK_SECRET;
        if (!segreto) return new Response("Webhook non configurato", { status: 503 });
        const corpo = await request.text();
        if (!firmaValida(corpo, request.headers.get("stripe-signature") ?? "", segreto)) return new Response("Firma non valida", { status: 400 });
        let evento: Evento;
        try {
          evento = JSON.parse(corpo) as Evento;
        } catch {
          return new Response("Corpo non valido", { status: 400 });
        }
        const sessione = evento.data?.object;
        if ((evento.type === "checkout.session.completed" || evento.type === "checkout.session.async_payment_succeeded") && sessione?.payment_status === "paid" && sessione.id) {
          const sql = await getSql();
          try {
            await chiudiPagamentoStripe(sql, sessione.id, Number(sessione.metadata?.pagamento), sessione.metadata?.user ?? "");
          } catch (reason) {
            console.error("[stripe] pagamento non registrato", reason instanceof Error ? reason.message : reason);
            // un pagamento incassato ma non registrato: il gestore lo deve sapere subito
            const { segnalaErrore } = await import("@/lib/errori.server");
            await segnalaErrore(reason, "pagamento con carta non registrato", true);
            return new Response("Non registrato", { status: 500 });
          }
        }
        return Response.json({ ricevuto: true });
      },
    },
  },
});
