import { useEffect, useMemo, useRef, useState } from "react";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Plus, Printer, Search } from "lucide-react";
import { AppFrame, useFondale } from "@/components/app-frame";
import { FondaleVuoto, Sagome } from "@/components/bello";
import { registroAttrezzatura, type InterventoAttrezzatura } from "@/lib/fondale.functions";
import { AttrezzaturaInBlocco } from "@/components/attrezzatura-in-blocco";
import { formatDay } from "@/lib/format";
import { REPARTI, categoriaScritta, chiavePezzo as chiaveDi, nomeNelReparto, nomePezzo, piuRecente, repartoDi, statoPezzo as statoDi, type Reparto, type StatoPezzo as Stato } from "@/lib/attrezzatura-pezzi";
import { scriviPdfBlocchi } from "@/lib/foglio-pdf";
import { useLogoPdf } from "@/lib/logo-pdf";
import { messaggioErrore, useT } from "@/lib/i18n";

export const Route = createFileRoute("/attrezzatura")({ component: Page });

function Page() {
  return (
    <AppFrame>
      <Registro />
    </AppFrame>
  );
}

// il pezzo scelto qui arriva già scritto nel modulo nuovo (scheda-editor lo legge una volta)
const PEZZO_NUOVO = "tritone-pezzo-attrezzatura";
// il reparto lasciato aperto: tornando dal modulo di un intervento lo si ritrova com'era
const REPARTO_APERTO = "tritone-reparto-attrezzatura";
// con pochi pezzi i reparti stanno tutti aperti: non c'è niente da riordinare
const POCHI_PEZZI = 8;

type Pezzo = { chiave: string; ultimo: InterventoAttrezzatura; storia: InterventoAttrezzatura[]; stato: Stato };
type Filtro = "tutti" | "sistemare" | "regola" | "fuori";
/** Un reparto con i suoi pezzi: tutti, e quelli che passano filtro e ricerca. */
type Gruppo = { reparto: Reparto; suoi: Pezzo[]; visti: Pezzo[] };

const ORDINE: Stato[] = ["scaduta", "revisione", "in-scadenza", "mancante", "ok", "fuori"];
const LUCE: Record<Stato, string> = {
  scaduta: "bg-danger",
  "in-scadenza": "bg-warning-fill",
  revisione: "bg-warning-fill",
  ok: "bg-emerald-400",
  mancante: "bg-mist",
  fuori: "bg-mist/50",
};
const SCRITTA: Record<Stato, string> = {
  scaduta: "Scaduto",
  "in-scadenza": "Scade entro 30 giorni",
  revisione: "Da revisionare",
  ok: "In regola",
  mancante: "Senza scadenza",
  fuori: "Fuori servizio",
};

function proprietaLeggibile(value: string): string {
  return value === "ASD" ? "Del centro" : value;
}

/** Le note di tutti gli interventi del pezzo: quello che il foglio diceva («Categoria: Maschere») vale anche per gli interventi scritti a mano dopo. */
function noteDelPezzo(pezzo: Pezzo): string {
  return pezzo.storia
    .map((item) => item.note)
    .filter(Boolean)
    .join(" · ");
}

// Come si riconosce un pezzo, qual è il suo ultimo intervento e in che stato è: in lib/attrezzatura-pezzi.ts, le stesse regole di «Sei in regola?».

function Registro() {
  const t = useT();
  const frame = useFondale();
  const navigate = useNavigate();
  const logoPdf = useLogoPdf(frame.club?.hasLogo ? frame.club.id : null);
  const staff = frame.desk;
  const [dati, setDati] = useState<{ club: string; interventi: InterventoAttrezzatura[] } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("tutti");
  const [cerca, setCerca] = useState("");
  const [blocco, setBlocco] = useState<"serie" | "foglio" | null>(null);
  const [fatti, setFatti] = useState<string | null>(null);
  const [giro, setGiro] = useState(0);
  const [aperto, setAperto] = useState<string | null>(null);

  useEffect(() => {
    try {
      const salvato = sessionStorage.getItem(REPARTO_APERTO);
      if (salvato && REPARTI.some((reparto) => reparto.id === salvato)) setAperto(salvato);
    } catch {
      /* si riparte con i reparti chiusi */
    }
  }, []);

  function apriReparto(id: string) {
    const nuovo = aperto === id ? null : id;
    setAperto(nuovo);
    try {
      if (nuovo) sessionStorage.setItem(REPARTO_APERTO, nuovo);
      else sessionStorage.removeItem(REPARTO_APERTO);
    } catch {
      /* vale solo per questa pagina */
    }
  }

  useEffect(() => {
    if (!staff) return;
    let live = true;
    registroAttrezzatura()
      .then((risposta) => {
        if (live) setDati(risposta);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setDati({ club: "", interventi: [] });
        setErrore(messaggioErrore(reason, "Non riesco a leggere il registro."));
      });
    return () => {
      live = false;
    };
  }, [staff, giro]);

  const pezzi = useMemo<Pezzo[]>(() => {
    const gruppi = new Map<string, InterventoAttrezzatura[]>();
    for (const item of dati?.interventi ?? []) {
      const chiave = chiaveDi(item);
      gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), item]);
    }
    const out = [...gruppi.entries()].map(([chiave, lista]) => {
      const storia = [...lista].sort(piuRecente);
      return { chiave, ultimo: storia[0], storia, stato: statoDi(storia[0], frame.oggi) };
    });
    out.sort(
      (a, b) =>
        ORDINE.indexOf(a.stato) - ORDINE.indexOf(b.stato) ||
        (a.ultimo.scadenza || "9999").localeCompare(b.ultimo.scadenza || "9999") ||
        nomePezzo(a.ultimo).localeCompare(nomePezzo(b.ultimo)) ||
        a.ultimo.matricola.localeCompare(b.ultimo.matricola, "it", { numeric: true }),
    );
    return out;
  }, [dati, frame.oggi]);

  if (!staff) {
    return (
      <div className="mx-auto max-w-3xl">
        <IndietroHome />
        <h1 className="mt-2 text-3xl leading-none">{t("Registro attrezzatura")}</h1>
        <p className="mt-3 text-sm text-mist">{t("Il registro di collaudo e manutenzione è riservato a istruttori e guide.")}</p>
      </div>
    );
  }

  const scaduti = pezzi.filter((p) => p.stato === "scaduta").length;
  const daSistemare = pezzi.filter((p) => p.stato === "scaduta" || p.stato === "revisione" || p.stato === "in-scadenza").length;
  const fuori = pezzi.filter((p) => p.stato === "fuori").length;
  const testo = cerca.trim().toLowerCase();
  const passa = (p: Pezzo, reparto: Reparto) => {
    if (filtro === "sistemare" && !["scaduta", "revisione", "in-scadenza"].includes(p.stato)) return false;
    if (filtro === "regola" && !["ok", "mancante"].includes(p.stato)) return false;
    if (filtro === "fuori" && p.stato !== "fuori") return false;
    if (!testo) return true;
    const u = p.ultimo;
    return [u.categoria, categoriaScritta(noteDelPezzo(p)), t(reparto.nome), u.marca, u.modello, u.matricola, proprietaLeggibile(u.proprieta)].join(" ").toLowerCase().includes(testo);
  };
  // Con un filtro o una ricerca si vedono solo i reparti che hanno qualcosa, già aperti; altrimenti i cinque di sempre e quelli che hanno pezzi.
  const filtrato = filtro !== "tutti" || Boolean(testo);
  const gruppi: Gruppo[] = REPARTI.map((reparto) => {
    const suoi = pezzi.filter((p) => repartoDi(p.ultimo.categoria).id === reparto.id);
    return { reparto, suoi, visti: suoi.filter((p) => passa(p, reparto)) };
  }).filter((gruppo) => (filtrato ? gruppo.visti.length > 0 : gruppo.suoi.length > 0 || gruppo.reparto.sempre));
  const tuttiAperti = filtrato || pezzi.length <= POCHI_PEZZI;

  function nuovoSuPezzo(pezzo?: InterventoAttrezzatura) {
    try {
      if (pezzo) {
        sessionStorage.setItem(
          PEZZO_NUOVO,
          JSON.stringify({ categoria: pezzo.categoria, marca: pezzo.marca, modello: pezzo.modello, matricola: pezzo.matricola, proprieta: pezzo.proprieta, data_acquisto: pezzo.dataAcquisto }),
        );
      } else sessionStorage.removeItem(PEZZO_NUOVO);
    } catch {
      /* si compila a mano */
    }
    void navigate({ to: "/nuova/$formKey", params: { formKey: "registro-attrezzatura" } });
  }

  function scaricaPdf() {
    const riga = (item: InterventoAttrezzatura) =>
      [
        item.dataIntervento ? formatDay(item.dataIntervento) : "",
        item.tipo ? t(item.tipo) : "",
        item.officina,
        item.esito ? t("esito: {esito}", { esito: t(item.esito) }) : "",
        item.scadenza ? t("prossima scadenza {data}", { data: formatDay(item.scadenza) }) : "",
        item.registratoDa ? t("registrato da {nome}", { nome: item.registratoDa }) : "",
      ]
        .filter(Boolean)
        .join(" · ");
    // sulla carta come nella pagina: un reparto dopo l'altro, ognuno con il suo titolo
    const inOrdine: Pezzo[] = [];
    const sezioni: { prima: number; titolo: string; dettaglio: string }[] = [];
    for (const reparto of REPARTI) {
      const suoi = pezzi.filter((p) => repartoDi(p.ultimo.categoria).id === reparto.id);
      if (!suoi.length) continue;
      sezioni.push({ prima: inOrdine.length, titolo: t(reparto.nome), dettaglio: suoi.length === 1 ? t("1 pezzo") : t("{n} pezzi", { n: suoi.length }) });
      inOrdine.push(...suoi);
    }
    const bytes = scriviPdfBlocchi({
      titolo: t("Registro di collaudo e manutenzione dell'attrezzatura"),
      nota: [dati?.club ?? "", t("art. 11 L. 70/2026"), t("stampato il {data}", { data: formatDay(frame.oggi) }), pezzi.length === 1 ? t("1 pezzo") : t("{n} pezzi", { n: pezzi.length })].filter(Boolean).join(" · "),
      vuoto: t("Il registro è vuoto"),
      logo: logoPdf,
      sezioni,
      blocchi: inOrdine.map((pezzo) => {
        const u = pezzo.ultimo;
        return [
          [nomePezzo(u), u.matricola ? t("matricola {n}", { n: u.matricola }) : "", t(proprietaLeggibile(u.proprieta)), t(SCRITTA[pezzo.stato])].filter(Boolean).join(" · "),
          ...(u.dataAcquisto ? [t("In servizio dal {data}", { data: formatDay(u.dataAcquisto) })] : []),
          ...pezzo.storia.map((item) => "- " + riga(item)),
        ];
      }),
    });
    const binario = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(binario).set(bytes);
    const url = URL.createObjectURL(new Blob([binario], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "registro-attrezzatura-" + frame.oggi + ".pdf";
    link.click();
    URL.revokeObjectURL(url);
  }

  const chip = (valore: Filtro, etichetta: string, n?: number) => (
    <button
      type="button"
      onClick={() => setFiltro(valore)}
      aria-pressed={filtro === valore}
      className={`min-h-11 rounded-full border px-3 text-sm ${filtro === valore ? "border-lagoon bg-surface font-medium text-foam" : "border-line text-mist"}`}
    >
      {t(etichetta)}
      {n ? <span className="ml-1.5 tabular-nums">{n}</span> : null}
    </button>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div>
        <IndietroHome />
        <h1 className="mt-2 text-3xl leading-none">{t("Registro attrezzatura")}</h1>
        <p className="mt-2 text-sm text-mist">{t("Collaudo e manutenzione (art. 11 L. 70/2026). Un modulo per ogni intervento, qui tutti insieme, reparto per reparto.")}</p>

        {dati ? (
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-line bg-deep p-3">
              <p className="text-2xl tabular-nums">{pezzi.length}</p>
              <p className="text-xs text-mist">{t(pezzi.length === 1 ? "pezzo" : "pezzi")}</p>
            </div>
            <div className={`rounded-2xl border p-3 ${scaduti ? "border-danger/60 bg-danger/10" : "border-line bg-deep"}`}>
              <p className={`text-2xl tabular-nums ${scaduti ? "text-danger" : ""}`}>{scaduti}</p>
              <p className="text-xs text-mist">{t("scaduti")}</p>
            </div>
            <div className="rounded-2xl border border-line bg-deep p-3">
              <p className="text-2xl tabular-nums">{fuori}</p>
              <p className="text-xs text-mist">{t("fuori servizio")}</p>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => nuovoSuPezzo()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-lagoon px-4 text-sm font-medium text-ink">
            <Plus className="size-4" aria-hidden />
            {t("Nuovo intervento")}
          </button>
          <button
            type="button"
            disabled={!pezzi.length}
            onClick={scaricaPdf}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-sm disabled:opacity-50"
          >
            <Printer className="size-4" aria-hidden />
            {t("Registro in PDF")}
          </button>
          <button type="button" onClick={() => setBlocco("serie")} className="inline-flex min-h-11 items-center justify-center rounded-full border border-lagoon px-4 text-sm text-lagoon">
            {t("Tanti pezzi uguali")}
          </button>
          <button type="button" onClick={() => setBlocco("foglio")} className="inline-flex min-h-11 items-center justify-center rounded-full border border-lagoon px-4 text-sm text-lagoon">
            {t("Carica da Excel")}
          </button>
        </div>
        {blocco ? (
          <AttrezzaturaInBlocco
            key={blocco}
            modo={blocco}
            onChiudi={() => setBlocco(null)}
            onFatto={async (n) => {
              setBlocco(null);
              setFatti(n === 1 ? t("1 pezzo registrato.") : t("{n} pezzi registrati.", { n }));
              setGiro((g) => g + 1);
            }}
          />
        ) : null}
        {fatti ? <p className="mt-3 text-sm text-lagoon">{fatti}</p> : null}

        {errore ? <Errore className="mt-4 text-sm">{t(errore)}</Errore> : null}
        {dati === null ? <Sagome righe={4} className="mt-6" /> : null}
        {dati && !pezzi.length && !errore ? (
          <FondaleVuoto titolo={t("Il registro è vuoto")} className="mt-6">
            <p className="text-sm text-mist">{t("Registra il primo intervento: ogni pezzo compare qui con la sua storia.")}</p>
          </FondaleVuoto>
        ) : null}

        {pezzi.length ? (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {chip("tutti", "Tutti")}
              {chip("sistemare", "Da sistemare", daSistemare)}
              {chip("regola", "In regola")}
              {fuori ? chip("fuori", "Fuori servizio", fuori) : null}
            </div>
            <label className="mt-3 flex min-h-11 items-center gap-2 rounded-full border border-line bg-deep px-4 focus-within:border-lagoon">
              <Search className="size-4 text-mist" aria-hidden />
              <input value={cerca} onChange={(e) => setCerca(e.target.value)} aria-label={t("Cerca per matricola, marca o tipo")} placeholder={t("Cerca per matricola, marca o tipo")} className="w-full bg-transparent text-sm outline-none" />
            </label>
            <div className="mt-4 grid grid-cols-1 gap-2.5">
              {gruppi.map((gruppo) => (
                <RepartoDelRegistro
                  key={gruppo.reparto.id}
                  gruppo={gruppo}
                  filtrato={filtrato}
                  fisso={tuttiAperti}
                  aperto={tuttiAperti || aperto === gruppo.reparto.id}
                  onApri={() => apriReparto(gruppo.reparto.id)}
                  onNuovo={nuovoSuPezzo}
                />
              ))}
            </div>
            {!gruppi.length ? <p className="mt-4 text-sm text-mist">{t("Nessun pezzo con questo filtro.")}</p> : null}
          </>
        ) : null}
      </div>

    </div>
  );
}

/**
 * Un reparto: in testa il nome, quanti pezzi ha e come sta; sotto, quando è aperto, i suoi pezzi dal più urgente.
 * `fisso` = aperto senza tasto (pochi pezzi in tutto, oppure un filtro o una ricerca in corso).
 */
function RepartoDelRegistro({
  gruppo,
  filtrato,
  fisso,
  aperto,
  onApri,
  onNuovo,
}: {
  gruppo: Gruppo;
  filtrato: boolean;
  fisso: boolean;
  aperto: boolean;
  onApri: () => void;
  onNuovo: (pezzo: InterventoAttrezzatura) => void;
}) {
  const t = useT();
  const testa = useRef<HTMLDivElement>(null);
  const { reparto, suoi, visti } = gruppo;
  const elenco = filtrato ? visti : suoi;
  const scaduti = suoi.filter((p) => p.stato === "scaduta").length;
  const attenzione = suoi.filter((p) => p.stato === "revisione" || p.stato === "in-scadenza").length;
  const inUso = suoi.filter((p) => p.stato !== "fuori").length;
  const luce = !suoi.length ? "bg-mist/40" : scaduti ? "bg-danger" : attenzione ? "bg-warning-fill" : inUso ? "bg-emerald-400" : "bg-mist/50";
  const riassunto = !suoi.length
    ? ""
    : scaduti
      ? scaduti === 1
        ? t("1 scaduto")
        : t("{n} scaduti", { n: scaduti })
      : attenzione
        ? attenzione === 1
          ? t("1 da sistemare")
          : t("{n} da sistemare", { n: attenzione })
        : inUso
          ? t("In regola")
          : t("Fuori servizio");
  const conto = elenco.length === 0 ? t("Nessun pezzo") : elenco.length === 1 ? t("1 pezzo") : t("{n} pezzi", { n: elenco.length });
  const idElenco = `reparto-${reparto.id}`;
  const dentro = (
    <>
      <span className={`size-3.5 shrink-0 rounded-full ${luce}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={`block text-base font-medium ${suoi.length ? "" : "text-mist"}`}>{t(reparto.nome)}</span>
        <span className="block text-xs text-mist">{conto}</span>
      </span>
      {riassunto && !filtrato ? <span className={`shrink-0 text-sm ${scaduti ? "text-danger" : attenzione ? "text-warning" : "text-mist"}`}>{riassunto}</span> : null}
    </>
  );
  const apribile = !fisso && suoi.length > 0;

  // Aprendo un reparto quello aperto prima si chiude e la pagina si accorcia: la testa di questo resta sotto gli occhi.
  useEffect(() => {
    if (aperto && apribile) testa.current?.scrollIntoView({ block: "nearest" });
  }, [aperto, apribile]);

  return (
    <section aria-label={t(reparto.nome)}>
      <div ref={testa} className="scroll-mt-24">
        {apribile ? (
          <h2>
            <button
              type="button"
              onClick={onApri}
              aria-expanded={aperto}
              aria-controls={idElenco}
              className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left ${aperto ? "border-lagoon/60 bg-lagoon/10" : "border-line bg-deep"}`}
            >
              {dentro}
              <ChevronDown className={`size-4 shrink-0 text-mist transition-transform ${aperto ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </h2>
        ) : (
          <h2 className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 py-3 ${suoi.length ? "border-line bg-deep" : "border-dashed border-line"}`}>{dentro}</h2>
        )}
      </div>
      {aperto && elenco.length ? (
        <ul id={idElenco} className="mb-2 ml-2 mt-2.5 grid grid-cols-1 gap-2.5 border-l border-line pl-3">
          {elenco.map((pezzo) => (
            <li key={pezzo.chiave}>
              <SchedaPezzo pezzo={pezzo} onNuovo={() => onNuovo(pezzo.ultimo)} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function SchedaPezzo({ pezzo, onNuovo }: { pezzo: Pezzo; onNuovo: () => void }) {
  const t = useT();
  const u = pezzo.ultimo;
  const colore = pezzo.stato === "scaduta" ? "text-danger" : pezzo.stato === "in-scadenza" || pezzo.stato === "revisione" ? "text-warning" : "text-mist";
  return (
    <details className={`group rounded-2xl border bg-deep ${pezzo.stato === "scaduta" ? "border-danger/60" : "border-line"}`}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3">
        <span className={`size-2.5 shrink-0 rounded-full ${LUCE[pezzo.stato]}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={`line-clamp-2 text-sm font-medium ${pezzo.stato === "fuori" ? "text-mist line-through" : ""}`}>{nomeNelReparto({ ...u, note: noteDelPezzo(pezzo) })}</span>
          <span className="block text-xs text-mist">
            {u.matricola ? t("Matricola {n}", { n: u.matricola }) : ""}
            {u.matricola && u.proprieta ? " · " : ""}
            {u.proprieta ? <span className="whitespace-nowrap">{t(proprietaLeggibile(u.proprieta))}</span> : null}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-xs ${colore}`}>{t(SCRITTA[pezzo.stato])}</span>
          {u.scadenza && pezzo.stato !== "fuori" ? <span className="block text-sm tabular-nums">{formatDay(u.scadenza)}</span> : null}
        </span>
        <ChevronDown className="size-4 shrink-0 text-mist transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-line px-4 pb-4 pt-3">
        <p className="text-xs uppercase tracking-widest text-mist">{pezzo.storia.length === 1 ? t("1 intervento") : t("{n} interventi", { n: pezzo.storia.length })}</p>
        <ul className="mt-2 divide-y divide-line/70">
          {pezzo.storia.map((item) => (
            <li key={item.id}>
              <Link to="/scheda/$id" params={{ id: String(item.id) }} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block text-sm">
                    {item.dataIntervento ? formatDay(item.dataIntervento) : "—"} · {t(item.tipo || "Intervento")}
                  </span>
                  <span className="block truncate text-xs text-mist">
                    {[item.officina, item.registratoDa ? t("registrato da {nome}", { nome: item.registratoDa }) : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={`shrink-0 text-xs ${item.esito === "Idoneo" ? "text-lagoon" : item.esito ? "text-warning" : "text-mist"}`}>{item.esito ? t(item.esito) : "—"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {u.dataAcquisto ? <p className="mt-2 text-xs text-mist">{t("In servizio dal {data}", { data: formatDay(u.dataAcquisto) })}</p> : null}
        <button type="button" onClick={onNuovo} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-lagoon text-sm text-lagoon">
          <Plus className="size-4" aria-hidden />
          {t("Nuovo intervento su questo pezzo")}
        </button>
      </div>
    </details>
  );
}
