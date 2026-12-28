import { Sagome } from "@/components/bello";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Errore } from "@/components/errore";
import { Link } from "@tanstack/react-router";
import { useFondale } from "@/components/app-frame";
import { SegnoPro } from "@/components/segno-pro";
import { messaggioErrore, useT } from "@/lib/i18n";
import { useCatalogo } from "@/lib/scubadex-pigro";
import { VISTI_MIN_IMMERSIONI, fotoVisti, mesiInZona, segnaVistaQui, vistiQui, type FotoVisti, type MesiInZona, type VistiQui as Dati } from "@/lib/visti.functions";
import { fotoTritone } from "@/lib/catalogo-foto.functions";

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const INIZIALI = ["G", "F", "M", "A", "M", "G", "L", "A", "S", "O", "N", "D"];

// Foto già chieste in questa sessione: non si richiedono a ogni scheda.
const cacheFoto = new Map<string, FotoVisti>();

/**
 * «Visti qui» nella scheda del punto (approvato il 14/12/2026).
 * Dai logbook dei sub, anonimi: una parola per quanto spesso si vede nel mese scelto
 * (quasi sempre ≥8 su 10, spesso 5-7, a volte 2-4, sotto «Più rare»; sua scelta del 15/12/2026).
 * Sotto, in un riquadro tratteggiato, le specie segnalate in zona (GBIF e Nudi Pixel), a lista con miniatura.
 * Ogni specie si apre: foto con l'autore, mesi, «L'ho vista» (Pro), scheda nello Scubadex.
 */
export function VistiQui({ puntoId }: { puntoId: number }) {
  const t = useT();
  const cat = useCatalogo();
  const frame = useFondale();
  const pro = frame.abbonamento.proAperto || frame.abbonamento.ruolo === "staff" || frame.abbonamento.ruolo === "titolare";
  const oggi = new Date().getMonth();
  const [mese, setMese] = useState(oggi);
  const [meseZona, setMeseZona] = useState(oggi);
  const [dati, setDati] = useState<Dati | null | "errore">(null);
  const [aperta, setAperta] = useState<string | null>(null);
  const [tutte, setTutte] = useState(false);
  const [segnate, setSegnate] = useState<string[]>([]);
  // Mesi delle specie «Segnalate in zona», da GBIF (16/12/2026): arrivano dopo il resto.
  const [zonaMesi, setZonaMesi] = useState<MesiInZona>({});

  useEffect(() => {
    let vivo = true;
    setDati(null);
    setAperta(null);
    setZonaMesi({});
    void vistiQui({ data: { id: puntoId } })
      .then((d) => {
        if (!vivo) return;
        setDati(d);
        if (d.inZona.length) {
          void mesiInZona({ data: { id: puntoId } })
            .then((m) => vivo && setZonaMesi(m))
            .catch(() => undefined);
        }
      })
      .catch(() => vivo && setDati("errore"));
    return () => {
      vivo = false;
    };
  }, [puntoId]);

  const scheda = (id: string) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id);
  const nome = (id: string) => scheda(id)?.nomeComune || id;
  const mie = useMemo(() => new Set([...(dati && dati !== "errore" ? dati.mie : []), ...segnate]), [dati, segnate]);

  if (dati === "errore") return null;
  if (!dati || !cat) {
    return (
      <div className="mt-4">
        <p className="px-1 text-xs text-mist">{t("Visti qui")}</p>
        <Sagome righe={2} className="mt-1" />
      </div>
    );
  }

  const n = dati.immersioni[mese] ?? 0;
  const delMese = dati.specie.filter((s) => (s.mesi[mese] ?? 0) > 0).sort((a, b) => b.mesi[mese] - a.mesi[mese]);
  const suDieci = (k: number) => Math.max(1, Math.round((k / Math.max(n, 1)) * 10));
  const pochi = n < VISTI_MIN_IMMERSIONI;
  const parola = (k: number) => {
    const v = suDieci(k);
    return v >= 8 ? t("quasi sempre") : v >= 5 ? t("spesso") : t("a volte");
  };
  const comuni = pochi ? delMese : delMese.filter((s) => suDieci(s.mesi[mese]) >= 2);
  const rare = pochi ? [] : delMese.filter((s) => suDieci(s.mesi[mese]) < 2);
  const altriMesi = dati.specie.filter((s) => !(s.mesi[mese] > 0));
  const mostrate = tutte ? comuni : comuni.slice(0, 5);
  const niente = !dati.specie.length && !dati.inZona.length;
  const conNudiPixel = dati.inZona.some((s) => s.fonte === "nudipixel");

  const riga = (id: string, destra: ReactNode, mesiZona?: number[]) => (
    <li key={id}>
      <button
        type="button"
        aria-expanded={aperta === id}
        className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-2 py-1.5 text-left text-sm ${aperta === id ? "border-lagoon" : "border-line"}`}
        onClick={() => setAperta(aperta === id ? null : id)}
      >
        <Miniatura scientifico={id} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">
            {nome(id)}
            {mie.has(id) ? <span className="ml-1 text-lagoon" aria-label={t("già nel tuo Scubadex")}>✓</span> : null}
          </span>
          <span className="block truncate text-xs italic text-mist">{id}</span>
        </span>
        {destra ? <span className="shrink-0 text-xs text-mist">{destra}</span> : null}
      </button>
      {aperta === id ? (
        <Dettaglio
          id={id}
          mesi={dati.specie.find((x) => x.id === id)?.mesi ?? mesiZona ?? null}
          zona={!dati.specie.some((x) => x.id === id) && Boolean(mesiZona)}
          mese={mesiZona ? meseZona : mese}
          vista={mie.has(id)}
          pro={pro}
          nelCatalogo={Boolean(scheda(id))}
          onVista={() => setSegnate((s) => [...s, id])}
        />
      ) : null}
    </li>
  );

  return (
    <div className="mt-4">
      <p className="px-1 text-xs text-mist">{t("Visti qui")}</p>
      {niente ? (
        <p className="mt-1 rounded-2xl border border-line px-3 py-2.5 text-sm text-mist">
          {t("Ancora nessuna specie. Segna le specie nel logbook e scegli questo punto: compariranno qui, senza il tuo nome.")}
        </p>
      ) : (
        <>
          {dati.specie.length ? (
            <div className="mt-1 rounded-2xl border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <button type="button" aria-label={t("Mese prima")} className="grid size-11 place-items-center rounded-full border border-line" onClick={() => setMese((m) => (m + 11) % 12)}>‹</button>
                <p className="text-center text-sm">
                  {t("A {mese} qui si vedono", { mese: t(MESI[mese]) })}
                  <span className="block text-xs text-mist">{mese === oggi ? t("questo mese") : mese === (oggi + 1) % 12 ? t("il mese prossimo") : ""}</span>
                </p>
                <button type="button" aria-label={t("Mese dopo")} className="grid size-11 place-items-center rounded-full border border-line" onClick={() => setMese((m) => (m + 1) % 12)}>›</button>
              </div>
              {mese !== oggi ? (
                <button type="button" className="mx-auto flex min-h-11 items-center text-xs text-lagoon underline underline-offset-4" onClick={() => setMese(oggi)}>
                  {t("Torna a {mese}", { mese: t(MESI[oggi]) })}
                </button>
              ) : null}
              {comuni.length ? (
                <ul className="mt-2 grid gap-1">{mostrate.map((s) => riga(s.id, pochi ? t("visto qui, ancora pochi dati") : parola(s.mesi[mese])))}</ul>
              ) : (
                <p className="mt-2 text-sm text-mist">{t("In questo mese nessuno ha ancora segnato specie qui.")}</p>
              )}
              {comuni.length > 5 && !tutte ? (
                <button type="button" className="inline-flex min-h-11 items-center text-xs text-lagoon underline underline-offset-4" onClick={() => setTutte(true)}>{t("Vedi tutte ({n})", { n: comuni.length })}</button>
              ) : null}
              {rare.length ? <p className="mt-2 text-xs text-mist">{t("Più rare: {lista}", { lista: rare.map((s) => nome(s.id)).join(", ") })}</p> : null}
              {altriMesi.length ? <p className="mt-1 text-xs text-mist">{t("In altri mesi: {lista}", { lista: altriMesi.map((s) => nome(s.id)).join(", ") })}</p> : null}
              {n ? <p className="mt-2 text-xs text-mist">{n === 1 ? t("Basato su 1 immersione a {mese}", { mese: t(MESI[mese]) }) : t("Basato su {n} immersioni a {mese}", { n, mese: t(MESI[mese]) })}</p> : null}
              <p className="mt-1 text-xs text-mist">{t("Dai logbook dei sub, senza nomi. Contano le immersioni degli ultimi 3 anni in cui sono state segnate le specie.")}</p>
            </div>
          ) : null}
          {dati.inZona.length ? (
            <InZona
              ids={dati.inZona.map((s) => s.id)}
              mesi={zonaMesi}
              mese={meseZona}
              onMese={setMeseZona}
              oggi={oggi}
              fonte={conNudiPixel ? t("Fonti: GBIF.org (CC0 e CC BY); nudibranchi della costa del Conero da Nudi Pixel (CC BY).") : t("Fonte: GBIF.org, dati CC0 e CC BY")}
              riga={riga}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

/** I mesi con segnalazioni, in breve: «giu · ago» o «8 mesi». */
function mesiBrevi(mesi: number[], t: ReturnType<typeof useT>): string {
  const si = mesi.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
  if (!si.length) return "";
  if (si.length === 12) return t("tutto l'anno");
  if (si.length > 4) return t("{n} mesi", { n: si.length });
  return si.map((i) => t(MESI[i]).slice(0, 3)).join(" · ");
}

/** «Segnalate in zona»: lista con miniature, prima le più segnalate (sua richiesta del 15/12/2026).
 *  Dal 16/12/2026 con i mesi delle segnalazioni GBIF: frecce per il mese, prima le specie segnalate in quel mese. */
function InZona({
  ids,
  mesi,
  mese,
  onMese,
  oggi,
  fonte,
  riga,
}: {
  ids: string[];
  mesi: MesiInZona;
  mese: number;
  onMese: (m: number) => void;
  oggi: number;
  fonte: string;
  riga: (id: string, destra: ReactNode, mesiZona?: number[]) => ReactNode;
}) {
  const t = useT();
  const [tutte, setTutte] = useState(false);
  const conMesi = ids.some((id) => (mesi[id] ?? []).some((n) => n > 0));
  const ordinate = conMesi
    ? [...ids].sort((a, b) => Number((mesi[b]?.[mese] ?? 0) > 0) - Number((mesi[a]?.[mese] ?? 0) > 0))
    : ids;
  const nelMese = conMesi ? ids.filter((id) => (mesi[id]?.[mese] ?? 0) > 0).length : 0;
  const lista = tutte ? ordinate : ordinate.slice(0, 8);
  return (
    <div className="mt-2 rounded-2xl border border-dashed border-line p-3">
      <p className="text-xs text-mist">{t("Segnalate in zona")}</p>
      {conMesi ? (
        <>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <button type="button" aria-label={t("Mese prima")} className="grid size-11 place-items-center rounded-full border border-line" onClick={() => onMese((mese + 11) % 12)}>‹</button>
            <p className="text-center text-sm">
              {t("Segnalate a {mese}", { mese: t(MESI[mese]) })}
              <span className="block text-xs text-mist">{nelMese === 0 ? t("nessuna segnalazione in questo mese") : nelMese === 1 ? t("1 specie") : t("{n} specie", { n: nelMese })}{mese === oggi ? ` · ${t("questo mese")}` : ""}</span>
            </p>
            <button type="button" aria-label={t("Mese dopo")} className="grid size-11 place-items-center rounded-full border border-line" onClick={() => onMese((mese + 1) % 12)}>›</button>
          </div>
          {mese !== oggi ? (
            <button type="button" className="mx-auto flex min-h-11 items-center text-xs text-lagoon underline underline-offset-4" onClick={() => onMese(oggi)}>
              {t("Torna a {mese}", { mese: t(MESI[oggi]) })}
            </button>
          ) : null}
        </>
      ) : null}
      <ul className="mt-1.5 grid gap-1">
        {lista.map((id) => {
          const m = mesi[id];
          const nelQuesto = (m?.[mese] ?? 0) > 0;
          const breve = m ? mesiBrevi(m, t) : "";
          return riga(id, conMesi && breve ? <span className={nelQuesto ? "text-lagoon" : ""}>{breve}</span> : null, m && m.some((n) => n > 0) ? m : undefined);
        })}
      </ul>
      {ids.length > 8 && !tutte ? (
        <button type="button" className="inline-flex min-h-11 items-center text-xs text-lagoon underline underline-offset-4" onClick={() => setTutte(true)}>{t("Vedi tutte ({n})", { n: ids.length })}</button>
      ) : null}
      {conMesi ? <p className="mt-2 text-xs text-mist">{t("I mesi sono quelli delle segnalazioni registrate entro 2 km: dove ce ne sono poche, una specie può esserci anche in altri mesi.")}</p> : null}
      <p className="mt-1 text-xs text-mist">{fonte}</p>
    </div>
  );
}

function usaFoto(scientifico: string, quando: boolean): FotoVisti | null {
  const [foto, setFoto] = useState<FotoVisti | null>(cacheFoto.get(scientifico) ?? null);
  useEffect(() => {
    if (!quando || cacheFoto.has(scientifico) || !/^[A-Za-z]/.test(scientifico)) {
      setFoto(cacheFoto.get(scientifico) ?? null);
      return;
    }
    let vivo = true;
    void fotoVisti({ data: { nome: scientifico } })
      .then((f) => {
        cacheFoto.set(scientifico, f);
        if (vivo) setFoto(f);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [scientifico, quando]);
  return foto;
}

function Miniatura({ scientifico }: { scientifico: string }) {
  const nodo = useRef<HTMLSpanElement>(null);
  const [visibile, setVisibile] = useState(false);
  useEffect(() => {
    const el = nodo.current;
    if (!el || visibile) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisibile(true);
        io.disconnect();
      }
    }, { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, [visibile]);
  const foto = usaFoto(scientifico, visibile);
  const src = foto?.mini || (foto?.url ? foto.url.replace("/medium.", "/square.") : "");
  return (
    <span ref={nodo} className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-abyss text-mist">
      {src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span aria-hidden className="text-base">🐟</span>}
    </span>
  );
}

function Dettaglio({
  id,
  mesi,
  zona = false,
  mese,
  vista,
  pro,
  nelCatalogo,
  onVista,
}: {
  id: string;
  mesi: number[] | null;
  zona?: boolean;
  mese: number;
  vista: boolean;
  pro: boolean;
  nelCatalogo: boolean;
  onVista: () => void;
}) {
  const t = useT();
  const foto = usaFoto(id, true);
  const [intera, setIntera] = useState<string>("");
  useEffect(() => {
    setIntera("");
    if (!foto?.tritoneId) return;
    let vivo = true;
    void fotoTritone({ data: { id: foto.tritoneId } })
      .then((f) => vivo && setIntera(f.url))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [foto?.tritoneId]);
  const mostra = foto?.tritoneId ? intera || foto.mini || "" : foto?.url ?? "";
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  async function segna() {
    setBusy(true);
    setErrore(null);
    try {
      await segnaVistaQui({ data: { id } });
      onVista();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non salvata."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-1.5 overflow-hidden rounded-xl border border-line bg-abyss/40">
      {mostra && foto ? (
        <figure>
          <img src={mostra} alt={id} className="max-h-56 w-full object-cover" />
          <figcaption className="px-2.5 pt-1 text-xs text-mist">
            {foto.tritoneId ? t("Foto di {nome} · sub di Tritone", { nome: foto.autore }) : `${foto.autore} · iNaturalist`}
          </figcaption>
        </figure>
      ) : null}
      <div className="p-2.5">
        {mesi ? (
          <>
            <p className="text-xs text-mist">{zona ? t("Mesi in cui è stata segnalata in zona") : t("Mesi in cui i sub l'hanno vista qui")}</p>
            <div className="mt-1 grid grid-cols-12 gap-0.5 text-center text-xs">
              {INIZIALI.map((l, i) => (
                <span key={i} className={`rounded py-1 ${mesi[i] > 0 ? "bg-lagoon/30 text-foam" : "text-mist"} ${i === mese ? "ring-1 ring-foam" : ""}`}>{l}</span>
              ))}
            </div>
          </>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {vista ? (
            <span className="text-sm text-lagoon">{t("✓ già nel tuo Scubadex")}</span>
          ) : nelCatalogo ? (
            <button type="button" disabled={busy || !pro} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void segna()}>
              {t("L'ho vista")}<SegnoPro />
            </button>
          ) : null}
          <Link to="/personale" search={{ voce: "specie" }} className="-my-3 inline-flex min-h-11 items-center text-xs text-lagoon underline underline-offset-4">{t("Scheda nello Scubadex")}</Link>
        </div>
        {!vista && nelCatalogo && !pro ? <p className="mt-1 text-xs text-brass">{t("Disponibile con Pro")}</p> : null}
        {errore ? <Errore className="mt-1 text-xs">{errore}</Errore> : null}
      </div>
    </div>
  );
}
