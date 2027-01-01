import type { Lingua } from "@/lib/i18n";

/**
 * La lingua scelta prima di avere un profilo (pagina d'ingresso, benvenuto): resta sul telefono e si scrive nel profilo
 * una volta sola, appena il profilo c'è. Stesso giro dei link d'invito.
 */
const CHIAVE = "tritone-lingua-da-salvare";

export function ricordaLinguaDaSalvare(lingua: Lingua) {
  try {
    localStorage.setItem(CHIAVE, lingua);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}

export function linguaDaSalvare(): Lingua | null {
  try {
    const valore = localStorage.getItem(CHIAVE);
    return valore === "it" || valore === "en" ? valore : null;
  } catch {
    return null;
  }
}

export function dimenticaLinguaDaSalvare() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {
    /* ignora */
  }
}
