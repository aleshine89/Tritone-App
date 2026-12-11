import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { CLAUSOLE_ELENCO, CLAUSOLE_TESTO, CLAUSOLE_VERSIONE } from "@/lib/legali";

// Termini 3.12, art. 18.3: il diving approva le clausole dell'art. 1341 c.c. con una firma vera
// (firma digitale, oppure a penna e scansione). Il PDF firmato si carica qui e il gestore lo controlla.

export type StatoClausole = {
  clubId: number;
  nomeClub: string;
  sede: string;
  codiceFiscale: string;
  titolare: string;
  firmate: { quando: string; versione: string; nomeFile: string } | null;
};

const TIPI_FILE = ["application/pdf", "image/jpeg", "image/png"] as const;
const MASSIMO = 4_000_000;

async function clubDelTitolare(sql: Sql, userId: string): Promise<{ id: number; nome: string; sede: string; codice_fiscale: string }> {
  const rows = await sql<{ id: number; nome: string; sede: string | null; codice_fiscale: string | null }>`
    select id, nome, sede, codice_fiscale from club
    where owner_user_id = ${userId} or co_owner_user_id = ${userId}
    order by id
    limit 1
  `;
  const row = rows[0];
  if (!row) throw new Error("Solo il titolare del diving firma le clausole.");
  return { id: Number(row.id), nome: row.nome, sede: row.sede ?? "", codice_fiscale: row.codice_fiscale ?? "" };
}

async function ultimaFirma(sql: Sql, clubId: number) {
  const rows = await sql<{ quando: string; versione: string; nome_file: string }>`
    select to_char(caricato_il at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') as quando, versione, nome_file
    from approvazioni_clausole where club_id = ${clubId}
    order by caricato_il desc, id desc
    limit 1
  `;
  const row = rows[0];
  return row ? { quando: row.quando, versione: row.versione, nomeFile: row.nome_file } : null;
}

async function impronta(base64: string): Promise<string> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const statoClausole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StatoClausole> => {
    const sql = await getSql();
    const club = await clubDelTitolare(sql, context.userId);
    const persone = await sql<{ nome: string | null; cognome: string | null }>`select nome, cognome from profiles where user_id = ${context.userId}`;
    const titolare = `${persone[0]?.nome ?? ""} ${persone[0]?.cognome ?? ""}`.trim();
    return {
      clubId: club.id,
      nomeClub: club.nome,
      sede: club.sede,
      codiceFiscale: club.codice_fiscale,
      titolare,
      firmate: await ultimaFirma(sql, club.id),
    };
  });

export const caricaClausole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const dati = typeof raw.dati === "string" ? raw.dati : "";
    const nome = typeof raw.nome === "string" ? raw.nome.trim().slice(0, 120) : "";
    const tipo = TIPI_FILE.find((voce) => dati.startsWith(`data:${voce};base64,`));
    if (!tipo) throw new Error("Carica il PDF firmato (oppure una foto JPG o PNG).");
    if (dati.length > MASSIMO) throw new Error("Il file è troppo grande: massimo 3 MB.");
    return { dati, nome: nome || "clausole-firmate", tipo };
  })
  .handler(async ({ context, data }): Promise<StatoClausole["firmate"]> => {
    const sql = await getSql();
    const club = await clubDelTitolare(sql, context.userId);
    const firma = await impronta(data.dati.slice(data.dati.indexOf(",") + 1));
    await sql`
      insert into approvazioni_clausole (club_id, user_id, versione, nome_file, file_data, impronta)
      values (${club.id}, ${context.userId}, ${CLAUSOLE_VERSIONE}, ${data.nome}, ${data.dati}, ${firma})
    `;
    const emailRows = await sql<{ email: string }>`select email from "user" where id = ${context.userId}`;
    const email = (emailRows[0]?.email ?? "").trim().slice(0, 160);
    const { ipRichiesta } = await import("@/lib/legali.server");
    const testo = [
      `Diving: ${club.nome}${club.codice_fiscale ? `, C.F./P.IVA ${club.codice_fiscale}` : ""}`,
      CLAUSOLE_TESTO,
      ...CLAUSOLE_ELENCO.map((voce) => `- ${voce}`),
      `File firmato caricato: ${data.nome} (sha256 ${firma}). La firma va controllata dal gestore.`,
    ].join("\n");
    await sql`
      insert into accettazioni_legali (user_id, email, tipo, ip, pacchetto, versione, testo)
      values (${context.userId}, ${email}, ${"clausole"}, ${ipRichiesta()}, ${`clausole-${club.id}`}, ${CLAUSOLE_VERSIONE}, ${testo})
    `;
    return ultimaFirma(sql, club.id);
  });

/** Il PDF firmato, per il gestore (o per il titolare stesso). */
export const apriClausole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const clubId = Number((input as { clubId?: unknown } | null)?.clubId);
    if (!Number.isInteger(clubId) || clubId <= 0) throw new Error("Diving non valido.");
    return { clubId };
  })
  .handler(async ({ context, data }): Promise<{ dati: string; nome: string }> => {
    const sql = await getSql();
    const ruolo = await sql<{ role: string }>`select role from profiles where user_id = ${context.userId}`;
    if (ruolo[0]?.role !== "piattaforma") {
      const mio = await sql<{ id: number }>`
        select id from club where id = ${data.clubId} and (owner_user_id = ${context.userId} or co_owner_user_id = ${context.userId})
      `;
      if (!mio[0]) throw new Error("Solo il gestore o il titolare aprono questo documento.");
    }
    const rows = await sql<{ file_data: string; nome_file: string }>`
      select file_data, nome_file from approvazioni_clausole where club_id = ${data.clubId}
      order by caricato_il desc, id desc
      limit 1
    `;
    if (!rows[0]) throw new Error("Il diving non ha ancora caricato le clausole firmate.");
    return { dati: rows[0].file_data, nome: rows[0].nome_file };
  });
