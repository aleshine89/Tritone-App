/** L'anno sott'acqua si racconta a dicembre (l'anno in corso) e a gennaio (quello appena finito). Gli altri mesi no. */
export function annoDaRaccontare(oggi = new Date()): number | null {
  const mese = oggi.getMonth() + 1;
  if (mese === 12) return oggi.getFullYear();
  if (mese === 1) return oggi.getFullYear() - 1;
  return null;
}
