// «Cosa vieni a fare?» (1/1/2027): l'attività scelta nella pagina Moduli decide quali moduli servono.
// Elenco approvato da lui (chat Programmo, 1/1/2027 ore 20:00). Qui non si importa niente dell'app:
// lo leggono la pagina Moduli, l'editor, il server e le prove.

export type Attivita = "immersione" | "refresh" | "prova" | "corso";

export const PARTECIPANTE = "scheda-partecipante";
const SUBACQUEO = "registro-immersione";
const MEDICO = "questionario-medico";
const BREVETTO = "brevetto-esperienza";
const INFORMATIVA = "informativa-consenso";

/** I quattro tasti, nell'ordine in cui si vedono. Il nome è anche quello che legge il diving nel modulo. */
export const ATTIVITA: { id: Attivita; nome: string }[] = [
  { id: "immersione", nome: "Immersione" },
  { id: "refresh", nome: "Refresh" },
  { id: "prova", nome: "Prova subacquea" },
  { id: "corso", nome: "Corso" },
];

/** Chi fa una prova o un corso non ha (ancora) il brevetto per quello che fa: sta con l'istruttore. */
export const SENZA_BREVETTO: Attivita[] = ["prova", "corso"];

export function attivitaValida(valore: unknown): Attivita | null {
  return ATTIVITA.find((voce) => voce.id === valore)?.id ?? null;
}

/** «Prova subacquea»; vuoto se non è una delle quattro. */
export function nomeAttivita(valore: string | null | undefined): string {
  return ATTIVITA.find((voce) => voce.id === valore)?.nome ?? "";
}

export type ModuliAttivita = {
  /** i moduli che servono sempre, nell'ordine in cui si compilano */
  servono: string[];
  /** i moduli che servono solo in un caso: si vedono sotto, con scritto quando */
  seServe: { key: string; quando: string }[];
};

export function moduliPer(attivita: Attivita): ModuliAttivita {
  switch (attivita) {
    case "refresh":
      return { servono: [MEDICO, BREVETTO, INFORMATIVA], seServe: [{ key: SUBACQUEO, quando: "Solo se il refresh è in mare" }] };
    case "prova":
      return { servono: [PARTECIPANTE, MEDICO, INFORMATIVA], seServe: [] };
    case "corso":
      return { servono: [PARTECIPANTE, MEDICO, INFORMATIVA], seServe: [{ key: BREVETTO, quando: "Solo se hai già un brevetto" }] };
    default:
      return { servono: [SUBACQUEO, MEDICO, BREVETTO, INFORMATIVA], seServe: [] };
  }
}

/**
 * I moduli che il diving si aspetta da chi ha scritto quell'attività nei suoi moduli.
 * Senza attività (i moduli mandati prima di questa domanda) vale l'immersione, come prima.
 * `inMare`: la persona è su un'uscita, quindi anche il refresh vuole la Scheda subacqueo.
 */
export function moduliRichiesti(attivita: string | null | undefined, inMare = false): string[] {
  const scelta = attivitaValida(attivita) ?? "immersione";
  const { servono } = moduliPer(scelta);
  return scelta === "refresh" && inMare ? [SUBACQUEO, ...servono] : servono;
}

const RICORDA = "tritone-moduli-attivita";
/**
 * Al banco del diving (area titolare e staff, dal 2/1/2027) la scelta è del cliente che si ha davanti:
 * si ricorda a parte e solo finché l'app resta aperta, così non cambia quella personale di chi compila.
 */
const RICORDA_BANCO = "tritone-moduli-attivita-banco";

/** L'ultima scelta fatta su questo telefono; se non c'è, l'immersione. `banco`: quella fatta in «Compila un modulo» del diving. */
export function leggiAttivita(banco = false): Attivita {
  try {
    return attivitaValida(banco ? sessionStorage.getItem(RICORDA_BANCO) : localStorage.getItem(RICORDA)) ?? "immersione";
  } catch {
    return "immersione";
  }
}

export function ricordaAttivita(attivita: Attivita, banco = false) {
  try {
    if (banco) sessionStorage.setItem(RICORDA_BANCO, attivita);
    else localStorage.setItem(RICORDA, attivita);
  } catch {
    /* va bene anche senza */
  }
}

/** Le note di «Solo se serve» dette a chi compila per un altro (il banco del diving). */
const NOTE_BANCO: Record<string, string> = { "Solo se hai già un brevetto": "Solo se ha già un brevetto" };

export function notaPerBanco(nota: string): string {
  return NOTE_BANCO[nota] ?? nota;
}
