import { useEffect, useState } from "react";

// Il catalogo Scubadex è grande (oltre 2000 specie): sul telefono si scarica solo quando serve.
type Modulo = typeof import("./scubadex-catalogo");

let pronto: Modulo | null = null;
let attesa: Promise<Modulo> | null = null;

export function caricaCatalogo(): Promise<Modulo> {
  attesa ??= import("./scubadex-catalogo").then((modulo) => (pronto = modulo));
  return attesa;
}

export function useCatalogo(): Modulo | null {
  const [modulo, setModulo] = useState<Modulo | null>(pronto);
  useEffect(() => {
    if (modulo) return;
    let live = true;
    void caricaCatalogo().then((m) => {
      if (live) setModulo(m);
    });
    return () => {
      live = false;
    };
  }, [modulo]);
  return modulo;
}
