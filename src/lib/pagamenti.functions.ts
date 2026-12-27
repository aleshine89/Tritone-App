import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import {
  IBAN,
  INTESTATARIO,
  PREZZO_DIVING_CENT,
  PREZZO_POSTO_CENT,
  PREZZO_SCUOLA_CENT,
  PREZZO_SUB_CENT,
  estendiAnno,
  euro,
  piuUnAnno,
} from "@/lib/prezzi";
import { ACQUISTO_AVVIO, ACQUISTO_CONDIZIONI, VERSIONE_CONDIZIONI, VERSIONE_PRIVACY, VERSIONE_TERMINI } from "@/lib/legali";
import { VENDITORE, piedeMail } from "@/lib/venditore";
import { emailValida, mailRicevuta, proDopoRimborso, recessoAperto, rimborsoEntro, testoDichiarazione, ultimoGiornoRecesso } from "@/lib/recesso";

export type FatturaDati = {
  nome: string;
  cognome: string;
  ragione: string;
  cf: string;
  piva: string;
  indirizzo: string;
  sdi: string;
  pec: string;
};

export type PagamentoRiga = {
  id: number;
  quando: string;
  userId: string;
  nome: string;
  tipo: string;
  metodo: string;
  importoCent: number;
  fattura: boolean;
  dati: FatturaDati;
  mese: string;
  stato: string;
  applicato: boolean;
  /** Il diving ha caricato il PDF firmato delle clausole (Termini 18.3). */
  clausole: boolean;
};

const TIPI = ["sub", "scuola", "diving", "posto"] as const;
type Tipo = (typeof TIPI)[number];

function si(value: boolean | string | null): boolean {
  if (value == null) return true;
  if (typeof value === "boolean") return value;
  return value === "t" || value === "true" || value === "1";
}

function oggiRoma(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function testo(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function datiFattura(value: unknown): FatturaDati {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    nome: testo(raw.nome, 80),
    cognome: testo(raw.cognome, 80),
    ragione: testo(raw.ragione, 120),
    cf: testo(raw.cf, 16).toUpperCase(),
    piva: testo(raw.piva, 16),
    indirizzo: testo(raw.indirizzo, 160),
    sdi: testo(raw.sdi, 7).toUpperCase(),
    pec: testo(raw.pec, 80),
  };
}

function importoDi(tipo: Tipo): number {
  if (tipo === "sub") return PREZZO_SUB_CENT;
  if (tipo === "scuola") return PREZZO_SCUOLA_CENT;
  if (tipo === "diving") return PREZZO_DIVING_CENT;
  return PREZZO_POSTO_CENT;
}

async function clubDelTitolare(sql: Sql, userId: string): Promise<{ id: number; mezzo: boolean }> {
  const rows = await sql<{ id: number; mezzo_nautico: boolean | string | null }>`
    select id, mezzo_nautico from club
    where owner_user_id = ${userId} or co_owner_user_id = ${userId}
    order by id
    limit 1
  `;
  const row = rows[0];
  if (!row) throw new Error("Solo il titolare paga il piano della struttura.");
  return { id: Number(row.id), mezzo: si(row.mezzo_nautico) };
}

/** Attiva il piano una volta sola: chi segna per primo «applicato» lo attiva, un secondo tocco (o la conferma di Stripe insieme) non fa niente. */
async function attivaUnaVolta(sql: Sql, row: { id: number; user_id: string; club_id: number | null; tipo: string; posti_extra?: number | null }): Promise<void> {
  const presa = await sql<{ id: number }>`update pagamenti set applicato = true where id = ${row.id} and not applicato returning id`;
  if (!presa[0]) return;
  try {
    await attiva(sql, row);
  } catch (reason) {
    await sql`update pagamenti set applicato = false where id = ${row.id}`;
    throw reason;
  }
}

async function attiva(sql: Sql, row: { id?: number; user_id: string; club_id: number | null; tipo: string; posti_extra?: number | null }): Promise<void> {
  const oggi = oggiRoma();
  if (row.tipo === "sub") {
    const attuali = await sql<{ fino: string | null }>`select pro_fino::text as fino from profiles where user_id = ${row.user_id}`;
    const fino = estendiAnno(oggi, attuali[0]?.fino ?? "");
    await sql`update profiles set piano = 'pro', pro_fino = ${fino}, ruolo = coalesce(ruolo, 'sub') where user_id = ${row.user_id}`;
    return;
  }
  if (!row.club_id) throw new Error("Manca la struttura.");
  if (row.tipo === "posto") {
    // Condizioni Economiche 1.5: il posto extra vale fino alla scadenza annuale del piano della struttura.
    const piano = await sql<{ fino: string | null }>`select attivo_fino::text as fino from club where id = ${row.club_id}`;
    const scade = piano[0]?.fino && piano[0].fino.slice(0, 10) >= oggi ? piano[0].fino.slice(0, 10) : piuUnAnno(oggi);
    await sql`insert into club_posti_extra (club_id, pagamento_id, fino) values (${row.club_id}, ${row.id ?? null}, ${scade})`;
    return;
  }
  const attuali = await sql<{ fino: string | null }>`select attivo_fino::text as fino from club where id = ${row.club_id}`;
  const fino = estendiAnno(oggi, attuali[0]?.fino ?? "");
  await sql`update club set piano = 'active', stato = 'attiva', attivo_fino = ${fino} where id = ${row.club_id}`;
  // Rinnovo con i posti extra: valgono fino alla nuova scadenza del piano.
  const posti = Math.max(0, Math.min(200, Number(row.posti_extra ?? 0)));
  for (let i = 0; i < posti; i++) {
    await sql`insert into club_posti_extra (club_id, pagamento_id, fino) values (${row.club_id}, ${row.id ?? null}, ${fino})`;
  }
}

/** Il piano pagato della struttura è ancora valido? (i posti extra si comprano solo allora) */
async function pianoPagatoFino(sql: Sql, clubId: number): Promise<string | null> {
  const rows = await sql<{ piano: string | null; fino: string | null }>`select piano, attivo_fino::text as fino from club where id = ${clubId}`;
  const fino = rows[0]?.fino?.slice(0, 10) ?? "";
  return rows[0]?.piano === "active" && fino >= oggiRoma() ? fino : null;
}

export const leggiFattura = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<FatturaDati> => {
    const sql = await getSql();
    const rows = await sql<{ dati: unknown }>`select dati from fatture_anagrafica where user_id = ${context.userId}`;
    return datiFattura(rows[0]?.dati);
  });

export const avviaPagamento = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const tipo = testo(raw.tipo, 20);
    const metodo = testo(raw.metodo, 20);
    if (!TIPI.includes(tipo as Tipo)) throw new Error("Piano non valido.");
    if (metodo !== "stripe" && metodo !== "bonifico") throw new Error("Scegli Stripe o il bonifico.");
    if (tipo === "sub" && metodo !== "stripe") throw new Error("Il Pro del subacqueo si paga solo con carta, una volta l'anno.");
    const origine = testo(raw.origine, 200);
    if (!/^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origine)) throw new Error("Indirizzo non valido.");
    const fattura = metodo === "bonifico" || raw.fattura === true;
    // Termini 4.3 e 17.4: le Condizioni Economiche si accettano all'ordine; il Pro parte subito solo su richiesta espressa.
    if (raw.condizioni !== true) throw new Error("Spunta l'accettazione delle Condizioni Economiche.");
    if (tipo === "sub" && raw.avvio !== true) throw new Error("Spunta la richiesta di avvio immediato.");
    const posti = tipo === "scuola" || tipo === "diving" ? Number(raw.posti ?? 0) : 0;
    if (!Number.isInteger(posti) || posti < 0 || posti > 200) throw new Error("Numero di posti extra non valido.");
    return { tipo: tipo as Tipo, metodo: metodo as "stripe" | "bonifico", fattura, dati: datiFattura(raw.dati), origine, posti };
  })
  .handler(async ({ context, data }): Promise<{ url?: string; iban?: string; intestatario?: string; ok?: boolean }> => {
    const sql = await getSql();
    if (data.fattura && (!data.dati.nome || !data.dati.cognome || !data.dati.ragione || !data.dati.cf || !data.dati.piva || !data.dati.indirizzo)) {
      throw new Error("Per la fattura servono nome, cognome, ragione sociale, codice fiscale, partita IVA e indirizzo.");
    }
    if (data.metodo === "stripe" && !process.env.STRIPE_SECRET_KEY) throw new Error("Stripe non è ancora collegato.");
    await sql`
      insert into fatture_anagrafica (user_id, dati) values (${context.userId}, ${JSON.stringify(data.dati)}::jsonb)
      on conflict (user_id) do update set dati = ${JSON.stringify(data.dati)}::jsonb
    `;
    let clubId: number | null = null;
    if (data.tipo !== "sub") {
      const club = await clubDelTitolare(sql, context.userId);
      if (data.tipo === "diving" && !club.mezzo) throw new Error("Questa attività non ha il mezzo nautico.");
      if (data.tipo === "scuola" && club.mezzo) throw new Error("Questo centro ha il mezzo nautico.");
      clubId = club.id;
      // In prova i posti extra sono gratis; con il piano scaduto si rinnovano insieme al piano.
      if (data.tipo === "posto" && !(await pianoPagatoFino(sql, club.id))) {
        throw new Error("I posti extra si comprano con il piano attivo. In prova sono gratis; al rinnovo si aggiungono al piano.");
      }
    }
    const importo = importoDi(data.tipo) + data.posti * PREZZO_POSTO_CENT;
    const mese = oggiRoma().slice(0, 7);
    const datiJson = data.fattura ? JSON.stringify(data.dati) : "{}";
    if (data.metodo === "bonifico") {
      const inserted = await sql<{ id: number; user_id: string; club_id: number | null; tipo: string }>`
        insert into pagamenti (user_id, club_id, tipo, metodo, importo_cent, stato, fattura, fattura_dati, mese, posti_extra)
        values (${context.userId}, ${clubId}, ${data.tipo}, 'bonifico', ${importo}, 'attesa', ${data.fattura}, ${datiJson}::jsonb, ${mese}, ${data.posti})
        returning id, user_id, club_id, tipo
      `;
      const row = inserted[0];
      if (!row) throw new Error("Pagamento non registrato.");
      await registraAcquisto(sql, context.userId, Number(row.id), data.tipo, data.posti, importo);
      await avvisaGestorePagamento(sql, Number(row.id));
      return { ok: true, iban: IBAN, intestatario: INTESTATARIO };
    }
    const key = process.env.STRIPE_SECRET_KEY ?? "";
    const pending = await sql<{ id: number }>`
      insert into pagamenti (user_id, club_id, tipo, metodo, importo_cent, stato, fattura, fattura_dati, mese, posti_extra)
      values (${context.userId}, ${clubId}, ${data.tipo}, 'stripe', ${importo}, 'attesa', ${data.fattura}, ${datiJson}::jsonb, ${mese}, ${data.posti})
      returning id
    `;
    const id = Number(pending[0]?.id);
    await registraAcquisto(sql, context.userId, id, data.tipo, data.posti, importo);
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", `${data.origine}/piano?esito=ok&session_id={CHECKOUT_SESSION_ID}`);
    params.set("cancel_url", `${data.origine}/piano?esito=annullato`);
    params.set("client_reference_id", String(id));
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", "eur");
    params.set("line_items[0][price_data][unit_amount]", String(importo));
    params.set("line_items[0][price_data][product_data][name]", nomeOrdine(data.tipo, data.posti));
    params.set("metadata[pagamento]", String(id));
    params.set("metadata[user]", context.userId);
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });
    const payload = (await response.json()) as { url?: string; id?: string; error?: { message?: string } };
    if (!response.ok || !payload.url || !payload.id) throw new Error(payload.error?.message || "Stripe non ha aperto il pagamento.");
    await sql`update pagamenti set stripe_id = ${payload.id} where id = ${id}`;
    return { url: payload.url };
  });

export const confermaStripe = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const session = testo((input as { session?: unknown } | null)?.session, 120);
    if (!session.startsWith("cs_")) throw new Error("Pagamento non riconosciuto.");
    return { session };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("Stripe non è ancora collegato.");
    const sql = await getSql();
    const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${data.session}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const payload = (await response.json()) as { payment_status?: string; metadata?: { pagamento?: string; user?: string } };
    if (!response.ok || payload.payment_status !== "paid") throw new Error("Il pagamento non risulta ancora riuscito.");
    if (payload.metadata?.user !== context.userId) throw new Error("Questo pagamento non è il tuo.");
    await chiudiPagamentoStripe(sql, data.session, Number(payload.metadata?.pagamento), context.userId);
    return { ok: true };
  });

/**
 * Pagamento con carta riuscito: lo segna, attiva quello che si attiva da solo, manda la conferma e avvisa il gestore.
 * Lo chiamano il ritorno da Stripe nella pagina e la conferma diretta di Stripe al server (webhook): vince la prima, l'altra non fa niente.
 */
export async function chiudiPagamentoStripe(sql: Sql, session: string, id: number, userId: string): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) throw new Error("Pagamento non trovato.");
  const rows = await sql<{ id: number; user_id: string; club_id: number | null; tipo: string; stato: string; posti_extra: number | null }>`
    select id, user_id, club_id, tipo, stato, posti_extra from pagamenti where id = ${id} and user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) throw new Error("Pagamento non trovato.");
  if (row.stato === "pagato") return;
  // Una sola chiamata «vince»: se la pagina e Stripe confermano insieme, il piano si estende e la mail parte una volta sola.
  const vinta = await sql<{ id: number }>`
    update pagamenti set stato = 'pagato', stripe_id = ${session}, mese = ${oggiRoma().slice(0, 7)}, pagato_il = now()
    where id = ${row.id} and stato <> 'pagato'
    returning id
  `;
  if (!vinta[0]) return;
  if (row.tipo === "sub" || row.tipo === "posto") await attivaUnaVolta(sql, row);
  // Termini 4.7: conferma del contratto su supporto durevole.
  try {
    await mandaConferma(sql, Number(row.id));
  } catch (reason) {
    console.error("[pagamenti] conferma non inviata", reason instanceof Error ? reason.message : reason);
  }
  await avvisaGestorePagamento(sql, Number(row.id));
}

/** Ogni pagamento nuovo (carta riuscita o bonifico dichiarato): notifica, push e mail al gestore (25/12/2026). Non blocca mai il pagamento. */
async function avvisaGestorePagamento(sql: Sql, pagamentoId: number): Promise<void> {
  try {
    const rows = await sql<{ tipo: string; metodo: string; importo_cent: number; posti_extra: number | null; nome: string; diving: string | null }>`
      select g.tipo, g.metodo, g.importo_cent, g.posti_extra,
             trim(coalesce(p.nome, '') || ' ' || coalesce(p.cognome, '')) as nome,
             (select c.nome from club c where c.id = g.club_id) as diving
      from pagamenti g left join profiles p on p.user_id = g.user_id
      where g.id = ${pagamentoId}
    `;
    const row = rows[0];
    if (!row) return;
    const tipo = (TIPI as readonly string[]).includes(row.tipo) ? (row.tipo as Tipo) : "sub";
    const chi = [row.nome, row.diving].filter(Boolean).join(" · ") || "Un utente";
    const bonifico = row.metodo === "bonifico";
    const titolo = bonifico ? "Bonifico da controllare" : "Pagamento con carta riuscito";
    const daFare = tipo === "sub" ? "Il Pro è già attivo." : bonifico ? "Controlla che sia arrivato, poi attiva il piano in Soldi." : tipo === "posto" ? "Il posto è già attivo." : "Attiva il piano in Soldi, dopo le clausole firmate.";
    const corpo = `${chi}: ${nomeOrdine(tipo, Number(row.posti_extra ?? 0))}, ${euro(Number(row.importo_cent))}. ${daFare}`;
    const link = "/?sezione=soldi";
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
      values (null, ${titolo}, ${corpo}, 'piattaforma', null, null, ${link})
    `;
    const gestori = await sql<{ user_id: string; email: string | null }>`
      select p.user_id, u.email from profiles p left join "user" u on u.id = p.user_id where p.role = 'piattaforma'
    `;
    try {
      const { pushUsers } = await import("@/lib/push.server");
      await pushUsers(sql, gestori.map((g) => g.user_id), titolo, corpo, link);
    } catch (reason) {
      console.error("[pagamenti] push al gestore non partito", reason instanceof Error ? reason.message : reason);
    }
    const { inviaMail } = await import("@/lib/mail.server");
    for (const gestore of gestori) {
      if (!gestore.email) continue;
      try {
        await inviaMail({ to: gestore.email, subject: `Tritone · ${titolo.toLowerCase()} (ordine n. ${pagamentoId})`, text: `${corpo}\n\nApri Tritone: https://tritoneapp.it${link}\n\n${piedeMail()}` });
      } catch (reason) {
        console.error("[pagamenti] mail al gestore non partita", reason instanceof Error ? reason.message : reason);
      }
    }
  } catch (reason) {
    console.error("[pagamenti] avviso al gestore non riuscito", reason instanceof Error ? reason.message : reason);
  }
}

/** Registro dell'ordine: cosa ha spuntato, con quale versione dei documenti (Termini 18.2). */
async function registraAcquisto(sql: Sql, userId: string, pagamentoId: number, tipo: Tipo, posti: number, importo: number): Promise<void> {
  const emailRows = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
  const email = (emailRows[0]?.email ?? "").trim().slice(0, 160);
  const { ipRichiesta } = await import("@/lib/legali.server");
  const righe = [
    `Ordine n. ${pagamentoId}: ${nomeOrdine(tipo, posti)}, ${euro(importo)}, IVA non applicata (regime forfettario).`,
    `☑ Condizioni Economiche: ${ACQUISTO_CONDIZIONI}`,
  ];
  if (tipo === "sub") righe.push(`☑ Avvio immediato: ${ACQUISTO_AVVIO}`);
  await sql`
    insert into accettazioni_legali (user_id, email, tipo, ip, pacchetto, versione, testo)
    values (${userId}, ${email}, ${"acquisto"}, ${ipRichiesta()}, ${`acquisto-${pagamentoId}`}, ${`Termini ${VERSIONE_TERMINI}, Condizioni economiche ${VERSIONE_CONDIZIONI}`}, ${righe.join("\n")})
  `;
}

const NOMI: Record<Tipo, string> = {
  sub: "Tritone Pro annuale",
  scuola: "Tritone Scuola annuale",
  diving: "Tritone Diving annuale",
  posto: "Tritone posto Pro staff",
};

function nomeOrdine(tipo: Tipo, posti: number): string {
  if (!posti) return NOMI[tipo];
  return `${NOMI[tipo]} + ${posti} ${posti === 1 ? "posto" : "posti"} Pro staff extra`;
}

function giornoItaliano(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

async function mandaConferma(sql: Sql, pagamentoId: number): Promise<void> {
  const rows = await sql<{ email: string; nome: string | null; tipo: string; importo_cent: number; pro_fino: string | null; club_id: number | null; posti_extra: number | null; club_fino: string | null }>`
    select u.email, p.nome, g.tipo, g.importo_cent, p.pro_fino::text as pro_fino, g.club_id, g.posti_extra,
           (select c.attivo_fino::text from club c where c.id = g.club_id) as club_fino
    from pagamenti g
    join "user" u on u.id = g.user_id
    left join profiles p on p.user_id = g.user_id
    where g.id = ${pagamentoId}
  `;
  const row = rows[0];
  if (!row?.email) return;
  const tipo = (TIPI as readonly string[]).includes(row.tipo) ? (row.tipo as Tipo) : "sub";
  const oggi = oggiRoma();
  const durata =
    tipo === "sub"
      ? `Il Pro è attivo da oggi fino al ${giornoItaliano(row.pro_fino ?? piuUnAnno(oggi))}.`
      : tipo === "posto"
        ? `Il posto staff extra vale fino al ${giornoItaliano(row.club_fino ?? piuUnAnno(oggi))}, scadenza del piano della struttura.`
        : `Il gestore attiva il piano entro 2 giorni lavorativi dal pagamento e dal caricamento delle clausole firmate; vale un anno dall'attivazione${Number(row.posti_extra ?? 0) ? ", insieme ai posti staff extra" : ""}.`;
  const righe = [
    `Ciao${row.nome ? ` ${row.nome}` : ""},`,
    "",
    "ti confermiamo il tuo ordine su Tritone.",
    "",
    `Ordine n. ${pagamentoId} del ${giornoItaliano(oggi)}`,
    `${nomeOrdine(tipo, Number(row.posti_extra ?? 0))}: ${euro(Number(row.importo_cent))}`,
    "IVA non applicata, operazione in regime forfettario (art. 1, commi da 54 a 89, legge 190/2014).",
    "Piano annuale: non si rinnova da solo.",
    durata,
    "",
  ];
  if (tipo === "sub") {
    righe.push(
      "Hai chiesto che il Servizio inizi subito, durante il periodo di recesso.",
      "Puoi comunque recedere entro 14 giorni da oggi, senza dare motivazioni: dall'app, nella pagina del piano, con «Recedi dal contratto qui», oppure scrivendo a tritone.app@gmail.com o alla PEC momentidamare@pec.it (puoi usare il modulo in fondo ai Termini). Ti rimborsiamo entro 14 giorni, con lo stesso mezzo di pagamento, trattenendo solo la parte di Servizio già usata.",
      "",
    );
  }
  righe.push(
    "Documenti che hai accettato:",
    `- Termini e condizioni d'uso v${VERSIONE_TERMINI}: https://tritoneapp.it/legali/termini-condizioni.pdf`,
    `- Condizioni Economiche v${VERSIONE_CONDIZIONI}: https://tritoneapp.it/legali/condizioni-economiche.pdf`,
    `- Informativa Privacy v${VERSIONE_PRIVACY}: https://tritoneapp.it/legali/informativa-privacy.pdf`,
    "",
    piedeMail(),
  );
  const { inviaMail } = await import("@/lib/mail.server");
  await inviaMail({ to: row.email, subject: `Tritone · conferma ordine n. ${pagamentoId}`, text: righe.join("\n") });
}

export const registroPagamenti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const mese = testo(raw.mese, 7);
    if (!/^\d{4}-\d{2}$/.test(mese)) throw new Error("Scegli il mese.");
    const filtro = testo(raw.filtro, 20);
    if (filtro !== "fattura" && filtro !== "carta" && filtro !== "bonifico") throw new Error("Filtro non valido.");
    return { mese, filtro: filtro as "fattura" | "carta" | "bonifico" };
  })
  .handler(async ({ context, data }): Promise<PagamentoRiga[]> => {
    const sql = await getSql();
    const ruolo = await sql<{ role: string }>`select role from profiles where user_id = ${context.userId}`;
    if (ruolo[0]?.role !== "piattaforma") throw new Error("Solo il gestore legge il registro.");
    const rows = await sql<{
      id: number;
      quando: string;
      user_id: string;
      nome: string;
      tipo: string;
      metodo: string;
      importo_cent: number;
      fattura: boolean;
      fattura_dati: unknown;
      mese: string;
      stato: string;
      applicato: boolean;
      clausole: boolean | string | null;
    }>`
      select g.id, to_char(g.creato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as quando,
             g.user_id, trim(coalesce(p.nome, '') || ' ' || coalesce(p.cognome, '')) as nome,
             g.tipo, g.metodo, g.importo_cent, g.fattura, g.fattura_dati, g.mese, g.stato, g.applicato,
             exists (select 1 from approvazioni_clausole a where a.club_id = g.club_id) as clausole
      from pagamenti g
      left join profiles p on p.user_id = g.user_id
      where g.mese = ${data.mese}
        and (
          (${data.filtro} = 'bonifico' and g.metodo = 'bonifico')
          or (${data.filtro} = 'fattura' and g.metodo = 'stripe' and g.fattura and g.stato = 'pagato')
          or (${data.filtro} = 'carta' and g.metodo = 'stripe' and not g.fattura and g.stato = 'pagato')
        )
      order by g.creato_il desc
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      quando: row.quando,
      userId: row.user_id,
      nome: row.nome || row.user_id,
      tipo: row.tipo,
      metodo: row.metodo,
      importoCent: Number(row.importo_cent),
      fattura: Boolean(row.fattura),
      dati: datiFattura(row.fattura_dati),
      mese: row.mese,
      stato: row.stato,
      applicato: Boolean(row.applicato),
      clausole: si(row.clausole ?? false),
    }));
  });

export const incassaPagamento = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Pagamento non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const ruolo = await sql<{ role: string }>`select role from profiles where user_id = ${context.userId}`;
    if (ruolo[0]?.role !== "piattaforma") throw new Error("Solo il gestore attiva il piano.");
    const rows = await sql<{ id: number; user_id: string; club_id: number | null; tipo: string; applicato: boolean; posti_extra: number | null }>`
      select id, user_id, club_id, tipo, applicato, posti_extra from pagamenti where id = ${data.id}
    `;
    const row = rows[0];
    if (!row) throw new Error("Pagamento non trovato.");
    if (row.tipo === "sub") throw new Error("Il Pro del subacqueo si attiva da solo col pagamento.");
    if (!row.applicato && row.club_id && (row.tipo === "scuola" || row.tipo === "diving") && !(await clausoleFirmate(sql, Number(row.club_id)))) {
      throw new Error("Prima il diving deve caricare il PDF firmato delle clausole (Profilo, Dati del diving).");
    }
    await sql`update pagamenti set stato = 'pagato', pagato_il = coalesce(pagato_il, now()) where id = ${row.id}`;
    if (!row.applicato && row.club_id && (row.tipo === "scuola" || row.tipo === "diving" || row.tipo === "posto")) {
      await attivaUnaVolta(sql, row);
    }
    return { ok: true };
  });

export const impostaPostiStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const clubId = Number(raw.clubId);
    const totale = Number(raw.totale);
    if (!Number.isInteger(clubId) || clubId <= 0) throw new Error("Struttura non valida.");
    if (!Number.isInteger(totale) || totale < 0 || totale > 500) throw new Error("Limite non valido.");
    return { clubId, totale };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const ruolo = await sql<{ role: string }>`select role from profiles where user_id = ${context.userId}`;
    if (ruolo[0]?.role !== "piattaforma") throw new Error("Solo il gestore modifica i posti.");
    const righe = await sql<{ posti_extra: number | null }>`
      select (select count(*)::int from club_posti_extra x where x.club_id = c.id and x.fino >= current_date) as posti_extra
      from club c where c.id = ${data.clubId}
    `;
    if (!righe[0]) throw new Error("Struttura non trovata.");
    const extra = Number(righe[0].posti_extra ?? 0);
    if (data.totale === 0) {
      await sql`update club set posti_limite = null where id = ${data.clubId}`;
      return { ok: true };
    }
    if (data.totale <= extra) throw new Error("Il totale non può essere inferiore ai posti extra già pagati.");
    await sql`update club set posti_limite = ${data.totale - extra} where id = ${data.clubId}`;
    return { ok: true };
  });

/** Termini 18.3: il diving ha caricato l'approvazione specifica delle clausole, firmata. */
export async function clausoleFirmate(sql: Sql, clubId: number): Promise<boolean> {
  const rows = await sql<{ id: number }>`select id from approvazioni_clausole where club_id = ${clubId} limit 1`;
  return rows.length > 0;
}

/*
 * Recesso online (26/12/2026): art. 54-bis del Codice del consumo e art. 17 dei Termini.
 * Vale per il Pro del subacqueo (tipo «sub»): i piani dei diving sono acquisti di professionisti.
 * Qui si registra la dichiarazione, si manda la mail di ricevimento e si avvisa il gestore.
 * Il rimborso lo fa il gestore a mano su Stripe; quando segna «Rimborso fatto» il Pro di quell'ordine si spegne.
 */

export type RicevutaRecesso = {
  ordine: number;
  /** Il contenuto della dichiarazione, così com'è stato registrato. */
  dichiarazione: string;
  /** La mail a cui va la conferma. */
  email: string;
  /** Data e ora di trasmissione: ora del server, in UTC. */
  inviatoIl: string;
  /** Ultimo giorno per il rimborso (AAAA-MM-GG). */
  rimborsoEntro: string;
  /** La mail di ricevimento è partita. */
  mailPartita: boolean;
  /** Quando il gestore ha segnato il rimborso fatto (ora del server, in UTC). Vuoto finché non lo segna. */
  rimborsatoIl: string | null;
};

export type OrdineRecesso = {
  id: number;
  cosa: string;
  /** Giorno dell'acquisto in ora italiana (AAAA-MM-GG). */
  giorno: string;
  importoCent: number;
  /** Ultimo giorno utile per recedere, compreso (AAAA-MM-GG). */
  fino: string;
  /** La ricevuta, se da questo ordine si è già receduto. */
  recesso: RicevutaRecesso | null;
};

export type RecessoRiga = RicevutaRecesso & { id: number; nome: string; cosa: string; importoCent: number };

type RecessoDb = {
  recesso_id: number | null;
  pagamento_id: number;
  nome: string;
  email: string;
  dichiarazione: string;
  inviato_il: string;
  giorno_recesso: string;
  mail_partita: boolean | string | null;
  rimborsato_il: string | null;
};

const COLONNE_RECESSO = `r.id as recesso_id, r.pagamento_id, r.nome, r.email, r.dichiarazione,
  to_char(r.inviato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as inviato_il,
  to_char(r.inviato_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno_recesso,
  (r.ricevuta_il is not null) as mail_partita,
  to_char(r.rimborsato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as rimborsato_il`;

/**
 * Giorno dell'acquisto e giorno di oggi, in ora italiana, con l'orologio del database.
 * Il giorno dell'acquisto è quello in cui è arrivato il pagamento (pagato_il, migrations/0102);
 * per gli ordini di prima, che non ce l'hanno, quello in cui è nato l'ordine.
 */
const GIORNI_ORDINE = `to_char(coalesce(g.pagato_il, g.creato_il) at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno,
  to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD') as oggi`;

function ricevutaDi(row: RecessoDb): RicevutaRecesso {
  return {
    ordine: Number(row.pagamento_id),
    dichiarazione: row.dichiarazione,
    email: row.email,
    inviatoIl: row.inviato_il,
    rimborsoEntro: rimborsoEntro(row.giorno_recesso),
    mailPartita: si(row.mail_partita ?? false),
    rimborsatoIl: row.rimborsato_il ?? null,
  };
}

async function recessoDi(sql: Sql, pagamentoId: number): Promise<RecessoDb | null> {
  const rows = await sql.query<RecessoDb>(`select ${COLONNE_RECESSO} from recessi r where r.pagamento_id = $1`, [pagamentoId]);
  return rows[0] ?? null;
}

/** Gli ordini da cui si può ancora recedere, e quelli da cui si è receduto negli ultimi 30 giorni (per rivedere la ricevuta). */
export const ordiniRecesso = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<OrdineRecesso[]> => {
    const sql = await getSql();
    const rows = await sql.query<RecessoDb & { id: number; importo_cent: number; posti_extra: number | null; giorno: string; oggi: string }>(
      `select g.id, g.importo_cent, g.posti_extra, ${GIORNI_ORDINE}, ${COLONNE_RECESSO}
       from pagamenti g
       left join recessi r on r.pagamento_id = g.id
       where g.user_id = $1 and g.tipo = 'sub' and g.stato = 'pagato'
         and (coalesce(g.pagato_il, g.creato_il) > now() - interval '25 days' or r.inviato_il > now() - interval '30 days')
       order by g.creato_il desc`,
      [context.userId],
    );
    return rows
      .filter((row) => row.recesso_id != null || recessoAperto(row.giorno, row.oggi))
      .map((row) => ({
        id: Number(row.id),
        cosa: nomeOrdine("sub", Number(row.posti_extra ?? 0)),
        giorno: row.giorno,
        importoCent: Number(row.importo_cent),
        fino: ultimoGiornoRecesso(row.giorno),
        recesso: row.recesso_id != null ? ricevutaDi(row) : null,
      }));
  });

/** «Conferma recesso»: registra la dichiarazione una volta sola, manda la ricevuta per mail e avvisa il gestore. */
export const inviaRecesso = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Ordine non trovato.");
    const nome = testo(raw.nome, 120).replace(/\s+/g, " ");
    if (nome.length < 3) throw new Error("Scrivi nome e cognome.");
    const email = testo(raw.email, 160);
    if (!emailValida(email)) throw new Error("Scrivi una mail valida per la conferma.");
    return { id, nome, email };
  })
  .handler(async ({ context, data }): Promise<RicevutaRecesso> => {
    const sql = await getSql();
    const rows = await sql.query<{ id: number; tipo: string; stato: string; importo_cent: number; posti_extra: number | null; giorno: string; oggi: string; saluto: string | null }>(
      `select g.id, g.tipo, g.stato, g.importo_cent, g.posti_extra, ${GIORNI_ORDINE},
              (select p.nome from profiles p where p.user_id = g.user_id) as saluto
       from pagamenti g
       where g.id = $1 and g.user_id = $2`,
      [data.id, context.userId],
    );
    const ordine = rows[0];
    if (!ordine) throw new Error("Ordine non trovato.");
    // Una seconda richiesta sullo stesso ordine non crea doppioni: torna la ricevuta di prima.
    const prima = await recessoDi(sql, Number(ordine.id));
    if (prima) return ricevutaDi(prima);
    if (ordine.tipo !== "sub") throw new Error("Da qui si recede solo da Tritone Pro del subacqueo.");
    if (ordine.stato !== "pagato") throw new Error("Questo ordine non risulta pagato.");
    if (!recessoAperto(ordine.giorno, ordine.oggi)) throw new Error("Il periodo di recesso di questo ordine è finito.");
    const cosa = nomeOrdine("sub", Number(ordine.posti_extra ?? 0));
    const importo = Number(ordine.importo_cent);
    const dichiarazione = testoDichiarazione({ nome: data.nome, email: data.email, ordine: Number(ordine.id), cosa, giornoAcquisto: ordine.giorno, importoCent: importo });
    const nuova = await sql<{ id: number }>`
      insert into recessi (pagamento_id, user_id, nome, email, dichiarazione)
      values (${ordine.id}, ${context.userId}, ${data.nome}, ${data.email}, ${dichiarazione})
      on conflict (pagamento_id) do nothing
      returning id
    `;
    const recesso = await recessoDi(sql, Number(ordine.id));
    if (!recesso) throw new Error("Recesso non registrato. Riprova.");
    // Due tocchi insieme: la riga l'ha scritta l'altro, che manda anche la mail e l'avviso.
    if (!nuova[0]) return ricevutaDi(recesso);
    const mailPartita = await mandaRicevutaRecesso(sql, recesso, ordine.saluto ?? "");
    await avvisaGestoreRecesso(sql, recesso, cosa, importo, mailPartita);
    return { ...ricevutaDi(recesso), mailPartita };
  });

/** Art. 54-bis, comma 6: avviso di ricevimento su supporto durevole, con la dichiarazione, la data e l'ora. Dice se è partito. */
async function mandaRicevutaRecesso(sql: Sql, recesso: RecessoDb, saluto: string): Promise<boolean> {
  try {
    const { inviaMail } = await import("@/lib/mail.server");
    await inviaMail({
      to: recesso.email,
      subject: `Tritone · ricevuta del recesso, ordine n. ${recesso.pagamento_id}`,
      text: mailRicevuta({
        saluto,
        dichiarazione: recesso.dichiarazione,
        inviatoIl: recesso.inviato_il,
        rimborsoEntro: rimborsoEntro(recesso.giorno_recesso),
        assistenza: VENDITORE.email,
        piede: piedeMail(),
      }),
    });
  } catch (reason) {
    console.error("[recesso] ricevuta non inviata", reason instanceof Error ? reason.message : reason);
    return false;
  }
  try {
    await sql`update recessi set ricevuta_il = now() where id = ${recesso.recesso_id}`;
  } catch (reason) {
    console.error("[recesso] ricevuta inviata ma non segnata", reason instanceof Error ? reason.message : reason);
  }
  return true;
}

/** Il rimborso si fa a mano: il gestore viene avvisato come per un ordine (notifica, push e mail). Non blocca mai il recesso. */
async function avvisaGestoreRecesso(sql: Sql, recesso: RecessoDb, cosa: string, importoCent: number, mailPartita: boolean): Promise<void> {
  try {
    const ordine = `ordine n. ${recesso.pagamento_id}: ${cosa}, ${euro(importoCent)}`;
    const daFare = `Rimborsalo su Stripe entro il ${giornoItaliano(rimborsoEntro(recesso.giorno_recesso))}, con lo stesso mezzo di pagamento. Poi segna «Rimborso fatto» in Soldi: il Pro di quell'ordine si spegne lì.`;
    const ricevuta = mailPartita ? "" : " La mail di ricevimento non è partita: mandagliela tu.";
    const { avvisaGestori } = await import("@/lib/errori.server");
    // Su Telegram niente nome né mail della persona.
    await avvisaGestori(
      sql,
      "Recesso da rimborsare",
      `${recesso.nome} (${recesso.email}) ha receduto dall'${ordine}. ${daFare}${ricevuta}`,
      "/?sezione=soldi",
      `Recesso dall'${ordine}. ${daFare}${ricevuta}`,
    );
  } catch (reason) {
    console.error("[recesso] avviso al gestore non riuscito", reason instanceof Error ? reason.message : reason);
  }
}

/**
 * «Rimborso fatto»: il gestore segna che ha rimborsato su Stripe. Solo allora il Pro acceso da quell'ordine si spegne
 * e la persona riceve l'avviso. Una volta sola: se due tocchi arrivano insieme, l'anno si toglie una volta.
 */
export const segnaRimborso = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Recesso non trovato.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ rimborsatoIl: string }> => {
    const sql = await getSql();
    const ruolo = await sql<{ role: string }>`select role from profiles where user_id = ${context.userId}`;
    if (ruolo[0]?.role !== "piattaforma") throw new Error("Solo il gestore segna i rimborsi.");
    const presa = await sql<{ user_id: string; pagamento_id: number }>`
      update recessi set rimborsato_il = now() where id = ${data.id} and rimborsato_il is null returning user_id, pagamento_id
    `;
    if (presa[0]) {
      try {
        await spegniProRimborsato(sql, presa[0].user_id, Number(presa[0].pagamento_id));
      } catch (reason) {
        await sql`update recessi set rimborsato_il = null where id = ${data.id}`;
        throw reason;
      }
    }
    const rows = await sql<{ quando: string | null }>`
      select to_char(rimborsato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as quando from recessi where id = ${data.id}
    `;
    if (!rows[0]?.quando) throw new Error("Recesso non trovato.");
    return { rimborsatoIl: rows[0].quando };
  });

/** Toglie l'anno di Pro che quell'ordine aveva aggiunto (vedi attiva) e lo dice alla persona. L'avviso non blocca mai il rimborso. */
async function spegniProRimborsato(sql: Sql, userId: string, pagamentoId: number): Promise<void> {
  const ordini = await sql<{ tipo: string; applicato: boolean | string | null }>`select tipo, applicato from pagamenti where id = ${pagamentoId}`;
  // Solo il Pro del subacqueo, e solo se quell'ordine l'aveva acceso davvero.
  if (ordini[0]?.tipo !== "sub" || !si(ordini[0].applicato ?? false)) return;
  const profili = await sql<{ pro_fino: string | null; prova_fino: string | null }>`
    select pro_fino::text as pro_fino, prova_fino::text as prova_fino from profiles where user_id = ${userId}
  `;
  if (!profili[0]) return;
  const dopo = proDopoRimborso(oggiRoma(), (profili[0].pro_fino ?? "").slice(0, 10), (profili[0].prova_fino ?? "").slice(0, 10));
  await sql`update profiles set piano = ${dopo.piano}, pro_fino = ${dopo.proFino} where user_id = ${userId}`;
  try {
    const titolo = "Rimborso fatto";
    const corpo = dopo.proFino
      ? `Abbiamo rimborsato l'ordine n. ${pagamentoId}. Tritone Pro resta attivo fino al ${giornoItaliano(dopo.proFino)}.`
      : `Abbiamo rimborsato l'ordine n. ${pagamentoId}. Tritone Pro non è più attivo.`;
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
      values (null, ${titolo}, ${corpo}, 'sub', null, ${userId}, '/piano')
    `;
    const { pushUsers } = await import("@/lib/push.server");
    await pushUsers(sql, [userId], titolo, corpo, "/piano");
  } catch (reason) {
    console.error("[recesso] avviso di rimborso non riuscito", reason instanceof Error ? reason.message : reason);
  }
}

/** I recessi arrivati dall'app, per il gestore: chi, quale ordine, quando, entro quando rimborsare. */
export const registroRecessi = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<RecessoRiga[]> => {
    const sql = await getSql();
    const ruolo = await sql<{ role: string }>`select role from profiles where user_id = ${context.userId}`;
    if (ruolo[0]?.role !== "piattaforma") throw new Error("Solo il gestore legge il registro.");
    const rows = await sql.query<RecessoDb & { tipo: string | null; importo_cent: number | null; posti_extra: number | null }>(
      `select ${COLONNE_RECESSO}, g.tipo, g.importo_cent, g.posti_extra
       from recessi r
       left join pagamenti g on g.id = r.pagamento_id
       order by r.inviato_il desc
       limit 200`,
    );
    return rows.map((row) => ({
      ...ricevutaDi(row),
      id: Number(row.recesso_id),
      nome: row.nome,
      cosa: nomeOrdine((TIPI as readonly string[]).includes(row.tipo ?? "") ? (row.tipo as Tipo) : "sub", Number(row.posti_extra ?? 0)),
      importoCent: Number(row.importo_cent ?? 0),
    }));
  });
