import { getSql } from "@/lib/db";

/**
 * Limite di tentativi che regge anche con più server (Vercel): ogni tentativo è una riga nel database.
 * Restituisce true se nella finestra ci sono già `massimo` tentativi (e in quel caso non ne conta un altro).
 * Se il database non risponde, lascia passare: il limite non deve mai bloccare chi usa l'app per un guasto.
 */
export async function troppiTentativi(chiave: string, massimo: number, minuti: number): Promise<boolean> {
  try {
    const sql = await getSql();
    const righe = await sql<{ n: number }>`
      select count(*)::int as n from tentativi
      where chiave = ${chiave} and creato_il > now() - make_interval(mins => ${minuti})
    `;
    if (Number(righe[0]?.n ?? 0) >= massimo) return true;
    await sql`insert into tentativi (chiave) values (${chiave})`;
    if (Math.random() < 0.02) await sql`delete from tentativi where creato_il < now() - interval '2 days'`;
    return false;
  } catch {
    return false;
  }
}

/** Indirizzo di chi chiama, per un limite per connessione oltre a quello per mail. */
export function ipDi(headers: Headers): string {
  const inoltro = headers.get("x-forwarded-for") ?? "";
  return (inoltro.split(",")[0] || headers.get("x-real-ip") || "").trim().slice(0, 64) || "sconosciuto";
}

/** Solo conta: true se nella finestra ci sono già `massimo` tentativi. */
export async function giaTroppi(chiave: string, massimo: number, minuti: number): Promise<boolean> {
  try {
    const sql = await getSql();
    const righe = await sql<{ n: number }>`
      select count(*)::int as n from tentativi
      where chiave = ${chiave} and creato_il > now() - make_interval(mins => ${minuti})
    `;
    return Number(righe[0]?.n ?? 0) >= massimo;
  } catch {
    return false;
  }
}

/** Segna un tentativo sbagliato. */
export async function segnaTentativo(chiave: string): Promise<void> {
  try {
    const sql = await getSql();
    await sql`insert into tentativi (chiave) values (${chiave})`;
  } catch {
    // il conteggio non deve mai fermare l'app
  }
}
