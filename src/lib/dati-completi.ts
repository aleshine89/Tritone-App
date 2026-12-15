import { useEffect, useState } from "react";
import { useFondale } from "@/components/app-frame";
import { istantaneaPersonale, leggiAnagraficaLocale, notaAnagrafica, salvaAnagraficaLocale } from "@/lib/anagrafica";
import { getAnagrafica } from "@/lib/fondale.functions";
import { decifraFile } from "@/lib/cifrario";

/**
 * I dati personali che i moduli compilano da soli sono completi? (sua scelta del 15/12/2026)
 * Prima la copia sul telefono; se manca qualcosa prova quella salvata (cifrata) nel profilo.
 * null = non si sa ancora.
 */
export function useDatiCompleti(): boolean | null {
  const frame = useFondale();
  const [completi, setCompleti] = useState<boolean | null>(null);
  const nome = frame.profile?.nome ?? "";
  const cognome = frame.profile?.cognome ?? "";
  const telefono = frame.profile?.telefono ?? "";
  const email = frame.email ?? "";
  useEffect(() => {
    let live = true;
    const account = { nome, cognome, telefono, email };
    const prova = (ana: Record<string, string>) => notaAnagrafica(istantaneaPersonale(ana, account)).completa;
    const locale = leggiAnagraficaLocale();
    if (prova(locale)) {
      setCompleti(true);
      return;
    }
    setCompleti(false);
    void getAnagrafica()
      .then(async (busta) => {
        if (!live || !busta) return;
        const extra = JSON.parse(await decifraFile(busta)) as Record<string, string>;
        if (live) setCompleti(prova(salvaAnagraficaLocale(extra)));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [nome, cognome, telefono, email]);
  return completi;
}
