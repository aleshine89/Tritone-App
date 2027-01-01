// Cartello «Inquadra e compila» (1/1/2027): https://tritoneapp.it/?moduli=ID apre «Moduli» con quel diving già scelto.
// Il numero resta sul telefono anche se prima bisogna accedere o iscriversi.
const CHIAVE = "tritone-invito-moduli";

/** Qui la pagina «Moduli» legge il diving da mettere in cima: vale più di quello ricordato dall'ultima volta. */
export const DIVING_SCELTO = "tritone-diving-scelto";

export function linkModuli(clubId: number): string {
  const base = typeof location === "undefined" ? "https://tritoneapp.it" : location.origin;
  return `${base}/?moduli=${clubId}`;
}

/** Lo stesso indirizzo, scritto corto per chi non riesce a inquadrare il QR. */
export function linkModuliCorto(clubId: number): string {
  return linkModuli(clubId).replace(/^https?:\/\//, "");
}

/** ?moduli=ID dall'indirizzo (o quello tenuto da parte prima di accedere): il diving a cui mandare i moduli. */
export function prendiInvitoModuli(): number {
  if (typeof location === "undefined") return 0;
  try {
    const qui = Number(new URLSearchParams(location.search).get("moduli"));
    if (Number.isInteger(qui) && qui > 0) {
      localStorage.setItem(CHIAVE, String(qui));
      return qui;
    }
    const salvato = Number(localStorage.getItem(CHIAVE));
    return Number.isInteger(salvato) && salvato > 0 ? salvato : 0;
  } catch {
    return 0;
  }
}

export function dimenticaInvitoModuli() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}

/** Dice alla pagina «Moduli» quale diving mettere in cima alla prossima apertura. */
export function passaDivingAiModuli(clubId: number) {
  try {
    sessionStorage.setItem(DIVING_SCELTO, String(clubId));
  } catch {
    /* va bene anche senza: in Moduli si sceglie a mano */
  }
}
