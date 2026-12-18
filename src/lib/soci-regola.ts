/**
 * Chi è socio oggi: una sola regola per tutta l'app (comunicazioni, attività, viaggi, avvisi).
 * Vale la tessera dell'anno in corso (o dell'anno dopo, se ha già rinnovato).
 * A gennaio vale ancora quella dell'anno prima: chi non ha ancora rinnovato riceve le comunicazioni di inizio anno.
 * Nelle query: `anno >= ${annoMinimoSocio(oggi)} and stato = 'accettato' and rimosso_il is null`.
 */
export function annoMinimoSocio(oggi: string): number {
  const anno = Number(oggi.slice(0, 4));
  const mese = Number(oggi.slice(5, 7));
  return mese === 1 ? anno - 1 : anno;
}
