import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { TIPI_AVVISO } from "@/lib/avvisi-tipi";

// Avvisi migliori (sua scelta del 15/12/2026): cosa arriva sul telefono e «Cancella notifiche vecchie».

export type PreferenzeAvvisi = { spenti: string[]; silenzio: boolean; da: number; a: number };

const PREDEFINITE: PreferenzeAvvisi = { spenti: [], silenzio: true, da: 22, a: 7 };
const TIPI = new Set<string>(TIPI_AVVISO.map((t) => t.id));

export const leggiPreferenzeAvvisi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PreferenzeAvvisi> => {
    const sql = await getSql();
    const rows = await sql<{ spenti: string; silenzio: boolean; silenzio_da: number; silenzio_a: number }>`
      select spenti, silenzio, silenzio_da, silenzio_a from avvisi_preferenze where user_id = ${context.userId}
    `;
    const p = rows[0];
    if (!p) return PREDEFINITE;
    return { spenti: p.spenti.split(",").filter((t) => TIPI.has(t)), silenzio: Boolean(p.silenzio), da: Number(p.silenzio_da), a: Number(p.silenzio_a) };
  });

const ora = (v: unknown, base: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : base;
};

export const salvaPreferenzeAvvisi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): PreferenzeAvvisi => {
    const raw = (input ?? {}) as Record<string, unknown>;
    const spenti = Array.isArray(raw.spenti) ? [...new Set(raw.spenti.map(String).filter((t) => TIPI.has(t)))] : [];
    return { spenti, silenzio: raw.silenzio !== false, da: ora(raw.da, 22), a: ora(raw.a, 7) };
  })
  .handler(async ({ context, data }): Promise<PreferenzeAvvisi> => {
    const sql = await getSql();
    await sql`
      insert into avvisi_preferenze (user_id, spenti, silenzio, silenzio_da, silenzio_a, updated_at)
      values (${context.userId}, ${data.spenti.join(",")}, ${data.silenzio}, ${data.da}, ${data.a}, now())
      on conflict (user_id) do update set spenti = excluded.spenti, silenzio = excluded.silenzio,
        silenzio_da = excluded.silenzio_da, silenzio_a = excluded.silenzio_a, updated_at = now()
    `;
    return data;
  });

/** Nasconde a chi la chiede gli avvisi già letti più vecchi di 30 giorni. Per gli altri restano. */
export const pulisciAvvisiLetti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ tolti: number }> => {
    const sql = await getSql();
    const rows = await sql<{ n: number }>`
      with tolti as (
        update notification_reads r set nascosto = true
        from notifications n
        where r.notification_id = n.id and r.user_id = ${context.userId} and not r.nascosto
          and n.created_at < now() - interval '30 days'
        returning 1
      )
      select count(*)::int as n from tolti
    `;
    return { tolti: Number(rows[0]?.n ?? 0) };
  });
