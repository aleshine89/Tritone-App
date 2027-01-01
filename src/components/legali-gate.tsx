import { useState } from "react";
import { Errore } from "@/components/errore";
import { FotoPiena } from "@/components/foto-vista";
import { accettaLegali, type SessionContext } from "@/lib/fondale.functions";
import { dichiarazioniDi, type ChiaveDichiarazione, type TipoLegale } from "@/lib/legali";
import { messaggioErrore, useT } from "@/lib/i18n";
import { NotaTestoItaliano } from "@/components/nota-testo-italiano";
import { LinguaRapidaAccount } from "@/components/lingua-account";

export type SpunteLegali = Partial<Record<ChiaveDichiarazione, boolean>>;

export function tutteSpuntate(tipo: TipoLegale, spunte: SpunteLegali): boolean {
  return dichiarazioniDi(tipo).every((voce) => spunte[voce.chiave]);
}

/**
 * Termini 3.14, art. 18.1: una casella per documento, nessuna già spuntata.
 * Usata da sola (documenti aggiornati) e sotto «Chi sei» alla prima iscrizione (gruppo 3, B1).
 */
export function DichiarazioniLegali({ tipo, spunte, onChange }: { tipo: TipoLegale; spunte: SpunteLegali; onChange: (next: SpunteLegali) => void }) {
  const t = useT();
  const [aperto, setAperto] = useState<{ titolo: string; href: string } | null>(null);
  return (
    <>
      <ul className="space-y-3">
        {dichiarazioniDi(tipo).map((voce) => (
          <li key={voce.chiave} className="rounded-2xl border border-line p-3">
            <button
              type="button"
              className="min-h-11 text-left text-sm font-medium text-lagoon underline underline-offset-4"
              onClick={() => setAperto({ titolo: t(voce.titolo), href: voce.href })}
            >
              {t("Apri: {titolo}", { titolo: t(voce.titolo) })}
            </button>
            <label className="mt-1 flex min-h-11 items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-6 shrink-0 accent-[#5eead4]"
                checked={spunte[voce.chiave] === true}
                onChange={(event) => onChange({ ...spunte, [voce.chiave]: event.target.checked })}
              />
              <span>{t(voce.testo)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-mist">{t("L'accettazione viene registrata con data, ora, indirizzo IP e versione dei documenti.")}</p>
      <NotaTestoItaliano className="mt-1 text-mist" />
      {aperto ? <FotoPiena src={aperto.href} alt={aperto.titolo} onClose={() => setAperto(null)} /> : null}
    </>
  );
}

export function LegaliGate({ tipo, onDone, onEsci }: { tipo: TipoLegale; onDone: (next: SessionContext) => void; onEsci: () => void }) {
  const t = useT();
  const [spunte, setSpunte] = useState<SpunteLegali>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tutte = tutteSpuntate(tipo, spunte);
  const mancanti = dichiarazioniDi(tipo).filter((voce) => !spunte[voce.chiave]).length;

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 py-8 pt-[calc(2rem+env(safe-area-inset-top))]">
      <LinguaRapidaAccount className="-mt-4 mb-3 flex justify-end" />
      <h1 className="text-3xl leading-none">{t("Documenti da accettare")}</h1>
      <p className="mt-3 mb-5 text-sm text-mist">{t("Per usare Tritone apri i documenti e spunta ogni dichiarazione. Se li aggiorniamo, te li chiediamo di nuovo.")}</p>
      <DichiarazioniLegali tipo={tipo} spunte={spunte} onChange={setSpunte} />
      {error ? <Errore className="mt-3 text-sm">{t(error)}</Errore> : null}
      {/* sopra il bottone spento: si legge insieme al bottone */}
      {mancanti ? <p className="mt-4 text-center text-xs text-mist">{mancanti === 1 ? t("Manca una spunta.") : t("Mancano {n} spunte.", { n: mancanti })}</p> : null}
      <button
        type="button"
        disabled={!tutte || busy}
        className={`${mancanti ? "mt-2" : "mt-5"} min-h-12 w-full rounded-full bg-lagoon font-medium disabled:opacity-60`}
        onClick={() => {
          setBusy(true);
          setError(null);
          void accettaLegali({ data: { accetto: true, voci: dichiarazioniDi(tipo).map((voce) => voce.chiave) } })
            .then(onDone)
            .catch((reason: unknown) => {
              setError(messaggioErrore(reason, "Non salvato."));
              setBusy(false);
            });
        }}
      >
        {busy ? t("Salvo…") : t("Accetta ed entra")}
      </button>
      <button
        type="button"
        className="mt-3 min-h-12 w-full rounded-full border border-line text-sm"
        onClick={onEsci}
      >
        {t("Esci")}
      </button>
    </main>
  );
}
