import { FoglioBasso } from "@/components/foglio-basso";
import { Riconosci } from "@/components/riconosci";
import { useT } from "@/lib/i18n";
import { salvaSpecieImmersione } from "@/lib/scubadex.functions";

/**
 * «Riconosci da foto» dentro l'immersione e «Cos'è questa?» su una foto dell'immersione
 * (sua scelta del 14/12/2026): la specie riconosciuta va in QUESTA immersione.
 * Conta nei 10 riconoscimenti al giorno come quello della sezione Specie.
 */
export function RiconosciImmersione({
  aperto,
  foto,
  entryId,
  giorno,
  ids,
  onChange,
  onChiudi,
}: {
  aperto: boolean;
  foto?: string;
  entryId: number;
  giorno: string;
  ids: string[];
  onChange: (ids: string[]) => void;
  onChiudi: () => void;
}) {
  const t = useT();
  return (
    <FoglioBasso aperto={aperto} onChiudi={onChiudi} titolo={foto ? t("Cos'è questa?") : t("Riconosci da foto")}>
      <Riconosci
        pro
        fotoIniziale={foto}
        nellImmersione={async (id) => {
          const next = ids.includes(id) ? ids : [...ids, id];
          onChange(next);
          // Immersione già salvata: la specie si salva subito. Immersione nuova: si salva con «Salva».
          if (entryId > 0) await salvaSpecieImmersione({ data: { entryId, ids: next, giorno } });
        }}
      />
    </FoglioBasso>
  );
}
