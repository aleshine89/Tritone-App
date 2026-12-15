import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useCatalogo } from "@/lib/scubadex-pigro";
import { VISTI_MIN_IMMERSIONI, vistiQui, type VistiQui as Dati } from "@/lib/visti.functions";

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const INIZIALI = ["G", "F", "M", "A", "M", "G", "L", "A", "S", "O", "N", "D"];

/**
 * «Visti qui» nella scheda del punto (approvato il 14/12/2026).
 * Dai logbook dei sub, anonimi: una parola per quanto spesso si vede nel mese scelto
 * (quasi sempre ≥8 su 10, spesso 5-7, a volte 2-4, sotto «Più rare»; sua scelta del 15/12/2026).
 * Sotto, separate, le specie segnalate in zona (GBIF) e i nudibranchi del Conero (Nudi Pixel).
 */
export function VistiQui({ puntoId }: { puntoId: number }) {
  const t = useT();
  const cat = useCatalogo();
  const oggi = new Date().getMonth();
  const [mese, setMese] = useState(oggi);
  const [dati, setDati] = useState<Dati | null | "errore">(null);
  const [aperta, setAperta] = useState<string | null>(null);
  const [tutte, setTutte] = useState(false);

  useEffect(() => {
    let vivo = true;
    setDati(null);
    setAperta(null);
    void vistiQui({ data: { id: puntoId } })
      .then((d) => vivo && setDati(d))
      .catch(() => vivo && setDati("errore"));
    return () => {
      vivo = false;
    };
  }, [puntoId]);

  const nome = (id: string) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id)?.nomeComune || id;
  const mie = useMemo(() => new Set(dati && dati !== "errore" ? dati.mie : []), [dati]);

  if (dati === "errore") return null;
  if (!dati || !cat) {
    return (
      <div className="mt-4">
        <p className="px-1 text-xs text-mist">{t("Visti qui")}</p>
        <p className="mt-1 px-1 text-sm text-mist">{t("Carico le specie…")}</p>
      </div>
    );
  }

  const n = dati.immersioni[mese] ?? 0;
  const delMese = dati.specie.filter((s) => (s.mesi[mese] ?? 0) > 0).sort((a, b) => b.mesi[mese] - a.mesi[mese]);
  const suDieci = (k: number) => Math.max(1, Math.round((k / Math.max(n, 1)) * 10));
  const pochi = n < VISTI_MIN_IMMERSIONI;
  const parola = (k: number) => {
    const v = suDieci(k);
    return v >= 8 ? t("quasi sempre") : v >= 5 ? t("spesso") : t("a volte");
  };
  const comuni = pochi ? delMese : delMese.filter((s) => suDieci(s.mesi[mese]) >= 2);
  const rare = pochi ? [] : delMese.filter((s) => suDieci(s.mesi[mese]) < 2);
  const altriMesi = dati.specie.filter((s) => !(s.mesi[mese] > 0));
  const mostrate = tutte ? comuni : comuni.slice(0, 5);
  const niente = !dati.specie.length && !dati.inZona.length && !dati.costa.length;

  const spunta = (id: string) => (mie.has(id) ? <span className="ml-1 text-lagoon" title={t("già nel tuo Scubadex")} aria-label={t("già nel tuo Scubadex")}>✓</span> : null);

  const dettaglio = (id: string) => {
    const s = dati.specie.find((x) => x.id === id);
    return (
      <div className="mt-1.5 rounded-xl border border-line bg-abyss/40 p-2.5">
        <p className="text-xs italic text-mist">{id}</p>
        {s ? (
          <div className="mt-2 grid grid-cols-12 gap-0.5 text-center text-[10px]">
            {INIZIALI.map((l, i) => (
              <span key={i} className={`rounded py-1 ${s.mesi[i] > 0 ? "bg-lagoon/30 text-foam" : "text-mist"} ${i === mese ? "ring-1 ring-brass" : ""}`}>{l}</span>
            ))}
          </div>
        ) : null}
        <p className="mt-2 text-xs">{mie.has(id) ? t("✓ già nel tuo Scubadex") : t("Non ancora nel tuo Scubadex")}</p>
        <Link to="/personale" search={{ voce: "specie" }} className="mt-1 inline-block text-xs text-lagoon underline underline-offset-4">{t("Scheda nello Scubadex")}</Link>
      </div>
    );
  };

  return (
    <div className="mt-4">
      <p className="px-1 text-xs text-mist">{t("Visti qui")}</p>
      {niente ? (
        <p className="mt-1 rounded-2xl border border-line px-3 py-2.5 text-sm text-mist">
          {t("Ancora nessuna specie. Segna le specie nel logbook e scegli questo punto: compariranno qui, senza il tuo nome.")}
        </p>
      ) : (
        <>
          {dati.specie.length ? (
            <div className="mt-1 rounded-2xl border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <button type="button" aria-label={t("Mese prima")} className="grid size-9 place-items-center rounded-full border border-line" onClick={() => setMese((m) => (m + 11) % 12)}>‹</button>
                <p className="text-center text-sm">
                  {t("A {mese} qui si vedono", { mese: t(MESI[mese]) })}
                  <span className="block text-[11px] text-mist">{mese === oggi ? t("questo mese") : mese === (oggi + 1) % 12 ? t("il mese prossimo") : ""}</span>
                </p>
                <button type="button" aria-label={t("Mese dopo")} className="grid size-9 place-items-center rounded-full border border-line" onClick={() => setMese((m) => (m + 1) % 12)}>›</button>
              </div>
              {mese !== oggi ? (
                <button type="button" className="mx-auto mt-1 block text-xs text-lagoon underline underline-offset-4" onClick={() => setMese(oggi)}>
                  {t("Torna a {mese}", { mese: t(MESI[oggi]) })}
                </button>
              ) : null}
              {comuni.length ? (
                <ul className="mt-2 grid gap-1">
                  {mostrate.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-line px-3 text-left text-sm" onClick={() => setAperta(aperta === s.id ? null : s.id)}>
                        <span>{nome(s.id)}{spunta(s.id)}</span>
                        <span className="shrink-0 text-xs text-mist">
                          {pochi ? t("visto qui, ancora pochi dati") : parola(s.mesi[mese])}
                        </span>
                      </button>
                      {aperta === s.id ? dettaglio(s.id) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-mist">{t("In questo mese nessuno ha ancora segnato specie qui.")}</p>
              )}
              {comuni.length > 5 && !tutte ? (
                <button type="button" className="mt-2 text-xs text-lagoon underline underline-offset-4" onClick={() => setTutte(true)}>{t("Vedi tutte ({n})", { n: comuni.length })}</button>
              ) : null}
              {rare.length ? <p className="mt-2 text-xs text-mist">{t("Più rare: {lista}", { lista: rare.map((s) => nome(s.id)).join(", ") })}</p> : null}
              {altriMesi.length ? <p className="mt-1 text-xs text-mist">{t("In altri mesi: {lista}", { lista: altriMesi.map((s) => nome(s.id)).join(", ") })}</p> : null}
              {n ? <p className="mt-2 text-xs text-mist">{n === 1 ? t("Basato su 1 immersione a {mese}", { mese: t(MESI[mese]) }) : t("Basato su {n} immersioni a {mese}", { n, mese: t(MESI[mese]) })}</p> : null}
              <p className="mt-1 text-[11px] text-mist">{t("Dai logbook dei sub, senza nomi. Contano le immersioni degli ultimi 3 anni in cui sono state segnate le specie.")}</p>
            </div>
          ) : null}
          {dati.inZona.length || dati.costa.length ? (
            // Un solo riquadro (sua scelta del 15/12/2026): GBIF e nudibranchi del Conero insieme, fonte scritta piccola.
            <Gruppo
              titolo={t("Segnalate in zona")}
              fonte={dati.costa.length ? t("Fonti: GBIF.org (CC0 e CC BY); nudibranchi della costa del Conero da Nudi Pixel (CC BY).") : t("Fonte: GBIF.org, dati CC0 e CC BY")}
              ids={[...dati.inZona, ...dati.costa.filter((id) => !dati.inZona.includes(id))]}
              nome={nome}
              spunta={spunta}
              aperta={aperta}
              onApri={setAperta}
              dettaglio={dettaglio}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function Gruppo({
  titolo,
  fonte,
  ids,
  nome,
  spunta,
  aperta,
  onApri,
  dettaglio,
}: {
  titolo: string;
  fonte: string;
  ids: string[];
  nome: (id: string) => string;
  spunta: (id: string) => React.ReactNode;
  aperta: string | null;
  onApri: (id: string | null) => void;
  dettaglio: (id: string) => React.ReactNode;
}) {
  const t = useT();
  const [tutte, setTutte] = useState(false);
  const lista = tutte ? ids : ids.slice(0, 8);
  return (
    <div className="mt-2 rounded-2xl border border-dashed border-line p-3">
      <p className="text-xs text-mist">{titolo}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {lista.map((id) => (
          <button key={id} type="button" className={`min-h-9 rounded-full border px-3 text-xs ${aperta === id ? "border-lagoon" : "border-line"}`} onClick={() => onApri(aperta === id ? null : id)}>
            {nome(id)}{spunta(id)}
          </button>
        ))}
        {ids.length > 8 && !tutte ? (
          <button type="button" className="min-h-9 px-2 text-xs text-lagoon underline underline-offset-4" onClick={() => setTutte(true)}>{t("e altre {n}", { n: ids.length - 8 })}</button>
        ) : null}
      </div>
      {aperta && ids.includes(aperta) ? dettaglio(aperta) : null}
      <p className="mt-2 text-[11px] text-mist">{fonte}</p>
    </div>
  );
}
