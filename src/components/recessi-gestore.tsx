import { useEffect, useState } from "react";
import { registroRecessi, segnaRimborso, type RecessoRiga } from "@/lib/pagamenti.functions";
import { euro } from "@/lib/prezzi";
import { formatDay, formatWhen } from "@/lib/format";
import { messaggioErrore, useT } from "@/lib/i18n";
import { conferma } from "@/components/bello";

/**
 * I recessi arrivati dall'app (26/12/2026), nella linguetta Soldi del gestore: chi, quale ordine, quando.
 * Il rimborso si fa a mano su Stripe. Poi «Rimborso fatto»: il Pro acceso da quell'ordine si spegne e la persona riceve l'avviso.
 */
export function RecessiGestore() {
  const t = useT();
  const [righe, setRighe] = useState<RecessoRiga[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, setInCorso] = useState<number | null>(null);

  useEffect(() => {
    void registroRecessi()
      .then(setRighe)
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Recessi non aperti.")));
  }, []);

  function rimborsato(row: RecessoRiga) {
    if (inCorso !== null) return;
    if (!window.confirm(t("Hai già fatto su Stripe il rimborso a {nome} per l'ordine da {importo}? Se confermi, il Pro di questo ordine si spegne.", { importo: euro(row.importoCent), nome: row.nome }))) return;
    setInCorso(row.id);
    setErrore(null);
    void segnaRimborso({ data: { id: row.id } })
      .then((fatto) => {
        setRighe((prima) => (prima ?? []).map((voce) => (voce.id === row.id ? { ...voce, rimborsatoIl: fatto.rimborsatoIl } : voce)));
        conferma(t("Rimborso segnato"));
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Rimborso non segnato. Riprova.")))
      .finally(() => setInCorso(null));
  }

  return (
    <section className="mt-8 rounded-2xl border border-line bg-deep p-4">
      <h2 className="text-2xl">{t("Recessi")}</h2>
      <p className="mt-1 text-sm text-mist">{t("Chi ha receduto dall'app. Il rimborso lo fai tu su Stripe, entro la data scritta. Poi tocca «Rimborso fatto»: il Pro di quell'ordine si spegne e la persona riceve un avviso.")}</p>
      {errore ? <p className="mt-2 text-sm text-danger">{errore}</p> : null}
      {righe && !righe.length ? <p className="mt-3 text-sm text-mist">{t("Nessun recesso.")}</p> : null}
      <ul className="mt-3 grid gap-2">
        {(righe ?? []).map((row) => (
          <li key={row.id} className="rounded-xl border border-line px-3 py-2 text-sm">
            <p className="font-medium">
              {row.nome} · {t("ordine n. {n}", { n: row.ordine })}
            </p>
            <p className="mt-1">
              {t(row.cosa)} · {euro(row.importoCent)}
            </p>
            {row.rimborsatoIl ? (
              <p className="mt-1 text-mist">{t("Arrivato il {quando}. Rimborsato il {fatto}.", { quando: formatWhen(row.inviatoIl), fatto: formatWhen(row.rimborsatoIl) })}</p>
            ) : (
              <p className="mt-1 text-warning">{t("Arrivato il {quando}. Da rimborsare entro il {data}.", { quando: formatWhen(row.inviatoIl), data: formatDay(row.rimborsoEntro) })}</p>
            )}
            <p className="mt-1 select-all break-all text-lagoon">{row.email}</p>
            {row.mailPartita ? null : <p className="mt-1 text-warning">{t("La mail di ricevimento non è partita: mandagliela tu.")}</p>}
            <details className="mt-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center text-xs text-mist underline decoration-line underline-offset-4">{t("Leggi la dichiarazione")}</summary>
              <p className="whitespace-pre-line break-words text-mist">{row.dichiarazione}</p>
            </details>
            {row.rimborsatoIl ? null : (
              <button type="button" disabled={inCorso !== null} className="mt-2 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => rimborsato(row)}>
                {inCorso === row.id ? t("Salvo…") : t("Rimborso fatto")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
