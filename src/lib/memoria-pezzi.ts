/**
 * Memoria a tempo e a peso per i pezzi scaricati da fuori (i blocchi di Copernicus).
 * - Un pezzo si riusa finché non scade, poi si scarica di nuovo: così arrivano i dati nuovi.
 * - Un errore si ricorda per poco, poi si riprova.
 * - Oltre il tetto (peso o numero) escono i pezzi usati da più tempo.
 */
export type MemoriaPezzi<T> = {
  prendi(chiave: string, crea: () => Promise<T>): Promise<T>;
  quanti(): number;
  peso(): number;
};

export type RegoleMemoria<T> = {
  /** Per quanto si riusa un pezzo arrivato bene (millisecondi). */
  durata: number;
  /** Per quanto si ricorda un errore prima di riprovare (millisecondi). */
  ricordaErrore: number;
  /** Peso massimo di tutti i pezzi insieme (nell'unità di `peso`). */
  tettoPeso?: number;
  /** Numero massimo di pezzi. */
  tettoNumero?: number;
  peso?: (valore: T) => number;
  adesso?: () => number;
};

type Voce<T> = { attesa: Promise<T>; nato: number; fallito: number | null; peso: number };

export function memoriaPezzi<T>(regole: RegoleMemoria<T>): MemoriaPezzi<T> {
  const adesso = regole.adesso ?? Date.now;
  const tettoPeso = regole.tettoPeso ?? Number.POSITIVE_INFINITY;
  const tettoNumero = regole.tettoNumero ?? Number.POSITIVE_INFINITY;
  // L'ordine della Map è l'ordine d'uso: in testa chi non si usa da più tempo.
  const voci = new Map<string, Voce<T>>();
  let totale = 0;

  function togli(chiave: string): void {
    const voce = voci.get(chiave);
    if (!voce) return;
    totale -= voce.peso;
    voci.delete(chiave);
  }

  function sfoltisci(tieni: string): void {
    for (const chiave of voci.keys()) {
      if (totale <= tettoPeso && voci.size <= tettoNumero) return;
      if (chiave !== tieni) togli(chiave);
    }
  }

  return {
    prendi(chiave, crea) {
      const ora = adesso();
      const tenuta = voci.get(chiave);
      if (tenuta) {
        const scaduta =
          ora - tenuta.nato > regole.durata || (tenuta.fallito !== null && ora - tenuta.fallito > regole.ricordaErrore);
        if (!scaduta) {
          voci.delete(chiave);
          voci.set(chiave, tenuta);
          return tenuta.attesa;
        }
        togli(chiave);
      }
      const voce: Voce<T> = { attesa: crea(), nato: ora, fallito: null, peso: 0 };
      voci.set(chiave, voce);
      voce.attesa.then(
        (valore) => {
          // Se nel frattempo è uscita dalla memoria, il suo peso non si conta.
          if (voci.get(chiave) !== voce) return;
          voce.peso = regole.peso ? regole.peso(valore) : 0;
          totale += voce.peso;
          sfoltisci(chiave);
        },
        () => {
          if (voci.get(chiave) === voce) voce.fallito = adesso();
        },
      );
      sfoltisci(chiave);
      return voce.attesa;
    },
    quanti: () => voci.size,
    peso: () => totale,
  };
}
