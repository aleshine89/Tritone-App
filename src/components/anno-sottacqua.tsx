import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, X } from "lucide-react";
import { listLogbook, type LogEntry } from "@/lib/fondale.functions";
import { specieDellAnno } from "@/lib/scubadex.functions";
import { caricaCatalogo } from "@/lib/scubadex-pigro";
import { condividiImmagine, dataLunga, disegnaAnno } from "@/lib/cartoline";
import { useT } from "@/lib/i18n";

/**
 * «Il tuo anno sott'acqua»: a dicembre e a gennaio, in cima alla home del subacqueo, un racconto a schermate
 * dell'anno (dicembre: l'anno in corso; gennaio: quello appena finito). Gratis per tutti. Usa solo il logbook.
 */

const DURATA = 5200;

type Riepilogo = {
  anno: number;
  immersioni: number;
  minuti: number;
  ore: string;
  profonda: LogEntry | null;
  maxM: number;
  cuore: { nome: string; volte: number } | null;
  posti: string[];
  punti: { lat: number; lng: number; nome: string }[];
  diving: string[];
};

export function annoDaRaccontare(oggi = new Date()): number | null {
  const mese = oggi.getMonth() + 1;
  if (mese === 12) return oggi.getFullYear();
  if (mese === 1) return oggi.getFullYear() - 1;
  return null;
}

function riassumi(rows: LogEntry[], anno: number): Riepilogo {
  const righe = rows.filter((row) => row.data.startsWith(String(anno)));
  const minuti = righe.reduce((s, r) => s + (Number(r.minuti.replace(",", ".")) || 0), 0);
  let profonda: LogEntry | null = null;
  let maxM = 0;
  for (const r of righe) {
    const m = Number(r.profondita.replace(",", ".")) || 0;
    if (m > maxM) {
      maxM = m;
      profonda = r;
    }
  }
  const conta = new Map<string, number>();
  for (const r of righe) {
    const nome = r.localita.trim();
    if (nome && nome !== "Sito non indicato") conta.set(nome, (conta.get(nome) ?? 0) + 1);
  }
  const ordinati = [...conta.entries()].sort((a, b) => b[1] - a[1]);
  const cuore = ordinati[0] && ordinati[0][1] >= 2 ? { nome: ordinati[0][0], volte: ordinati[0][1] } : null;
  const visti = new Set<string>();
  const punti: Riepilogo["punti"] = [];
  for (const r of righe) {
    const lat = Number(r.lat);
    const lng = Number(r.lng);
    if (!r.lat || !r.lng || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const chiave = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    if (visti.has(chiave)) continue;
    visti.add(chiave);
    punti.push({ lat, lng, nome: r.punto || r.localita });
  }
  const diving = [...new Set(righe.map((r) => r.centro.trim()).filter(Boolean))];
  return {
    anno,
    immersioni: righe.length,
    minuti: Math.round(minuti),
    ore: (minuti / 60).toLocaleString("it-IT", { maximumFractionDigits: 1 }),
    profonda,
    maxM,
    cuore,
    posti: ordinati.map(([nome]) => nome),
    punti,
    diving,
  };
}

/** Il riquadro in home. Compare solo a dicembre e gennaio, e solo se in quell'anno c'è almeno un'immersione. */
export function InvitoAnno({ nome }: { nome: string }) {
  const t = useT();
  const anno = annoDaRaccontare();
  const [riepilogo, setRiepilogo] = useState<Riepilogo | null>(null);
  const [aperto, setAperto] = useState(false);

  useEffect(() => {
    if (!anno) return;
    let live = true;
    listLogbook()
      .then((rows) => {
        if (live) setRiepilogo(riassumi(rows, anno));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [anno]);

  if (!anno || !riepilogo || riepilogo.immersioni === 0) return null;
  return (
    <>
      <button type="button" onClick={() => setAperto(true)} className="invito-anno relative mt-4 w-full overflow-hidden rounded-2xl border border-brass/50 p-4 pr-16 text-left text-foam">
        <span className="block text-[11px] uppercase tracking-[0.18em] text-brass">{t("Il tuo {anno}", { anno })}</span>
        <span className="mt-1 block font-display text-2xl leading-tight">{t("Il tuo anno sott'acqua")}</span>
        <span className="mt-1 block text-sm text-mist">
          {riepilogo.immersioni === 1 ? t("1 immersione. Guardala in un minuto.") : t("{n} immersioni. Guardale in un minuto.", { n: riepilogo.immersioni })}
        </span>
        <span className="absolute bottom-4 right-4 grid size-10 place-items-center rounded-full bg-brass text-ink">
          <ChevronRight className="size-5" />
        </span>
      </button>
      {aperto ? <Racconto riepilogo={riepilogo} nome={nome} onChiudi={() => setAperto(false)} /> : null}
    </>
  );
}

type Quadro = { chiave: string; sfondo: "acqua" | "fondo" | "oro"; fine?: boolean; contenuto: ReactNode };

function Racconto({ riepilogo, nome, onChiudi }: { riepilogo: Riepilogo; nome: string; onChiudi: () => void }) {
  const t = useT();
  const [specie, setSpecie] = useState<string[] | null>(null);
  const [numeroSpecie, setNumeroSpecie] = useState(0);
  const [indice, setIndice] = useState(0);
  const [fermo, setFermo] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  const [condivido, setCondivido] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const premuto = useRef<number | undefined>(undefined);
  const eraFermo = useRef(false);
  const partito = useRef(0);
  const resto = useRef(DURATA);

  useEffect(() => {
    let live = true;
    specieDellAnno({ data: { anno: riepilogo.anno } })
      .then(async (righe) => {
        let nomi: string[] = [];
        try {
          const catalogo = await caricaCatalogo();
          nomi = righe.map((r) => r.nome || catalogo.CATALOGO_SCUBADEX.find((item) => item.id === r.id)?.nomeComune || "").filter(Boolean);
        } catch {
          nomi = righe.map((r) => r.nome).filter(Boolean);
        }
        if (live) {
          setNumeroSpecie(righe.length);
          setSpecie(nomi);
        }
      })
      .catch(() => {
        if (live) setSpecie([]);
      });
    return () => {
      live = false;
    };
  }, [riepilogo.anno]);

  useEffect(() => {
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tasti = (event: KeyboardEvent) => {
      if (event.key === "Escape") onChiudi();
      if (event.key === "ArrowRight") setIndice((i) => i + 1);
      if (event.key === "ArrowLeft") setIndice((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", tasti);
    return () => {
      document.body.style.overflow = prima;
      window.removeEventListener("keydown", tasti);
    };
  }, [onChiudi]);

  const quadri = useMemo<Quadro[]>(() => {
    const r = riepilogo;
    const lista: Quadro[] = [];
    const primoNome = nome.split(" ")[0] || "";
    lista.push({
      chiave: "inizio",
      sfondo: "acqua",
      contenuto: (
        <>
          <div className="anno-raggi" />
          <p className="anno-occhiello">Tritone · {r.anno}</p>
          <h2 className="anno-titolo">
            {t("Il tuo anno")}
            <br />
            <em>{t("sott'acqua")}</em>
          </h2>
          <p className="anno-nota">{primoNome ? t("{nome}, vediamo quanto tempo hai passato sotto la superficie.", { nome: primoNome }) : t("Vediamo quanto tempo hai passato sotto la superficie.")}</p>
        </>
      ),
    });
    lista.push({
      chiave: "numeri",
      sfondo: "acqua",
      contenuto: (
        <>
          <p className="anno-occhiello">{t("Le tue immersioni nel {anno}", { anno: r.anno })}</p>
          <p className="anno-numero">
            <Conta fino={r.immersioni} />
            <small>{r.immersioni === 1 ? t("immersione") : t("immersioni")}</small>
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <div className="anno-casella">
              <strong>{r.ore} h</strong>
              <small>{t("sott'acqua")}</small>
            </div>
            <div className="anno-casella">
              <strong>
                <Conta fino={r.minuti} />
              </strong>
              <small>{t("minuti in tutto")}</small>
            </div>
          </div>
        </>
      ),
    });
    if (r.profonda && r.maxM > 0) {
      const scala = Math.max(10, Math.ceil(r.maxM / 10) * 10 + 5);
      lista.push({
        chiave: "profonda",
        sfondo: "fondo",
        contenuto: (
          <>
            <p className="anno-occhiello">{t("La più profonda")}</p>
            <h2 className="anno-titolo">
              {r.profonda.punto || r.profonda.localita}
              {r.profonda.punto && r.profonda.localita && r.profonda.localita !== "Sito non indicato" ? (
                <>
                  , <em>{r.profonda.localita}</em>
                </>
              ) : null}
            </h2>
            <Discesa max={r.maxM} scala={scala} />
            <p className="anno-nota">{t("Il {giorno}.", { giorno: dataLunga(r.profonda.data) })}</p>
          </>
        ),
      });
    }
    if (r.cuore) {
      lista.push({
        chiave: "cuore",
        sfondo: "oro",
        contenuto: (
          <>
            <p className="anno-occhiello">{t("Il posto del cuore")}</p>
            <h2 className="anno-titolo">
              <em>{r.cuore.nome}</em>
            </h2>
            <p className="anno-nota">{t("{n} immersioni qui, più che in qualsiasi altro posto.", { n: r.cuore.volte })}</p>
          </>
        ),
      });
    }
    if (specie && numeroSpecie > 0) {
      lista.push({
        chiave: "specie",
        sfondo: "acqua",
        contenuto: (
          <>
            <p className="anno-occhiello">{t("Hai incontrato")}</p>
            <p className="anno-numero">
              <Conta fino={numeroSpecie} />
              <small>{t("specie")}</small>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {specie.slice(0, 6).map((nomeSpecie, i) => (
                <span key={nomeSpecie} className="anno-compare anno-casella text-sm" style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
                  {nomeSpecie}
                </span>
              ))}
            </div>
          </>
        ),
      });
    }
    if (r.punti.length >= 2) {
      lista.push({
        chiave: "mappa",
        sfondo: "fondo",
        contenuto: (
          <>
            <p className="anno-occhiello">{t("I tuoi punti")}</p>
            <h2 className="anno-titolo">{t("{n} posti, un solo mare", { n: r.punti.length })}</h2>
            <MappaPunti punti={r.punti} />
          </>
        ),
      });
    } else if (r.posti.length >= 2) {
      lista.push({
        chiave: "posti",
        sfondo: "fondo",
        contenuto: (
          <>
            <p className="anno-occhiello">{t("I tuoi posti")}</p>
            <h2 className="anno-titolo">{t("{n} posti diversi", { n: r.posti.length })}</h2>
            <div className="mt-5 grid gap-2">
              {r.posti.slice(0, 6).map((posto, i) => (
                <span key={posto} className="anno-compare anno-casella text-sm" style={{ animationDelay: `${0.2 + i * 0.12}s` }}>
                  {posto}
                </span>
              ))}
            </div>
          </>
        ),
      });
    }
    if (r.diving.length) {
      lista.push({
        chiave: "diving",
        sfondo: "oro",
        contenuto: (
          <>
            <p className="anno-occhiello">{t("Ti hanno portato giù")}</p>
            <h2 className="anno-titolo">{r.diving.length === 1 ? t("1 diving") : t("{n} diving", { n: r.diving.length })}</h2>
            <div className="mt-5 grid gap-2">
              {r.diving.slice(0, 6).map((nomeDiving, i) => (
                <span key={nomeDiving} className="anno-compare anno-casella text-sm" style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
                  {nomeDiving}
                </span>
              ))}
            </div>
          </>
        ),
      });
    }
    lista.push({
      chiave: "fine",
      sfondo: "acqua",
      fine: true,
      contenuto: (
        <>
          <div className="anno-cartolina">
            <p className="anno-occhiello" style={{ color: "var(--color-mist)" }}>
              {t("Il mio {anno}", { anno: r.anno })}
            </p>
            <h2 className="anno-titolo" style={{ fontSize: "1.9rem" }}>
              {nome ? `${nome},` : t("Il mio anno")}
              <br />
              <em>{t("un anno sott'acqua")}</em>
            </h2>
            <div className="mt-auto grid grid-cols-2 gap-x-3 gap-y-4 pt-6">
              <div>
                <strong className="block text-3xl font-semibold leading-none">{r.immersioni}</strong>
                <small className="text-xs text-mist">{r.immersioni === 1 ? t("immersione") : t("immersioni")}</small>
              </div>
              <div>
                <strong className="block text-3xl font-semibold leading-none">{r.ore} h</strong>
                <small className="text-xs text-mist">{t("sott'acqua")}</small>
              </div>
              <div>
                <strong className="block text-3xl font-semibold leading-none">{r.maxM.toLocaleString("it-IT")} m</strong>
                <small className="text-xs text-mist">{t("la più profonda")}</small>
              </div>
              <div>
                <strong className="block text-3xl font-semibold leading-none">{numeroSpecie || r.posti.length || r.punti.length}</strong>
                <small className="text-xs text-mist">{numeroSpecie ? t("specie viste") : t("posti diversi")}</small>
              </div>
            </div>
            <p className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs text-mist">
              <img src="/brand/icona-192.png" alt="" className="size-5 rounded-md" />
              {t("Fatto con Tritone · tritoneapp.it")}
            </p>
          </div>
          <div className="relative z-10 mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="min-h-12 rounded-full border border-line bg-foam/10 text-sm font-semibold" onClick={() => setIndice(0)}>
              {t("Rivedi")}
            </button>
            <button
              type="button"
              disabled={condivido}
              className="min-h-12 rounded-full bg-lagoon text-sm font-semibold text-ink disabled:opacity-60"
              onClick={() => {
                setCondivido(true);
                setNota(null);
                void disegnaAnno({
                  anno: r.anno,
                  nome,
                  immersioni: r.immersioni,
                  ore: r.ore,
                  profondita: r.maxM,
                  specie: numeroSpecie,
                  posti: Math.max(r.posti.length, r.punti.length),
                })
                  .then((blob) => condividiImmagine(blob, `tritone-${r.anno}.png`, t("Il mio anno sott'acqua, con Tritone")))
                  .then((esito) => {
                    if (esito === "salvata") setNota(t("Il telefono non apre la condivisione: ho salvato l'immagine, la trovi nei download."));
                  })
                  .catch(() => setNota(t("Non riesco a creare l'immagine su questo telefono.")))
                  .finally(() => setCondivido(false));
              }}
            >
              {condivido ? t("Preparo…") : t("Condividi nelle storie")}
            </button>
          </div>
          {nota ? <p className="relative z-10 mt-2 text-center text-xs text-mist">{nota}</p> : null}
        </>
      ),
    });
    return lista;
  }, [riepilogo, nome, specie, numeroSpecie, condivido, nota, t]);

  const ultimo = quadri.length - 1;
  const corrente = Math.min(indice, ultimo);

  const avanti = useCallback(() => setIndice((i) => Math.min(i + 1, ultimo)), [ultimo]);

  // ogni quadro dura qualche secondo, poi passa al successivo; tenendo premuto si ferma
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (fermo || quadri[corrente]?.fine) return;
    partito.current = Date.now();
    timer.current = window.setTimeout(avanti, resto.current);
    return () => window.clearTimeout(timer.current);
  }, [corrente, fermo, avanti, quadri]);
  useEffect(() => {
    resto.current = DURATA;
  }, [corrente]);

  const sfondo = quadri[corrente]?.sfondo ?? "acqua";
  return createPortal(
    <div
      className={`anno-racconto anno-${sfondo} fixed inset-0 z-[60] select-none text-foam`}
      role="dialog"
      aria-modal="true"
      aria-label={t("Il tuo anno sott'acqua")}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest("button:not(.anno-zona)")) return;
        premuto.current = window.setTimeout(() => {
          resto.current = Math.max(400, resto.current - (Date.now() - partito.current));
          setFermo(true);
        }, 220);
      }}
      onPointerUp={() => {
        window.clearTimeout(premuto.current);
        if (fermo) {
          eraFermo.current = true;
          setFermo(false);
        }
      }}
    >
      <div className="mx-auto flex h-full max-w-lg flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
        <div className="flex gap-1">
          {quadri.map((q, i) => (
            <span key={q.chiave} className="h-[3px] flex-1 overflow-hidden rounded-full bg-foam/25">
              <span
                key={`${q.chiave}-${i === corrente ? corrente : "x"}`}
                className={`block h-full bg-foam ${i < corrente || (i === corrente && q.fine) ? "w-full" : i === corrente ? "anno-riempi" : "w-0"}`}
                style={i === corrente && !q.fine ? { animationDuration: `${DURATA}ms`, animationPlayState: fermo ? "paused" : "running" } : undefined}
              />
            </span>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs uppercase tracking-[0.18em] text-foam/70">Tritone · {riepilogo.anno}</span>
          <button type="button" aria-label={t("Chiudi")} className="grid size-10 place-items-center rounded-full bg-black/25" onClick={onChiudi}>
            <X className="size-5" />
          </button>
        </div>
        <div key={quadri[corrente]?.chiave} className="anno-quadro relative flex flex-1 flex-col justify-center py-6">
          {quadri[corrente]?.contenuto}
        </div>
      </div>
      {!quadri[corrente]?.fine ? (
        <>
          <button
            type="button"
            aria-label={t("Indietro")}
            className="anno-zona absolute bottom-0 left-0 top-24 w-1/3"
            onClick={() => {
              if (eraFermo.current) {
                eraFermo.current = false;
                return;
              }
              setIndice((i) => Math.max(0, Math.min(i, ultimo) - 1));
            }}
          />
          <button
            type="button"
            aria-label={t("Avanti")}
            className="anno-zona absolute bottom-0 right-0 top-24 w-2/3"
            onClick={() => {
              if (eraFermo.current) {
                eraFermo.current = false;
                return;
              }
              avanti();
            }}
          />
        </>
      ) : null}
      {corrente === 0 ? <p className="pointer-events-none absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-xs text-foam/60">{t("Tocca per andare avanti")}</p> : null}
    </div>,
    document.body,
  );
}

function Conta({ fino }: { fino: number }) {
  const [valore, setValore] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValore(fino);
      return;
    }
    let raf = 0;
    const inizio = performance.now();
    const passo = (ora: number) => {
      const k = Math.min(1, (ora - inizio) / 1300);
      setValore(Math.round(fino * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [fino]);
  return <>{valore.toLocaleString("it-IT")}</>;
}

function Discesa({ max, scala }: { max: number; scala: number }) {
  const [giu, setGiu] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGiu(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  const tacche = [];
  for (let m = 0; m <= scala; m += 10) tacche.push(m);
  return (
    <div className="relative ml-12 mt-5 h-[38dvh] max-h-80 border-l border-foam/20">
      {tacche.map((m) => (
        <span key={m} className="absolute -left-12 w-10 -translate-y-1/2 text-right text-xs text-mist" style={{ top: `${(m / scala) * 100}%` }}>
          {m} m
        </span>
      ))}
      <span className="anno-sub absolute left-4 flex items-center gap-2.5" style={{ top: giu ? `${(max / scala) * 100}%` : "0%" }}>
        <i className="size-3.5 rounded-full bg-lagoon shadow-[0_0_18px_var(--color-lagoon)]" />
        <b className="text-4xl font-semibold leading-none">
          {max.toLocaleString("it-IT")}
          <span className="text-lg font-medium text-mist"> m</span>
        </b>
      </span>
    </div>
  );
}

function MappaPunti({ punti }: { punti: { lat: number; lng: number; nome: string }[] }) {
  const lats = punti.map((p) => p.lat);
  const lngs = punti.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const spanLat = Math.max(maxLat - minLat, 0.05);
  const spanLng = Math.max(maxLng - minLng, 0.05);
  const w = 320;
  const h = 360;
  const pad = 40;
  const scala = Math.min((w - pad * 2) / spanLng, (h - pad * 2) / spanLat);
  const ox = (w - spanLng * scala) / 2;
  const oy = (h - spanLat * scala) / 2;
  return (
    <div className="mt-5 overflow-hidden rounded-3xl border border-line bg-[radial-gradient(circle_at_60%_40%,#0f3340,#061820)]">
      <svg viewBox={`0 0 ${w} ${h}`} className="block h-auto w-full" role="img" aria-label="Mappa dei punti">
        {[0.25, 0.5, 0.75].map((k) => (
          <g key={k} stroke="rgb(255 255 255 / 7%)">
            <line x1={0} x2={w} y1={h * k} y2={h * k} />
            <line y1={0} y2={h} x1={w * k} x2={w * k} />
          </g>
        ))}
        {punti.slice(0, 14).map((p, i, tutti) => {
          const x = ox + (p.lng - minLng) * scala;
          const y = oy + (maxLat - p.lat) * scala;
          // il nome solo se non si sovrappone a quello di un punto vicino già scritto
          const vicino = tutti.slice(0, i).some((q) => Math.hypot(ox + (q.lng - minLng) * scala - x, oy + (maxLat - q.lat) * scala - y) < 26);
          const aSinistra = x > w * 0.55;
          return (
            <g key={`${p.lat},${p.lng}`} className="anno-punto" style={{ animationDelay: `${0.3 + i * 0.35}s` }}>
              <circle cx={x} cy={y} r={11} fill="rgb(94 234 212 / 20%)" />
              <circle cx={x} cy={y} r={4.5} fill="#5eead4" />
              {punti.length <= 8 && !vicino ? (
                <text x={aSinistra ? x - 10 : x + 10} y={y - 9} textAnchor={aSinistra ? "end" : "start"} fill="#f4f1ea" fontSize={11} fontFamily="Outfit, sans-serif">
                  {p.nome.length > 18 ? `${p.nome.slice(0, 17)}…` : p.nome}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
