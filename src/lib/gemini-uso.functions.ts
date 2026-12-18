import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requirePlatform } from "@/lib/fondale.functions";
import { leggiUsoGeminiDb, type UsoGemini } from "@/lib/gemini-limiti.server";

export type { UsoGemini };

/** Solo il gestore: quante richieste a Gemini oggi e nel mese, divise per tipo. */
export const leggiUsoGemini = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<UsoGemini> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    return leggiUsoGeminiDb(sql);
  });
