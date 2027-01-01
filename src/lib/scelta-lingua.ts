import { useEffect, useState } from "react";
import { LINGUE, eLinguaInPiu, messaggioErrore, useLingua, type Lingua, type LinguaScelta } from "@/lib/i18n";
import { ricordaLinguaDaSalvare } from "@/lib/lingua-da-salvare";

/**
 * La scelta della lingua, uguale dovunque si faccia. Tedesco, francese e spagnolo si accendono sopra l'inglese:
 * nel profilo resta «inglese», la lingua in più vive sul telefono. Con `salva` la lingua si scrive subito nel profilo;
 * senza (pagina d'ingresso, benvenuto: il profilo non c'è ancora) si tiene da parte e la scrive l'app appena può.
 */
export function useSceltaLingua(salva?: (lingua: Lingua) => Promise<void>) {
  const { lingua, setLingua, inPiu, setInPiu } = useLingua();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // La lingua appena scelta: si accende quando il suo dizionario è arrivato, e intanto la tendina resta sulla scelta.
  const [scelta, setScelta] = useState<LinguaScelta | null>(null);
  const accesa: LinguaScelta = inPiu ?? lingua;

  useEffect(() => {
    if (scelta && scelta === accesa) setScelta(null);
  }, [scelta, accesa]);

  async function scegli(next: LinguaScelta) {
    if (next === (scelta ?? accesa) || busy) return;
    const prima = { lingua, inPiu };
    const base: Lingua = next === "it" ? "it" : "en";
    setScelta(next);
    setInPiu(eLinguaInPiu(next) ? next : null);
    setLingua(base);
    setNote(null);
    if (!salva) {
      ricordaLinguaDaSalvare(base);
      return;
    }
    if (base === prima.lingua) return;
    setBusy(true);
    try {
      await salva(base);
    } catch (reason) {
      setLingua(prima.lingua);
      setInPiu(prima.inPiu);
      setScelta(null);
      setNote(messaggioErrore(reason, "Non salvato."));
    } finally {
      setBusy(false);
    }
  }

  return { valore: scelta ?? accesa, inPiu, busy, note, scegli };
}

export function daTendina(valore: string): LinguaScelta {
  return LINGUE.find((voce) => voce.codice === valore)?.codice ?? "it";
}
