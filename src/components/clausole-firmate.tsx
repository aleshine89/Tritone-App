import { useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { apriClausole, caricaClausole, statoClausole, type StatoClausole } from "@/lib/clausole.functions";
import { scriviPdfModulo } from "@/lib/foglio-pdf";
import { CLAUSOLE_ELENCO, CLAUSOLE_TESTO, VERSIONE_TERMINI } from "@/lib/legali";
import { messaggioErrore, useT } from "@/lib/i18n";
import { RIGA_VENDITORE } from "@/lib/venditore";

function scaricaBytes(bytes: Uint8Array, nome: string) {
  const binario = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(binario).set(bytes);
  const url = URL.createObjectURL(new Blob([binario], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.click();
  URL.revokeObjectURL(url);
}

export function apriDataUrl(dati: string, nome: string) {
  const link = document.createElement("a");
  link.href = dati;
  link.download = nome;
  link.click();
}

/** Il PDF da firmare, già compilato con i dati del diving (Termini 18.3, art. 1341 c.c.). */
export function pdfClausole(stato: Pick<StatoClausole, "nomeClub" | "sede" | "codiceFiscale" | "titolare">): Uint8Array {
  return scriviPdfModulo({
    kicker: `Termini e condizioni d'uso Tritone v${VERSIONE_TERMINI}`,
    titolo: "Approvazione specifica delle clausole",
    piede: RIGA_VENDITORE,
    pezzi: [
      { k: "nota", t: `Contraente: ${stato.nomeClub}${stato.sede ? `, ${stato.sede}` : ""}${stato.codiceFiscale ? ` · C.F./P.IVA ${stato.codiceFiscale}` : ""}` },
      { k: "nota", t: `Titolare o legale rappresentante: ${stato.titolare || "______________________________"}` },
      { k: "sezione", t: "Clausole approvate" },
      { k: "nota", t: CLAUSOLE_TESTO },
      ...CLAUSOLE_ELENCO.map((voce) => ({ k: "nota" as const, t: `• ${voce}` })),
      { k: "nota", t: "Questa approvazione è distinta dall'accettazione generale dei Termini fatta nell'app. Va firmata con firma digitale, oppure stampata, firmata a penna e scansionata, e poi caricata in Tritone." },
      { k: "campo", t: "Luogo" },
      { k: "firma", t: "Firma del titolare o legale rappresentante" },
    ],
  });
}

export function ClausoleFirmate() {
  const t = useT();
  const [stato, setStato] = useState<StatoClausole | null>(null);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [fatto, setFatto] = useState(false);

  useEffect(() => {
    void statoClausole()
      .then(setStato)
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco a leggere le clausole.")));
  }, []);

  function carica(file: File | undefined) {
    if (!file) return;
    if (file.size > 3_000_000) {
      setErrore(t("Il file è troppo grande: massimo 3 MB."));
      return;
    }
    setBusy(true);
    setErrore(null);
    const reader = new FileReader();
    reader.onload = () => {
      void caricaClausole({ data: { dati: String(reader.result ?? ""), nome: file.name } })
        .then((firmate) => {
          setStato((prima) => (prima ? { ...prima, firmate } : prima));
          setFatto(true);
        })
        .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non caricato.")))
        .finally(() => setBusy(false));
    };
    reader.onerror = () => {
      setErrore(t("Non riesco a leggere il file."));
      setBusy(false);
    };
    reader.readAsDataURL(file);
  }

  if (!stato) return errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null;

  return (
    <div className="mt-4 rounded-2xl border border-line p-4" id="clausole">
      <p className="text-sm font-medium">{t("Clausole da firmare")}</p>
      {stato.firmate ? (
        <p className="mt-1 text-sm text-foam">{t("Caricate il {quando} ({versione}).", { quando: stato.firmate.quando, versione: stato.firmate.versione })}</p>
      ) : (
        <p className="mt-1 text-sm text-warning">{t("Mancano: senza questo PDF firmato il gestore non può attivare il piano.")}</p>
      )}
      <p className="mt-2 text-xs text-mist">
        {t("Per legge alcune clausole dei Termini (sospensioni, responsabilità, modifiche) vanno approvate con una firma: la spunta non basta. Scarica il PDF, firmalo (firma digitale, oppure a penna e scansione) e ricaricalo qui.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => scaricaBytes(pdfClausole(stato), "tritone-clausole-da-firmare.pdf")}>
          {t("Scarica il PDF da firmare")}
        </button>
        <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-full bg-lagoon px-4 text-sm font-medium text-ink ${busy ? "opacity-60" : ""}`}>
          {busy ? t("Carico…") : stato.firmate ? t("Carica di nuovo") : t("Carica il PDF firmato")}
          <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" disabled={busy} onChange={(event) => carica(event.target.files?.[0])} />
        </label>
        {stato.firmate ? (
          <button
            type="button"
            className="min-h-11 rounded-full border border-line px-4 text-sm"
            onClick={() => {
              void apriClausole({ data: { clubId: stato.clubId } })
                .then((file) => apriDataUrl(file.dati, file.nome))
                .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco ad aprirlo.")));
            }}
          >
            {t("Apri quello caricato")}
          </button>
        ) : null}
      </div>
      {fatto ? <p className="mt-2 text-sm text-foam">{t("Caricato. Il gestore lo controlla e attiva il piano.")}</p> : null}
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
    </div>
  );
}

/** Per il gestore: c'è il PDF firmato? Aprilo. */
export function ClausoleGestore({ clubId, quando }: { clubId: number; quando: string }) {
  const t = useT();
  const [errore, setErrore] = useState<string | null>(null);
  return (
    <div className="rounded-2xl border border-line px-4 py-3 text-sm">
      <p>
        {t("Clausole firmate")}: {quando ? <span className="text-foam">{t("caricate il {quando}", { quando })}</span> : <span className="text-warning">{t("mancano")}</span>}
      </p>
      {quando ? (
        <button
          type="button"
          className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm"
          onClick={() => {
            void apriClausole({ data: { clubId } })
              .then((file) => apriDataUrl(file.dati, file.nome))
              .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non riesco ad aprirlo.")));
          }}
        >
          {t("Apri il PDF firmato")}
        </button>
      ) : (
        <p className="mt-1 text-xs text-mist">{t("Senza il PDF firmato il piano non si può mettere su «active».")}</p>
      )}
      {errore ? <Errore className="mt-2">{errore}</Errore> : null}
    </div>
  );
}
