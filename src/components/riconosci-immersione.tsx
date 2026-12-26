import { useState } from "react";
import { CandidaFoto } from "@/components/candida-foto";
import { FoglioBasso } from "@/components/foglio-basso";
import { Riconosci } from "@/components/riconosci";
import { useT } from "@/lib/i18n";
import { salvaSpecieImmersione } from "@/lib/scubadex.functions";

/**
 * «Riconosci da foto» dentro l'immersione e «Cos'è questa?» su una foto dell'immersione
 * (sua scelta del 14/12/2026): la specie riconosciuta va in QUESTA immersione.
 * Conta nei 10 riconoscimenti al giorno come quello della sezione Specie.
 * Con «Cos'è questa?», dopo aver aggiunto la specie si può candidare la foto per il catalogo.
 * Con «Cos'è questa?» la foto parte subito: l'avviso che la foto va a Google sta sotto le foto
 * dell'immersione, accanto al tasto (pacchetto «In regola» del 26/12/2026).
 */
export function RiconosciImmersione({
  aperto,
  foto,
  fotoId,
  entryId,
  giorno,
  ids,
  onChange,
  onChiudi,
}: {
  aperto: boolean;
  foto?: string;
  fotoId?: number;
  entryId: number;
  giorno: string;
  ids: string[];
  onChange: (ids: string[]) => void;
  onChiudi: () => void;
}) {
  const t = useT();
  const [aggiunta, setAggiunta] = useState<string | null>(null);
  const [candida, setCandida] = useState(false);
  return (
    <>
      <FoglioBasso aperto={aperto && !candida} onChiudi={onChiudi} titolo={foto ? t("Cos'è questa?") : t("Riconosci da foto")}>
        <Riconosci
          pro
          fotoIniziale={foto}
          nellImmersione={async (id) => {
            const next = ids.includes(id) ? ids : [...ids, id];
            onChange(next);
            // Immersione già salvata: la specie si salva subito. Immersione nuova: si salva con «Salva».
            if (entryId > 0) await salvaSpecieImmersione({ data: { entryId, ids: next, giorno } });
            setAggiunta(id);
          }}
        />
        {aggiunta && foto && fotoId && fotoId > 0 && entryId > 0 ? (
          <button type="button" className="mt-4 min-h-11 w-full rounded-full border border-brass/60 px-4 text-sm text-brass" onClick={() => setCandida(true)}>
            {t("Candida questa foto per il catalogo")}
          </button>
        ) : null}
      </FoglioBasso>
      {candida && foto && fotoId ? (
        <CandidaFoto
          aperto
          fotoId={fotoId}
          foto={foto}
          specieIds={aggiunta && !ids.includes(aggiunta) ? [...ids, aggiunta] : ids}
          preferita={aggiunta ?? undefined}
          onChiudi={() => setCandida(false)}
        />
      ) : null}
    </>
  );
}
