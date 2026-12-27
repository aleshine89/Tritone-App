/**
 * Fa partire più compiti insieme, ma al massimo `insieme` per volta (27/12/2026).
 * Le risposte tornano nell'ordine dei compiti. Se uno sbaglia, l'errore è il suo e i compiti non ancora partiti non partono.
 * Serve per le letture del database che non dipendono l'una dall'altra: insieme si fa prima,
 * con un tetto per non aprire troppi collegamenti al database nello stesso momento.
 */
export async function aGruppi<const T extends readonly (() => Promise<unknown>)[]>(
  compiti: T,
  insieme: number,
): Promise<{ -readonly [K in keyof T]: Awaited<ReturnType<T[K]>> }> {
  const risposte = new Array<unknown>(compiti.length);
  let prossimo = 0;
  let fermo = false;
  async function operaio(): Promise<void> {
    while (!fermo && prossimo < compiti.length) {
      const posto = prossimo;
      prossimo += 1;
      try {
        risposte[posto] = await compiti[posto]();
      } catch (motivo) {
        fermo = true;
        throw motivo;
      }
    }
  }
  const quanti = Math.max(1, Math.min(Math.floor(insieme) || 1, compiti.length));
  await Promise.all(Array.from({ length: quanti }, () => operaio()));
  return risposte as { -readonly [K in keyof T]: Awaited<ReturnType<T[K]>> };
}
