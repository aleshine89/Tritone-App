import { useEffect, useState } from "react";

// Il catalogo Scubadex è grande (oltre 2000 specie): sul telefono si scarica solo quando serve.
type Modulo = typeof import("./scubadex-catalogo");

let pronto: Modulo | null = null;
let attesa: Promise<Modulo> | null = null;

export function caricaCatalogo(): Promise<Modulo> {
  if (!attesa) {
    const prova = import("./scubadex-catalogo").then((modulo) => (pronto = modulo));
    attesa = prova;
    // senza rete il catalogo non arriva: alla prossima richiesta si riprova, invece di restare fermi sull'errore
    prova.catch(() => {
      if (attesa === prova) attesa = null;
    });
  }
  return attesa;
}

export function useCatalogo(): Modulo | null {
  const [modulo, setModulo] = useState<Modulo | null>(pronto);
  useEffect(() => {
    if (modulo) return;
    let live = true;
    const prova = () =>
      void caricaCatalogo().then(
        (m) => {
          if (live) setModulo(m);
        },
        () => undefined,
      );
    prova();
    // non è arrivato (niente rete): si riprova da soli quando torna il segnale
    window.addEventListener("online", prova);
    return () => {
      live = false;
      window.removeEventListener("online", prova);
    };
  }, [modulo]);
  return modulo;
}
