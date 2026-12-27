import { useCallback, useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { messaggioErrore, useT } from "@/lib/i18n";
import { useCatalogo } from "@/lib/scubadex-pigro";
import { contoFotoCatalogo, mieFotoCatalogo, ritiraFotoCatalogo, type MiaFotoCatalogo } from "@/lib/catalogo-foto.functions";
import { formatDay } from "@/lib/format";

/** Nello Scubadex: il riconoscimento per le foto entrate nel catalogo, e le proprie candidate da ritirare. */
export function MieFotoCatalogo() {
  const t = useT();
  const cat = useCatalogo();
  const [conto, setConto] = useState<{ entrate: number; attesa: number } | null>(null);
  const [lista, setLista] = useState<MiaFotoCatalogo[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const carica = useCallback(() => {
    void contoFotoCatalogo().then(setConto).catch(() => setConto(null));
  }, []);
  useEffect(carica, [carica]);

  if (!conto || (!conto.entrate && !conto.attesa)) return null;
  const STATI: Record<string, string> = {
    candidata: t("in attesa"),
    approvata: t("nel catalogo"),
    sostituita: t("è stata nel catalogo"),
    scartata: t("non scelta"),
  };
  const nome = (id: string) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id)?.nomeComune || id;

  return (
    <details
      className="mt-4 rounded-2xl border border-brass/40 bg-brass/5 p-3"
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open && !lista) void mieFotoCatalogo().then(setLista).catch((r: unknown) => setErrore(messaggioErrore(r, "Elenco non aperto.")));
      }}
    >
      <summary className="cursor-pointer text-sm">
        📷 {t("Le tue foto nel catalogo: {n}", { n: conto.entrate })}
        {conto.attesa ? <span className="text-mist"> · {t("in attesa: {n}", { n: conto.attesa })}</span> : null}
      </summary>
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
      {lista ? (
        <ul className="mt-2 grid gap-1.5">
          {lista.map((f) => (
            <li key={f.id} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate">{nome(f.specieId)}</span>
                <span className="block text-xs text-mist">{formatDay(f.data)} · {STATI[f.stato] ?? f.stato}</span>
              </span>
              {f.stato === "candidata" || f.stato === "approvata" ? (
                <button
                  type="button"
                  className="min-h-11 shrink-0 rounded-full border border-line px-3 text-xs"
                  onClick={() => {
                    void ritiraFotoCatalogo({ data: { id: f.id } })
                      .then(() => {
                        setLista((l) => l?.filter((x) => x.id !== f.id) ?? null);
                        carica();
                      })
                      .catch((r: unknown) => setErrore(messaggioErrore(r, "Non ritirata.")));
                  }}
                >
                  {t("Ritira")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </details>
  );
}
