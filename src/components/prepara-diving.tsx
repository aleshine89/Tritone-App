import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronRight } from "lucide-react";
import { useFondale } from "@/components/app-frame";
import { insieme } from "@/lib/insieme";
import { useT } from "@/lib/i18n";
import type { PreparaDiving as Stato } from "@/lib/fondale.functions";

const SEGNO = "tritone-prepara-diving-";

function leggiSegno(clubId: number | null | undefined): boolean {
  try {
    return localStorage.getItem(SEGNO + String(clubId ?? "")) === "1";
  } catch {
    return false;
  }
}

function scriviSegno(clubId: number | null | undefined) {
  try {
    localStorage.setItem(SEGNO + String(clubId ?? ""), "1");
  } catch {
    /* va bene anche senza */
  }
}

/**
 * Home del titolare (27/12/2026): i primi passi in una lista sola, con le spunte.
 * Non aggiunge pagine: porta a quelle che ci sono. Sparisce a lavoro finito, o con «Nascondi la lista».
 */
export function PreparaDiving() {
  const t = useT();
  const frame = useFondale();
  const clubId = frame.club?.id;
  const [stato, setStato] = useState<Stato | null>(null);
  // finché non si è letto il segno sul telefono la lista non si disegna: niente lampo a chi ha già finito
  const [via, setVia] = useState(true);

  useEffect(() => {
    if (!frame.owner || clubId == null) return;
    if (leggiSegno(clubId)) return;
    setVia(false);
    let vivo = true;
    insieme
      .preparaDiving()
      .then((dati) => vivo && setStato(dati))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [frame.owner, clubId]);

  const barca = frame.club.mezzoNautico;
  const dati = { scuola: true } as const;
  const righe = stato
    ? [
        { id: "dati", titolo: t("Dati e logo"), nota: t("Indirizzo, contatti e logo del tuo diving."), fatto: Boolean(frame.club.sede && frame.club.hasLogo), facoltativa: false, hash: "dati-diving" },
        ...(barca ? [{ id: "barca", titolo: t("La barca"), nota: t("Serve per aprire un'uscita in barca."), fatto: stato.barche > 0, facoltativa: false, hash: "imbarcazioni" }] : []),
        { id: "chiave", titolo: t("La chiave del diving"), nota: t("Serve ad aprire le risposte sanitarie dei moduli."), fatto: frame.club.hasChiave, facoltativa: false, hash: "chiave-diving" },
        { id: "guida", titolo: t("Una guida in regola"), nota: t("Certificato medico e assicurazione validi, nei documenti di chi fa da guida."), fatto: stato.guidaInRegola, facoltativa: !barca, hash: undefined },
        { id: "staff", titolo: t("Invita lo staff"), nota: t("Se lavori con altri: dai loro il codice staff."), fatto: stato.staff > 0, facoltativa: true, hash: "staff" },
      ]
    : [];
  const finito = righe.length > 0 && righe.every((riga) => riga.fatto || riga.facoltativa);

  useEffect(() => {
    if (finito) scriviSegno(clubId);
  }, [finito, clubId]);

  if (!frame.owner || via || !stato || finito) return null;
  const fatte = righe.filter((riga) => riga.fatto).length;
  const classe = "flex min-h-14 items-center gap-3 py-2";

  return (
    <section className="mb-6 rounded-3xl border border-lagoon/50 bg-deep p-4" aria-label={t(barca ? "Prepara il diving" : "Prepara il club")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl">{t(barca ? "Prepara il diving" : "Prepara il club")}</h2>
        <span className="text-sm text-mist">{t("{n} di {totale} fatti", { n: fatte, totale: righe.length })}</span>
      </div>
      <span className="mt-2 block h-2 overflow-hidden rounded-full bg-line/40">
        <span className="acqua-sale block h-full rounded-full bg-gradient-to-r from-tide to-lagoon" style={{ width: `${Math.round((fatte / righe.length) * 100)}%` }} />
      </span>
      <ol className="mt-2 divide-y divide-line">
        {righe.map((riga, i) => {
          const dentro = (
            <>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${riga.fatto ? "bg-lagoon/15 text-lagoon" : "border border-line text-mist"}`}>
                {riga.fatto ? <Check className="size-4" strokeWidth={2.4} aria-hidden /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block font-medium ${riga.fatto ? "text-mist" : ""}`}>
                  {riga.titolo}
                  {riga.facoltativa && !riga.fatto ? <span className="ml-2 text-xs font-normal text-mist">{t("se ti serve")}</span> : null}
                </span>
                {riga.fatto ? <span className="sr-only">{t("Fatto")}</span> : <span className="mt-0.5 block text-xs text-mist">{riga.nota}</span>}
              </span>
              <ChevronRight className="size-5 shrink-0 text-mist" aria-hidden />
            </>
          );
          return (
            <li key={riga.id}>
              {riga.id === "guida" ? (
                <Link to="/personale" search={{ voce: "medico" }} className={classe}>
                  {dentro}
                </Link>
              ) : (
                <Link to="/profilo" search={dati} hash={riga.hash} className={classe}>
                  {dentro}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="mt-1 min-h-11 w-full text-center text-xs text-mist underline underline-offset-4"
        onClick={() => {
          scriviSegno(clubId);
          setVia(true);
        }}
      >
        {t("Nascondi la lista")}
      </button>
    </section>
  );
}
