import { Errore } from "@/components/errore";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { AppFrame } from "@/components/app-frame";
import { nomeVersione, SchedaEditor } from "@/components/scheda-editor";
import { getSubmission, type SubmissionDetail } from "@/lib/fondale.functions";
import { messaggioErrore, useT } from "@/lib/i18n";
import { versioneDaIndirizzo, type VersionePrima } from "@/lib/scheda-versioni";

export const Route = createFileRoute("/scheda/$id")({ component: Page });

function Page() {
  const { id } = Route.useParams();
  const hash = useRouterState({ select: (state) => state.location.hash });
  // «#versione-2»: il modulo com'era prima di una correzione. Si legge e basta.
  const versione = versioneDaIndirizzo(hash);
  const solaLettura = hash === "lettura" || hash === "#lettura" || versione != null;
  return (
    <AppFrame moduli>
      <Existing key={`${id}-${versione?.numero ?? 0}`} id={id} solaLettura={solaLettura} versione={versione} />
    </AppFrame>
  );
}

function Existing({ id, solaLettura, versione }: { id: string; solaLettura: boolean; versione: { numero: number; lettura: boolean } | null }) {
  const t = useT();
  const [row, setRow] = useState<SubmissionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const numero = versione?.numero ?? null;

  useEffect(() => {
    let live = true;
    getSubmission({ data: { id: Number(id), versione: numero } })
      .then((item) => {
        if (live) setRow(item);
      })
      .catch((reason: unknown) => {
        if (live) setError(messaggioErrore(reason, "Modulo non trovato."));
      });
    return () => {
      live = false;
    };
  }, [id, numero]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl">
        <Errore className="text-sm">{error}</Errore>
        {versione ? <TornaAdesso id={id} lettura={versione.lettura} /> : null}
      </div>
    );
  }
  if (!row) return <p className="text-sm text-mist">{t("Apro il modulo…")}</p>;
  return (
    <>
      {row.versione ? <AvvisoVersione id={id} versione={row.versione} lettura={Boolean(versione?.lettura)} /> : null}
      <SchedaEditor
        formKey={row.formKey}
        soloLettura={solaLettura}
        existing={{
          id: row.id,
          status: row.status,
          payload: row.payload,
          createdAt: row.createdAt,
          authorName: row.authorName,
          mine: row.mine,
          clubId: row.clubId,
          riservato: row.riservato,
          aperture: row.aperture,
          modifiche: row.modifiche,
          versioni: row.versioni,
          versione: row.versione,
        }}
      />
    </>
  );
}

function TornaAdesso({ id, lettura }: { id: string; lettura: boolean }) {
  const t = useT();
  return (
    <Link
      to="/scheda/$id"
      params={{ id }}
      hash={lettura ? "lettura" : undefined}
      className="no-print mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
    >
      {t("Apri il modulo di adesso")}
    </Link>
  );
}

/** In cima a una versione di prima: si capisce subito che non è il modulo di adesso, anche se la si stampa. */
function AvvisoVersione({ id, versione, lettura }: { id: string; versione: VersionePrima; lettura: boolean }) {
  const t = useT();
  return (
    <div className="mx-auto mb-4 max-w-3xl rounded-xl border border-warning bg-amber px-4 py-3 text-sm">
      <p className="font-medium">{t("Stai leggendo il modulo com'era prima di una correzione.")}</p>
      <p className="mt-1">{nomeVersione(versione, t)}</p>
      <TornaAdesso id={id} lettura={lettura} />
    </div>
  );
}
