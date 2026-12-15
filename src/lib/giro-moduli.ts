// «Compila i moduli di oggi» (sua scelta del 15/12/2026): i moduli del giorno uno dopo l'altro.
// Il giro vive solo in questa scheda del browser (sessionStorage): chiuso il browser, si riparte dalla pagina Moduli.

const CHIAVE = "tritone-giro-moduli";

export type GiroModuli = { diving: number; chiavi: string[]; totale: number };

export function leggiGiro(): GiroModuli | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(CHIAVE) ?? "null") as GiroModuli | null;
    return raw && Array.isArray(raw.chiavi) && Number.isInteger(raw.diving) ? raw : null;
  } catch {
    return null;
  }
}

export function iniziaGiro(diving: number, chiavi: string[]) {
  sessionStorage.setItem(CHIAVE, JSON.stringify({ diving, chiavi, totale: chiavi.length }));
}

export function chiudiGiro() {
  sessionStorage.removeItem(CHIAVE);
}

/** Dopo l'invio di un modulo: lo toglie dal giro e dice il prossimo (null = finito o nessun giro). */
export function avanzaGiro(formKey: string): { prossimo: string | null; fatti: number; totale: number } | null {
  const giro = leggiGiro();
  if (!giro || !giro.chiavi.includes(formKey)) return null;
  const chiavi = giro.chiavi.filter((k) => k !== formKey);
  if (chiavi.length) sessionStorage.setItem(CHIAVE, JSON.stringify({ ...giro, chiavi }));
  else chiudiGiro();
  return { prossimo: chiavi[0] ?? null, fatti: giro.totale - chiavi.length, totale: giro.totale };
}

/** Per il cartellino in cima al modulo: «Modulo 2 di 4». */
export function postoNelGiro(formKey: string): { numero: number; totale: number } | null {
  const giro = leggiGiro();
  if (!giro || !giro.chiavi.includes(formKey)) return null;
  return { numero: giro.totale - giro.chiavi.length + 1, totale: giro.totale };
}
