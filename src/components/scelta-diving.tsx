import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Map as IconaMappa } from "lucide-react";
import { ClubLogo } from "@/components/club-logo";
import { MappaLuoghi, type LuogoSullaMappa } from "@/components/dive-map";
import { chiaveLuogo } from "@/lib/citta-posizione";
import { posizioniDiving, type LuogoDiving } from "@/lib/mappa-diving.functions";
import { useT } from "@/lib/i18n";
import type { DivingScelta } from "@/lib/fondale.functions";
import { FoglioBasso } from "@/components/foglio-basso";

/** Oltre questo numero la lista completa non si mostra: si cerca. */
const TUTTI_FINO_A = 8;

/** Minuscole e senza accenti, per cercare «liguria» e trovare «Liguria». */
export function piega(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Paese · provincia o regione, come lo ha scritto il titolare nei Dati del diving. */
export function luogoDiving(item: Pick<DivingScelta, "sede" | "citta" | "provincia">): string {
  const base = (item.citta || item.sede || "").trim();
  const provincia = (item.provincia || "").trim();
  if (base && provincia && !piega(base).includes(piega(provincia))) return `${base} · ${provincia}`;
  return base || provincia;
}

function corrisponde(item: DivingScelta, q: string): boolean {
  return piega(`${item.nome} ${item.citta} ${item.provincia} ${item.sede}`).includes(q);
}

type Stile = {
  scelto: string;
  riga: string;
  rigaAttiva: string;
  nome: string;
  luogo: string;
  etichetta: string;
  campo: string;
  cambia: string;
};

const STILI: Record<"app" | "carta", Stile> = {
  app: {
    scelto: "border-lagoon bg-surface",
    riga: "border-line bg-deep",
    rigaAttiva: "border-lagoon bg-surface",
    nome: "text-foam",
    luogo: "text-mist",
    etichetta: "text-xs uppercase tracking-widest text-mist",
    campo: "min-h-12 w-full rounded-full border border-line bg-abyss px-4 text-base text-foam outline-none focus-visible:border-lagoon",
    cambia: "text-lagoon",
  },
  carta: {
    scelto: "border-2 border-lagoon bg-white",
    riga: "border-rule",
    rigaAttiva: "border-lagoon bg-white",
    nome: "text-ink",
    luogo: "text-ink-soft",
    etichetta: "text-xs text-ink-soft",
    campo: "min-h-11 w-full border-0 border-b border-rule bg-transparent text-ink outline-none focus-visible:border-lagoon",
    cambia: "text-lagoon",
  },
};

/**
 * La scelta del diving, uguale in Moduli e dentro il modulo:
 * il diving scelto in cima con «Cambia»; per cambiarlo, prima i tuoi diving (quelli già usati), poi la ricerca per nome, paese o regione.
 * In Moduli fa anche da elenco dei diving (27/12/2026, prima era la pagina «Cerca Diving»):
 * «Solo con barca», «Vedi tutti», i contatti del diving scelto e «Invitalo».
 * Dal 2/1/2027 anche «Mappa»: un pallino per paese; al tocco, sotto, i diving di quel paese.
 */
export function SceltaDiving({
  lista,
  scelto,
  onScegli,
  recenti = [],
  stile = "app",
  nota,
  attenuato,
  ordina,
}: {
  lista: DivingScelta[] | null;
  scelto: number | "";
  onScegli: (id: number) => void;
  /** id dei diving già usati, dal più recente */
  recenti?: number[];
  stile?: "app" | "carta";
  /** riga in più sotto il nome (per esempio «non riceve ancora i questionari») */
  nota?: (item: DivingScelta) => ReactNode;
  attenuato?: (item: DivingScelta) => boolean;
  ordina?: (a: DivingScelta, b: DivingScelta) => number;
}) {
  const t = useT();
  const s = STILI[stile];
  const [aperto, setAperto] = useState(false);
  const [cerca, setCerca] = useState("");
  const [soloBarca, setSoloBarca] = useState(false);
  const [tutti, setTutti] = useState(false);
  // la mappa dei diving: i paesi arrivano quando la si apre; quelli mai cercati prima arrivano a gruppi di tre
  const [mappa, setMappa] = useState(false);
  const [luoghi, setLuoghi] = useState<LuogoDiving[] | null>(null);
  const [cercoLuoghi, setCercoLuoghi] = useState(false);
  const [fuoriMappa, setFuoriMappa] = useState(false);
  const [mappaKo, setMappaKo] = useState(false);
  const [posti, setPosti] = useState<string[]>([]);

  useEffect(() => {
    if (!mappa) return;
    let vivo = true;
    setMappaKo(false);
    setCercoLuoghi(true);
    void (async () => {
      let prima = Number.POSITIVE_INFINITY;
      for (let giro = 0; giro < 12 && vivo; giro += 1) {
        try {
          const esito = await posizioniDiving();
          if (!vivo) return;
          setLuoghi(esito.luoghi);
          setFuoriMappa(esito.fuori > 0 || esito.mancano > 0);
          // finito, oppure la ricerca dei luoghi è ferma: non si insiste
          if (esito.mancano === 0 || esito.mancano >= prima) break;
          prima = esito.mancano;
        } catch {
          if (vivo) setMappaKo(true);
          break;
        }
      }
      if (vivo) setCercoLuoghi(false);
    })();
    return () => {
      vivo = false;
    };
  }, [mappa]);

  if (lista === null) return <p className={`mt-2 text-sm ${s.luogo}`}>{t("Carico…")}</p>;
  if (lista.length === 0) return <p className={`mt-2 text-sm ${s.luogo}`}>{t("Nessun diving affiliato, per ora.")}</p>;

  const corrente = lista.find((item) => item.id === scelto) ?? null;

  const riga = (item: DivingScelta, chiudi: boolean) => {
    const posto = luogoDiving(item);
    const extra = nota?.(item);
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => {
            onScegli(item.id);
            if (chiudi) {
              setAperto(false);
              setCerca("");
              setPosti([]);
            }
          }}
          className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${item.id === scelto ? s.rigaAttiva : s.riga} ${attenuato?.(item) ? "opacity-60" : ""}`}
        >
          <ClubLogo id={item.id} hasLogo={item.hasLogo} name={item.nome} className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
          <span className="min-w-0">
            <span className={`block text-sm font-medium ${s.nome}`}>{item.nome}</span>
            {posto ? <span className={`block truncate text-xs ${s.luogo}`}>{posto}</span> : null}
            {extra}
          </span>
        </button>
      </li>
    );
  };

  const cartaScelto = (corrente: DivingScelta) => {
    const posto = luogoDiving(corrente);
    const extra = nota?.(corrente);
    return (
      <div className={`mt-2 flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 ${s.scelto}`}>
        <ClubLogo id={corrente.id} hasLogo={corrente.hasLogo} name={corrente.nome} className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
        <span className="min-w-0 flex-1">
          <span className={`block text-base font-medium ${s.nome}`}>{corrente.nome}</span>
          {posto ? <span className={`block truncate text-xs ${s.luogo}`}>{posto}</span> : null}
          {extra}
        </span>
        {lista.length > 1 ? (
          <button type="button" onClick={() => setAperto(true)} className={`min-h-11 shrink-0 px-2 text-sm font-medium underline-offset-2 hover:underline ${s.cambia}`}>
            {t("Cambia")}
          </button>
        ) : null}
      </div>
    );
  };
  if (corrente && !aperto && stile !== "app") return cartaScelto(corrente);

  const q = piega(cerca);
  const ordinati = ordina ? [...lista].sort(ordina) : lista;
  // «Solo con barca» serve solo in Moduli, e solo se nell'elenco ci sono diving con la barca e diving senza
  const filtroBarca = stile === "app" && lista.some((item) => item.mezzoNautico) && lista.some((item) => !item.mezzoNautico);
  const passa = (item: DivingScelta) => !(filtroBarca && soloBarca) || item.mezzoNautico;
  // la mappa segue la ricerca e «Solo con barca»: un pallino per ogni paese con almeno un diving rimasto
  const conMappa = stile === "app" && lista.length > 1;
  const rimasti = new Set((q ? ordinati.filter((item) => corrisponde(item, q)) : ordinati).filter(passa).map((item) => item.id));
  const paesi = (luoghi ?? []).map((luogo) => ({ luogo, chiave: chiaveLuogo(luogo), ids: luogo.ids.filter((id) => rimasti.has(id)) })).filter((voce) => voce.ids.length);
  const sullaMappa: LuogoSullaMappa[] = paesi.map(({ luogo, chiave, ids }) => ({ chiave, nome: luogo.nome, lat: luogo.lat, lon: luogo.lon, quanti: ids.length }));
  const nomePaese = (chiave: string) => paesi.find((voce) => voce.chiave === chiave)?.luogo.nome ?? "";
  // un pallino di paesi vicini (Numana e Sirolo visti da lontano) sceglie tutti i suoi paesi
  const toccati = conMappa && mappa ? paesi.filter((voce) => posti.includes(voce.chiave)) : [];
  const paese = toccati.length ? { nome: nomePaese(posti.find((chiave) => toccati.some((voce) => voce.chiave === chiave)) ?? ""), piu: toccati.length > 1, ids: toccati.flatMap((voce) => voce.ids) } : null;
  const tuoi = q || paese
    ? []
    : recenti
        .map((id) => lista.find((item) => item.id === id))
        .filter((item): item is DivingScelta => Boolean(item))
        .filter(passa)
        .slice(0, 3);
  const pochi = lista.length <= TUTTI_FINO_A;
  // senza scrivere niente l'elenco intero si vede se i diving sono pochi, con «Vedi tutti» o con «Solo con barca»
  const elenco = pochi || tutti || (filtroBarca && soloBarca);
  const trovati = paese
    ? ordinati.filter((item) => paese.ids.includes(item.id))
    : (q ? ordinati.filter((item) => corrisponde(item, q)) : elenco ? ordinati.filter((item) => !tuoi.includes(item)) : []).filter(passa);

  const scelta = (
    <div className={stile === "app" && corrente ? "" : "mt-2"}>
      {tuoi.length ? (
        <>
          <p className={s.etichetta}>{t("I tuoi diving")}</p>
          <ul className="mt-2 space-y-2">{tuoi.map((item) => riga(item, true))}</ul>
        </>
      ) : null}
      <input
        type="search"
        value={cerca}
        onChange={(event) => setCerca(event.target.value)}
        placeholder={t("Cerca per nome, paese o regione")}
        aria-label={t("Cerca per nome, paese o regione")}
        className={`${tuoi.length ? "mt-4" : ""} ${s.campo}`}
      />
      {filtroBarca || conMappa ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {filtroBarca ? (
            <button
              type="button"
              aria-pressed={soloBarca}
              className={soloBarca ? "min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" : "min-h-11 rounded-full border border-line px-4 text-sm"}
              onClick={() => setSoloBarca((v) => !v)}
            >
              {t("Solo con barca")}
            </button>
          ) : null}
          {conMappa ? (
            <button
              type="button"
              aria-pressed={mappa}
              className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm ${mappa ? "bg-lagoon font-medium text-ink" : "border border-line"}`}
              onClick={() => {
                setMappa((v) => !v);
                setPosti([]);
              }}
            >
              <IconaMappa className="size-4" aria-hidden />
              {t("Mappa")}
            </button>
          ) : null}
        </div>
      ) : null}
      {conMappa && mappa ? (
        <div className="mt-3">
          <MappaLuoghi
            luoghi={sullaMappa}
            scelti={toccati.map((voce) => voce.chiave)}
            onScegli={(chiavi) => setPosti((correnti) => (correnti.length === chiavi.length && chiavi.every((chiave) => correnti.includes(chiave)) ? [] : chiavi))}
            descrivi={(chiavi, quanti) =>
              chiavi.length > 1
                ? t("{posto} e dintorni: {n} diving", { posto: nomePaese(chiavi[0]), n: quanti })
                : quanti === 1
                  ? t("{posto}: un diving", { posto: nomePaese(chiavi[0]) })
                  : t("{posto}: {n} diving", { posto: nomePaese(chiavi[0]), n: quanti })
            }
            etichetta={t("Mappa dei diving")}
          />
          <p className="mt-2 text-xs text-mist" role="status">
            {mappaKo
              ? t("La mappa dei diving non si apre. Riprova tra poco.")
              : cercoLuoghi || luoghi === null
                ? t("Cerco dove stanno i diving…")
                : sullaMappa.length
                  ? t("Tocca un punto: sotto vedi i diving di quel posto.")
                  : t("Nessun diving da mostrare sulla mappa.")}
            {!mappaKo && !cercoLuoghi && luoghi !== null && fuoriMappa ? ` ${t("Alcuni diving non sono sulla mappa: cercali per nome.")}` : ""}
          </p>
        </div>
      ) : null}
      {paese ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className={s.etichetta}>{paese.piu ? t("Diving a {posto} e dintorni", { posto: paese.nome }) : t("Diving a {posto}", { posto: paese.nome })}</p>
          <button type="button" className="min-h-11 shrink-0 text-sm text-lagoon underline-offset-2 hover:underline" onClick={() => setPosti([])}>
            {t("Tutti i posti")}
          </button>
        </div>
      ) : null}
      {trovati.length ? <ul className={`${paese ? "" : "mt-2 "}space-y-2`}>{trovati.map((item) => riga(item, true))}</ul> : null}
      {q && !paese && !trovati.length ? <p className={`mt-2 text-sm ${s.luogo}`}>{t("Nessun diving trovato. Prova col paese o la regione.")}</p> : null}
      {!q && !paese && !elenco ? (
        <p className={`mt-2 text-xs ${s.luogo}`}>
          {t("Scrivi per cercare tra {n} diving.", { n: lista.length })}
          {stile === "app" ? (
            <button type="button" className="ml-2 min-h-11 text-sm text-lagoon underline-offset-2 hover:underline" onClick={() => setTutti(true)}>
              {t("Vedi tutti")}
            </button>
          ) : null}
        </p>
      ) : null}
      {stile === "app" ? <Invitalo /> : null}
      {corrente ? (
        <button
          type="button"
          onClick={() => {
            setAperto(false);
            setCerca("");
            setPosti([]);
          }}
          className={`mt-2 min-h-11 text-sm ${s.luogo} underline-offset-2 hover:underline`}
        >
          {t("Resta su {nome}", { nome: corrente.nome })}
        </button>
      ) : null}
    </div>
  );
  // in Moduli, «Cambia» apre la scelta in un foglio dal basso e il diving scelto resta al suo posto, con i suoi contatti sotto
  if (stile === "app" && corrente) {
    return (
      <>
        {cartaScelto(corrente)}
        <ContattiDiving item={corrente} />
        <FoglioBasso
          aperto={aperto}
          onChiudi={() => {
            setAperto(false);
            setCerca("");
            setPosti([]);
          }}
          titolo={t("Scegli il diving")}
        >
          {scelta}
        </FoglioBasso>
      </>
    );
  }
  return scelta;
}

/** Telefono, email e sito del diving scelto, come li ha scritti il titolare nei Dati del diving. */
function ContattiDiving({ item }: { item: DivingScelta }) {
  const t = useT();
  const web = sitoUrl(item.sito || "");
  const mail = emailOk(item.email || "");
  const tel = (item.telefono || "").trim();
  return (
    <details className="group text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 px-1 text-lagoon [&::-webkit-details-marker]:hidden">
        {t("Contatti del diving")}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="rounded-xl border border-line bg-deep px-3 py-2">
        <p className="text-xs text-mist">{item.mezzoNautico ? t("Con barca") : t("Senza barca, da riva")}</p>
        {tel ? (
          <a href={`tel:${tel.replace(/[^\d+]/g, "")}`} className="flex min-h-11 items-center text-sm text-lagoon">
            {tel}
          </a>
        ) : null}
        {mail ? (
          <a href={`mailto:${mail}`} className="flex min-h-11 items-center break-all text-sm text-lagoon">
            {mail}
          </a>
        ) : null}
        {web ? (
          <a href={web} target="_blank" rel="noreferrer" className="flex min-h-11 items-center break-all text-sm text-lagoon">
            {etichettaSito(web)}
          </a>
        ) : null}
        {!tel && !mail && !web ? <p className="mt-1 text-sm text-mist">{t("Questo diving non ha ancora scritto i suoi contatti.")}</p> : null}
      </div>
    </details>
  );
}

/** 26/12/2026: il diving del sub non c'è ancora: glielo fa conoscere lui. */
function Invitalo() {
  const t = useT();
  const [nota, setNota] = useState("");
  return (
    <div className="mt-4 rounded-xl border border-line px-3 py-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-mist">{t("Il tuo diving non c'è?")}</p>
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-full border border-lagoon px-4 text-sm text-lagoon"
          onClick={() => {
            const testo = t("Usiamo Tritone per logbook, moduli e documenti delle immersioni. Lo provate anche voi? https://tritoneapp.it");
            if (typeof navigator.share === "function") void navigator.share({ text: testo }).catch(() => undefined);
            else {
              void navigator.clipboard.writeText(testo);
              setNota(t("Messaggio copiato: mandalo al tuo diving."));
            }
          }}
        >
          {t("Invitalo")}
        </button>
      </div>
      {nota ? (
        <p className="mt-1 text-sm text-warning" role="status">
          {nota}
        </p>
      ) : null}
    </div>
  );
}

function emailOk(value: string): string {
  const mail = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? mail : "";
}

function sitoUrl(value: string): string {
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) return "";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (!url.hostname.includes(".")) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function etichettaSito(url: string): string {
  try {
    const parsed = new URL(url);
    const path = `${parsed.pathname}${parsed.search}`.replace(/\/$/, "");
    return `${parsed.hostname.replace(/^www\./, "")}${path === "/" ? "" : path}`;
  } catch {
    return url;
  }
}
