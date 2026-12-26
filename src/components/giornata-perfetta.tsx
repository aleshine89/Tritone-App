import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { useFondale } from "@/components/app-frame";
import { SegnoPro } from "@/components/segno-pro";
import { leggiGiornata, salvaGiornata, type Giornata } from "@/lib/giornata.functions";
import { messaggioErrore, useT } from "@/lib/i18n";

// «Giornata perfetta» (sua scelta del 13-14/12/2026), solo Pro: dal 16/12 è una riga di «Cosa ti arriva»
// in Profilo › Notifiche e aspetto, insieme agli altri avvisi (sua richiesta).

const VOTI: { v: 6 | 7 | 8; nome: string; spiega: string }[] = [
  { v: 6, nome: "6 su 10", spiega: "anche giornate discrete" },
  { v: 7, nome: "7 su 10", spiega: "buone" },
  { v: 8, nome: "8 su 10", spiega: "solo le migliori" },
];

export function GiornataPerfetta() {
  const t = useT();
  const frame = useFondale();
  const pro = frame.abbonamento.proAperto;
  const [g, setG] = useState<Giornata | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [esempio, setEsempio] = useState(false);

  useEffect(() => {
    void leggiGiornata().then(setG).catch(() => undefined);
  }, []);

  async function salva(nuova: Giornata) {
    const prima = g;
    setG(nuova);
    setNota(null);
    try {
      await salvaGiornata({ data: { acceso: nuova.acceso, voto: nuova.voto } });
    } catch (reason) {
      setG(prima);
      setNota(messaggioErrore(reason, "Scelta non salvata."));
    }
  }

  const primo = g?.preferiti[0] ?? t("Secca del Trave");
  const votoEsempio = Math.min(10, (g?.voto ?? 7) + 1);

  return (
    <li id="giornata-perfetta" className="scroll-mt-24">
      <label className={`flex min-h-12 items-center gap-3 ${pro ? "cursor-pointer" : ""}`}>
        <span aria-hidden className="text-lg">🌊</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-sm">{t("Giornata perfetta")}<SegnoPro /></span>
          <span className="block text-xs text-mist">{t("Giovedì sera, se il weekend è buono nei tuoi preferiti")}</span>
        </span>
        <input type="checkbox" className="size-5 accent-lagoon disabled:opacity-40" disabled={!pro || !g} checked={pro && !!g?.acceso} onChange={() => { if (g) void salva({ ...g, acceso: !g.acceso }); }} />
      </label>
      {!pro ? (
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="mb-3 ml-9 inline-flex min-h-9 items-center rounded-full border border-brass/60 px-3 text-xs text-brass">
          {t("Disponibile con Pro")}
        </Link>
      ) : g ? (
        <>
          {g.acceso ? (
            <div className="pb-4 pl-9">
              <p className="text-xs text-mist">{t("Una notifica a settimana, al massimo.")}</p>
              <p className="mt-2 text-sm">{t("Avvisami se il voto del mare è almeno")}</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {VOTI.map((voce) => (
                  <button
                    key={voce.v}
                    type="button"
                    aria-pressed={g.voto === voce.v}
                    onClick={() => void salva({ ...g, voto: voce.v })}
                    className={`min-h-14 rounded-2xl border px-2 py-2 text-sm ${g.voto === voce.v ? "border-lagoon bg-lagoon/10 text-lagoon" : "border-line"}`}
                  >
                    {t(voce.nome)}
                    <span className="block text-[11px] text-mist">{t(voce.spiega)}</span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-sm">{t("Nei tuoi preferiti")}</p>
              {g.preferiti.length ? (
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {g.preferiti.map((nome) => (
                    <li key={nome} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm">
                      <Star className="size-3.5 fill-brass text-brass" aria-hidden />
                      {nome}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-mist">
                  {t("Nessun preferito: aggiungili con la stella dalla mappa.")}{" "}
                  <Link to="/punti" className="text-lagoon underline underline-offset-2">{t("Apri la mappa")}</Link>
                </p>
              )}
              <button type="button" className="mt-4 min-h-11 w-full rounded-full border border-line text-sm" onClick={() => { setEsempio(true); setTimeout(() => setEsempio(false), 6000); }}>
                {t("Fammi vedere un esempio")}
              </button>
              {esempio ? (
                <div className="entra mt-2 flex gap-3 rounded-2xl border border-lagoon/40 bg-deep p-3 shadow-[0_16px_30px_-20px_rgba(0,0,0,0.9)]">
                  <img src="/brand/icona-192.png" alt="" className="size-9 rounded-xl" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{t("Sabato · {nome}: mare {voto} su 10", { nome: primo, voto: votoEsempio })}</p>
                    <p className="text-xs text-mist">{t("Onda 0,3 m, acqua 15°, visibilità ~12 m. È una previsione: decidi tu sul posto. Tocca per vedere. (esempio)")}</p>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
      {nota ? <p className="mb-2 ml-9 text-sm text-brass">{nota}</p> : null}
    </li>
  );
}
