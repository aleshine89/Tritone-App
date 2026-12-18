import { useEffect, useState } from "react";
import { messaggioErrore, useT } from "@/lib/i18n";
import { formByKey } from "@/lib/forms";
import { moduliUscita, promemoriaModuliUscita, type ModuliUscita } from "@/lib/fondale.functions";

/**
 * Al pontile (proposta del 15/12/2026, da approvare): chi è in barca ha mandato i moduli del giorno?
 * Verde = tutti, rosso = cosa manca. «Manda promemoria» avvisa sul telefono solo chi manca.
 */
export function ModuliPontile({ uscitaId, righe }: { uscitaId: number; righe: { userId: string | null; cognome: string; nome: string }[] }) {
  const t = useT();
  const [dati, setDati] = useState<ModuliUscita | null>(null);
  const [busy, setBusy] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  const conAccount = righe.filter((r) => r.userId).length;

  // Si aggiorna da solo mentre i sub mandano i moduli: ogni 15 secondi, solo con la schermata aperta e davanti agli occhi (gruppo 3, C5).
  useEffect(() => {
    let vivo = true;
    const leggi = () => {
      if (document.visibilityState !== "visible") return;
      void moduliUscita({ data: { id: uscitaId } })
        .then((d) => vivo && setDati(d))
        .catch(() => undefined);
    };
    leggi();
    const timer = window.setInterval(leggi, 15000);
    document.addEventListener("visibilitychange", leggi);
    return () => {
      vivo = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", leggi);
    };
  }, [uscitaId, conAccount]);

  if (!dati || !dati.persone.length) return null;
  const nome = (userId: string) => {
    const r = righe.find((x) => x.userId === userId);
    return r ? `${r.cognome} ${r.nome}`.trim() : "—";
  };
  const mancano = dati.persone.filter((p) => p.mancanti.length).sort((a, b) => nome(a.userId).localeCompare(nome(b.userId)));
  const ok = dati.persone.filter((p) => !p.mancanti.length).sort((a, b) => nome(a.userId).localeCompare(nome(b.userId)));
  const cosa = (m: string[]) =>
    m.length === 1 ? t("manca {modulo}", { modulo: t(formByKey(m[0])?.title ?? m[0]) }) : t("mancano {n} moduli", { n: m.length });

  return (
    <section className="no-print mt-5 rounded-2xl border border-line bg-deep p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-medium">{t("Moduli di oggi")}</h2>
        <span className="text-sm text-mist">{t("{n} di {totale} in regola", { n: ok.length, totale: dati.persone.length })}</span>
      </div>
      <span className="mt-2 block h-2 overflow-hidden rounded-full bg-line/40">
        <span className="block h-full rounded-full bg-gradient-to-r from-tide to-lagoon" style={{ width: `${Math.round((ok.length / dati.persone.length) * 100)}%` }} />
      </span>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {mancano.map((p) => (
          <li key={p.userId} className="flex min-h-11 items-center gap-3">
            <span aria-hidden className="size-3 shrink-0 rounded-full bg-danger" />
            <span className="flex-1 text-sm">{nome(p.userId)}</span>
            <span className="text-right text-xs text-danger">{cosa(p.mancanti)}</span>
          </li>
        ))}
        {ok.map((p) => (
          <li key={p.userId} className="flex min-h-11 items-center gap-3">
            <span aria-hidden className="size-3 shrink-0 rounded-full bg-lagoon" />
            <span className="flex-1 text-sm">{nome(p.userId)}</span>
            <span className="text-xs text-lagoon">✓ {t("tutti")}</span>
          </li>
        ))}
      </ul>
      {mancano.length ? (
        <>
          <button
            type="button"
            disabled={busy}
            className="mt-3 min-h-12 w-full rounded-full bg-brass px-4 text-sm font-medium text-ink disabled:opacity-60"
            onClick={() => {
              setBusy(true);
              setNota(null);
              void promemoriaModuliUscita({ data: { id: uscitaId } })
                .then((r) =>
                  setNota(
                    r.avvisati
                      ? t("Promemoria mandato a {n}.", { n: r.avvisati })
                      : t("Li hai già avvisati da poco: riprova tra un paio d'ore."),
                  ),
                )
                .catch((reason: unknown) => setNota(messaggioErrore(reason, "Promemoria non mandato.")))
                .finally(() => setBusy(false));
            }}
          >
            {mancano.length === 1 ? t("Manda promemoria a chi manca") : t("Manda promemoria ai {n} che mancano", { n: mancano.length })}
          </button>
          <p className="mt-1 text-center text-xs text-mist">{nota ?? t("Arriva sul loro telefono. Al massimo uno ogni 2 ore.")}</p>
        </>
      ) : (
        <p className="mt-3 text-sm text-lagoon">{t("Tutti in regola con i moduli di oggi.")}</p>
      )}
      {righe.length > dati.persone.length ? (
        <p className="mt-2 text-xs text-mist">{t("Chi è stato aggiunto a mano, senza app, qui non compare.")}</p>
      ) : null}
    </section>
  );
}
