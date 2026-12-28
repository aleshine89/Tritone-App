import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Anchor, Eye, MapPinned, Navigation, Thermometer, Waves } from "lucide-react";
import { AppFrame, useFondale } from "@/components/app-frame";
import { SegnoPro } from "@/components/segno-pro";
import { DiveMap } from "@/components/dive-map";
import { cercaCosta, contestoMare, leggiMare, type ContestoMare, type GiornoMare, type LetturaMare, type LuogoCosta } from "@/lib/mare.functions";
import { messaggioErrore, useT } from "@/lib/i18n";
import { localeFormato, numero } from "@/lib/format";
import { faseLuna, fraseMuta, luna, sole } from "@/lib/sole";

const testo = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const coordinata = (v: unknown, limite: number) => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) && Math.abs(n) <= limite ? String(n) : undefined;
};

export const Route = createFileRoute("/condizioni")({
  // Dalla scheda di un punto d'immersione: «Condizioni del punto» apre il mare di quel punto.
  validateSearch: (search: Record<string, unknown>): { lat?: string; lon?: string; nome?: string } => ({
    lat: coordinata(search.lat, 90),
    lon: coordinata(search.lon, 180),
    nome: testo(search.nome, 80),
  }),
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <Condizioni />
    </AppFrame>
  );
}

/**
 * I posti guardati di recente restano sul telefono (27/12/2026): la pagina riapre sull'ultimo,
 * e gli altri sono a un tocco. «mappa» è un punto toccato sulla mappa (senza nome), «diving» il posto del proprio diving.
 */
type PostoVisto = { nome: string; lat: number; lon: number; tipo?: "mappa" | "diving"; quando?: number };
const QUANTI_VISTI = 4;

function leggiVisti(chiave: string): PostoVisto[] {
  if (!chiave || typeof window === "undefined") return [];
  try {
    const dato: unknown = JSON.parse(localStorage.getItem(chiave) ?? "[]");
    if (!Array.isArray(dato)) return [];
    return (dato as PostoVisto[])
      .filter((v) => Boolean(v) && typeof v.nome === "string" && Number.isFinite(v.lat) && Number.isFinite(v.lon) && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180)
      .map((v) => ({ nome: v.nome.slice(0, 120), lat: v.lat, lon: v.lon, tipo: v.tipo === "mappa" || v.tipo === "diving" ? v.tipo : undefined, quando: Number.isFinite(v.quando) ? Number(v.quando) : 0 }))
      .slice(0, QUANTI_VISTI);
  } catch {
    return [];
  }
}

/** Due letture dello stesso tratto di mare: meno di un chilometro circa. */
function stessoPosto(a: { lat: number; lon: number }, b: { lat: number; lon: number }): boolean {
  return Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;
}

/** L'ultimo posto guardato: quello con l'ora più recente. */
function ultimoTra(lista: PostoVisto[]): PostoVisto | undefined {
  return lista.reduce<PostoVisto | undefined>((meglio, v) => (!meglio || (v.quando ?? 0) > (meglio.quando ?? 0) ? v : meglio), undefined);
}

/**
 * Aggiunge un posto a quelli ricordati. Se c'è già resta dov'è (le scorciatoie non saltano sotto il dito)
 * e tiene il nome migliore: il diving vince sul nome cercato, il nome cercato vince sul punto della mappa.
 */
function conPostoVisto(vecchi: PostoVisto[], nuovo: PostoVisto, adesso: number): PostoVisto[] {
  const voce: PostoVisto = { ...nuovo, quando: adesso };
  const qui = vecchi.findIndex((v) => stessoPosto(v, nuovo));
  if (qui >= 0) {
    const vecchio = vecchi[qui];
    const tieni = vecchio.tipo === "diving" ? nuovo.tipo !== "diving" : vecchio.tipo !== "mappa" && nuovo.tipo === "mappa";
    return vecchi.map((v, i) => (i === qui ? (tieni ? { ...vecchio, quando: adesso } : voce) : v));
  }
  // un solo «Punto sulla mappa» e un solo posto del diving: il nuovo prende il posto del vecchio
  const stessoTipo = nuovo.tipo ? vecchi.findIndex((v) => v.tipo === nuovo.tipo) : -1;
  if (stessoTipo >= 0) return vecchi.map((v, i) => (i === stessoTipo ? voce : v));
  const lista = [voce, ...vecchi];
  while (lista.length > QUANTI_VISTI) {
    // esce quello guardato da più tempo
    let fuori = 1;
    for (let i = 2; i < lista.length; i += 1) if ((lista[i].quando ?? 0) < (lista[fuori].quando ?? 0)) fuori = i;
    lista.splice(fuori, 1);
  }
  return lista;
}

function dataCorta(giorno: string): string {
  return new Date(`${giorno}T12:00:00`).toLocaleDateString(localeFormato(), { day: "numeric", month: "short" }).replace(".", "");
}

function etichettaGiorno(giorno: string): string {
  const data = new Date(`${giorno}T12:00:00`);
  return data.toLocaleDateString(localeFormato(), { weekday: "short" }).replace(".", "");
}

function direzioneDa(gradi: number): string {
  const nomi = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  const indice = Math.round((((gradi % 360) + 360) % 360) / 45) % 8;
  return nomi[indice];
}

function versoParole(gradi: number): string {
  const nomi = ["nord", "nord-est", "est", "sud-est", "sud", "sud-ovest", "ovest", "nord-ovest"];
  const indice = Math.round((((gradi % 360) + 360) % 360) / 45) % 8;
  return nomi[indice];
}

function Condizioni() {
  const t = useT();
  const frame = useFondale();
  const search = Route.useSearch();
  // Base: il mare di oggi. Pro: i sette giorni con voto e visibilità stimata.
  const pro = frame.abbonamento.proAperto;
  const [testo, setTesto] = useState("");
  const [luoghi, setLuoghi] = useState<LuogoCosta[]>([]);
  const [nome, setNome] = useState("");
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [scelto, setScelto] = useState<string | null>(null);
  const [lettura, setLettura] = useState<LetturaMare | null>(null);
  const [contesto, setContesto] = useState<ContestoMare | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);
  // Ogni lettura ha il suo numero: una risposta lenta di un punto scelto prima non prende il posto di quella nuova.
  const ultimaLettura = useRef(0);
  const chiaveVisti = frame.profile?.userId ? `tritone-mare-visti-${frame.profile.userId}` : "";
  const [visti, setVisti] = useState<PostoVisto[]>([]);

  function ricorda(nuovo: PostoVisto) {
    if (!chiaveVisti) return;
    const lista = conPostoVisto(leggiVisti(chiaveVisti), nuovo, Date.now());
    setVisti(lista);
    try {
      localStorage.setItem(chiaveVisti, JSON.stringify(lista));
    } catch {
      // telefono pieno o memoria chiusa: la pagina va lo stesso, solo non ricorda
    }
  }

  async function leggi(puntoLat: number, puntoLon: number, etichetta: string, giornoPreferito?: string, tipo?: PostoVisto["tipo"]) {
    const mia = (ultimaLettura.current += 1);
    setNome(etichetta);
    setLat(puntoLat.toFixed(5));
    setLon(puntoLon.toFixed(5));
    setScelto(null);
    setAttesa(true);
    setErrore(null);
    setLuoghi([]);
    try {
      const esito = await leggiMare({ data: { lat: puntoLat, lon: puntoLon } });
      if (mia !== ultimaLettura.current) return;
      setLettura(esito);
      if (esito.copertura) ricorda({ nome: tipo === "mappa" ? "" : etichetta, lat: puntoLat, lon: puntoLon, tipo });
      const trovato = giornoPreferito && esito.giorni.some((voce) => voce.giorno === giornoPreferito);
      setScelto(trovato ? giornoPreferito : esito.giorni[2]?.giorno ?? esito.giorni[0]?.giorno ?? null);
    } catch (reason) {
      if (mia !== ultimaLettura.current) return;
      setLettura(null);
      setErrore(messaggioErrore(reason, "Non riesco a leggere il mare adesso."));
    } finally {
      if (mia === ultimaLettura.current) setAttesa(false);
    }
  }

  useEffect(() => {
    let live = true;
    const dalPunto = search.lat !== undefined && search.lon !== undefined;
    const ricordati = leggiVisti(chiaveVisti);
    setVisti(ricordati);
    // Senza un'uscita o un viaggio in arrivo, la pagina riapre sull'ultimo posto guardato.
    const ultimoVisto = () => {
      const ultimo = ultimoTra(ricordati);
      if (!live || dalPunto || !ultimo) return;
      void leggi(ultimo.lat, ultimo.lon, ultimo.tipo === "mappa" || !ultimo.nome ? t("Punto sulla mappa") : ultimo.nome, undefined, ultimo.tipo);
    };
    if (dalPunto) void leggi(Number(search.lat), Number(search.lon), search.nome ?? t("Punto sulla mappa"), undefined, search.nome ? undefined : "mappa");
    void contestoMare()
      .then(async (ctx) => {
        if (!live) return;
        setContesto(ctx);
        if (dalPunto) return;
        if (!ctx.luogo) return ultimoVisto();
        const lista = await cercaCosta({ data: { q: ctx.luogo } }).catch(() => [] as LuogoCosta[]);
        if (!live) return;
        if (!lista[0]) return ultimoVisto();
        await leggi(lista[0].lat, lista[0].lon, lista[0].nome, ctx.giorno);
      })
      .catch(() => ultimoVisto());
    return () => {
      live = false;
    };
    // Una volta, all'apertura: se c'è un'uscita o un viaggio, il mare si apre lì; altrimenti sull'ultimo posto visto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Il mare davanti al proprio diving: la città scritta nei dati del diving. */
  function apriDiving() {
    const diving = contesto?.diving;
    if (!diving) return;
    setAttesa(true);
    setErrore(null);
    void cercaCosta({ data: { q: diving.luogo } })
      .then((lista) => {
        if (!lista[0]) {
          setAttesa(false);
          setErrore(t("Nessun luogo trovato."));
          return;
        }
        return leggi(lista[0].lat, lista[0].lon, lista[0].nome, undefined, "diving");
      })
      .catch((reason: unknown) => {
        setAttesa(false);
        setErrore(messaggioErrore(reason, "Ricerca non riuscita."));
      });
  }

  function scegliTesto() {
    const coordinate = testo.trim().match(/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/);
    if (coordinate) {
      const puntoLat = Number(coordinate[1]);
      const puntoLon = Number(coordinate[2]);
      if (Math.abs(puntoLat) <= 90 && Math.abs(puntoLon) <= 180) {
        void leggi(puntoLat, puntoLon, t("Punto sulla mappa"), undefined, "mappa");
        return;
      }
    }
    setAttesa(true);
    setErrore(null);
    void cercaCosta({ data: { q: testo.trim() } })
      .then((lista) => {
        setLuoghi(lista);
        if (!lista.length) setErrore(t("Nessun luogo trovato."));
      })
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Ricerca non riuscita.")))
      .finally(() => setAttesa(false));
  }

  // Le scorciatoie sotto la ricerca: il proprio diving e fino a tre posti guardati di recente.
  const qui = lat && lon ? { lat: Number(lat), lon: Number(lon) } : null;
  const recenti = visti.filter((v) => v.tipo !== "diving").slice(0, 3);
  const divingVisto = visti.find((v) => v.tipo === "diving");
  const scorciatoia = (attiva: boolean) =>
    `inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-4 text-sm transition ${attiva ? "border-lagoon bg-lagoon/10 text-lagoon" : "border-line bg-deep"}`;

  const oggi = lettura?.giorni.find((voce) => voce.giorno === frame.oggi) ?? lettura?.giorni[2] ?? lettura?.giorni[0] ?? null;
  const giorno = pro ? lettura?.giorni.find((voce) => voce.giorno === scelto) ?? null : oggi;

  return (
    <div className="mx-auto max-w-xl">
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{t("Condizioni marine")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Onde, acqua e trasparenza del punto che scegli.")}</p>
      <Link to="/punti" className="mt-3 flex min-h-12 items-center gap-3 rounded-2xl border border-lagoon/50 bg-deep px-3 text-sm">
        <MapPinned className="size-6 shrink-0 text-lagoon" strokeWidth={1.5} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{t("Mappa dei punti")}</span>
          <span className="block text-xs text-mist">{t("Tutti i punti d'immersione")}</span>
        </span>
        <span aria-hidden>›</span>
      </Link>

      <form
        className="mt-4 flex items-center gap-1 rounded-full border border-line bg-deep p-1 focus-within:border-lagoon shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_30px_-24px_rgba(0,0,0,0.9)]"
        onSubmit={(event) => {
          event.preventDefault();
          scegliTesto();
        }}
      >
        <input
          value={testo}
          onChange={(event) => setTesto(event.target.value)}
          aria-label={t("Spiaggia, città o coordinate")} placeholder={t("Spiaggia, città o coordinate")}
          className="min-h-11 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-mist"
        />
        <button type="submit" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink">{t("Cerca")}</button>
      </form>

      {contesto?.diving || recenti.length ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("Posti visti di recente")}>
          {contesto?.diving ? (
            <button
              type="button"
              className={scorciatoia(Boolean(qui && divingVisto && stessoPosto(qui, divingVisto)))}
              aria-pressed={Boolean(qui && divingVisto && stessoPosto(qui, divingVisto))}
              aria-label={t("Il tuo diving: {nome}", { nome: contesto.diving.nome })}
              onClick={apriDiving}
            >
              <Anchor className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="truncate">{contesto.diving.nome}</span>
            </button>
          ) : null}
          {recenti.map((posto) => {
            const attiva = Boolean(qui && stessoPosto(qui, posto));
            const etichetta = posto.tipo === "mappa" || !posto.nome ? t("Punto sulla mappa") : posto.nome;
            return (
              <button
                key={`${posto.lat},${posto.lon}`}
                type="button"
                className={scorciatoia(attiva)}
                aria-pressed={attiva}
                title={etichetta}
                onClick={() => void leggi(posto.lat, posto.lon, etichetta, undefined, posto.tipo)}
              >
                <span className="truncate">{etichetta.split(",")[0]}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {luoghi.length ? (
        <ul className="mt-3 grid gap-2">
          {luoghi.map((luogo) => (
            <li key={`${luogo.lat},${luogo.lon}`}>
              <button type="button" className="min-h-11 w-full rounded-2xl border border-line bg-deep px-3 text-left text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition active:border-lagoon" onClick={() => void leggi(luogo.lat, luogo.lon, luogo.nome)}>
                {luogo.nome}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4">
        <DiveMap
          lat={lat}
          lng={lon}
          onPick={(puntoLat, puntoLon) => {
            void leggi(Number(puntoLat), Number(puntoLon), t("Punto sulla mappa"), undefined, "mappa");
          }}
        />
      </div>

      {attesa ? <AttesaSatellite /> : null}
      {errore ? <Errore className="mt-4 text-sm">{errore}</Errore> : null}

      {lettura && !lettura.copertura ? <p className="mt-4 text-sm text-mist">{t("Per questo tratto di costa non ci sono dati.")}</p> : null}

      {giorno && lettura?.copertura ? (
        <div className="entra">
          <Testata giorno={giorno} nome={nome} contesto={contesto} pro={pro} />
          {pro ? null : (
            <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="mt-4 flex items-center gap-3 rounded-2xl border border-brass/50 bg-brass/10 px-4 py-3">
              <SegnoPro className="size-8" />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-brass">{t("I prossimi 7 giorni, il voto e la visibilità")}</span>
                <span className="mt-0.5 block text-xs text-mist">{t("Con Pro vedi quando conviene immergersi. Qui sotto il mare di oggi.")}</span>
              </span>
            </Link>
          )}
          {pro ? (
          <>
          <p className="mt-4 flex items-center justify-between text-xs text-mist">
            <span className="inline-flex items-center">{t("Voto del giorno, da 0 a 10")}<SegnoPro className="ml-1 size-4" /></span>
            <span className="text-brass">{t("★ il giorno migliore")}</span>
          </p>
          <div className="mt-1.5 grid grid-cols-7 gap-1">
            {lettura.giorni.map((voce) => {
              const attivo = voce.giorno === giorno.giorno;
              const migliore = voce.giorno === lettura.migliore && voce.punteggio != null;
              const colore = coloreVoto(voce.giudizio);
              const altezza = voce.punteggio == null ? 8 : Math.max(12, Math.round(voce.punteggio * 10));
              return (
                <button
                  key={voce.giorno}
                  type="button"
                  onClick={() => setScelto(voce.giorno)}
                  className={`relative rounded-2xl border px-0.5 py-2 text-center transition duration-200 ${attivo ? "-translate-y-1 border-lagoon bg-deep shadow-[0_16px_24px_-16px_rgba(94,234,212,0.7),inset_0_1px_0_rgba(255,255,255,0.2)]" : migliore ? "border-brass/70 bg-brass/10" : "border-line bg-deep/50 shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]"}`}
                >
                  {migliore ? <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-brass px-1 text-xs leading-4 text-ink" aria-label={t("il giorno migliore")}>★</span> : null}
                  <span className="block text-xs uppercase tracking-wide text-mist">{etichettaGiorno(voce.giorno)}</span>
                  <span className={`mt-0.5 block font-display text-sm leading-none ${colore}`}>{voce.punteggio != null ? numero(voce.punteggio) : "—"}</span>
                  <span className="mx-auto mt-1 flex h-8 w-1.5 items-end overflow-hidden rounded-full bg-abyss">
                    <span className={`block w-full rounded-full ${voce.giudizio === "no" ? "bg-danger" : voce.giudizio === "limite" ? "bg-warning-fill" : "bg-lagoon"}`} style={{ height: `${altezza}%` }} />
                  </span>
                </button>
              );
            })}
          </div>
          </>
          ) : null}
          <Dettaglio giorno={giorno} pro={pro} />
          <Memoria lettura={lettura} />
          <Cielo lat={lat} lon={lon} giorno={giorno} />
        </div>
      ) : null}

      <footer className="mt-8 border-t border-line/60 pt-3 text-xs leading-relaxed text-mist">
        <p>Generated using E.U. Copernicus Marine Service Information</p>
        <p className="mt-0.5 break-words">
          {(lettura?.doi ?? ["10.48670/mds-00373", "10.48670/mds-00359", "10.48670/moi-00279", "10.48670/mds-00358"]).map((doi) => (
            <a key={doi} href={`https://doi.org/${doi}`} className="mr-2 underline decoration-line underline-offset-2">{doi}</a>
          ))}
        </p>
      </footer>
    </div>
  );
}

function coloreVoto(giudizio: GiornoMare["giudizio"]): string {
  if (giudizio === "entra") return "text-lagoon";
  if (giudizio === "limite") return "text-warning";
  if (giudizio === "no") return "text-danger";
  return "text-mist";
}

function Testata({ giorno, nome, contesto, pro }: { giorno: GiornoMare; nome: string; contesto: ContestoMare | null; pro: boolean }) {
  const t = useT();
  const colore = giorno.giudizio ? coloreVoto(giorno.giudizio) : "text-mist";
  const frase = giorno.giudizio === "entra" ? t("Favorevole") : giorno.giudizio === "limite" ? t("Al limite") : giorno.giudizio === "no" ? t("Meglio no") : t("Dato mancante");
  const pillola =
    giorno.giudizio === "entra"
      ? "bg-lagoon/15 text-lagoon ring-lagoon/40"
      : giorno.giudizio === "limite"
        ? "bg-warning/15 text-warning ring-warning/40"
        : giorno.giudizio === "no"
          ? "bg-danger/15 text-danger ring-danger/40"
          : "bg-surface text-mist ring-line";
  const pallino = giorno.giudizio === "entra" ? "bg-lagoon" : giorno.giudizio === "limite" ? "bg-warning-fill" : giorno.giudizio === "no" ? "bg-danger" : "bg-mist";
  const voto = giorno.punteggio ?? 0;
  return (
    <section className="relative mt-4 overflow-hidden rounded-[28px] border border-lagoon/30 bg-deep px-4 py-5 shadow-[0_24px_40px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.16)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_80%_at_15%_0%,rgba(94,234,212,0.16),transparent_55%),radial-gradient(70%_60%_at_100%_100%,rgba(232,184,109,0.08),transparent_50%)]" />
      <OndaSfondo metri={giorno.onda} />
      <div className="relative flex items-center gap-4">
        {pro ? (
        <div className="relative size-32 shrink-0">
          <div className="absolute inset-2 rounded-full bg-abyss shadow-[inset_0_10px_18px_rgba(0,0,0,0.55),0_0_24px_rgba(94,234,212,0.18)]" />
          <svg viewBox="0 0 36 36" className="relative size-32 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="15" fill="none" className="text-line" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="18" cy="18" r="15" fill="none" className={colore} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(6, Math.round(voto * 10))} 100`} style={{ filter: "drop-shadow(0 0 4px currentColor)" }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`font-display text-4xl leading-none ${colore}`}>{giorno.punteggio != null ? numero(giorno.punteggio) : "—"}</span>
          </div>
        </div>
        ) : null}
        <div className="min-w-0">
          {nome ? <p className="truncate text-xs uppercase tracking-[0.16em] text-lagoon">{nome}</p> : null}
          <p className={`mt-1.5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xl font-semibold leading-tight ring-1 ${pillola}`}>
            <span className={`size-2.5 rounded-full ${pallino} shadow-[0_0_10px_currentColor]`} aria-hidden />
            {frase}
          </p>
          <p className="mt-1 text-xs leading-snug text-mist">{pro ? t("Il voto mette insieme onda, corrente e visibilità. Non è un via libera: decidi tu sul posto.") : t("Il mare di oggi. Non è un via libera: decidi tu sul posto.")}</p>
          {pro && giorno.vista != null ? <p className="mt-2 font-display text-4xl leading-none text-lagoon drop-shadow-[0_0_16px_rgba(94,234,212,0.45)]">~{giorno.vista} m</p> : null}
          {pro ? <p className="mt-1 text-xs text-mist">{t("Stima: parte dal satellite e cambia con l'onda prevista. Non è ciò che vedi sott'acqua.")}</p> : null}
        </div>
      </div>
      <div className="relative">
        <FraseTua giorno={giorno} contesto={contesto} />
      </div>
    </section>
  );
}

function Dettaglio({ giorno, pro }: { giorno: GiornoMare; pro: boolean }) {
  const t = useT();
  const vista = giorno.vista != null ? `~${giorno.vista} m` : "—";
  const notaVista = giorno.secchi != null
    ? t("Satellite ~{m} m, {g}", { m: giorno.secchi, g: dataCorta(giorno.secchiDel ?? giorno.giorno) })
    : giorno.vista != null
      ? t("Stima sull'onda prevista")
      : t("Non disponibile qui");
  const onda = giorno.onda == null
    ? "—"
    : [
        t("{m} m", { m: giorno.onda }),
        giorno.periodo != null ? t("{s} s", { s: giorno.periodo }) : "",
        giorno.direzione != null ? t(direzioneDa(giorno.direzione)) : "",
      ].filter(Boolean).join(" · ");
  const notaOnda = giorno.mare === "lunga" ? t("Onda lunga: il mare respira.") : giorno.mare === "corto" ? t("Mare corto: è più rotto.") : t("massima del giorno");
  const notaAcqua = [
    giorno.acqua18 != null ? t("a 18 m {g} °C", { g: giorno.acqua18 }) : "",
    giorno.acqua40 != null ? t("a 40 m {g} °C", { g: giorno.acqua40 }) : "",
  ].filter(Boolean).join(" · ");
  const corrente = giorno.corrente == null
    ? "—"
    : [t("{v} m/s", { v: giorno.corrente }), giorno.correnteVerso != null ? t(direzioneDa(giorno.correnteVerso)) : ""].filter(Boolean).join(" · ");
  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Cella icona={Waves} titolo={t("Onda")} valore={onda} nota={notaOnda}>
          <OndaLinea metri={giorno.onda} periodo={giorno.periodo} />
        </Cella>
        <Cella icona={Thermometer} titolo={t("Acqua")} valore={giorno.acqua != null ? `${numero(giorno.acqua)} °C` : "—"} nota={notaAcqua ? undefined : t("in superficie")}>
          <ColonnaAcqua superficie={giorno.acqua} metri18={giorno.acqua18} metri40={giorno.acqua40} />
        </Cella>
        <Cella icona={Navigation} titolo={t("Corrente")} valore={corrente} nota={giorno.correnteVerso != null ? t("dove va l'acqua") : undefined}>
          <Bussola gradi={giorno.correnteVerso} />
        </Cella>
        {pro ? (
          <Cella icona={Eye} titolo={t("Visibilità")} valore={vista} nota={notaVista} pro>
            <BarraVista metri={giorno.vista} />
          </Cella>
        ) : null}
      </div>
      {pro ? <p className="mt-2 text-xs leading-relaxed text-mist">{t("Nei giorni avanti è una stima, non una misura.")}</p> : null}
    </>
  );
}

function Memoria({ lettura }: { lettura: LetturaMare }) {
  const t = useT();
  if (lettura.memoriaN > 0 && lettura.memoriaMedia != null) {
    return <p className="mt-3 text-sm text-foam">{t("Le tue immersioni qui, media {m} m su {n}, correggono la stima.", { m: lettura.memoriaMedia, n: lettura.memoriaN })}</p>;
  }
  return <p className="mt-3 text-xs leading-relaxed text-mist">{t("Se nel logbook segni visibilità e punto, la stima successiva qui ne tiene conto.")}</p>;
}

function Cielo({ lat, lon, giorno }: { lat: string; lon: string; giorno: GiornoMare }) {
  const t = useT();
  const latN = Number(lat);
  const lonN = Number(lon);
  const luce = Number.isFinite(latN) && Number.isFinite(lonN) && lat !== "" ? sole(latN, lonN, giorno.giorno) : null;
  const fase = faseLuna(giorno.giorno);
  return (
    <div className="mt-3 rounded-[24px] border border-line bg-deep px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
      <div className="flex items-center gap-3">
        <DiscoLuna fase={fase} />
        <p className="text-sm text-foam">{t(luna(giorno.giorno))}</p>
      </div>
      <div className="mt-3 space-y-1 text-sm text-mist">
        {giorno.finestraDa != null && giorno.finestraA != null ? <p>{t("L'onda è più bassa tra le {da} e le {a}.", { da: giorno.finestraDa, a: giorno.finestraA })}</p> : null}
        {luce ? <p>{t("Il sole sorge alle {sorge} e tramonta alle {tramonta}.", { sorge: luce.sorge, tramonta: luce.tramonta })}</p> : null}
        {giorno.acqua != null ? <p>{t(fraseMuta(giorno.acqua), { g: giorno.acqua })}</p> : null}
        {giorno.acqua18 != null && (giorno.acqua == null || giorno.acqua - giorno.acqua18 >= 3) ? <p>{t("A 18 m l'acqua è a {g} °C.", { g: giorno.acqua18 })}</p> : null}
        {giorno.correnteVerso != null ? <p>{t("La corrente va verso {verso}.", { verso: t(versoParole(giorno.correnteVerso)) })}</p> : null}
      </div>
    </div>
  );
}

function FraseTua({ giorno, contesto }: { giorno: GiornoMare; contesto: ContestoMare | null }) {
  const t = useT();
  if (!contesto || giorno.onda == null) return null;
  const pezzi: string[] = [];
  if (contesto.uscita === "riva" && giorno.onda >= 0.8) pezzi.push(t("Onda {m} m: da riva è meglio no.", { m: giorno.onda }));
  else if (contesto.uscita === "barca" && giorno.onda >= 0.8 && giorno.giudizio !== "no") pezzi.push(t("Onda {m} m: da riva sarebbe alta, da barca si può entrare. Non è un via libera.", { m: giorno.onda }));
  else if (contesto.uscita === "barca" && giorno.giudizio === "no") pezzi.push(t("Anche da barca oggi è meglio no. Non è un via libera."));
  if (contesto.metri != null && contesto.metri <= 18 && (giorno.giudizio === "limite" || giorno.giudizio === "no")) {
    pezzi.push(t("Il brevetto arriva a {m} m: resta nei tuoi limiti.", { m: contesto.metri }));
  }
  if (!pezzi.length) return null;
  return <p className="mt-3 rounded-2xl border border-warning/40 bg-deep px-3 py-3 text-sm leading-relaxed text-warning shadow-[0_0_24px_-16px_#fcd34d]">{pezzi.join(" ")}</p>;
}

function Cella({ icona: Icon, titolo, valore, nota, children, pro = false }: { icona: typeof Waves; titolo: string; valore: string; nota?: string; children?: ReactNode; pro?: boolean }) {
  return (
    <article className="rounded-[22px] border border-line bg-deep px-3 py-3 shadow-[0_18px_28px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.12)]">
      <div className="flex items-center gap-2 text-mist">
        <span className="flex size-7 items-center justify-center rounded-full border border-lagoon/30 bg-abyss shadow-[0_0_12px_rgba(94,234,212,0.18)]">
          <Icon className="size-3.5 text-lagoon" strokeWidth={1.6} />
        </span>
        <h2 className="inline-flex items-center text-xs uppercase tracking-[0.14em]">{titolo}{pro ? <SegnoPro className="ml-1 size-4" /> : null}</h2>
      </div>
      <p className="mt-2 font-display text-lg leading-tight">{valore}</p>
      {children}
      {nota ? <p className="mt-1 text-xs leading-snug text-mist">{nota}</p> : null}
    </article>
  );
}

function OndaSfondo({ metri }: { metri: number | null }) {
  const amp = metri == null ? 6 : Math.min(16, 4 + metri * 5);
  const d = `M0 28 Q 40 ${28 - amp} 80 28 T 160 28 T 240 28 T 320 28 T 400 28 V 80 H 0 Z`;
  return (
    <svg viewBox="0 0 400 80" className="onda-sfondo pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full text-lagoon/25" aria-hidden>
      <path d={d} fill="currentColor" />
    </svg>
  );
}

/** L'onda disegnata si muove: più alta col mare grosso, più lenta con l'onda lunga (il periodo vero). */
function OndaLinea({ metri, periodo }: { metri: number | null; periodo: number | null }) {
  const amp = metri == null ? 3 : Math.min(11, 2 + metri * 5);
  let d = `M0 16 Q 16 ${16 - amp} 32 16`;
  for (let x = 64; x <= 256; x += 32) d += ` T ${x} 16`;
  const durata = Math.min(10, Math.max(2.5, periodo ?? 5));
  return (
    <div className="mt-2 h-7 overflow-hidden" aria-hidden>
      <svg viewBox="0 0 256 28" preserveAspectRatio="none" className="onda-viva h-7 w-[200%] text-lagoon" style={{ animationDuration: `${durata}s` }}>
        <path d={`${d} V 28 H 0 Z`} fill="currentColor" opacity="0.12" />
        <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** La colonna d'acqua: si scende di profondità e il colore va dal tiepido (turchese) al freddo (blu scuro). */
function ColonnaAcqua({ superficie, metri18, metri40 }: { superficie: number | null; metri18: number | null; metri40: number | null }) {
  const righe = [
    { nome: "0 m", valore: superficie },
    { nome: "18 m", valore: metri18 },
    { nome: "40 m", valore: metri40 },
  ].filter((riga): riga is { nome: string; valore: number } => riga.valore != null);
  if (!righe.length) return null;
  const tepore = (gradi: number) => Math.min(1, Math.max(0, (gradi - 8) / 20));
  return (
    <div className="mt-2 overflow-hidden rounded-xl ring-1 ring-line">
      {righe.map((riga, i) => (
        <div
          key={riga.nome}
          className="acqua-riga flex items-center justify-between px-2 py-1 text-xs"
          style={{ "--tepore": `${Math.round(12 + tepore(riga.valore) * 28 - i * 4)}%` } as CSSProperties}
        >
          {/* Più l'acqua è calda più la riga è turchese; il fondo e le scritte li decide il tema (regola .acqua-riga in styles.css): scuro con le scritte chiare, chiaro con le scritte scure. Il turchese non sale oltre il 40%, per restare leggibile. */}
          <span className="opacity-85">{riga.nome}</span>
          <span className="font-semibold tabular-nums">{numero(riga.valore)} °C</span>
        </div>
      ))}
    </div>
  );
}

function Bussola({ gradi }: { gradi: number | null }) {
  if (gradi == null) return null;
  return (
    <div className="relative mx-auto mt-2 size-14 rounded-full border border-lagoon/40 bg-abyss shadow-[inset_0_0_16px_rgba(94,234,212,0.2)]" aria-hidden>
      <span className="absolute left-1/2 top-0.5 -translate-x-1/2 text-[8px] text-mist">N</span>
      <span
        className="absolute left-1/2 top-1/2 h-5 w-0.5 rounded-full bg-lagoon shadow-[0_0_8px_#5eead4]"
        style={{ transform: `translate(-50%, -100%) rotate(${gradi}deg)`, transformOrigin: "50% 100%" }}
      />
      <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foam" />
    </div>
  );
}

function BarraVista({ metri }: { metri: number | null }) {
  if (metri == null) return null;
  const largo = Math.min(100, Math.max(8, (metri / 30) * 100));
  return (
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-abyss" aria-hidden>
      <div className="h-full rounded-full bg-gradient-to-r from-abyss via-lagoon to-foam shadow-[0_0_10px_rgba(94,234,212,0.6)]" style={{ width: `${largo}%` }} />
    </div>
  );
}

function DiscoLuna({ fase }: { fase: number }) {
  const luce = fase <= 0.5 ? fase * 2 : (1 - fase) * 2;
  const destra = fase < 0.5;
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
      <circle cx="16" cy="16" r="13" className="fill-abyss stroke-line" />
      <circle cx="16" cy="16" r="12" fill="#e8b86d" opacity={0.2 + luce * 0.8} />
      <ellipse cx={destra ? 20 : 12} cy="16" rx={6 * (1 - luce)} ry="12" className="fill-abyss" />
    </svg>
  );
}

function AttesaSatellite() {
  const t = useT();
  return (
    <div className="mt-4 overflow-hidden rounded-[28px] border border-lagoon/30 bg-deep px-4 py-5 text-center shadow-[0_24px_40px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.12)]">
      <svg viewBox="0 0 320 160" className="mx-auto h-40 w-full max-w-sm" role="img" aria-label={t("Attendi… connessione in corso.")}>
        <rect width="320" height="160" fill="#07141c" />
        <circle cx="28" cy="22" r="1" fill="#f4f1ea" opacity="0.7" />
        <circle cx="250" cy="16" r="1" fill="#f4f1ea" opacity="0.5" />
        <circle cx="180" cy="28" r="1" fill="#5eead4" opacity="0.6" />
        <g>
          <animateTransform attributeName="transform" type="translate" values="0 0; 90 6; 0 0" dur="8s" repeatCount="indefinite" />
          <rect x="36" y="22" width="22" height="8" rx="1" fill="#e8b86d" />
          <rect x="92" y="22" width="22" height="8" rx="1" fill="#e8b86d" />
          <rect x="58" y="18" width="34" height="16" rx="3" fill="#5eead4" />
          <line x1="75" y1="34" x2="75" y2="108" stroke="#5eead4" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.75">
            <animate attributeName="stroke-dashoffset" values="0;-21" dur="1.1s" repeatCount="indefinite" />
          </line>
          <circle cx="75" cy="108" r="3" fill="#5eead4" opacity="0.9">
            <animate attributeName="opacity" values="0.2;1;0.2" dur="1.6s" repeatCount="indefinite" />
          </circle>
        </g>
        <path fill="#0e3d42" opacity="0.95">
          <animate attributeName="d" dur="3.2s" repeatCount="indefinite" values="M0 118 Q 40 104 80 118 T 160 118 T 240 118 T 320 118 V 160 H 0 Z;M0 118 Q 40 130 80 118 T 160 118 T 240 118 T 320 118 V 160 H 0 Z;M0 118 Q 40 104 80 118 T 160 118 T 240 118 T 320 118 V 160 H 0 Z" />
        </path>
        <path fill="#145e63" opacity="0.85">
          <animate attributeName="d" dur="2.4s" repeatCount="indefinite" values="M0 128 Q 50 118 100 128 T 200 128 T 320 128 V 160 H 0 Z;M0 128 Q 50 140 100 128 T 200 128 T 320 128 V 160 H 0 Z;M0 128 Q 50 118 100 128 T 200 128 T 320 128 V 160 H 0 Z" />
        </path>
      </svg>
      <p className="mt-3 text-base text-foam">{t("Attendi… connessione in corso.")}</p>
    </div>
  );
}
