import { numero } from "@/lib/format";
import { useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { useT, type Traduci } from "@/lib/i18n";
import type { CampioneGrafico, PlanResult, Segment } from "@/lib/planner";

/* Vista del risultato del pianificatore tecnico: riepilogo, lavagnetta con i piani di riserva,
   grafico che si tocca, differenze fra due piani. Solo presentazione: i calcoli restano in planner.ts. */

export type StileGas = { colore: string; tratto?: string; spessore: number };

const COLORI_GAS = ["var(--color-lagoon)", "var(--color-brass)", "var(--color-gas3)", "var(--color-gas4)", "var(--color-gas5)", "var(--color-gas6)"];
const TRATTI_GAS = [undefined, "9 5", "1.5 5", "12 4 2 4", "5 3", "2 3 8 3"];

/** Un colore e un tipo di linea per ogni gas, nell'ordine in cui compare: si legge anche in bianco e nero. */
export function stiliGas(...piani: (Segment[] | undefined | null)[]): Map<string, StileGas> {
  const mappa = new Map<string, StileGas>();
  for (const segments of piani) {
    for (const row of segments ?? []) {
      if (mappa.has(row.gas)) continue;
      const i = Math.min(mappa.size, COLORI_GAS.length - 1);
      mappa.set(row.gas, { colore: COLORI_GAS[i], tratto: TRATTI_GAS[i], spessore: i === 2 ? 4 : 3.2 });
    }
  }
  return mappa;
}

const fermo = (fase: string) => fase.startsWith("Sosta") || fase.startsWith("Livello") || fase === "Fondo";

export type RigaLavagnetta = {
  chiave: string;
  depth: number;
  tipo: "fondo" | "livello" | "sosta" | "superficie";
  /** Minuti interi: da quando lasci la riga prima a quando lasci questa (risalita compresa). */
  min: number;
  run: number;
  gas: string;
  cambio: boolean;
};

/** Righe della lavagnetta: fondo, livelli, tappe (le tappe alla stessa quota si uniscono) e arrivo in superficie. */
export function righeLavagnetta(piano: PlanResult): RigaLavagnetta[] {
  const righe: RigaLavagnetta[] = [];
  let prima = 0;
  let gasPrima = piano.segments[0]?.gas ?? "";
  let livelli = 0;
  for (const row of piano.segments) {
    if (!fermo(row.fase)) continue;
    const run = Math.round(row.runtime);
    const tipo = row.fase === "Fondo" ? "fondo" : row.fase.startsWith("Livello") ? "livello" : "sosta";
    const depth = Math.round(row.depth);
    const ultima = righe[righe.length - 1];
    if (tipo === "sosta" && ultima?.tipo === "sosta" && ultima.depth === depth) {
      ultima.min += run - prima;
      ultima.run = run;
      if (row.gas !== ultima.gas) {
        ultima.gas = row.gas;
        ultima.cambio = true;
      }
      prima = run;
      gasPrima = row.gas;
      continue;
    }
    const chiave = tipo === "fondo" ? "fondo" : tipo === "livello" ? `livello-${livelli++}` : `sosta-${depth}`;
    righe.push({ chiave, depth, tipo, min: run - prima, run, gas: row.gas, cambio: righe.length > 0 && row.gas !== gasPrima });
    prima = run;
    gasPrima = row.gas;
  }
  const fine = Math.round(piano.runtime);
  righe.push({ chiave: "superficie", depth: 0, tipo: "superficie", min: Math.max(0, fine - prima), run: fine, gas: gasPrima, cambio: false });
  return righe;
}

function ordineRiga(chiave: string, depth: number) {
  if (chiave === "fondo") return [0, 0];
  if (chiave.startsWith("livello")) return [1, Number(chiave.slice(8))];
  if (chiave === "superficie") return [3, 0];
  return [2, -depth];
}

export type PianoRiserva = { titolo: string; piano: PlanResult | null };

/** La lavagnetta da portare in acqua: piano principale (minuti e runtime) e piani di riserva (minuti, runtime in fondo). */
export function Lavagnetta({ principale, riserve, stili, azioni }: { principale: PlanResult; riserve: PianoRiserva[]; stili: Map<string, StileGas>; azioni?: ReactNode }) {
  const t = useT();
  const base = righeLavagnetta(principale);
  const altre = riserve.map((riserva) => ({ ...riserva, righe: riserva.piano ? new Map(righeLavagnetta(riserva.piano).map((riga) => [riga.chiave, riga])) : null }));
  const chiavi = new Map<string, number>();
  for (const riga of base) chiavi.set(riga.chiave, riga.depth);
  for (const altra of altre) for (const [chiave, riga] of altra.righe ?? []) if (!chiavi.has(chiave)) chiavi.set(chiave, riga.depth);
  const ordinate = [...chiavi.entries()].sort((a, b) => {
    const [ga, va] = ordineRiga(a[0], a[1]);
    const [gb, vb] = ordineRiga(b[0], b[1]);
    return ga - gb || va - vb;
  });
  const perChiave = new Map(base.map((riga) => [riga.chiave, riga]));
  return (
    <div className="lavagnetta rounded-2xl border border-line bg-deep p-3">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-right tabular-nums">
          <thead>
            <tr className="text-xs text-mist">
              <th className="py-1.5 pr-2 text-left font-normal">{t("Quota")}</th>
              <th className="px-1.5 py-1.5 font-normal">{t("Min")}</th>
              <th className="px-1.5 py-1.5 font-normal">{t("Run")}</th>
              {altre.map((altra) => (
                <th key={altra.titolo} className="border-l border-line/60 px-1.5 py-1.5 font-normal leading-tight text-brass [overflow-wrap:normal]">{altra.titolo}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordinate.map(([chiave, depth]) => {
              const riga = perChiave.get(chiave);
              const stile = riga ? stili.get(riga.gas) : undefined;
              const superficie = chiave === "superficie";
              return (
                <tr key={chiave} className={`border-t border-line/60 ${riga?.cambio ? "bg-amber/40" : ""}`}>
                  <td className="py-2 pr-2 text-left">
                    <span className="flex items-center gap-2">
                      <i className="inline-block h-4 w-1 shrink-0 rounded-full" style={{ background: stile?.colore ?? "transparent" }} aria-hidden />
                      <span className={`text-base font-semibold ${riga ? "" : "text-mist"}`}>{superficie ? t("Superficie") : `${depth} m`}</span>
                    </span>
                    {riga?.cambio ? <span className="ml-3 block text-xs font-medium text-warning">→ {t(riga.gas)}</span> : null}
                    {riga && chiave === "fondo" ? <span className="ml-3 block text-xs text-mist">{t(riga.gas)}</span> : null}
                  </td>
                  <td className="px-1.5 py-2 text-base">{riga ? (superficie ? "" : riga.min) : "–"}</td>
                  <td className="px-1.5 py-2 text-base font-semibold">{riga ? riga.run : "–"}</td>
                  {altre.map((altra) => {
                    const sua = altra.righe?.get(chiave);
                    return (
                      <td key={altra.titolo} className="border-l border-line/60 px-1.5 py-2 text-base text-mist">
                        {!altra.righe ? "?" : !sua ? "–" : superficie ? <b className="text-foam">{sua.run}′</b> : sua.min}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-mist">
        {t("Min: minuti della tappa, risalita compresa. Run: minuto in cui la lasci. Dall'ultima tappa alla superficie a 1 m/min.")}
        {altre.length > 0 ? ` ${t("Colonne di riserva: i minuti di ogni tappa se succede quella cosa; in fondo il runtime.")}` : ""}
      </p>
      {azioni ? <div className="no-print mt-3 flex flex-wrap gap-2">{azioni}</div> : null}
    </div>
  );
}

export type NumeroRiepilogo = { label: string; value: string; tono?: "ambra" | "rosso"; spiega: string };

/** I numeri principali in una riga, con la «i» che li spiega. */
export function Riepilogo({ numeri }: { numeri: NumeroRiepilogo[] }) {
  const t = useT();
  const [spiega, setSpiega] = useState(false);
  return (
    <div className="mt-4 rounded-2xl border border-line bg-deep px-2 pb-2 pt-3">
      <dl className="grid grid-cols-5 gap-1 text-center">
        {numeri.map((numero, index) => (
          <div key={numero.label} className="min-w-0">
            <dd className={`truncate text-xl font-semibold tabular-nums ${numero.tono === "rosso" ? "text-danger" : numero.tono === "ambra" ? "text-warning" : index < 2 ? "text-lagoon" : ""}`}>{numero.value}</dd>
            <dt className="mt-0.5 truncate text-xs text-mist">{numero.label}</dt>
          </div>
        ))}
      </dl>
      <button type="button" onClick={() => setSpiega((cur) => !cur)} aria-expanded={spiega} className="no-print mx-auto mt-1 flex min-h-11 items-center gap-1.5 px-3 text-xs text-mist">
        <Info className="size-3.5" aria-hidden />
        {spiega ? t("Chiudi la spiegazione") : t("Cosa vogliono dire?")}
      </button>
      {spiega ? (
        <ul className="grid gap-1.5 px-2 pb-1 text-xs text-mist">
          {numeri.map((numero) => (
            <li key={numero.label}><b className="text-foam">{numero.label}</b>: {numero.spiega}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Schede del risultato. */
export function Schede<K extends string>({ voci, scelta, onScegli }: { voci: { id: K; label: string }[]; scelta: K; onScegli: (id: K) => void }) {
  return (
    <div role="tablist" className="no-print mt-4 grid rounded-full border border-line bg-deep p-1" style={{ gridTemplateColumns: `repeat(${voci.length}, minmax(0, 1fr))` }}>
      {voci.map((voce) => (
        <button
          key={voce.id}
          type="button"
          role="tab"
          aria-selected={voce.id === scelta}
          onClick={() => onScegli(voce.id)}
          className={`min-h-11 truncate rounded-full px-1 text-sm ${voce.id === scelta ? "bg-surface font-semibold text-foam shadow-[inset_0_0_0_1px_var(--color-lagoon)]" : "text-mist"}`}
        >
          {voce.label}
        </button>
      ))}
    </div>
  );
}

/** Etichetta piccola, verde se va bene, ambra o rossa se no. */
export function Etichetta({ livello, children }: { livello: "ok" | "ambra" | "rosso"; children: ReactNode }) {
  const classe = livello === "rosso" ? "border-danger/50 bg-danger/10 text-danger" : livello === "ambra" ? "border-warning/50 bg-amber/40 text-warning" : "border-lagoon/40 text-lagoon";
  return <span className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium ${classe}`}>{livello === "ok" ? "✓ " : ""}{children}</span>;
}

function passo(span: number, voluti: number, scelte: number[]) {
  for (const s of scelte) if (span / s <= voluti) return s;
  return scelte[scelte.length - 1];
}

const tono = (p: number) => (p < 50 ? "#1e4f6b" : p < 80 ? "#1f8f84" : p < 100 ? "#e8b86d" : "#e07a5f");

/** Profilo dell'immersione: un colore e un tratto per gas, tappe scritte accanto, soffitto, tessuti, tocco col dito. */
export function GraficoPiano({
  segments,
  campioni,
  stili,
  confronto,
}: {
  segments: Segment[];
  campioni?: CampioneGrafico[] | null;
  stili: Map<string, StileGas>;
  confronto?: { segments: Segment[]; titolo: string } | null;
}) {
  const t = useT();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tocco, setTocco] = useState<number | null>(null);
  const W = 360;
  const padL = 30;
  const padR = 10;
  const padT = 14;
  const hProfilo = 262;
  const striscia = campioni?.length ? 12 : 0;
  const H = padT + hProfilo + 22 + (striscia ? striscia + 8 : 0);
  const fine = (s: Segment[]) => s[s.length - 1]?.runtime ?? 0;
  const maxT = Math.max(1, fine(segments), confronto ? fine(confronto.segments) : 0);
  const maxDReale = Math.max(6, ...segments.map((row) => Math.max(row.da, row.depth)), ...(confronto?.segments ?? []).map((row) => Math.max(row.da, row.depth)));
  const passoD = passo(maxDReale, 6, [5, 10, 20, 30]);
  const maxD = Math.ceil(maxDReale / passoD) * passoD;
  const passoT = passo(maxT, 8, [5, 10, 15, 20, 30, 60]);
  const x = (tempo: number) => padL + (tempo / maxT) * (W - padL - padR);
  const y = (metri: number) => padT + (metri / maxD) * hProfilo;
  const yStriscia = padT + hProfilo + 22;

  const tratti = segments.map((row) => ({ row, t0: Math.max(0, row.runtime - row.minutes) }));
  const area = `M ${x(0)} ${y(0)} ${tratti.map(({ row, t0 }) => `L ${x(t0)} ${y(row.da)} L ${x(row.runtime)} ${y(row.depth)}`).join(" ")} L ${x(fine(segments))} ${y(0)} Z`;
  const linea = (s: Segment[]) => `M ${x(0)} ${y(0)} ${s.map((row) => `L ${x(Math.max(0, row.runtime - row.minutes))} ${y(row.da)} L ${x(row.runtime)} ${y(row.depth)}`).join(" ")}`;

  const soffitto = campioni?.length && campioni.some((c) => c.soffitto > 0.2)
    ? `M ${x(campioni[0].t)} ${y(0)} ${campioni.map((c) => `L ${x(c.t)} ${y(Math.min(maxD, c.soffitto))}`).join(" ")} L ${x(campioni[campioni.length - 1].t)} ${y(0)} Z`
    : null;

  const etichette: { x: number; y: number; testo: string; colore: string; ancora: "end" | "start" }[] = [];
  if (!confronto) {
    let ultimaY = Infinity;
    let prima = 0;
    for (const row of segments) {
      if (fermo(row.fase)) {
        const run = Math.round(row.runtime);
        const min = run - prima;
        prima = run;
        if (!row.fase.startsWith("Sosta")) continue;
        const yy = y(row.depth) + 4;
        if (Math.abs(yy - ultimaY) < 12) continue;
        const t0 = Math.max(0, row.runtime - row.minutes);
        const testo = `${Math.round(row.depth)} m · ${min}′`;
        const largo = testo.length * 6.2;
        const sinistra = x(t0) - 7 - largo > padL + 4;
        etichette.push({ x: sinistra ? x(t0) - 7 : Math.min(W - padR - largo, x(row.runtime) + 7), y: yy - (sinistra ? 0 : 9), testo, colore: stili.get(row.gas)?.colore ?? "var(--color-foam)", ancora: "start" });
        if (sinistra) etichette[etichette.length - 1].ancora = "end";
        ultimaY = yy;
      }
    }
  }

  const cambi = segments.flatMap((row, index) => (index > 0 && segments[index - 1].gas !== row.gas ? [{ x: x(Math.max(0, row.runtime - row.minutes)), y: y(row.da), colore: stili.get(row.gas)?.colore ?? "var(--color-foam)" }] : []));

  const scegli = (clientX: number) => {
    if (!campioni?.length || !svgRef.current) return;
    const box = svgRef.current.getBoundingClientRect();
    const vx = ((clientX - box.left) / box.width) * W;
    const tempo = ((vx - padL) / (W - padL - padR)) * maxT;
    let migliore = 0;
    for (let i = 1; i < campioni.length; i += 1) if (Math.abs(campioni[i].t - tempo) < Math.abs(campioni[migliore].t - tempo)) migliore = i;
    setTocco(migliore);
  };
  const punto = tocco != null && campioni ? campioni[tocco] : null;
  const carico = punto ? Math.round(Math.max(0, ...punto.tessuti)) : 0;

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none rounded-2xl border border-line bg-deep"
        style={{ touchAction: "pan-y" }}
        role="img"
        aria-label={t("Profilo dell'immersione")}
        onPointerDown={(event) => scegli(event.clientX)}
        onPointerMove={(event) => { if (event.buttons || event.pointerType === "mouse") scegli(event.clientX); }}
      >
        {Array.from({ length: Math.floor(maxD / passoD) + 1 }, (_, i) => i * passoD).map((metri) => (
          <g key={`d${metri}`}>
            <line x1={padL} x2={W - padR} y1={y(metri)} y2={y(metri)} stroke="currentColor" className="text-mist" strokeOpacity={metri === 0 ? 0.35 : 0.12} />
            <text x={padL - 5} y={y(metri) + 4} textAnchor="end" fontSize="10.5" className="fill-mist">{metri}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor(maxT / passoT) + 1 }, (_, i) => i * passoT).map((tempo) => (
          <g key={`t${tempo}`}>
            <line x1={x(tempo)} x2={x(tempo)} y1={padT} y2={y(maxD)} stroke="currentColor" className="text-mist" strokeOpacity="0.08" />
            <text x={x(tempo)} y={y(maxD) + 15} textAnchor="middle" fontSize="10.5" className="fill-mist">{tempo}</text>
          </g>
        ))}
        <path d={area} className="fill-lagoon/10" />
        {soffitto ? <path d={soffitto} className="fill-danger/15 stroke-danger/60" strokeWidth="1" /> : null}
        {confronto ? <path d={linea(confronto.segments)} fill="none" stroke="currentColor" className="text-foam" strokeOpacity="0.75" strokeWidth="2" strokeLinejoin="round" /> : null}
        {tratti.map(({ row, t0 }, index) => {
          const stile = stili.get(row.gas);
          return (
            <line
              key={index}
              x1={x(t0)}
              y1={y(row.da)}
              x2={x(row.runtime)}
              y2={y(row.depth)}
              stroke={stile?.colore ?? "var(--color-lagoon)"}
              strokeWidth={stile?.spessore ?? 3}
              strokeDasharray={stile?.tratto}
              strokeLinecap="round"
            />
          );
        })}
        {cambi.map((cambio, index) => (
          <circle key={index} cx={cambio.x} cy={cambio.y} r="5" className="fill-deep" stroke={cambio.colore} strokeWidth="2.4" />
        ))}
        {etichette.map((etichetta, index) => (
          <text key={index} x={etichetta.x} y={etichetta.y} textAnchor={etichetta.ancora} fontSize="11" fontWeight="600" fill={etichetta.colore}>{etichetta.testo}</text>
        ))}
        {striscia && campioni
          ? campioni.slice(0, -1).map((c, i) => (
              <rect key={i} x={x(c.t)} y={yStriscia} width={Math.max(0.8, x(campioni[i + 1].t) - x(c.t) + 0.4)} height={striscia} fill={tono(Math.max(0, ...c.tessuti))} />
            ))
          : null}
        {punto ? (
          <g>
            <line x1={x(punto.t)} x2={x(punto.t)} y1={padT} y2={yStriscia + striscia} stroke="currentColor" className="text-foam" strokeOpacity="0.6" />
            <circle cx={x(punto.t)} cy={y(punto.depth)} r="6.5" className="fill-foam stroke-deep" strokeWidth="2" />
          </g>
        ) : null}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-mist">
        {[...stili.entries()].map(([gas, stile]) => (
          <span key={gas} className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden><line x1="1" y1="4" x2="21" y2="4" stroke={stile.colore} strokeWidth="3" strokeDasharray={stile.tratto} strokeLinecap="round" /></svg>
            {t(gas)}
          </span>
        ))}
        {confronto ? <span className="inline-flex items-center gap-1.5"><i className="inline-block h-0.5 w-5 bg-foam/75" />{confronto.titolo}</span> : null}
        {soffitto ? <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-4 rounded-sm border border-danger/70 bg-danger/20" />{t("Soffitto: non salire qui")}</span> : null}
        <span>{t("↓ metri · → minuti")}</span>
      </div>
      {striscia ? (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist">
          {t("Striscia: tessuti rispetto al limite")}
          {[[t("bassi"), 30], [t("medi"), 60], [t("vicini"), 90], [t("oltre"), 110]].map(([nome, p]) => (
            <span key={String(nome)} className="inline-flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm" style={{ background: tono(Number(p)) }} />{nome}</span>
          ))}
        </p>
      ) : null}
      {campioni?.length ? (
        punto ? (
          <dl className="mt-3 grid grid-cols-3 gap-x-2 gap-y-2 rounded-2xl border border-lagoon/60 bg-surface px-3 py-2.5 text-sm">
            <Dato label={t("Minuto")} valore={`${Math.round(punto.t)}′`} />
            <Dato label={t("Quota")} valore={`${Math.round(punto.depth)} m`} />
            <Dato label={t("Gas")} valore={t(punto.gas)} colore={stili.get(punto.gas)?.colore} />
            <Dato label={t("PpO2")} valore={numero(punto.ppo2, 2)} tono={punto.ppo2 > 1.6 ? "rosso" : punto.ppo2 > 1.4 ? "ambra" : undefined} />
            <Dato label={t("Soffitto")} valore={punto.soffitto > 0.2 ? `${Math.round(punto.soffitto * 10) / 10} m` : t("libero")} />
            <Dato label={t("Tessuto più carico")} valore={`${carico}%`} tono={carico >= 100 ? "rosso" : carico >= 80 ? "ambra" : undefined} />
          </dl>
        ) : (
          <p className="no-print mt-3 rounded-2xl border border-dashed border-line px-3 py-2.5 text-center text-xs text-mist">{t("Tocca il grafico o scorri col dito: vedi quota, gas, PpO2 e soffitto di ogni minuto.")}</p>
        )
      ) : null}
    </div>
  );
}

function Dato({ label, valore, tono: livello, colore }: { label: string; valore: string; tono?: "ambra" | "rosso"; colore?: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-mist">{label}</dt>
      <dd className={`truncate font-semibold tabular-nums ${livello === "rosso" ? "text-danger" : livello === "ambra" ? "text-warning" : ""}`} style={colore ? { color: colore } : undefined}>{valore}</dd>
    </div>
  );
}

/** Cosa cambia fra il piano e un altro piano, in una frase per riga. */
export function Differenze({ base, altro, nome }: { base: PlanResult; altro: PlanResult; nome: string }) {
  const t = useT();
  const righe = differenze(base, altro, t);
  return (
    <div className="mt-3 rounded-2xl border border-line bg-surface px-3 py-3 text-sm">
      <p className="font-medium text-lagoon">{nome}</p>
      <ul className="mt-1.5 grid gap-1">
        {righe.map((riga) => <li key={riga}>{riga}</li>)}
      </ul>
    </div>
  );
}

export function differenze(base: PlanResult, altro: PlanResult, t: Traduci): string[] {
  const r = Math.round;
  const righe: string[] = [];
  const dRun = r(altro.runtime) - r(base.runtime);
  const dDeco = r(altro.decoMin) - r(base.decoMin);
  righe.push(dRun === 0
    ? t("Runtime uguale: {n}′.", { n: r(altro.runtime) })
    : Math.abs(dRun) === 1
    ? t(dRun > 0 ? "Runtime {n}′, cioè 1 minuto in più." : "Runtime {n}′, cioè 1 minuto in meno.", { n: r(altro.runtime) })
    : dRun > 0
    ? t("Runtime {n}′, cioè {d} minuti in più.", { n: r(altro.runtime), d: dRun })
    : t("Runtime {n}′, cioè {d} minuti in meno.", { n: r(altro.runtime), d: -dRun }));
  if (dDeco !== dRun) righe.push(dDeco >= 0 ? t("Deco {n}′ (+{d}).", { n: r(altro.decoMin), d: dDeco }) : t("Deco {n}′ ({d}).", { n: r(altro.decoMin), d: dDeco }));
  if (r(altro.firstStop) !== r(base.firstStop)) righe.push(altro.firstStop > 0 ? t("Prima tappa a {m} m invece di {da} m.", { m: r(altro.firstStop), da: r(base.firstStop) }) : t("Nessuna tappa obbligatoria."));
  if (r(altro.cns) !== r(base.cns)) righe.push(t("CNS {n}% invece di {da}%.", { n: r(altro.cns), da: r(base.cns) }));
  return righe;
}

/** La lavagnetta come immagine chiara, caratteri grandi: da stampare o tenere sul telefono. */
export async function immagineLavagnetta(principale: PlanResult, riserve: PianoRiserva[], titolo: string, sottotitolo: string, t: Traduci): Promise<Blob> {
  const base = righeLavagnetta(principale);
  const altre = riserve.map((riserva) => ({ titolo: riserva.titolo, righe: riserva.piano ? new Map(righeLavagnetta(riserva.piano).map((riga) => [riga.chiave, riga])) : null }));
  const chiavi = new Map<string, number>();
  for (const riga of base) chiavi.set(riga.chiave, riga.depth);
  for (const altra of altre) for (const [chiave, riga] of altra.righe ?? []) if (!chiavi.has(chiave)) chiavi.set(chiave, riga.depth);
  const ordinate = [...chiavi.entries()].sort((a, b) => {
    const [ga, va] = ordineRiga(a[0], a[1]);
    const [gb, vb] = ordineRiga(b[0], b[1]);
    return ga - gb || va - vb;
  });
  const perChiave = new Map(base.map((riga) => [riga.chiave, riga]));
  const W = 1080;
  const rigaH = 78;
  const testa = 230;
  const H = testa + rigaH * (ordinate.length + 1) + 90;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  if (!g) throw new Error(t("Non riesco a creare l'immagine."));
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#07141a";
  g.font = "700 54px Outfit, system-ui, sans-serif";
  g.fillText(titolo, 48, 86);
  g.font = "400 32px Outfit, system-ui, sans-serif";
  g.fillStyle = "#3d4a50";
  g.fillText(sottotitolo, 48, 136);
  g.font = "400 26px Outfit, system-ui, sans-serif";
  g.fillText(t("Studio Tritone: controlla con un altro strumento."), 48, 180);
  const colonne = [t("Quota"), t("Min"), t("Run"), ...altre.map((altra) => altra.titolo)];
  const xCol = (i: number) => (i === 0 ? 48 : 330 + (i - 1) * ((W - 380) / Math.max(1, colonne.length - 1)));
  g.font = "600 28px Outfit, system-ui, sans-serif";
  g.fillStyle = "#3d4a50";
  colonne.forEach((nome, i) => g.fillText(nome, xCol(i), testa));
  ordinate.forEach(([chiave, depth], indice) => {
    const yy = testa + rigaH * (indice + 1);
    const riga = perChiave.get(chiave);
    if (riga?.cambio) {
      g.fillStyle = "#f4e7c8";
      g.fillRect(24, yy - 54, W - 48, rigaH - 6);
    }
    g.strokeStyle = "#d5d0c6";
    g.beginPath();
    g.moveTo(24, yy + 18);
    g.lineTo(W - 24, yy + 18);
    g.stroke();
    g.fillStyle = "#07141a";
    g.font = "700 46px Outfit, system-ui, sans-serif";
    g.fillText(chiave === "superficie" ? t("Superficie") : `${depth} m`, xCol(0), yy);
    if (riga?.cambio || chiave === "fondo") {
      g.font = "600 24px Outfit, system-ui, sans-serif";
      g.fillStyle = "#8a5610";
      g.fillText(riga ? (riga.cambio ? `→ ${t(riga.gas)}` : t(riga.gas)) : "", xCol(0) + 170, yy);
    }
    g.fillStyle = "#07141a";
    g.font = "500 44px Outfit, system-ui, sans-serif";
    g.fillText(riga ? (chiave === "superficie" ? "" : String(riga.min)) : "–", xCol(1), yy);
    g.font = "700 44px Outfit, system-ui, sans-serif";
    g.fillText(riga ? String(riga.run) : "–", xCol(2), yy);
    g.font = "500 40px Outfit, system-ui, sans-serif";
    altre.forEach((altra, i) => {
      const sua = altra.righe?.get(chiave);
      g.fillStyle = "#3d4a50";
      g.fillText(!altra.righe ? "?" : !sua ? "–" : chiave === "superficie" ? `${sua.run}′` : String(sua.min), xCol(3 + i), yy);
    });
  });
  g.font = "400 24px Outfit, system-ui, sans-serif";
  g.fillStyle = "#3d4a50";
  g.fillText(t("Min: minuti della tappa. Run: minuto in cui la lasci. Riserve: minuti, in fondo il runtime."), 48, H - 40);
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("png"))), "image/png"));
}
