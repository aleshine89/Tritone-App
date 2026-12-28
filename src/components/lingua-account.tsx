import { useEffect, useState } from "react";
import { useFondale } from "@/components/app-frame";
import { impostaLingua } from "@/lib/fondale.functions";
import { messaggioErrore, useLingua, useT, type Lingua } from "@/lib/i18n";

export function LinguaAccount({ semplice = false }: { semplice?: boolean }) {
  const t = useT();
  const { lingua, setLingua } = useLingua();
  const frame = useFondale();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // La lingua appena scelta: l'inglese si accende quando il suo dizionario è arrivato, e intanto la tendina resta sulla scelta.
  const [scelta, setScelta] = useState<Lingua | null>(null);

  useEffect(() => {
    if (scelta && scelta === lingua) setScelta(null);
  }, [scelta, lingua]);

  async function scegli(next: Lingua) {
    if (next === (scelta ?? lingua) || busy) return;
    const prima = lingua;
    setScelta(next);
    setLingua(next);
    setBusy(true);
    setNote(null);
    try {
      await impostaLingua({ data: { lingua: next } });
      await frame.refresh();
    } catch (reason) {
      setLingua(prima);
      setScelta(null);
      setNote(messaggioErrore(reason, "Non salvato."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={semplice ? "mt-6" : "mt-4 rounded-card border border-line bg-surface p-4"}>
      <label className="block text-sm">
        <span className="mb-1 block text-mist">{t("Lingua")}</span>
        <select
          value={scelta ?? lingua}
          disabled={busy}
          onChange={(event) => {
            const next = event.target.value === "en" ? "en" : "it";
            void scegli(next);
          }}
          className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon disabled:opacity-60"
        >
          <option value="it">Italiano</option>
          <option value="en">English</option>
        </select>
      </label>
      {note ? <p className="mt-2 text-sm text-warning">{note}</p> : null}
    </div>
  );
}
