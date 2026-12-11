import { useState } from "react";
import { FotoPiena } from "@/components/foto-vista";
import { accettaLegali, type SessionContext } from "@/lib/fondale.functions";
import { dichiarazioniDi, type ChiaveDichiarazione, type TipoLegale } from "@/lib/legali";
import { messaggioErrore, useT } from "@/lib/i18n";

// Termini 3.12, art. 18.1: una casella per documento, nessuna già spuntata.
export function LegaliGate({ tipo, onDone, onEsci }: { tipo: TipoLegale; onDone: (next: SessionContext) => void; onEsci: () => void }) {
  const t = useT();
  const [spunte, setSpunte] = useState<Partial<Record<ChiaveDichiarazione, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aperto, setAperto] = useState<{ titolo: string; href: string } | null>(null);
  const dichiarazioni = dichiarazioniDi(tipo);
  const tutte = dichiarazioni.every((voce) => spunte[voce.chiave]);

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 py-8 pt-[calc(2rem+env(safe-area-inset-top))]">
      <h1 className="text-3xl leading-none">{t("Documenti da accettare")}</h1>
      <p className="mt-3 text-sm text-mist">{t("Per usare Tritone apri i documenti e spunta ogni dichiarazione. Se li aggiorniamo, te li chiediamo di nuovo.")}</p>
      <ul className="mt-5 space-y-3">
        {dichiarazioni.map((voce) => (
          <li key={voce.chiave} className="rounded-2xl border border-line p-4">
            <button
              type="button"
              className="text-left text-sm font-medium text-lagoon underline"
              onClick={() => setAperto({ titolo: t(voce.titolo), href: voce.href })}
            >
              {t(voce.titolo)}
            </button>
            <label className="mt-2 flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={spunte[voce.chiave] === true}
                onChange={(event) => setSpunte({ ...spunte, [voce.chiave]: event.target.checked })}
              />
              <span>{t(voce.testo)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-mist">{t("L'accettazione viene registrata con data, ora, indirizzo IP e versione dei documenti.")}</p>
      {error ? <p className="mt-3 text-sm text-brass">{t(error)}</p> : null}
      <button
        type="button"
        disabled={!tutte || busy}
        className="mt-5 min-h-12 w-full rounded-full bg-lagoon font-medium disabled:opacity-60"
        onClick={() => {
          setBusy(true);
          setError(null);
          void accettaLegali({ data: { accetto: true, voci: dichiarazioni.map((voce) => voce.chiave) } })
            .then(onDone)
            .catch((reason: unknown) => {
              setError(messaggioErrore(reason, "Non salvato."));
              setBusy(false);
            });
        }}
      >
        {busy ? t("Salvo…") : t("Accetta e entra")}
      </button>
      <button
        type="button"
        className="mt-3 min-h-11 w-full rounded-full border border-line text-sm"
        onClick={onEsci}
      >
        {t("Esci")}
      </button>
      {aperto ? <FotoPiena src={aperto.href} alt={aperto.titolo} onClose={() => setAperto(null)} /> : null}
    </main>
  );
}
