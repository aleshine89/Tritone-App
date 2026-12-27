/** Pausa minima tra due partenze dello stesso giro automatico, quando chi chiama non ha la chiave. */
export const PAUSA_GIRO_MS = 10 * 60_000;

/**
 * Chi sta chiamando un giro automatico (`/api/ogni-mattina`, `/api/giornata-perfetta`).
 * - «chiave»: su Vercel c'è CRON_SECRET e la chiamata la porta: è Vercel Cron, di sicuro.
 * - «cron»: CRON_SECRET non c'è e la chiamata si presenta come Vercel Cron. Quel nome lo può scrivere chiunque:
 *   per questo, senza chiave, lo stesso giro parte al massimo una volta ogni dieci minuti.
 * - «no»: non passa.
 */
export function chiChiamaIlGiro(segreto: string | undefined, intestazioni: { get(nome: string): string | null }): "chiave" | "cron" | "no" {
  if (segreto) return intestazioni.get("authorization") === `Bearer ${segreto}` ? "chiave" : "no";
  return (intestazioni.get("user-agent") ?? "").startsWith("vercel-cron/") ? "cron" : "no";
}
