import { useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { MapPin } from "lucide-react";
import { FoglioBasso } from "@/components/foglio-basso";
import { messaggioErrore, useT } from "@/lib/i18n";
import { cercaPuntiLogbook, puntiVicini, type PuntoVicino } from "@/lib/visti.functions";

/**
 * Passo 4 della mappa: nell'immersione si sceglie il punto d'immersione della mappa.
 * Il campo «Punto» scritto a mano resta com'è: questo serve a «Visti qui» e alla mappa.
 */
export function ScegliPuntoLogbook({
  puntoId,
  puntoNome,
  lat,
  lng,
  onScegli,
}: {
  puntoId: number | null;
  puntoNome: string;
  lat: string;
  lng: string;
  onScegli: (punto: { id: number; nome: string } | null) => void;
}) {
  const t = useT();
  const [aperto, setAperto] = useState(false);
  return (
    <div className="sm:col-span-2">
      <p className="mb-1 text-sm text-mist">{t("Punto d'immersione")}</p>
      {puntoId ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-lagoon bg-lagoon/15 px-4 text-sm">
            <MapPin className="size-4 text-lagoon" aria-hidden />
            {puntoNome || t("Punto della mappa")}
          </span>
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setAperto(true)}>{t("Cambia")}</button>
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => onScegli(null)}>{t("Togli")}</button>
        </div>
      ) : (
        <>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm" onClick={() => setAperto(true)}>
            <MapPin className="size-4" aria-hidden />
            {t("Scegli dalla mappa dei punti")}
          </button>
          <p className="mt-1 text-xs text-mist">{t("Così la tua immersione aiuta «Visti qui»: le specie che segni contano per quel punto, senza il tuo nome.")}</p>
        </>
      )}
      <FoglioPunti
        aperto={aperto}
        lat={lat}
        lng={lng}
        onChiudi={() => setAperto(false)}
        onScegli={(punto) => {
          onScegli(punto);
          setAperto(false);
        }}
      />
    </div>
  );
}

function FoglioPunti({
  aperto,
  lat,
  lng,
  onChiudi,
  onScegli,
}: {
  aperto: boolean;
  lat: string;
  lng: string;
  onChiudi: () => void;
  onScegli: (punto: { id: number; nome: string }) => void;
}) {
  const t = useT();
  const [testo, setTesto] = useState("");
  const [trovati, setTrovati] = useState<PuntoVicino[]>([]);
  const [vicini, setVicini] = useState<PuntoVicino[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    if (!aperto) return;
    setTesto("");
    setTrovati([]);
    setErrore(null);
    if (!lat || !lng) {
      setVicini(null);
      return;
    }
    let vivo = true;
    void puntiVicini({ data: { lat, lng } })
      .then((righe) => vivo && setVicini(righe))
      .catch(() => vivo && setVicini([]));
    return () => {
      vivo = false;
    };
  }, [aperto, lat, lng]);

  useEffect(() => {
    const q = testo.trim();
    if (q.length < 2) {
      setTrovati([]);
      return;
    }
    let vivo = true;
    const attesa = window.setTimeout(() => {
      void cercaPuntiLogbook({ data: { q } })
        .then((righe) => {
          if (!vivo) return;
          setTrovati(righe);
          setErrore(null);
        })
        .catch((reason: unknown) => vivo && setErrore(messaggioErrore(reason, "Ricerca non riuscita.")));
    }, 250);
    return () => {
      vivo = false;
      window.clearTimeout(attesa);
    };
  }, [testo]);

  const riga = (p: PuntoVicino) => (
    <li key={p.id}>
      <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line px-3 text-left text-sm" onClick={() => onScegli({ id: p.id, nome: p.nome })}>
        <span>
          <span className="block">{p.nome}</span>
          {p.zona ? <span className="block text-xs text-mist">{p.zona}</span> : null}
        </span>
        {p.metri >= 0 ? <span className="shrink-0 text-xs text-mist">{distanza(p.metri)}</span> : null}
      </button>
    </li>
  );

  return (
    <FoglioBasso aperto={aperto} onChiudi={onChiudi} titolo={t("Punto d'immersione")}>
      <input
        value={testo}
        onChange={(event) => setTesto(event.target.value)}
        placeholder={t("Cerca per nome o zona")}
        className="min-h-11 w-full rounded-full border border-line bg-abyss/40 px-4 text-sm outline-none focus-visible:border-lagoon"
      />
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
      {trovati.length ? <ul className="mt-2 grid gap-1.5">{trovati.map(riga)}</ul> : testo.trim().length >= 2 && !errore ? <p className="mt-2 px-1 text-sm text-mist">{t("Nessun punto con questo nome.")}</p> : null}
      {testo.trim().length < 2 ? (
        vicini && vicini.length ? (
          <>
            <p className="mt-4 px-1 text-xs text-mist">{t("Vicino al punto GPS dell'immersione")}</p>
            <ul className="mt-1 grid gap-1.5">{vicini.map(riga)}</ul>
          </>
        ) : vicini ? (
          <p className="mt-4 px-1 text-sm text-mist">{t("Nessun punto della mappa vicino al punto GPS. Cercalo per nome.")}</p>
        ) : (
          <p className="mt-4 px-1 text-sm text-mist">{t("Scrivi il nome del punto o della zona.")}</p>
        )
      ) : null}
    </FoglioBasso>
  );
}

function distanza(metri: number): string {
  return metri < 1000 ? `${Math.max(10, Math.round(metri / 10) * 10)} m` : `${(metri / 1000).toFixed(1).replace(".", ",")} km`;
}

/** «Eri alla …?» al salvataggio, quando l'immersione ha il GPS ma non il punto. */
export function EriQui({
  vicini,
  onRisposta,
}: {
  vicini: PuntoVicino[] | null;
  onRisposta: (punto: PuntoVicino | null) => void;
}) {
  const t = useT();
  const primo = vicini?.[0];
  const altri = vicini?.slice(1) ?? [];
  return (
    <FoglioBasso aperto={Boolean(primo)} onChiudi={() => onRisposta(null)}>
      {primo ? (
        <div className="pb-2 text-center">
          <div className="mx-auto mt-1 grid size-12 place-items-center rounded-full border border-lagoon/50 text-lagoon">
            <MapPin className="size-6" aria-hidden />
          </div>
          <p className="mt-3 text-sm text-mist">{t("Eri qui?")}</p>
          <p className="mt-0.5 text-xl font-medium">{primo.nome}</p>
          <p className="mt-1 text-sm text-mist">
            {primo.metri >= 0 ? t("È a {distanza} dal punto GPS dell'immersione.", { distanza: distanza(primo.metri) }) : t("Il nome che hai scritto somiglia a questo punto della mappa.")}
          </p>
          <button type="button" className="mt-4 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => onRisposta(primo)}>
            {t("Sì, ero lì")}
          </button>
          {altri.length ? (
            <div className="mt-3 text-left">
              <p className="px-1 text-xs text-mist">{t("Oppure eri a:")}</p>
              <div className="mt-1 grid gap-1.5">
                {altri.map((p) => (
                  <button key={p.id} type="button" className="flex min-h-11 w-full items-center justify-between rounded-xl border border-line px-3 text-sm" onClick={() => onRisposta(p)}>
                    <span>{p.nome}</span>
                    {p.metri >= 0 ? <span className="text-xs text-mist">{distanza(p.metri)}</span> : p.zona ? <span className="text-xs text-mist">{p.zona}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <button type="button" className="mt-3 min-h-11 w-full rounded-full border border-line px-4 text-sm" onClick={() => onRisposta(null)}>
            {t("No, salva senza punto")}
          </button>
        </div>
      ) : null}
    </FoglioBasso>
  );
}
