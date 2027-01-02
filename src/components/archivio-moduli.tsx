import { useEffect, useState, type ReactNode } from "react";
import { Errore } from "@/components/errore";
import { Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { useFondale } from "@/components/app-frame";
import { FondaleVuoto, TiraGiu } from "@/components/bello";
import { FoglioBasso } from "@/components/foglio-basso";
import { TestataStampa } from "@/components/testata-stampa";
import { CartelloModuli } from "@/components/cartello-moduli";
import { listSubmissions, type SubmissionListItem } from "@/lib/fondale.functions";
import { formByKey, GROUP_LABEL } from "@/lib/forms";
import { nomeAttivita } from "@/lib/attivita-moduli";
import { formatDay, formatWhen, sortLabel } from "@/lib/format";
import { messaggioErrore, linguaAttuale, useT } from "@/lib/i18n";

const sorts = [
  { id: "dive", label: "Data immersione" },
  { id: "created", label: "Data registrazione" },
  { id: "alpha", label: "Alfabetico" },
] as const;

const groups = ["tutti", "persone", "immersioni", "staff", "attrezzatura"] as const;

const tipi = [
  { id: "", label: "Tutti i moduli" },
  { id: "scheda-socio", label: "Scheda socio" },
  { id: "registro-immersione", label: "Scheda subacqueo" },
  { id: "scheda-partecipante", label: "Scheda partecipante" },
  { id: "questionario-medico", label: "Questionario medico" },
  { id: "brevetto-esperienza", label: "Brevetto ed esperienza" },
  { id: "informativa-consenso", label: "Informativa e consenso" },
  // mancava (1/1/2027): le schede dello staff si trovavano solo col tasto «Staff», non dalla tendina
  { id: "scheda-istruttore", label: "Scheda istruttore o guida" },
] as const;

/**
 * I moduli ricevuti dal diving: da leggere, letti, calendario. È la pagina «Moduli» dell'area del diving (27/12/2026):
 * prima stava in «Archivio moduli», a cui si arrivava solo dalla Home. `compila` sono i moduli in bianco, in un foglio.
 */
/** la riga sotto la testata della stampa comincia con la maiuscola */
const maiuscola = (testo: string) => testo.charAt(0).toUpperCase() + testo.slice(1);

export function ArchivioModuli({ compila }: { compila?: ReactNode }) {
  const t = useT();
  const frame = useFondale();
  const staff = frame.pronta && frame.desk && !frame.comeCliente;
  const [foglio, setFoglio] = useState(false);
  const [cartello, setCartello] = useState(false);
  const [sort, setSort] = useState<(typeof sorts)[number]["id"]>("dive");
  const [group, setGroup] = useState<(typeof groups)[number]>("tutti");
  const [tipo, setTipo] = useState<(typeof tipi)[number]["id"]>("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [filtri, setFiltri] = useState(false);
  const [perCreazione, setPerCreazione] = useState(false);
  const [creato, setCreato] = useState("");
  const [immersione, setImmersione] = useState("");
  const [rows, setRows] = useState<SubmissionListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // si apre sulla lista: prima quello da leggere; il calendario diventa un filtro
  const [vista, setVista] = useState<"calendario" | "lista">("lista");
  // «da» = inviati e non ancora aperti; «lette» = inviati e già aperti; «bozze» = non ancora inviati (2/1/2027: prima restavano per sempre tra quelli da leggere)
  const [scheda, setScheda] = useState<"da" | "lette" | "bozze">("da");
  const [giorno, setGiorno] = useState<string | null>(null);
  const [mese, setMese] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setQuery(q.trim()), 200);
    return () => clearTimeout(timer);
  }, [q]);

  /** L'elenco con i filtri scelti: lo chiede la pagina quando cambia un filtro e il gesto «tira giù per aggiornare». */
  const chiediElenco = () => listSubmissions({ data: { sort, group, formKey: tipo || undefined, q: query, archivio: true, creato, immersione } });

  useEffect(() => {
    if (!frame.pronta || !frame.desk || frame.comeCliente) return;
    let live = true;
    chiediElenco()
      .then((items) => {
        if (live) setRows(items);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setError(messaggioErrore(reason, "Registro non disponibile."));
        setRows([]);
      });
    return () => {
      live = false;
    };
  }, [sort, group, tipo, query, creato, immersione, frame.profile?.userId, frame.pronta, frame.desk, frame.comeCliente, staff]);

  useEffect(() => {
    if (frame.oggi) setMese((current) => current || frame.oggi.slice(0, 7));
  }, [frame.oggi]);

  if (!staff) return null;
  const tutte = rows ?? [];
  const inviati = tutte.filter((row) => row.status !== "bozza");
  const bozze = tutte.filter((row) => row.status === "bozza");
  const daLeggere = inviati.filter((row) => !row.letto);
  // se l'ultima bozza sparisce (inviata o tolta) si torna a quello che c'è da leggere
  const schedaVera = scheda === "bozze" && !bozze.length ? "da" : scheda;
  const visibili = schedaVera === "bozze" ? bozze : schedaVera === "lette" ? inviati.filter((row) => row.letto) : daLeggere;

  return (
    <div className="mx-auto max-w-5xl">
      <TiraGiu onAggiorna={() => chiediElenco().then(setRows)} testi={{ tira: t("Tira giù per aggiornare"), lascia: t("Lascia per aggiornare"), aggiorno: t("Aggiorno…") }} />
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl leading-none">{t("Moduli")}</h1>
          <p className="mt-2 text-sm text-mist">
            {rows === null ? "…" : inviati.length === 1 ? t("1 modulo ricevuto") : t("{n} moduli ricevuti", { n: inviati.length })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex min-h-11 items-center gap-1 text-xs text-mist"
        >
          <Printer className="size-3.5" />
          {t("Stampa moduli")}
        </button>
      </div>

      {compila ? (
        <>
          <button type="button" className="no-print mt-4 min-h-12 w-full rounded-full border border-lagoon px-4 text-sm font-medium text-lagoon" onClick={() => setFoglio(true)}>
            {t("+ Compila un modulo")}
          </button>
          <FoglioBasso aperto={foglio} onChiudi={() => setFoglio(false)} titolo={t("Compila un modulo")}>
            <div className="-mt-4">{compila}</div>
          </FoglioBasso>
          {/* Il cartello col QR (1/1/2027): i subacquei compilano dal loro telefono, al bancone. */}
          <button type="button" className="no-print mt-1 min-h-11 w-full text-sm text-lagoon" onClick={() => setCartello(true)}>
            {t("Falli compilare dal telefono: cartello col QR")}
          </button>
          <FoglioBasso aperto={cartello} onChiudi={() => setCartello(false)} titolo={t("Cartello per il bancone")}>
            <CartelloModuli nudo />
          </FoglioBasso>
        </>
      ) : null}

      <TestataStampa
        cosa={t("Elenco")}
        titolo={t("Archivio moduli")}
        sotto={[frame.club.nome, `${maiuscola(t(sortLabel(sort)))} · ${(rows?.length ?? 0) === 1 ? t("1 modulo") : t("{n} moduli", { n: rows?.length ?? 0 })}`]}
        diving={frame.club}
      />

      <div className="no-print mt-4">
        <div className="flex items-center gap-3">
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            aria-label={t("Cerca per cognome o nome")} placeholder={t("Cerca per cognome o nome")}
            className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-deep px-4 text-sm outline-none focus-visible:border-lagoon"
          />
          <button type="button" className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm" aria-expanded={filtri} onClick={() => setFiltri((aperto) => !aperto)}>
            {t("Filtri")}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ["da", t("Da leggere · {n}", { n: daLeggere.length })],
              ["lette", t("Letti")],
              ...(bozze.length ? ([["bozze", t("Bozze · {n}", { n: bozze.length })]] as const) : []),
              ["cal", t("Calendario")],
            ] as const
          ).map(([id, label]) => {
            const attivo = id === "cal" ? vista === "calendario" : vista === "lista" && id === schedaVera;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={attivo}
                className={`min-h-11 rounded-full px-4 text-sm ${attivo ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`}
                onClick={() => {
                  if (id === "cal") setVista("calendario");
                  else {
                    setVista("lista");
                    setScheda(id);
                  }
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
        {filtri ? (
          <div className="mt-3 grid gap-3 rounded-2xl border border-line bg-deep p-3">
            <label className="text-sm">
              <span className="mb-1 block text-mist">{t("Tipo di modulo")}</span>
              <select value={tipo} onChange={(event) => setTipo(event.target.value as (typeof tipi)[number]["id"])} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 text-sm">
                {tipi.map((item) => (
                  <option key={item.id || "tutti"} value={item.id}>{t(item.label)}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-mist">{t("Data immersione")}</span>
              <input type="date" value={immersione} onChange={(event) => setImmersione(event.target.value)} className="min-h-11 rounded-xl border border-line bg-abyss px-3 text-sm" />
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={perCreazione}
                onChange={(event) => {
                  const acceso = event.target.checked;
                  setPerCreazione(acceso);
                  if (!acceso) setCreato("");
                }}
                className="h-5 w-5"
              />
              {t("Filtra per data creazione")}
            </label>
            {perCreazione ? (
              <label className="text-sm">
                <span className="mb-1 block text-mist">{t("Data di creazione")}</span>
                <input type="date" value={creato} onChange={(event) => setCreato(event.target.value)} className="min-h-11 rounded-xl border border-line bg-abyss px-3 text-sm" />
              </label>
            ) : null}
            <label className="text-sm">
              <span className="mb-1 block text-mist">{t("Ordine")}</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as (typeof sorts)[number]["id"])} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 text-sm">
                {sorts.map((item) => (
                  <option key={item.id} value={item.id}>{t(item.label)}</option>
                ))}
              </select>
            </label>
            <div className="flex gap-1 overflow-x-auto">
              {groups.filter((item) => item !== "attrezzatura").map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setGroup(item)}
                  className={`min-h-11 shrink-0 rounded-full px-2.5 text-xs ${group === item ? "bg-lagoon/15 text-lagoon" : "text-mist"}`}
                >
                  {t(GROUP_LABEL[item])}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {error ? <Errore className="mt-4 text-sm">{error}</Errore> : null}
      {rows === null ? <p className="mt-6 text-sm text-mist">{t("Apro l'archivio…")}</p> : null}
      {vista === "calendario" && rows ? (
        <Calendario
          mese={mese || frame.oggi.slice(0, 7)}
          oggi={frame.oggi}
          rows={rows}
          giorno={giorno}
          onMese={(next) => {
            setMese(next);
            setGiorno(null);
          }}
          onGiorno={setGiorno}
        />
      ) : null}
      {vista === "lista" && rows && visibili.length === 0 ? (
        schedaVera === "lette" ? <p className="mt-6 text-sm text-mist">{t("Nessun modulo con questi filtri.")}</p>
        : query || tipo || creato || immersione || group !== "tutti" ? <p className="mt-6 text-sm text-mist">{t("Niente da leggere: i moduli nuovi arrivano qui.")}</p>
        : <FondaleVuoto className="mt-6" chi="polpo" titolo={t("Niente da leggere: i moduli nuovi arrivano qui.")} />
      ) : null}

      {vista === "lista" ? (
      <div className="screen-cards mt-4 space-y-2">
        {visibili.map((row) => (
          <RowCard key={row.id} row={row} />
        ))}
      </div>
      ) : null}
      <table className="print-table hidden w-full text-left text-sm">
          <thead className="border-b border-rule text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="px-3 py-3 font-medium">{t("Nominativo")}</th>
              <th className="px-3 py-3 font-medium">{t("Modulo")}</th>
              <th className="px-3 py-3 font-medium">{t("Immersione")}</th>
              <th className="px-3 py-3 font-medium">{t("Registrazione")}</th>
              <th className="px-3 py-3 font-medium">{t("Stato")}</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((row) => {
              const title = formByKey(row.formKey)?.title;
              return (
              <tr key={row.id} className="border-b border-rule last:border-0">
                <td className="px-3 py-3">
                  <Link to="/scheda/$id" params={{ id: String(row.id) }} className="-my-3 inline-flex min-h-11 items-center font-medium">
                    {row.subjectName}
                  </Link>
                  <div className="text-xs text-ink-soft">{[row.extra, perCosa(row, t)].filter(Boolean).join(" · ")}</div>
                </td>
                <td className="px-3 py-3">{title ? t(title) : null}</td>
                <td className="px-3 py-3 tabular-nums">{formatDay(row.diveDate)}</td>
                <td className="px-3 py-3 tabular-nums">{formatDay(row.createdAt)}</td>
                <td className="px-3 py-3">{row.status === "bozza" ? t("Bozza") : t("Inviata")}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
    </div>
  );
}

/** Tutti i giorni in cui il diving ritrova il modulo: i giorni dell'uscita scelti (al massimo 60), altrimenti il giorno solito. */
function giorniModulo(row: SubmissionListItem): string[] {
  const dal = row.periodoDal ?? "";
  const al = row.periodoAl ?? "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dal) && /^\d{4}-\d{2}-\d{2}$/.test(al) && al >= dal) {
    const out: string[] = [];
    const d = new Date(`${dal}T12:00:00Z`);
    while (out.length < 60) {
      const giorno = d.toISOString().slice(0, 10);
      if (giorno > al) break;
      out.push(giorno);
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return out;
  }
  return [giornoModulo(row)];
}

function giornoModulo(row: SubmissionListItem): string {
  const arrivato = (row.createdAt || "").slice(0, 10);
  const dive = (row.diveDate || "").slice(0, 10);
  // La scheda dello staff ha come «data» la scadenza del certificato medico: nel calendario va nel giorno in cui è arrivata (1/1/2027).
  if (row.formKey === "brevetto-esperienza" || row.formKey === "questionario-medico" || row.formKey === "informativa-consenso" || row.formKey === "scheda-istruttore") {
    return /^\d{4}-\d{2}-\d{2}$/.test(arrivato) ? arrivato : dive;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(dive) ? dive : arrivato;
}

function spostaMese(mese: string, delta: number): string {
  const [anno, numero] = mese.split("-").map(Number);
  const data = new Date(anno, numero - 1 + delta, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

function celleMese(mese: string): (string | null)[] {
  const [anno, numero] = mese.split("-").map(Number);
  const inizio = new Date(anno, numero - 1, 1);
  const vuoti = (inizio.getDay() + 6) % 7;
  const giorni = new Date(anno, numero, 0).getDate();
  const celle: (string | null)[] = Array.from({ length: vuoti }, () => null);
  for (let giorno = 1; giorno <= giorni; giorno += 1) celle.push(`${mese}-${String(giorno).padStart(2, "0")}`);
  return celle;
}

const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

function Calendario({
  mese,
  oggi,
  rows,
  giorno,
  onMese,
  onGiorno,
}: {
  mese: string;
  oggi: string;
  rows: SubmissionListItem[];
  giorno: string | null;
  onMese: (mese: string) => void;
  onGiorno: (giorno: string | null) => void;
}) {
  const t = useT();
  const conteggi = new Map<string, number>();
  for (const row of rows) {
    for (const data of giorniModulo(row)) {
      if (!data.startsWith(mese)) continue;
      conteggi.set(data, (conteggi.get(data) ?? 0) + 1);
    }
  }
  const [anno, numero] = mese.split("-").map(Number);
  const titolo = new Intl.DateTimeFormat(linguaAttuale() === "en" ? "en-GB" : "it-IT", { month: "long", year: "numeric" }).format(new Date(anno, numero - 1, 1));
  const scelti = giorno
    ? rows
        .filter((row) => giorniModulo(row).includes(giorno))
        .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id - b.id))
    : [];
  return (
    <div className="no-print mt-4">
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="min-h-11 min-w-11 text-lg text-lagoon" aria-label={t("Mese precedente")} onClick={() => onMese(spostaMese(mese, -1))}>
          ‹
        </button>
        <p className="text-lg capitalize">{titolo}</p>
        <button type="button" className="min-h-11 min-w-11 text-lg text-lagoon" aria-label={t("Mese successivo")} onClick={() => onMese(spostaMese(mese, 1))}>
          ›
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-mist">
        {GIORNI.map((nome) => (
          <span key={nome}>{t(nome)}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {celleMese(mese).map((data, index) => {
          if (!data) return <span key={`vuoto-${index}`} />;
          const n = conteggi.get(data) ?? 0;
          const scelto = giorno === data;
          return (
            <button
              key={data}
              type="button"
              disabled={n === 0}
              onClick={() => onGiorno(scelto ? null : data)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border text-sm disabled:opacity-60 ${scelto ? "border-lagoon bg-lagoon/15" : "border-line bg-deep"} ${data === oggi ? "text-lagoon" : ""}`}
            >
              <span>{Number(data.slice(8))}</span>
              {n > 0 ? <span className="text-xs font-medium text-lagoon">{n}</span> : null}
            </button>
          );
        })}
      </div>
      {giorno ? (
        <div className="mt-4">
          <p className="text-sm text-mist">{formatDay(giorno)}</p>
          {scelti.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessun modulo con questi filtri.")}</p> : null}
          <div className="mt-2 space-y-2">
            {scelti.map((row) => (
              <div key={row.id}>
                <p className="mb-1 text-xs text-mist">{formatWhen(row.createdAt)}</p>
                <RowCard row={row} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Per cosa è il modulo, quando non è la solita immersione: «Prova subacquea», «Corso · Open Water», «Refresh». */
function perCosa(row: SubmissionListItem, t: ReturnType<typeof useT>): string {
  const nome = row.attivita && row.attivita !== "immersione" ? nomeAttivita(row.attivita) : "";
  if (!nome) return "";
  return [t(nome), row.corsoNome].filter(Boolean).join(" · ");
}

function RowCard({ row }: { row: SubmissionListItem }) {
  const t = useT();
  const title = formByKey(row.formKey)?.title;
  const cosa = perCosa(row, t);
  const nuovo = row.status === "inviato" && !row.letto;
  return (
    <Link to="/scheda/$id" params={{ id: String(row.id) }} className="block rounded-2xl border border-line bg-deep px-4 py-3">
      {/* Da leggere: pallino turchese e nome in grassetto (prima era il bordo oro, che ora dice solo Pro e pagamenti). */}
      <p className={`flex items-center gap-2 text-sm ${nuovo ? "font-semibold" : "font-medium"}`}>
        {nuovo ? <span className="size-2 shrink-0 rounded-full bg-lagoon" aria-hidden /> : null}
        <span className="min-w-0">{row.subjectName}</span>
        {nuovo ? <span className="sr-only">· {t("Da leggere")}</span> : null}
        {/* una bozza non è ancora arrivata: lo dice la riga, così non si scambia per un modulo già letto */}
        {row.status === "bozza" ? <span className="ml-auto shrink-0 rounded-full border border-line px-2 py-0.5 text-xs font-normal text-mist">{t("Bozza")}</span> : null}
      </p>
      {title ? (
        <p className="mt-1 text-sm text-mist">
          {t(title)}
          {cosa ? <span className="text-foam"> · {cosa}</span> : null}
        </p>
      ) : null}
      {/* La scheda dello staff ha come data la scadenza del certificato medico: la riga lo dice, sennò sembra il giorno del modulo (1/1/2027). */}
      {row.diveDate ? (
        <p className="mt-1 text-xs text-mist">
          {row.formKey === "scheda-istruttore" ? t("Certificato medico fino al {data}", { data: formatDay(row.diveDate) }) : formatDay(row.diveDate)}
        </p>
      ) : null}
    </Link>
  );
}
