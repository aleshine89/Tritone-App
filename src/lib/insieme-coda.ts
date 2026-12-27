/**
 * Mette insieme le domande al server che partono nello stesso momento (27/12/2026).
 * All'apertura della home ne partivano una ventina, ognuna per conto suo: così diventano una richiesta sola.
 *
 * Regole:
 * - le domande che arrivano entro `attesa` millisecondi partono insieme (al massimo `massimo` per volta);
 * - una domanda rimasta sola parte da sola, come prima;
 * - se una domanda dà errore, chi l'ha fatta riceve quell'errore con lo stesso messaggio di prima,
 *   senza chiederla una seconda volta al server;
 * - se la richiesta insieme non arriva proprio (rete, server di una versione vecchia), ogni domanda
 *   parte da sola come prima.
 */
export type Domanda = { nome: string; dati: unknown };
export type Risposta = { ok: true; valore: unknown } | { ok: false; errore?: string };

export type RegoleCoda = {
  /** Manda le domande insieme e restituisce una risposta per ognuna, nello stesso ordine. */
  manda: (domande: Domanda[]) => Promise<Risposta[]>;
  attesa: number;
  massimo: number;
  /** Per le prove: al posto di setTimeout. */
  programma?: (fai: () => void, ms: number) => void;
};

type InCoda = Domanda & {
  daSola: () => Promise<unknown>;
  risolvi: (valore: unknown) => void;
  rifiuta: (motivo: unknown) => void;
};

export function creaCoda(regole: RegoleCoda) {
  const programma = regole.programma ?? ((fai, ms) => void setTimeout(fai, ms));
  let coda: InCoda[] = [];
  let programmata = false;

  function daSola(voce: InCoda): void {
    try {
      voce.daSola().then(voce.risolvi, voce.rifiuta);
    } catch (motivo) {
      voce.rifiuta(motivo);
    }
  }

  function parti(): void {
    programmata = false;
    const gruppo = coda;
    coda = [];
    if (!gruppo.length) return;
    if (gruppo.length === 1) {
      daSola(gruppo[0]);
      return;
    }
    regole
      .manda(gruppo.map(({ nome, dati }) => ({ nome, dati })))
      .then(
        (risposte) => (Array.isArray(risposte) && risposte.length === gruppo.length ? risposte : null),
        () => null,
      )
      .then((risposte) => {
        gruppo.forEach((voce, posto) => {
          const risposta = risposte?.[posto];
          if (risposta && risposta.ok === true) voce.risolvi(risposta.valore);
          else if (risposta && typeof risposta.errore === "string" && risposta.errore) voce.rifiuta(new Error(risposta.errore));
          else daSola(voce);
        });
      });
  }

  return function chiedi<T>(nome: string, dati: unknown, sola: () => Promise<T>): Promise<T> {
    return new Promise<T>((risolvi, rifiuta) => {
      coda.push({ nome, dati, daSola: sola, risolvi: risolvi as (valore: unknown) => void, rifiuta });
      if (coda.length >= regole.massimo) {
        parti();
        return;
      }
      if (!programmata) {
        programmata = true;
        programma(parti, regole.attesa);
      }
    });
  };
}
