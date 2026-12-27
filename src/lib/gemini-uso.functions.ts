import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requirePlatform } from "@/lib/fondale.functions";
import { leggiUsoGeminiDb, type UsoGemini } from "@/lib/gemini-limiti.server";
import { leggiUsoMailDb, type UsoMail } from "@/lib/mail-tetto.server";

export type { UsoGemini, UsoMail };

/** Solo il gestore: quante mail sono partite oggi e nel mese. */
export const leggiUsoMail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<UsoMail> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    return leggiUsoMailDb(sql);
  });

/** Solo il gestore: quante richieste a Gemini oggi e nel mese, divise per tipo. */
export const leggiUsoGemini = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<UsoGemini> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    return leggiUsoGeminiDb(sql);
  });
