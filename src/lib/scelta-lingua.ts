import { useEffect, useState } from "react";
import { LINGUE, eLinguaInPiu, messaggioErrore, useLingua, type Lingua, type LinguaScelta } from "@/lib/i18n";
import { ricordaLinguaDaSalvare } from "@/lib/lingua-da-salvare";

/**
 * La scelta della lingua, uguale dovunque si faccia. Tedesco, francese e spagnolo si accendono sopra l'inglese:
 * nel profilo resta «inglese», la lingua in più vive sul telefono. Con `salva` la lingua si scrive subito nel profilo;
 * senza (pagina d'ingresso, benvenuto: il profilo non c'è ancora) si tiene da parte e la scrive l'app appena può.
 * È la lingua di tutta l'app: quella dei soli moduli si sceglie con `useSceltaLinguaModuli`.
 */
export function useSceltaLingua(salva?: (lingua: Lingua) => Promise<void>) {
  const { lingua, setLingua, inPiu, setInPiu, setModuli } = useLingua();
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
    // Chi sceglie tedesco, francese o spagnolo per tutta l'app vuole i moduli in quella lingua: la scelta vecchia dei soli moduli decade.
    if (eLinguaInPiu(next)) setModuli(null);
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

/**
 * La lingua dei soli moduli (mappamondo della pagina «Moduli», 1/1/2027): cambia le pagine dei moduli e basta,
 * il resto dell'app resta nella lingua che aveva. Vive sul telefono e non tocca il profilo.
 */
export function useSceltaLinguaModuli() {
  const { app, moduliVoluta, setModuli } = useLingua();
  const valore: LinguaScelta = moduliVoluta ?? app;

  async function scegli(next: LinguaScelta) {
    if (next === valore) return;
    // Scegliere la lingua dell'app vuol dire «come l'app»: da lì i moduli la seguono, anche se un giorno cambia.
    setModuli(next === app ? null : next);
  }

  return { valore, busy: false, scegli };
}

export function daTendina(valore: string): LinguaScelta {
  return LINGUE.find((voce) => voce.codice === valore)?.codice ?? "it";
}
