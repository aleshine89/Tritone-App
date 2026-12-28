import { useState } from "react";
import { useFondale } from "@/components/app-frame";
import { apriConChiaviDelTelefono, decifraConCentro } from "@/lib/cifrario";
import { copiaDatiCentro, fileDatiCentro } from "@/lib/copia-centro.functions";
import { preparaCopia, scaricaZip } from "@/lib/copia-dati";
import { messaggioErrore, useT } from "@/lib/i18n";

/** «Scarica i dati del centro» (25/12/2026): solo il titolare. Le parti chiuse le apre la chiave del centro su questo telefono. */
export function ScaricaDatiCentro() {
  const t = useT();
  const frame = useFondale();
  const [busy, setBusy] = useState(false);
  const [avanti, setAvanti] = useState<{ fatti: number; totale: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function scarica() {
    setBusy(true);
    setNote(null);
    try {
      const copia = await copiaDatiCentro();
      const { zip, mancanti } = await preparaCopia(
        copia,
        async (f) => (await fileDatiCentro({ data: { tabella: f.tabella, id: f.id, campo: f.campo } })).dato,
        async (busta) => {
          try {
            return await decifraConCentro(busta);
          } catch {
            return apriConChiaviDelTelefono(busta);
          }
        },
        (fatti, totale) => setAvanti({ fatti, totale }),
      );
      const nome = (frame.club.nome || "centro").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
      scaricaZip(zip, `tritone-${nome}-${frame.oggi}.zip`);
      if (mancanti.length) setNote(t("Copia scaricata. {n} file chiusi non sono inclusi: su questo telefono manca la chiave del diving. L'elenco è nella pagina Leggimi.", { n: mancanti.length }));
    } catch (reason) {
      setNote(messaggioErrore(reason, "Download non riuscito."));
    } finally {
      setBusy(false);
      setAvanti(null);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-line p-4">
      <p className="text-sm font-medium">{t("Scarica i dati del diving")}</p>
      <p className="mt-1 text-sm text-mist">{t("Una cartella con persone, moduli ricevuti, registro uscite, attrezzatura, soci e viaggi, con i file. Le parti riservate si aprono con la chiave del diving che c'è su questo telefono.")}</p>
      <button type="button" disabled={busy} onClick={() => void scarica()} className="mt-3 min-h-11 w-full rounded-full border border-line px-4 text-sm disabled:opacity-60">
        {busy ? (avanti && avanti.totale ? t("Preparo la copia… {fatti} di {totale} file", { fatti: avanti.fatti, totale: avanti.totale }) : t("Preparo la copia…")) : t("Scarica i dati del diving")}
      </button>
      {note ? <p className="mt-2 text-sm text-warning">{note}</p> : null}
    </div>
  );
}
