import type { getSql } from "@/lib/db";

type Sql = Awaited<ReturnType<typeof getSql>>;

/**
 * Memoria condivisa delle risposte dei servizi gratuiti (ricerca dei luoghi, mare, specie).
 * Sta nel database: vale per tutti i server e non si perde quando un server si spegne.
 * Non deve mai fermare l'app: se il database non risponde, si chiede di nuovo al servizio come prima.
 */
/** La risposta tenuta per questa chiave, se non è scaduta. `null` vuol dire «non c'è»: una risposta vuota torna dentro `valore`. */
export async function leggiMemoria<T>(sql: Sql, chiave: string): Promise<{ valore: T } | null> {
  try {
    const righe = await sql<{ valore: T }>`
      select valore from memoria_servizi where chiave = ${chiave} and scade_il > now() limit 1
    `;
    return righe[0] ? { valore: righe[0].valore } : null;
  } catch {
    return null;
  }
}

/** Tiene una risposta per `secondi`. Se c'era già, la sostituisce. */
export async function scriviMemoria(sql: Sql, chiave: string, valore: unknown, secondi: number): Promise<void> {
  try {
    await sql`
      insert into memoria_servizi (chiave, valore, scade_il)
      values (${chiave}, ${JSON.stringify(valore)}::jsonb, now() + make_interval(secs => ${secondi}))
      on conflict (chiave) do update set valore = excluded.valore, creato_il = now(), scade_il = excluded.scade_il
    `;
  } catch {
    // la memoria è un aiuto: se non si scrive, la prossima volta si richiede al servizio
  }
}

/**
 * Il turno per un servizio che vuole al massimo una richiesta ogni `pausa` millisecondi da tutta l'app
 * (la ricerca dei luoghi: una al secondo). La riga «freno:<nome>» tiene l'ora dell'ultima richiesta partita,
 * da qualsiasi server. Aspetta fino a `attesa` millisecondi; false se il turno non arriva.
 * Se il database non risponde lascia passare.
 */
export async function prendiTurno(sql: Sql, nome: string, pausa = 1100, attesa = 2500): Promise<boolean> {
  const fine = Date.now() + attesa;
  for (;;) {
    try {
      const righe = await sql<{ chiave: string }>`
        insert into memoria_servizi (chiave, valore, scade_il)
        values (${`freno:${nome}`}, 'null'::jsonb, 'infinity')
        on conflict (chiave) do update set creato_il = now()
        where memoria_servizi.creato_il <= now() - make_interval(secs => ${pausa / 1000})
        returning chiave
      `;
      if (righe.length) return true;
    } catch {
      return true;
    }
    if (Date.now() + 300 > fine) return false;
    await new Promise((fatto) => setTimeout(fatto, 300));
  }
}

/** Toglie le risposte scadute. La chiama il giro del mattino. */
export async function pulisciMemoria(sql: Sql): Promise<void> {
  try {
    await sql`delete from memoria_servizi where scade_il < now()`;
  } catch {
    // non è urgente: si riprova domani
  }
}
