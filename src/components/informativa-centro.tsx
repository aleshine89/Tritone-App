import { ChevronDown } from "lucide-react";
import { useT } from "@/lib/i18n";

/**
 * Informativa di base del diving, che è il titolare dei dati dei moduli: si legge sopra le spunte
 * «Ho letto l'informativa» e «Acconsento» ai dati sulla salute. Testo uguale per tutti i diving (26/12/2026).
 */
export function InformativaCentro({ centro }: { centro: string }) {
  const t = useT();
  const nome = centro.trim() || t("il diving a cui invii il modulo");
  return (
    <details className="group sm:col-span-2 rounded-xl border border-rule px-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-ink">
        {/* senza un diving scelto la frase è intera: «di» + «il diving…» dava «di il diving» */}
        <span className="underline decoration-lagoon decoration-2 underline-offset-4">
          {centro.trim() ? t("Leggi l'informativa di {centro}", { centro: nome }) : t("Leggi l'informativa del diving a cui invii il modulo")}
        </span>
        <ChevronDown className="size-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-2 pb-3 text-sm leading-relaxed text-ink-soft">
        <p>
          {t(
            "Chi tratta i dati di questo modulo: {centro}. È il diving a cui lo invii a decidere perché e come usarli (titolare del trattamento). Tritone li custodisce per suo conto e non li passa ad altri diving.",
            { centro: nome },
          )}
        </p>
        <p>
          {t(
            "Perché: per organizzare l'immersione o il corso, per tenere il registro delle immersioni e gli altri documenti che la legge chiede al centro (legge 70/2026) e per la sicurezza in acqua. La scheda socio serve al tesseramento.",
          )}
        </p>
        <p>
          {t(
            "Dati sulla salute: il questionario medico serve a valutare se puoi immergerti in sicurezza. Il diving lo usa solo con il tuo consenso, che dai con la spunta nel questionario. Le risposte viaggiano chiuse: le apre solo il diving, Tritone non può leggerle.",
          )}
        </p>
        <p>
          {t(
            "Per quanto tempo: il registro delle immersioni si conserva almeno sei mesi, come chiede la legge. Gli altri moduli li tiene il diving per il tempo che serve agli scopi scritti sopra.",
          )}
        </p>
        <p>
          {t(
            "I tuoi diritti: puoi chiedere al diving di vedere, correggere o cancellare i tuoi dati e di ritirare il consenso sui dati di salute. Se pensi che i tuoi dati siano trattati male puoi rivolgerti al Garante per la protezione dei dati personali.",
          )}
        </p>
        <p>{t("È un testo di base, uguale per tutti i diving che usano Tritone. Se il diving ha una sua informativa più completa, chiedila a lui.")}</p>
      </div>
    </details>
  );
}
