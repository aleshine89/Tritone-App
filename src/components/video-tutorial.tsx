import { useState } from "react";
import { useFondale } from "@/components/app-frame";
import { useLingua, useT } from "@/lib/i18n";
import { contaUso } from "@/lib/uso-pagine";

// I video stanno in public/tutorial: <file>.mp4 e la copertina <file>.jpg. Si scaricano solo quando si aprono.
type Video = { file: string; titolo: string; durata: string };

const PER_SUBACQUEI: Video[] = [
  { file: "06-primi-passi", titolo: "Primi passi", durata: "0:50" },
  { file: "11-i-tuoi-documenti", titolo: "I tuoi documenti", durata: "1:03" },
  { file: "07-manda-il-modulo", titolo: "Manda il modulo al diving", durata: "0:52" },
  { file: "08-logbook", titolo: "Il tuo logbook", durata: "0:47" },
  { file: "09-prima-di-immergerti", titolo: "Prima di immergerti", durata: "0:44" },
  { file: "10-calcolatori-e-specie", titolo: "Calcolatori e specie", durata: "0:41" },
  { file: "14-pianificatore-circuito-aperto", titolo: "Pianificatore a circuito aperto", durata: "1:04" },
  { file: "15-pianificatore-ccr", titolo: "Pianificatore CCR", durata: "0:56" },
  { file: "16-pianificatore-scr", titolo: "Pianificatore SCR passivo", durata: "0:55" },
  { file: "01-apri-il-diving", titolo: "Apri il tuo diving", durata: "1:05" },
];

const PER_DIVING: Video[] = [
  { file: "02-moduli-ricevuti", titolo: "Moduli ricevuti", durata: "0:58" },
  { file: "03-soci-del-club", titolo: "Soci del club", durata: "0:54" },
  { file: "04-manutenzione", titolo: "Manutenzione attrezzatura", durata: "0:58" },
  { file: "05-dati-del-diving", titolo: "Dati del diving", durata: "0:55" },
];

export function VideoTutorial() {
  const t = useT();
  const frame = useFondale();
  const { lingua } = useLingua();
  const [aperto, setAperto] = useState<string | null>(null);
  const diving = frame.desk || frame.owner || frame.platform;

  const elenco = (titolo: string, video: Video[]) => (
    <section className="mt-4">
      <h3 className="text-sm font-medium uppercase tracking-wide text-lagoon">{t(titolo)}</h3>
      <ul className="mt-2 grid gap-3">
        {video.map((v) => (
          <li key={v.file} className="overflow-hidden rounded-2xl border border-line bg-deep">
            {aperto === v.file ? (
              <video
                src={`/tutorial/${v.file}.mp4`}
                poster={`/tutorial/${v.file}.jpg`}
                controls
                autoPlay
                playsInline
                preload="none"
                className="mx-auto block max-h-[70dvh] w-full bg-ink"
              />
            ) : (
              <button type="button" className="flex w-full items-center gap-3 p-2 text-left" onClick={() => { setAperto(v.file); contaUso(`video:${v.file}`); }}>
                <img src={`/tutorial/${v.file}.jpg`} alt="" loading="lazy" className="h-20 w-[45px] shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{t(v.titolo)}</span>
                  <span className="block text-xs text-mist">{v.durata}</span>
                </span>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lagoon text-ink" aria-hidden>▶</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="mt-3">
      <p className="text-sm text-mist">{t("Video brevi, con la voce, per vedere Tritone mentre si usa.")}</p>
      {elenco("Per subacquei", PER_SUBACQUEI)}
      {diving ? elenco("Per diving e scuole", PER_DIVING) : null}
      {lingua === "en" ? <p className="mt-3 text-xs text-mist">{t("I video sono in italiano.")}</p> : null}
    </div>
  );
}
