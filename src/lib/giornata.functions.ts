import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requirePro } from "@/lib/fondale.functions";

// «Giornata perfetta» (Pro): la scelta di ognuno. Il giro del giovedì sta in giornata.server.ts.

export type Giornata = { acceso: boolean; voto: 6 | 7 | 8; preferiti: string[] };

const voto = (v: unknown): 6 | 7 | 8 => (v === 6 || v === 8 ? v : 7);

export const leggiGiornata = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Giornata> => {
    const sql = await getSql();
    const [riga] = await sql<{ acceso: boolean; voto_min: number }>`
      select acceso, voto_min from giornata_perfetta where user_id = ${context.userId}
    `;
    const punti = await sql<{ nome: string }>`
      select p.nome from punti_preferiti f join punti_immersione p on p.id = f.punto_id
      where f.user_id = ${context.userId} order by p.nome limit 40
    `;
    return { acceso: Boolean(riga?.acceso), voto: voto(Number(riga?.voto_min)), preferiti: punti.map((p) => p.nome) };
  });

export const salvaGiornata = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    return { acceso: raw.acceso === true, voto: voto(Number(raw.voto)) };
  })
  .handler(async ({ context, data }): Promise<{ acceso: boolean; voto: 6 | 7 | 8 }> => {
    const sql = await getSql();
    if (data.acceso) await requirePro(sql, context.userId);
    await sql`
      insert into giornata_perfetta (user_id, acceso, voto_min, updated_at)
      values (${context.userId}, ${data.acceso}, ${data.voto}, now())
      on conflict (user_id) do update set acceso = excluded.acceso, voto_min = excluded.voto_min, updated_at = now()
    `;
    return data;
  });
