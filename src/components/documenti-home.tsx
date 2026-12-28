import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FolderOpen } from "lucide-react";
import { useFondale } from "@/components/app-frame";
import type { Brevetto, Documento, Pezzo } from "@/lib/fondale.functions";
import { insieme } from "@/lib/insieme";
import { formatDay, oggiRoma, scadenzaStato } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useDatiCompleti } from "@/lib/dati-completi";

function dataUtile(dates: string[], oggi: string): string | null {
  const valide = dates.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort();
  if (!valide.length) return null;
  const scadute = valide.filter((day) => day < oggi);
  if (scadute.length) return scadute[scadute.length - 1];
  return valide[0];
}

export function DocumentiHome() {
  const t = useT();
  const frame = useFondale();
  const [cards, setCards] = useState<Brevetto[] | null>(null);
  const [docs, setDocs] = useState<Documento[] | null>(null);
  const [kit, setKit] = useState<Pezzo[] | null>(null);
  const [oggi, setOggi] = useState(oggiRoma);
  const datiCompleti = useDatiCompleti();

  useEffect(() => {
    let live = true;
    const load = () => {
      Promise.all([insieme.listBrevetti(), insieme.listDocumenti(), insieme.listKit()])
        .then(([nextCards, nextDocs, nextKit]) => {
          if (!live) return;
          setCards(nextCards);
          setDocs(nextDocs);
          setKit(nextKit);
        })
        .catch(() => {
          if (!live) return;
          setCards([]);
          setDocs([]);
          setKit([]);
        });
    };
    load();
    const clock = window.setInterval(() => setOggi(oggiRoma()), 15000);
    const onShow = () => {
      if (document.visibilityState === "visible") {
        setOggi(oggiRoma());
        load();
      }
    };
    window.addEventListener("focus", onShow);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      window.clearInterval(clock);
      window.removeEventListener("focus", onShow);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [frame.profile?.userId]);

  const medico = dataUtile((docs ?? []).filter((item) => item.kind === "medico").map((item) => item.scadenza), oggi);
  const assicurazione = dataUtile((docs ?? []).filter((item) => item.kind === "assicurazione").map((item) => item.scadenza), oggi);
  const brevetto = dataUtile((cards ?? []).map((item) => item.scadenza), oggi);
  const attrezzo = dataUtile((kit ?? []).map((item) => item.scadenza), oggi);

  const righe = [
    { voce: "medico" as const, label: "Certificato medico", giorno: medico, ce: false },
    { voce: "assicurazione" as const, label: "Assicurazione", giorno: assicurazione, ce: false },
    { voce: "brevetti" as const, label: "Brevetti", giorno: brevetto, ce: (cards ?? []).length > 0 },
    { voce: "attrezzatura" as const, label: "Attrezzatura personale", giorno: attrezzo, ce: (kit ?? []).length > 0 },
  ];

  return (
    <>
    <p className="mt-6 text-xs uppercase tracking-widest text-mist">{t("I tuoi documenti")}</p>
    <p className="mt-1 px-1 text-xs text-mist">{t("Tienili completi: i moduli si compilano da soli.")}</p>
    <section className="mt-2 rounded-card border border-line bg-deep px-4">
      <ul>
        {/* Dati personali: niente semaforo (sua scelta del 15/12/2026), solo «Completi» o «Completa». */}
        <li className="-mx-4 border-b border-line/70 px-4">
          <Link to="/profilo" search={{ scuola: false, apri: "dati" }} className="flex min-h-12 items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-3">
              {/* completi: pallino verde (sua richiesta del 15/12/2026); se manca qualcosa resta vuoto, mai rosso */}
              <span className={`size-2.5 shrink-0 rounded-full ${datiCompleti ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.55)]" : "border border-mist/50"}`} aria-hidden />
              <span className="truncate text-sm">{t("Dati personali")}</span>
            </span>
            <span className={`shrink-0 text-sm ${datiCompleti === false ? "text-lagoon" : ""}`}>
              {datiCompleti === null ? "" : datiCompleti ? t("Completi") : t("Completa ›")}
            </span>
          </Link>
        </li>
        {righe.map((riga) => {
          // un brevetto (o un pezzo) senza scadenza c'è comunque: non è «Manca»
          const senzaData = riga.ce && !riga.giorno;
          const stato = senzaData ? "ok" : scadenzaStato(riga.giorno, oggi);
          const scaduta = stato === "scaduta";
          const vicina = stato === "in-scadenza";
          // semaforo: verde a posto, oro entro 30 giorni, rosso scaduto. Se non c'è, grigio: non tutti devono averlo (15/12/2026).
          const manca = stato === "mancante";
          const luce = manca ? "border border-mist/50" : scaduta ? "bg-danger shadow-[0_0_8px_rgba(248,113,113,0.55)]" : vicina ? "bg-warning-fill shadow-[0_0_8px_rgba(252,211,77,0.55)]" : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.55)]";
          return (
            <li key={riga.voce} className={`-mx-4 border-b border-line/70 px-4 last:border-b-0 ${scaduta ? "bg-danger/10 ring-1 ring-inset ring-danger/40" : ""}`}>
              <Link to="/personale" search={{ voce: riga.voce }} className="flex min-h-12 items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span className={`size-2.5 shrink-0 rounded-full ${luce}`} aria-hidden />
                  <span className="truncate text-sm">{t(riga.label)}</span>
                </span>
                <span className={`shrink-0 text-sm ${scaduta ? "font-medium text-danger" : vicina ? "font-medium text-warning" : manca ? "text-mist" : ""}`}>
                  {senzaData ? t("Presente") : manca ? t("Non inserito · Aggiungi ›") : formatDay(riga.giorno)}
                </span>
              </Link>
            </li>
          );
        })}
        {/* Tools non ha scadenze: una riga in fondo, senza semaforo. Prima era un riquadro della Home (27/12/2026). */}
        <li className="-mx-4 px-4">
          <Link to="/personale" search={{ voce: "tools" }} className="flex min-h-12 items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-3">
              <FolderOpen className="-mx-0.5 size-3.5 shrink-0 text-mist" strokeWidth={1.75} aria-hidden />
              <span className="truncate text-sm">{t("Tools")}</span>
            </span>
            <span className="shrink-0 text-sm text-mist">{t("Tabelle e file tuoi")} ›</span>
          </Link>
        </li>
      </ul>
    </section>
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-mist">
      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-400" />{t("a posto")}</span>
      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-warning-fill" />{t("scade entro 30 giorni")}</span>
      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-danger" />{t("scaduto")}</span>
    </p>
    </>
  );
}