import { useEffect, useState } from "react";
import { ChevronRight, ClipboardCheck } from "lucide-react";
import { FoglioBasso } from "@/components/foglio-basso";
import { messaggioErrore, useT } from "@/lib/i18n";
import { formByKey } from "@/lib/forms";
import { formatDay } from "@/lib/format";
import { insieme } from "@/lib/insieme";
import { moduliUscita, promemoriaModuliOggi, promemoriaModuliUscita, type ModuliDiOggi, type ModuliUscita } from "@/lib/fondale.functions";

type Persona = { userId: string; nome: string; mancanti: string[] };

/** La barra, l'elenco (rosso = cosa manca, verde = tutti) e «Manda promemoria»: uguali al pontile e in Home. */
function ElencoModuli({ persone, promemoria }: { persone: Persona[]; promemoria: () => Promise<{ avvisati: number }> }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  const mancano = persone.filter((p) => p.mancanti.length);
  const ok = persone.filter((p) => !p.mancanti.length);
  const cosa = (m: string[]) =>
    m.length === 1 ? t("manca {modulo}", { modulo: t(formByKey(m[0])?.title ?? m[0]) }) : t("mancano {n} moduli", { n: m.length });

  return (
    <>
      <span className="mt-2 block h-2 overflow-hidden rounded-full bg-line/40">
        <span className="acqua-sale block h-full rounded-full bg-gradient-to-r from-tide to-lagoon" style={{ width: `${Math.round((ok.length / persone.length) * 100)}%` }} />
      </span>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {mancano.map((p) => (
          <li key={p.userId} className="flex min-h-11 items-center gap-3">
            <span aria-hidden className="size-3 shrink-0 rounded-full bg-danger" />
            <span className="flex-1 text-sm">{p.nome}</span>
            <span className="text-right text-xs text-danger">{cosa(p.mancanti)}</span>
          </li>
        ))}
        {ok.map((p) => (
          <li key={p.userId} className="flex min-h-11 items-center gap-3">
            <span aria-hidden className="size-3 shrink-0 rounded-full bg-lagoon" />
            <span className="flex-1 text-sm">{p.nome}</span>
            <span className="text-xs text-lagoon">✓ {t("tutti")}</span>
          </li>
        ))}
      </ul>
      {mancano.length ? (
        <>
          <button
            type="button"
            disabled={busy}
            className="mt-3 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60"
            onClick={() => {
              setBusy(true);
              setNota(null);
              void promemoria()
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
          <p className="mt-1 text-center text-xs text-mist" role="status">{nota ?? t("Arriva sul loro telefono. Al massimo uno ogni 2 ore.")}</p>
        </>
      ) : (
        <p className="mt-3 text-sm text-lagoon">{t("Tutti in regola con i moduli.")}</p>
      )}
    </>
  );
}

/**
 * Al pontile (sua scelta del 15/12/2026): chi è in barca ha mandato i moduli del giorno?
 * Verde = tutti, rosso = cosa manca. «Manda promemoria» avvisa sul telefono solo chi manca.
 */
export function ModuliPontile({
  uscitaId,
  righe,
  giorno,
  oggi,
}: {
  uscitaId: number;
  righe: { userId: string | null; cognome: string; nome: string }[];
  /** il giorno dell'uscita e quello di oggi: se l'uscita non è di oggi, il titolo dice per quale giorno */
  giorno?: string;
  oggi?: string;
}) {
  const t = useT();
  const [dati, setDati] = useState<ModuliUscita | null>(null);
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
  const persone = dati.persone.map((p) => ({ ...p, nome: nome(p.userId) })).sort((a, b) => a.nome.localeCompare(b.nome));
  const inRegola = persone.filter((p) => !p.mancanti.length).length;

  return (
    <section className="no-print mt-5 rounded-2xl border border-line bg-deep p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-medium">{giorno && oggi && giorno !== oggi ? t("Moduli per il {giorno}", { giorno: formatDay(giorno) }) : t("Moduli di oggi")}</h2>
        <span className="text-sm text-mist">{t("{n} di {totale} in regola", { n: inRegola, totale: persone.length })}</span>
      </div>
      <ElencoModuli persone={persone} promemoria={() => promemoriaModuliUscita({ data: { id: uscitaId } })} />
      {righe.length > dati.persone.length ? (
        <p className="mt-2 text-xs text-mist">{t("Chi è stato aggiunto a mano, senza app, qui non compare.")}</p>
      ) : null}
    </section>
  );
}

/**
 * Home del diving (27/12/2026): «Moduli di oggi», anche prima di comporre la barca.
 * Una riga con il conto; toccandola si apre l'elenco con «Manda promemoria».
 * Conta chi ha mandato al diving almeno un modulo per oggi e chi è già in un'uscita di oggi.
 */
export function ModuliOggiHome({ dati, onAggiorna }: { dati: ModuliDiOggi | null; onAggiorna: (nuovi: ModuliDiOggi) => void }) {
  const t = useT();
  const [aperto, setAperto] = useState(false);

  // Con l'elenco aperto si aggiorna da solo, come al pontile: ogni 15 secondi, solo davanti agli occhi.
  useEffect(() => {
    if (!aperto) return;
    let vivo = true;
    const leggi = () => {
      if (document.visibilityState !== "visible") return;
      void insieme
        .moduliDiOggi()
        .then((d) => vivo && onAggiorna(d))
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
    // onAggiorna cambia a ogni disegno della Home: non deve far ripartire il timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperto]);

  if (!dati || !dati.persone.length) return null;
  const mancano = dati.persone.filter((p) => p.mancanti.length).length;
  const inRegola = dati.persone.length - mancano;
  const conto = mancano
    ? inRegola
      ? t("{n} in regola, {m} da completare", { n: inRegola, m: mancano })
      : t("{m} da completare", { m: mancano })
    : dati.persone.length === 1
      ? t("1 persona, in regola")
      : t("{n} persone, tutte in regola", { n: dati.persone.length });

  return (
    <>
      <button
        type="button"
        onClick={() => setAperto(true)}
        className="mt-3 flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-deep px-3.5 py-3 text-left transition-transform duration-100 active:scale-[0.98]"
      >
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${mancano ? "bg-warning/15 text-warning" : "bg-lagoon/15 text-lagoon"}`}>
          <ClipboardCheck className="size-5" strokeWidth={1.7} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{t("Moduli di oggi")}</span>
          <span className={`mt-0.5 block text-xs ${mancano ? "text-warning" : "text-lagoon"}`}>{conto}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-mist" aria-hidden />
      </button>
      <FoglioBasso aperto={aperto} onChiudi={() => setAperto(false)} titolo={t("Moduli di oggi")}>
        <div className="px-1">
          <p className="text-sm text-mist">{t("{n} di {totale} in regola", { n: inRegola, totale: dati.persone.length })}</p>
          <ElencoModuli persone={dati.persone} promemoria={() => promemoriaModuliOggi()} />
          <p className="mt-3 text-xs text-mist">{t("Qui c'è chi ha mandato almeno un modulo per oggi e chi è già in un'uscita di oggi.")}</p>
        </div>
      </FoglioBasso>
    </>
  );
}
