/**
 * Promemoria delle scadenze personali: le regole, senza database (le prove stanno in avvisi-scadenze.test.ts).
 * Chi va avvisato oggi, per cosa e con che frase. Il giro vero è in avvisi-scadenze.server.ts.
 */
export const SOGLIE = [30, 7, 0] as const;

export type Riga = { user_id: string; tipo: string; ref_id: number; titolo: string; scadenza: string };

function giorniTra(da: string, a: string): number {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${da}T12:00:00Z`)) / 86_400_000);
}

function giorno(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const NOME: Record<string, string> = { medico: "Certificato medico", assicurazione: "Assicurazione", brevetto: "Brevetto", attrezzo: "Attrezzatura" };

export function frase(r: Riga, giorni: number): string {
  const cosa = `${NOME[r.tipo] ?? "Documento"}${r.titolo ? ` «${r.titolo}»` : ""}`;
  if (giorni <= 0) return `${cosa}: scade oggi.`;
  if (giorni === 1) return `${cosa}: scade domani, il ${giorno(r.scadenza)}.`;
  return `${cosa}: scade tra ${giorni} giorni, il ${giorno(r.scadenza)}.`;
}

export type Voce = { tipo: string; ref_id: number; scadenza: string; soglia: number; frase: string };

/** Chi avvisare oggi e per cosa, con davanti chi ha la scadenza più vicina: se il giro si ferma, restano indietro gli avvisi meno urgenti. */
export function daAvvisare(righe: Riga[], giaFatti: Set<string>, oggi: string): [string, Voce[]][] {
  const perPersona = new Map<string, Voce[]>();
  for (const r of righe) {
    const scadenza = r.scadenza.slice(0, 10);
    const mancano = giorniTra(oggi, scadenza);
    const soglia = SOGLIE.filter((s) => mancano <= s).sort((a, b) => a - b)[0];
    if (soglia == null || mancano < 0) continue;
    if (giaFatti.has(chiaveAvviso(r.user_id, r.tipo, Number(r.ref_id), scadenza, soglia))) continue;
    const lista = perPersona.get(r.user_id) ?? [];
    lista.push({ tipo: r.tipo, ref_id: Number(r.ref_id), scadenza, soglia, frase: frase({ ...r, scadenza }, mancano) });
    perPersona.set(r.user_id, lista);
  }
  const urgenza = (voci: Voce[]) => Math.min(...voci.map((voce) => voce.soglia));
  return [...perPersona.entries()].sort((a, b) => urgenza(a[1]) - urgenza(b[1]));
}

export function chiaveAvviso(userId: string, tipo: string, refId: number, scadenza: string, soglia: number): string {
  return [userId, tipo, refId, scadenza, soglia].join("|");
}
