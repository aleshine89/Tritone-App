import { Link } from "@tanstack/react-router";
import { useFondale } from "@/components/app-frame";
import { SegnoPro } from "@/components/segno-pro";
import { FINE_PROVA } from "@/lib/abbonamento";
import { formatDay, localeFormato } from "@/lib/format";
import { useT } from "@/lib/i18n";

/** «31 marzo 2027» in italiano, «31 March 2027» in inglese. */
function giornoPerEsteso(iso: string): string {
  return new Intl.DateTimeFormat(localeFormato(), { dateStyle: "long" }).format(new Date(`${iso}T12:00:00`));
}

export function Lucchetto({ chiusura }: { chiusura: "prova" | "prezzo" }) {
  const t = useT();
  const frame = useFondale();
  // La data viene da FINE_PROVA, la stessa che usa il server. Passato quel giorno il testo non promette più la prova.
  const prova = chiusura === "prova" && frame.oggi <= FINE_PROVA;
  return (
    <section className="mx-auto max-w-3xl rounded-card border border-line bg-surface p-5">
      <h2 className="flex items-center gap-1 text-2xl">{prova ? t("Prova fino al {data}", { data: formatDay(FINE_PROVA) }) : t("Sblocca con Pro")}<SegnoPro className="size-7" /></h2>
      <p className="mt-2 text-sm text-mist">{t("Con Pro: specie e Scubadex, foto e note vocali nel logbook, import dal computer, pianificatore tecnico, condizioni dei 7 giorni. Moduli, logbook, checklist ed emergenze restano sempre gratis. Il Pro costa 14,90 € l'anno.")}</p>
      {!prova ? (
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-brass px-4 text-sm font-medium text-ink">
          {t("Sblocca con Pro")}
        </Link>
      ) : (
        <p className="mt-4 text-sm text-brass">{t("Fino al {data} l'attivazione è gratuita.", { data: giornoPerEsteso(FINE_PROVA) })}</p>
      )}
    </section>
  );
}

export function ScuolaChiusa() {
  const t = useT();
  const frame = useFondale();
  const staff = frame.desk && !frame.comeCliente;
  const titolare = frame.owner && !frame.comeCliente;
  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-3xl leading-none">{t("Diving non in regola")}</h1>
      <p className="mt-3 text-sm text-mist">
        {t("L'area della scuola, le anagrafiche e i moduli ricevuti si aprono solo se il diving è in prova valida oppure attivo. Login, profilo e moduli già inviati restano consultabili.")}
      </p>
      {/* 25/12/2026: dalla schermata di blocco si paga in un tocco. */}
      {titolare && frame.club.piano !== "sospeso" ? (
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "struttura" }} className="mt-4 mr-5 inline-flex min-h-11 items-center rounded-full bg-brass px-5 text-sm font-medium text-ink">
          {t(frame.club.piano === "active" ? "Rinnova il piano" : "Attiva il diving")}
        </Link>
      ) : staff ? (
        <p className="mt-3 text-sm">{t("Per riaprirlo il titolare deve rinnovare il piano dal suo Profilo.")}</p>
      ) : null}
      {frame.club.piano === "sospeso" && titolare ? <p className="mt-3 text-sm">{t("Il diving è sospeso: scrivi a tritone.app@gmail.com.")}</p> : null}
      {staff ? (
        <Link to="/archivio" className="mt-4 inline-flex min-h-11 items-center text-sm text-lagoon">
          {t("Archivio moduli")}
        </Link>
      ) : null}
    </section>
  );
}
