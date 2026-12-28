import { Sagome } from "@/components/bello";
import { useEffect, useState } from "react";
import { listCestino, ripristinaCestino, type VoceCestino } from "@/lib/cestino.functions";
import { messaggioErrore, useT } from "@/lib/i18n";

// Cestino di 30 giorni (25/12/2026): avviso «… è nel cestino · Annulla» dopo ogni eliminazione, e l'elenco nel Profilo.

type Avviso = { id: number; testo: string; dopo?: () => void };

let mostra: ((avviso: Avviso | null) => void) | null = null;

/** Dopo un'eliminazione: avviso in basso con «Annulla» per qualche secondo. `dopo` ricarica l'elenco se si annulla. */
export function annunciaCestino(id: number, testo: string, dopo?: () => void) {
  if (!id) return;
  mostra?.({ id, testo, dopo });
}

/** L'avviso, montato una volta nella cornice dell'app. */
export function AvvisoCestino() {
  const t = useT();
  const [avviso, setAvviso] = useState<Avviso | null>(null);
  const [esito, setEsito] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    mostra = (nuovo) => {
      setEsito(null);
      setAvviso(nuovo);
    };
    return () => {
      mostra = null;
    };
  }, []);
  useEffect(() => {
    if (!avviso && !esito) return;
    const timer = window.setTimeout(() => {
      setAvviso(null);
      setEsito(null);
    }, esito ? 3000 : 8000);
    return () => window.clearTimeout(timer);
  }, [avviso, esito]);
  if (!avviso && !esito) return null;
  return (
    <div role="status" className="no-print fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-3 text-sm shadow-lg md:bottom-6">
      <span className="flex-1">{esito ?? t("{cosa} è nel cestino: lo recuperi per 30 giorni dal Profilo.", { cosa: avviso?.testo ?? "" })}</span>
      {avviso && !esito ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const corrente = avviso;
            setBusy(true);
            void ripristinaCestino({ data: { id: corrente.id } })
              .then(() => {
                setAvviso(null);
                setEsito(t("Rimesso al suo posto."));
                corrente.dopo?.();
              })
              .catch((reason) => {
                setAvviso(null);
                setEsito(messaggioErrore(reason, "Non riesco a rimetterlo: lo trovi nel cestino del Profilo."));
              })
              .finally(() => setBusy(false));
          }}
          className="min-h-11 shrink-0 rounded-full border border-lagoon px-4 font-medium text-lagoon disabled:opacity-60"
        >
          {t("Annulla")}
        </button>
      ) : null}
    </div>
  );
}

const NOMI: Record<string, string> = {
  immersione: "Immersione",
  brevetto: "Brevetto",
  documento: "Documento",
  pezzo: "Attrezzatura",
  file: "File",
  scheda: "Scheda",
  diving: "Diving",
};

const data = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

/** L'elenco del cestino nel Profilo: si carica quando si apre. */
export function PannelloCestino({ aperto }: { aperto: boolean }) {
  const t = useT();
  const [voci, setVoci] = useState<VoceCestino[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const carica = () =>
    void listCestino()
      .then(setVoci)
      .catch((reason) => {
        setVoci([]);
        setNote(messaggioErrore(reason, "Non riesco a leggere il cestino. Riprova."));
      });
  useEffect(() => {
    if (aperto && voci === null) carica();
  }, [aperto]);
  if (voci === null) return <Sagome righe={2} className="mt-3" />;
  return (
    <div className="mt-3">
      <p className="text-sm text-mist">{t("Quello che elimini resta qui 30 giorni, poi si cancella per sempre.")}</p>
      {voci.length === 0 ? <p className="mt-3 text-sm">{t("Il cestino è vuoto.")}</p> : null}
      <ul className="mt-3 grid gap-2">
        {voci.map((voce) => (
          <li key={voce.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm">
            <span className="flex-1">
              <span className="block font-medium">{t(NOMI[voce.tipo] ?? voce.tipo)}{voce.titolo ? ` · ${voce.titolo}` : ""}</span>
              <span className="block text-xs text-mist">
                {t("Eliminato il {giorno}, si cancella il {fine}", { giorno: data(voce.eliminatoIl), fine: data(voce.scadeIl) })}
                {voce.eliminatoDa ? ` · ${t("da {chi}", { chi: voce.eliminatoDa })}` : ""}
              </span>
            </span>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setBusy(voce.id);
                setNote(null);
                void ripristinaCestino({ data: { id: voce.id } })
                  .then(() => {
                    setVoci((correnti) => (correnti ?? []).filter((v) => v.id !== voce.id));
                    setNote(t("Rimesso al suo posto."));
                  })
                  .catch((reason) => setNote(messaggioErrore(reason, "Non riesco a rimetterlo. Riprova.")))
                  .finally(() => setBusy(null));
              }}
              className="min-h-11 shrink-0 rounded-full border border-line px-4 disabled:opacity-60"
            >
              {busy === voce.id ? t("Rimetto…") : t("Ripristina")}
            </button>
          </li>
        ))}
      </ul>
      {note ? <p className="mt-3 text-sm text-warning">{note}</p> : null}
    </div>
  );
}
