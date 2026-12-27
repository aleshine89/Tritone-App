import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { FoglioBasso } from "@/components/foglio-basso";
import { condividiImmagine, disegnaImmersione, salvaImmagine, type DatiCartolina, type Formato } from "@/lib/cartoline";
import { caricaCatalogo } from "@/lib/scubadex-pigro";
import { useT } from "@/lib/i18n";

/** Tasto «Cartolina» nella scheda dell'immersione: crea un'immagine curata da mandare su WhatsApp o Instagram. Gratis per tutti. */
export function CartolinaImmersione({
  dati,
  specieIds,
  fotoPiena,
}: {
  dati: Omit<DatiCartolina, "specie">;
  specieIds: string[];
  /** Se in `dati.foto` c'è solo la miniatura: da qui arriva la foto intera, chiesta quando si apre la cartolina. */
  fotoPiena?: () => Promise<string>;
}) {
  const t = useT();
  const [aperta, setAperta] = useState(false);
  const [formato, setFormato] = useState<Formato>("storia");
  const [immagine, setImmagine] = useState<{ blob: Blob; url: string } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);

  useEffect(() => {
    if (!aperta) return;
    let live = true;
    let url = "";
    setImmagine(null);
    setErrore(null);
    void (async () => {
      let specie: string[] = [];
      if (specieIds.length) {
        try {
          const catalogo = await caricaCatalogo();
          specie = specieIds.map((id) => catalogo.CATALOGO_SCUBADEX.find((item) => item.id === id)?.nomeComune ?? "").filter(Boolean);
        } catch {
          specie = [];
        }
      }
      let foto = dati.foto;
      if (fotoPiena) {
        try {
          foto = (await fotoPiena()) || dati.foto;
        } catch {
          // senza rete resta la foto che c'è
        }
      }
      try {
        const blob = await disegnaImmersione({ ...dati, foto, specie }, formato);
        if (!live) return;
        url = URL.createObjectURL(blob);
        setImmagine({ blob, url });
      } catch {
        if (live) setErrore(t("Non riesco a creare la cartolina su questo telefono."));
      }
    })();
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
    // dati cambia a ogni render: la cartolina si rifà solo quando si apre o si cambia formato
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperta, formato]);

  const nomeFile = `tritone-${dati.data || "immersione"}-${formato}.png`;
  const formatoBtn = (valore: Formato, etichetta: string) => (
    <button
      type="button"
      aria-pressed={formato === valore}
      onClick={() => setFormato(valore)}
      className={`min-h-11 rounded-full border px-4 text-sm ${formato === valore ? "border-lagoon/60 bg-lagoon/15 text-lagoon" : "border-line text-mist"}`}
    >
      {etichetta}
    </button>
  );

  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm"
        onClick={() => {
          setNota(null);
          setAperta(true);
        }}
      >
        <Share2 className="size-4" />
        {t("Cartolina")}
      </button>
      <FoglioBasso aperto={aperta} onChiudi={() => setAperta(false)} titolo={t("La cartolina dell'immersione")}>
        <div className="flex justify-center gap-2">
          {formatoBtn("storia", t("Storia"))}
          {formatoBtn("post", t("Post"))}
        </div>
        <div className="mt-3 flex justify-center">
          {immagine ? (
            <img src={immagine.url} alt={t("La cartolina dell'immersione")} className={`rounded-2xl shadow-xl ${formato === "storia" ? "max-h-[52dvh] w-auto" : "max-h-[42dvh] w-auto"}`} />
          ) : errore ? (
            <p className="py-10 text-sm text-danger">{errore}</p>
          ) : (
            <div className={`sagoma rounded-2xl ${formato === "storia" ? "h-[52dvh] w-[29dvh]" : "h-[42dvh] w-[42dvh]"} max-w-full`} />
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!immagine}
            className="min-h-12 rounded-full bg-lagoon px-4 text-sm font-semibold text-ink disabled:opacity-60"
            onClick={() => {
              if (!immagine) return;
              void condividiImmagine(immagine.blob, nomeFile, t("La mia immersione, dal logbook di Tritone")).then((esito) => {
                if (esito === "salvata") setNota(t("Il telefono non apre la condivisione: ho salvato l'immagine, la trovi nei download."));
              });
            }}
          >
            {t("Condividi")}
          </button>
          <button
            type="button"
            disabled={!immagine}
            className="min-h-12 rounded-full border border-line px-4 text-sm disabled:opacity-60"
            onClick={() => {
              if (!immagine) return;
              salvaImmagine(immagine.blob, nomeFile);
              setNota(t("Immagine salvata."));
            }}
          >
            {t("Salva foto")}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-mist">{nota ?? t("«Condividi» apre WhatsApp, Instagram e le altre app del telefono.")}</p>
      </FoglioBasso>
    </>
  );
}
