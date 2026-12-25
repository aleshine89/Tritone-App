// Link d'invito dello staff (25/12/2026): https://tritoneapp.it/?invito=CODICE
// Il codice resta sul telefono anche se prima bisogna accedere o iscriversi.
const CHIAVE = "tritone-invito-staff";

export function linkInvito(codice: string): string {
  const base = typeof location === "undefined" ? "https://tritoneapp.it" : location.origin;
  return `${base}/?invito=${encodeURIComponent(codice.trim())}`;
}

/** Legge ?invito= dall'indirizzo e lo tiene da parte. */
export function prendiInvitoDallIndirizzo(): string {
  if (typeof location === "undefined") return "";
  try {
    const codice = (new URLSearchParams(location.search).get("invito") ?? "").trim().slice(0, 40);
    if (codice.length >= 4) localStorage.setItem(CHIAVE, codice);
    return codice;
  } catch {
    return "";
  }
}

export function invitoSalvato(): string {
  try {
    return typeof localStorage === "undefined" ? "" : (localStorage.getItem(CHIAVE) ?? "");
  } catch {
    return "";
  }
}

export function dimenticaInvito() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}
