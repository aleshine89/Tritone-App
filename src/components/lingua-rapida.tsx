import { ChevronDown, Globe } from "lucide-react";
import { LINGUE, useT, type LinguaScelta } from "@/lib/i18n";
import { daTendina, useSceltaLingua } from "@/lib/scelta-lingua";

/**
 * La scelta piccola, per chi non ha ancora un profilo (pagina d'ingresso, benvenuto): un mappamondo con la lingua accanto.
 * Dentro l'app si usa `LinguaRapidaAccount`, che la salva subito nel profilo.
 */
export function LinguaRapida({ className = "" }: { className?: string }) {
  const { valore, busy, scegli } = useSceltaLingua();
  return <TendinaRapida valore={valore} busy={busy} scegli={scegli} className={className} />;
}

export function TendinaRapida({
  valore,
  busy,
  scegli,
  note,
  etichetta,
  className = "",
}: {
  valore: LinguaScelta;
  busy: boolean;
  scegli: (next: LinguaScelta) => Promise<void>;
  note?: string | null;
  /** cosa cambia questa scelta, per chi usa il lettore di schermo (se manca: «Lingua») */
  etichetta?: string;
  className?: string;
}) {
  const t = useT();
  return (
    <div className={`lingua-rapida no-print ${className}`.trim()}>
      <label className="relative inline-flex min-h-11 items-center rounded-full border border-line bg-abyss text-sm text-foam focus-within:border-lagoon">
        <Globe className="pointer-events-none absolute left-3 size-4 text-mist" aria-hidden />
        <span className="sr-only">{etichetta ?? t("Lingua")}</span>
        <select
          value={valore}
          disabled={busy}
          onChange={(event) => void scegli(daTendina(event.target.value))}
          className="min-h-11 cursor-pointer appearance-none rounded-full bg-abyss pl-9 pr-9 outline-none disabled:opacity-60"
        >
          {LINGUE.map((voce) => (
            <option key={voce.codice} value={voce.codice}>
              {voce.nome}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 size-4 text-mist" aria-hidden />
      </label>
      {note ? <p className="mt-1 text-right text-xs text-warning">{note}</p> : null}
    </div>
  );
}
