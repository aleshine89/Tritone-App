import { useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { FoglioBasso } from "@/components/foglio-basso";
import { messaggioErrore, useT } from "@/lib/i18n";
import { useCatalogo } from "@/lib/scubadex-pigro";
import { candidaFoto } from "@/lib/catalogo-foto.functions";
import { valutaFoto } from "@/lib/qualita-foto";

/**
 * «Candida per il catalogo» su una foto dell'immersione (sua scelta del 15/12/2026).
 * Il sub sceglie la specie tra quelle segnate nell'immersione; la foto va al gestore,
 * e se la approva compare nel catalogo con «Foto di Nome C.».
 */
export function CandidaFoto({
  fotoId,
  foto,
  specieIds,
  preferita,
  aperto,
  onChiudi,
}: {
  fotoId: number;
  foto: string;
  specieIds: string[];
  preferita?: string;
  aperto: boolean;
  onChiudi: () => void;
}) {
  const t = useT();
  const cat = useCatalogo();
  const nelCatalogo = specieIds.filter((id) => !id.startsWith("mia:"));
  const [scelta, setScelta] = useState<string>("");
  const [controllo, setControllo] = useState<"attesa" | "ok" | "piccola" | "scura" | "mossa">("attesa");
  const [busy, setBusy] = useState(false);
  const [fatto, setFatto] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    if (!aperto) return;
    setFatto(null);
    setErrore(null);
    setScelta(preferita && nelCatalogo.includes(preferita) ? preferita : nelCatalogo.length === 1 ? nelCatalogo[0] : "");
    setControllo("attesa");
    let vivo = true;
    void valutaFoto(foto)
      .then((e) => vivo && setControllo(e.ok ? "ok" : e.motivo))
      .catch(() => vivo && setControllo("ok"));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperto, foto, preferita]);

  async function invia() {
    if (!scelta) return;
    setBusy(true);
    setErrore(null);
    try {
      const esito = await candidaFoto({ data: { fotoId, specieId: scelta } });
      setFatto(
        !esito.nuova && esito.stato !== "candidata"
          ? esito.stato === "approvata"
            ? t("Questa foto è già nel catalogo.")
            : t("Questa foto per questa specie è già stata valutata.")
          : t("Candidata! Se viene scelta, comparirà nel catalogo con il tuo nome."),
      );
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Foto non candidata."));
    } finally {
      setBusy(false);
    }
  }

  const nome = (id: string) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id)?.nomeComune || id;
  const MOTIVI = {
    piccola: t("La foto è troppo piccola per il catalogo."),
    scura: t("La foto è troppo scura per il catalogo."),
    mossa: t("La foto sembra mossa o sfocata: per il catalogo serve nitida."),
  } as const;

  return (
    <FoglioBasso aperto={aperto} onChiudi={onChiudi} titolo={t("Candida per il catalogo")}>
      <img src={foto} alt="" className="max-h-48 w-full rounded-xl object-cover" />
      {fatto ? (
        <p className="mt-3 text-sm text-lagoon">✓ {fatto}</p>
      ) : controllo === "attesa" ? (
        <p className="mt-3 text-sm text-mist">{t("Controllo la foto…")}</p>
      ) : controllo !== "ok" ? (
        <p className="mt-3 text-sm text-warning">{MOTIVI[controllo]}</p>
      ) : !nelCatalogo.length ? (
        <p className="mt-3 text-sm text-mist">{t("Prima segna in questa immersione la specie che c'è nella foto, anche con «Cos'è questa?».")}</p>
      ) : (
        <>
          <p className="mt-3 text-sm">{t("Che specie c'è nella foto?")}</p>
          <div className="mt-2 grid gap-1.5">
            {nelCatalogo.map((id) => (
              <button key={id} type="button" aria-pressed={scelta === id} className={`flex min-h-11 items-center justify-between rounded-xl border px-3 text-left text-sm ${scelta === id ? "border-lagoon bg-lagoon/15" : "border-line"}`} onClick={() => setScelta(id)}>
                <span>{nome(id)}</span>
                <span className="text-xs italic text-mist">{id}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-mist">
            {t("Candida solo foto scattate da te, in cui non si riconoscono persone. Se il gestore la sceglie, la foto compare nel catalogo di Tritone e in «Visti qui» con il tuo nome e l'iniziale del cognome. Puoi ritirarla quando vuoi dallo Scubadex.")}
          </p>
          <button type="button" disabled={!scelta || busy} className="mt-3 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void invia()}>
            {t("Candida")}
          </button>
        </>
      )}
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
    </FoglioBasso>
  );
}
