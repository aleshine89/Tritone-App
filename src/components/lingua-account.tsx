import { useFondale } from "@/components/app-frame";
import { TendinaRapida } from "@/components/lingua-rapida";
import { daTendina, useSceltaLingua, useSceltaLinguaModuli } from "@/lib/scelta-lingua";
import { impostaLingua } from "@/lib/fondale.functions";
import { LINGUE, useT, type Lingua } from "@/lib/i18n";

/** Dentro l'app la lingua scelta si scrive subito nel profilo (italiano o inglese: la lingua in più resta sul telefono). */
function useSalvaLingua() {
  const frame = useFondale();
  return async (lingua: Lingua) => {
    await impostaLingua({ data: { lingua } });
    await frame.refresh();
  };
}

export function LinguaAccount({ semplice = false }: { semplice?: boolean }) {
  const t = useT();
  const { valore, inPiu, busy, note, scegli } = useSceltaLingua(useSalvaLingua());

  return (
    <div className={semplice ? "mt-6" : "mt-4 rounded-card border border-line bg-surface p-4"}>
      <label className="block text-sm">
        <span className="mb-1 block text-mist">{t("Lingua")}</span>
        <select
          value={valore}
          disabled={busy}
          onChange={(event) => void scegli(daTendina(event.target.value))}
          className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon disabled:opacity-60"
        >
          {LINGUE.map((voce) => (
            <option key={voce.codice} value={voce.codice}>
              {voce.nome}
            </option>
          ))}
        </select>
      </label>
      {inPiu ? <p className="mt-2 text-xs text-mist">{t("I moduli sono tradotti in questa lingua. Il resto dell'app è in inglese.")}</p> : null}
      {note ? <p className="mt-2 text-sm text-warning">{note}</p> : null}
    </div>
  );
}

/** La scelta piccola (mappamondo e lingua) per le pagine dentro l'app: i documenti da accettare. Cambia la lingua di tutta l'app. */
export function LinguaRapidaAccount({ className = "" }: { className?: string }) {
  const { valore, busy, note, scegli } = useSceltaLingua(useSalvaLingua());
  return <TendinaRapida valore={valore} busy={busy} scegli={scegli} note={note} className={className} />;
}

/** Il mappamondo della pagina «Moduli» del subacqueo: cambia solo la lingua dei moduli, il resto dell'app resta com'è. */
export function LinguaRapidaModuli({ className = "" }: { className?: string }) {
  const t = useT();
  const { valore, busy, scegli } = useSceltaLinguaModuli();
  return <TendinaRapida valore={valore} busy={busy} scegli={scegli} etichetta={t("Lingua dei moduli")} className={className} />;
}
