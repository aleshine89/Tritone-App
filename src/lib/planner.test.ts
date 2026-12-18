import assert from "node:assert/strict";
import test from "node:test";
import { densitaFondo, endAzoto, gasResiduo, intervalloSuperficie, litriPerGas, miscelaLoop, planDive, serieGrafici, tempoNonDeco, type Gas, type PlanInput, type PlanResult, ossigenoDopo } from "./planner.ts";

/**
 * Fascia di Dive Tools, confrontata con Subsurface, MultiDeco e Shearwater
 * (ZHL-16C, acqua dolce, discesa 20 m/min, risalita 10 m/min fino a 6 m,
 * poi 1 m/min, tappe da 3 m, ultima a 6 m). Il tempo di fondo è il runtime di
 * uscita dal fondo, discesa compresa, come in planDive. Il confronto toglie i
 * minuti in più della risalita lenta: le tabelle pubblicate usano 10 m/min
 * fino in superficie. Tolleranza: runtime ±2 min o ±5%, prima tappa ±3 m,
 * CNS ±10 punti, OTU ±15%.
 * I profili aria con decompressione della tabella coincidono con GF 30/70,
 * non con 100/100: a 30 m / 25 min il runtime 48 è quello di GF 30/70.
 */
const ARIA: Gas = { o2: 21, he: 0, switchM: 0 };
const EAN50: Gas = { o2: 50, he: 0, switchM: 21 };
const OSSIGENO: Gas = { o2: 100, he: 0, switchM: 6 };

type Profilo = {
  nome: string;
  depth: number;
  bottomMin: number;
  gfLow: number;
  gfHigh: number;
  bottom: Gas;
  deco: Gas[];
  runtime: number[];
  prima: number[];
  cns: number[];
  otu: number[];
};

const PROFILI: Profilo[] = [
  { nome: "Aria 18 m / 30 min, in curva", depth: 18, bottomMin: 30, gfLow: 100, gfHigh: 100, bottom: ARIA, deco: [], runtime: [32, 32, 31, 32], prima: [], cns: [4, 4, 4], otu: [6, 7, 6] },
  { nome: "Aria 30 m / 25 min, GF 30/70", depth: 30, bottomMin: 25, gfLow: 30, gfHigh: 70, bottom: ARIA, deco: [], runtime: [48, 48, 50, 53], prima: [12, 12, 12, 12], cns: [6, 6, 6, 6], otu: [17, 18, 17] },
  { nome: "Aria 40 m / 30 min, EAN50 a 21 m, GF 30/70", depth: 40, bottomMin: 30, gfLow: 30, gfHigh: 70, bottom: ARIA, deco: [EAN50], runtime: [66, 67, 68, 71], prima: [18, 21, 21, 21], cns: [19, 20, 21, 21], otu: [56, 60, 60] },
  { nome: "Tx 21/35, 45 m / 25 min, GF 30/70", depth: 45, bottomMin: 25, gfLow: 30, gfHigh: 70, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO], runtime: [52, 51, 53, 54], prima: [21, 21, 24, 21], cns: [30, 43, 38, 29], otu: [68, 68, 72] },
  { nome: "Tx 21/35, 45 m / 25 min, GF 40/85", depth: 45, bottomMin: 25, gfLow: 40, gfHigh: 85, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO], runtime: [47, 47, 47, 48], prima: [18, 21, 21, 18], cns: [26, 41, 33, 25], otu: [] },
  { nome: "Tx 21/35, 45 m / 25 min, GF 50/85", depth: 45, bottomMin: 25, gfLow: 50, gfHigh: 85, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO], runtime: [47, 46, 46, 47], prima: [15, 21, 18, 15], cns: [26, 41, 31, 24], otu: [] },
  { nome: "Tx 18/45, 60 m / 25 min, GF 30/70", depth: 60, bottomMin: 25, gfLow: 30, gfHigh: 70, bottom: { o2: 18, he: 45, switchM: 0 }, deco: [EAN50, OSSIGENO], runtime: [82, 81, 81, 82], prima: [33, 30, 33, 30], cns: [51, 77, 62, 47], otu: [108, 110, 112] },
  { nome: "Tx 10/70, 90 m / 20 min, GF 30/70", depth: 90, bottomMin: 20, gfLow: 30, gfHigh: 70, bottom: { o2: 10, he: 70, switchM: 0 }, deco: [{ o2: 21, he: 35, switchM: 42 }, EAN50, OSSIGENO], runtime: [140, 147, 144, 132], prima: [54, 54, 60, 51], cns: [86, 149, 111, 74], otu: [] },
];

function base(partial: Partial<PlanInput> & Pick<PlanInput, "depth" | "bottomMin">): PlanInput {
  return {
    algo: "zhl16c",
    gfLow: 30,
    gfHigh: 70,
    vpmLevel: 0,
    descent: 20,
    ascent: 10,
    lastStop: 6,
    bottom: ARIA,
    deco: [],
    ...partial,
  };
}

function nellaFascia(valore: number, riferimenti: number[], assoluto: number, relativo: number) {
  return riferimenti.some((riferimento) => Math.abs(valore - riferimento) <= Math.max(assoluto, Math.abs(riferimento) * relativo));
}

/** Minuti in più rispetto a una risalita costante a 10 m/min, solo da 6 m in su. */
function extraRisalitaLenta(plan: PlanResult): number {
  let extra = 0;
  for (const riga of plan.segments) {
    if (riga.da <= riga.depth) continue;
    const zona = Math.max(0, Math.min(riga.da, 6) - Math.max(riga.depth, 0));
    extra += zona * (1 - 1 / 10);
  }
  return extra;
}

function pianoDi(profilo: Profilo): PlanResult {
  return planDive(base({
    depth: profilo.depth,
    bottomMin: profilo.bottomMin,
    gfLow: profilo.gfLow,
    gfHigh: profilo.gfHigh,
    bottom: profilo.bottom,
    deco: profilo.deco,
  }));
}

for (const profilo of PROFILI) {
  test(profilo.nome, () => {
    const plan = pianoDi(profilo);
    assert.ok(nellaFascia(plan.runtime - extraRisalitaLenta(plan), profilo.runtime, 2, 0.05), `runtime ${plan.runtime}`);
    if (profilo.prima.length === 0) assert.equal(plan.firstStop, 0);
    else assert.ok(nellaFascia(plan.firstStop, profilo.prima, 3, 0), `prima tappa ${plan.firstStop}`);
    if (profilo.cns.length > 0) assert.ok(nellaFascia(plan.cns, profilo.cns, 10, 0), `cns ${plan.cns}`);
    if (profilo.otu.length > 0) assert.ok(nellaFascia(plan.otu, profilo.otu, 0, 0.15), `otu ${plan.otu}`);
  });
}

test("Aria 30 m / 20 min, GF 50/85", () => {
  const plan = planDive(base({ depth: 30, bottomMin: 20, gfLow: 50, gfHigh: 85 }));
  const stretto = planDive(base({ depth: 30, bottomMin: 20, gfLow: 30, gfHigh: 70 }));
  assert.ok(Number.isFinite(plan.runtime));
  assert.ok(plan.runtime <= stretto.runtime);
});

test("il runtime è la somma dei tratti e le tappe stanno sulla griglia", () => {
  const plan = pianoDi(PROFILI[1]);
  const somma = plan.segments.reduce((totale, riga) => totale + riga.minutes, 0);
  assert.ok(Math.abs(somma - plan.runtime) < 0.05);
  assert.equal(plan.segments.at(-1)?.runtime, plan.runtime);
  for (const riga of plan.segments) {
    if (!riga.fase.startsWith("Sosta")) continue;
    assert.equal(riga.depth % 3, 0);
  }
  const finale = plan.segments.find((riga) => riga.fase === "Risalita in superficie");
  assert.ok(finale);
  assert.ok(finale.da <= 6.05);
  assert.ok(Math.abs(finale.minutes - (finale.da - finale.depth)) < 0.05);
});

test("l'ultima tappa può essere a 5 m e da 6 m si risale a 1 m/min", () => {
  const plan = planDive(base({ depth: 30, bottomMin: 25, lastStop: 5, ascent: 10 }));
  const soste = plan.segments.filter((riga) => riga.fase.startsWith("Sosta"));
  assert.ok(soste.some((riga) => riga.depth === 5));
  assert.ok(soste.every((riga) => riga.depth === 5 || riga.depth % 3 === 0));
  assert.equal(soste.some((riga) => riga.depth === 3), false);
  const lenti = plan.segments.filter((riga) => riga.da <= 6.05 && riga.depth < riga.da && !riga.fase.startsWith("Sosta"));
  const metri = lenti.reduce((totale, riga) => totale + riga.da - riga.depth, 0);
  const minuti = lenti.reduce((totale, riga) => totale + riga.minutes, 0);
  assert.ok(Math.abs(metri - 6) < 0.05, `metri lenti ${metri}`);
  assert.ok(Math.abs(minuti - 6) < 0.05, `minuti lenti ${minuti}`);
  const profondo = plan.segments.find((riga) => riga.fase.startsWith("Risalita") && riga.depth >= 6 && riga.da > riga.depth);
  assert.ok(profondo);
  assert.ok(Math.abs(profondo.minutes - (profondo.da - profondo.depth) / 10) < 0.05);
  const aTre = planDive(base({ depth: 30, bottomMin: 25, lastStop: 3, ascent: 9 }));
  assert.ok(aTre.segments.some((riga) => riga.fase.startsWith("Sosta") && riga.depth === 3));
});

test("ZHL-16C non è più permissivo di ZHL-16B e un GF più basso allunga il piano", () => {
  const comune = { depth: 40, bottomMin: 25, deco: [EAN50] };
  const b = planDive(base({ ...comune, algo: "zhl16b" }));
  const c = planDive(base({ ...comune, algo: "zhl16c" }));
  const largo = planDive(base({ ...comune, gfLow: 50, gfHigh: 85 }));
  assert.ok(c.runtime + 0.05 >= b.runtime);
  assert.ok(c.runtime >= largo.runtime);
});

test("un gas di decompressione perso allunga le tappe", () => {
  const con = planDive(base({ depth: 40, bottomMin: 25, deco: [EAN50, OSSIGENO] }));
  const senza = planDive(base({ depth: 40, bottomMin: 25, deco: [EAN50, OSSIGENO], perdi: { indice: 0, daM: 21 } }));
  assert.ok(senza.decoMin >= con.decoMin);
  assert.ok(senza.runtime >= con.runtime);
});

test("la ripetitiva, dopo un intervallo breve, ha meno margine", () => {
  const prima = planDive(base({ depth: 30, bottomMin: 25 }));
  const dopo = planDive(base({ depth: 18, bottomMin: 30, start: intervalloSuperficie(prima.tissues, 20) }));
  const pulita = planDive(base({ depth: 18, bottomMin: 30 }));
  const residuo = gasResiduo(prima.tissues);
  assert.ok(residuo.bar > 0);
  assert.ok(dopo.runtime >= pulita.runtime);
});

test("il tempo di non decompressione scende con la quota", () => {
  const basso = tempoNonDeco(base({ depth: 18, bottomMin: 30 }));
  const alto = tempoNonDeco(base({ depth: 30, bottomMin: 25 }));
  assert.ok(alto.minuti < basso.minuti);
});

test("avvisi di PpO2, ipossia, miscela impossibile e narcosi", () => {
  const alto = planDive(base({ depth: 40, bottomMin: 20, bottom: { o2: 40, he: 0, switchM: 0 } }));
  const ipossico = planDive(base({ depth: 40, bottomMin: 20, bottom: { o2: 10, he: 50, switchM: 0 } }));
  const rotto = planDive(base({ depth: 30, bottomMin: 20, bottom: { o2: 80, he: 40, switchM: 0 } }));
  assert.ok(alto.warnings.some((riga) => riga.includes("1.40") || riga.includes("1.60")));
  assert.ok(ipossico.warnings.some((riga) => riga.toLowerCase().includes("iposs")));
  assert.ok(rotto.warnings.some((riga) => riga.includes("100%")));
  assert.ok(planDive(base({ depth: 40, bottomMin: 20 })).warnings.some((riga) => riga.includes("END") || riga.includes("narcos")));
});

test("densità, END e litri restano fisici", () => {
  assert.ok(densitaFondo(21, 0, 0) > 1 && densitaFondo(21, 0, 0) < 1.4);
  assert.ok(densitaFondo(21, 0, 30) > densitaFondo(21, 0, 0));
  assert.ok(Math.abs(endAzoto(30, 0.79) - 30) < 0.2);
  const plan = planDive(base({ depth: 30, bottomMin: 25 }));
  const litri = litriPerGas(plan.segments, 20, 15);
  assert.ok(litri.some((riga) => riga.gas === "Aria" && riga.litri > 100));
});

test("VPM-B e un livello intermedio producono un piano finito", () => {
  const plan = planDive(base({ algo: "vpm", depth: 40, bottomMin: 25, vpmLevel: 2, deco: [EAN50] }));
  assert.ok(plan.runtime > 25);
  assert.ok(plan.segments.length > 2);
  assert.ok(plan.segments.every((riga) => Number.isFinite(riga.minutes)));
});

test("sul CCR il loop in fondo tiene il setpoint", () => {
  const loop = miscelaLoop(30, 1.3, 21, 0);
  assert.ok(Math.abs(loop.po2 - 1.3) < 0.05);
  const plan = planDive(base({
    depth: 30,
    bottomMin: 40,
    ccr: { discesa: 1.3, fondo: 1.3, deco: 1.3, diluente: ARIA, metabolismo: 1, rmv: 15 },
  }));
  assert.ok(plan.ccr);
  assert.ok(Math.abs(plan.ppo2 - 1.3) < 0.05);
});

const CCR = [
  { nome: "CCR EAN32, 30 m / 60 min, SP 1.3", depth: 30, bottomMin: 60, dil: { o2: 32, he: 0, switchM: 0 } as Gas },
  { nome: "CCR Tx 21/35, 45 m / 45 min, SP 1.3", depth: 45, bottomMin: 45, dil: { o2: 21, he: 35, switchM: 0 } as Gas },
  { nome: "CCR Tx 18/45, 70 m / 30 min, SP 1.3", depth: 70, bottomMin: 30, dil: { o2: 18, he: 45, switchM: 0 } as Gas },
  { nome: "CCR Tx 10/70, 100 m / 25 min, SP 1.3", depth: 100, bottomMin: 25, dil: { o2: 10, he: 70, switchM: 0 } as Gas },
];

for (const profilo of CCR) {
  test(profilo.nome, () => {
    const plan = planDive(base({
      depth: profilo.depth,
      bottomMin: profilo.bottomMin,
      bottom: profilo.dil,
      ccr: { discesa: 1.3, fondo: 1.3, deco: 1.3, diluente: profilo.dil, metabolismo: 1, rmv: 15 },
    }));
    assert.ok(plan.segments.every((riga) => riga.gas.startsWith("SP ")));
    if (plan.ppo2 > 1.35) assert.ok(plan.warnings.some((riga) => riga.includes("diluente supera il setpoint")));
    else assert.ok(Math.abs(plan.ppo2 - 1.3) < 0.05);
    assert.ok(plan.runtime > profilo.bottomMin);
    assert.ok(Number.isFinite(plan.cns) && Number.isFinite(plan.otu));
  });
}

test("CCR bailout da 70 m, Tx 15/55, EAN50, ossigeno", () => {
  const dil = { o2: 15, he: 55, switchM: 0 };
  const plan = planDive(base({
    depth: 70,
    bottomMin: 20,
    bottom: dil,
    deco: [EAN50, OSSIGENO],
    ccr: { discesa: 1.3, fondo: 1.3, deco: 1.3, diluente: dil, metabolismo: 1, rmv: 15 },
    bailoutDa: 40,
  }));
  assert.ok(plan.segments.some((riga) => riga.gas.startsWith("SP ")));
  assert.ok(plan.segments.some((riga) => riga.gas === "EAN50" || riga.gas === "Ossigeno"));
});

test("in CCR un setpoint di deco più alto accorcia le tappe e il diluente non cresce sul fondo", () => {
  const chiuso = (deco: number, bottomMin: number) => planDive(base({
    depth: 45,
    bottomMin,
    bottom: { o2: 21, he: 35, switchM: 0 },
    ccr: { discesa: 1.3, fondo: 1.3, deco, diluente: { o2: 21, he: 35, switchM: 0 }, metabolismo: 0.8, rmv: 15 },
  }));
  const basso = chiuso(1.2, 30);
  const alto = chiuso(1.5, 30);
  assert.ok(alto.decoMin < basso.decoMin);
  const corto = chiuso(1.3, 25);
  const lungo = chiuso(1.3, 40);
  assert.equal(corto.ccr?.dilLitri, lungo.ccr?.dilLitri);
  assert.ok((corto.ccr?.dilLitri ?? 0) > 0);
  assert.ok((lungo.ccr?.o2Litri ?? 0) > (corto.ccr?.o2Litri ?? 0));
});

test("i grafici extra seguono il piano, la PpO2, l'END e la controdiffusione", () => {
  const aria = base({ depth: 30, bottomMin: 25 });
  const piano = planDive(aria);
  const serie = serieGrafici(aria);
  assert.ok(Math.abs((serie.campioni.at(-1)?.t ?? 0) - piano.runtime) < 0.05);
  const fondo = serie.campioni.find((punto) => Math.abs(punto.depth - 30) < 0.05 && punto.t > 5);
  assert.ok(fondo);
  assert.ok(Math.abs(fondo.ppo2 - 0.21 * (1.01325 + 3)) < 0.03);
  assert.ok(Math.abs(fondo.end - 30) < 0.2);
  const inSosta = serie.campioni.find((punto) => punto.sosta && punto.depth <= 6);
  assert.ok(inSosta);
  assert.ok(fondo.n2Tessuto > (serie.campioni[0]?.n2Tessuto ?? 0));
  assert.ok(serie.campioni.every((punto) => punto.heTessuto < 0.02 && punto.n2Tessuto >= 0));
  assert.ok(inSosta.tessuti[2] > fondo.tessuti[2]);
  assert.ok(serie.campioni.every((punto) => punto.tessuti.every((valore) => Number.isFinite(valore) && valore >= 0)));
  assert.equal(serie.cambi.length, 0);
  assert.equal(serie.rischioIbcd, false);

  const rischioso = serieGrafici(base({
    depth: 40,
    bottomMin: 20,
    bottom: { o2: 18, he: 45, switchM: 0 },
    deco: [{ o2: 21, he: 0, switchM: 21 }],
  }));
  assert.ok(rischioso.cambi.some((cambio) => cambio.rischio && cambio.a === "Aria"));
  const fondoTx = rischioso.campioni.find((punto) => punto.depth > 30 && punto.t > 10);
  assert.ok(fondoTx);
  assert.ok(fondoTx.heTessuto > 0.2);
  assert.ok(fondoTx.n2Tessuto + fondoTx.heTessuto >= fondoTx.n2Tessuto);

  const mite = serieGrafici(base({
    depth: 45,
    bottomMin: 20,
    bottom: { o2: 21, he: 35, switchM: 0 },
    deco: [EAN50],
  }));
  assert.ok(mite.cambi.some((cambio) => cambio.a === "EAN50" && !cambio.rischio));

  const chiuso = serieGrafici(base({
    depth: 30,
    bottomMin: 40,
    ccr: { discesa: 0.7, fondo: 1.3, deco: 1.3, diluente: ARIA, metabolismo: 1, rmv: 15 },
  }));
  const sulFondo = chiuso.campioni.find((punto) => Math.abs(punto.depth - 30) < 0.05 && punto.t > 5);
  assert.ok(sulFondo);
  assert.ok(Math.abs((sulFondo.setpoint ?? 0) - 1.3) < 0.01);
  assert.ok(Math.abs(sulFondo.ppo2 - 1.3) < 0.05);
});

test("due livelli restano nel profilo, nell'ordine, e il cambio gas vale anche lì", () => {
  const quadro = planDive(base({ depth: 40, bottomMin: 20, deco: [EAN50] }));
  const multi = planDive(base({
    depth: 40,
    bottomMin: 20,
    deco: [EAN50],
    livelli: [{ depth: 24, minutes: 10 }, { depth: 15, minutes: 8 }],
  }));
  const nomi = multi.segments.map((riga) => riga.fase);
  const i24 = nomi.findIndex((fase) => fase.startsWith("Livello 24"));
  const i15 = nomi.findIndex((fase) => fase.startsWith("Livello 15"));
  assert.ok(i24 >= 0 && i15 > i24);
  assert.equal(multi.segments[i24].gas, "Aria");
  assert.equal(multi.segments[i15].gas, "EAN50");
  assert.ok(Math.abs(multi.segments[i24].minutes - 10) < 0.05);
  assert.ok(Math.abs(multi.segments[i15].minutes - 8) < 0.05);
  assert.ok(multi.runtime > quadro.runtime + 17);
  const grafico = serieGrafici(base({
    depth: 40,
    bottomMin: 20,
    deco: [EAN50],
    livelli: [{ depth: 24, minutes: 10 }, { depth: 15, minutes: 8 }],
  }));
  assert.ok(grafico.campioni.some((punto) => Math.abs(punto.depth - 15) < 0.2 && punto.sosta));
  assert.ok(grafico.cambi.some((cambio) => cambio.a === "EAN50"));
});

/**
 * Confronto con MultiDeco 4.24 (15/12/2026, sul PC del gestore): ZHL-16C, acqua salata, discesa 20 m/min,
 * risalita 10 m/min, dall'ultima tappa 1 m/min, tappe da 3 m, ultima a 6 m, nessun minuto in più al cambio gas.
 * Runtime ±3 min, prima tappa uguale.
 */
const MULTIDECO = [
  { nome: "MultiDeco: aria 40 m / 30 min, EAN50", input: { depth: 40, bottomMin: 30, deco: [EAN50] }, runtime: 75, prima: 21 },
  { nome: "MultiDeco: Tx 18/45 60 m / 25 min", input: { depth: 60, bottomMin: 25, bottom: { o2: 18, he: 45, switchM: 0 }, deco: [EAN50, OSSIGENO] }, runtime: 88, prima: 33 },
  { nome: "MultiDeco: Tx 10/70 90 m / 20 min", input: { depth: 90, bottomMin: 20, bottom: { o2: 10, he: 70, switchM: 0 }, deco: [{ o2: 21, he: 35, switchM: 42 }, EAN50, OSSIGENO] }, runtime: 152, prima: 60 },
  { nome: "MultiDeco: Tx 21/35 45 m / 25 min, GF 50/80", input: { depth: 45, bottomMin: 25, gfLow: 50, gfHigh: 80, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO] }, runtime: 54, prima: 18 },
  { nome: "MultiDeco: CCR Tx 18/45 70 m / 30 min, SP 1.3", input: { depth: 70, bottomMin: 30, bottom: { o2: 18, he: 45, switchM: 0 }, ccr: { discesa: 1.3, fondo: 1.3, deco: 1.3, diluente: { o2: 18, he: 45, switchM: 0 }, metabolismo: 1, rmv: 15 } }, runtime: 135, prima: 42 },
  { nome: "MultiDeco: CCR Tx 21/35 50 m / 40 min, SP 1.3", input: { depth: 50, bottomMin: 40, bottom: { o2: 21, he: 35, switchM: 0 }, ccr: { discesa: 1.3, fondo: 1.3, deco: 1.3, diluente: { o2: 21, he: 35, switchM: 0 }, metabolismo: 1, rmv: 15 } }, runtime: 109, prima: 27 },
];

for (const caso of MULTIDECO) {
  test(caso.nome, () => {
    const plan = planDive(base(caso.input as Partial<PlanInput> & Pick<PlanInput, "depth" | "bottomMin">));
    assert.ok(Math.abs(plan.runtime - caso.runtime) <= 3, `runtime ${plan.runtime} invece di ${caso.runtime}`);
    assert.equal(plan.firstStop, caso.prima);
  });
}

test("le tappe finiscono su un minuto intero di runtime", () => {
  const plan = planDive(base({ depth: 60, bottomMin: 25, bottom: { o2: 18, he: 45, switchM: 0 }, deco: [EAN50, OSSIGENO] }));
  for (const riga of plan.segments.filter((r) => r.fase.startsWith("Sosta"))) assert.ok(Math.abs(riga.runtime - Math.round(riga.runtime)) < 1e-6, `${riga.fase} finisce a ${riga.runtime}`);
});

/**
 * VPM-B confrontato con MultiDeco 4.24 (16/12/2026, codice VPM di Erik Baker): discesa 20 m/min, risalita 10 m/min,
 * dall'ultima tappa 1 m/min. Runtime di fine di ogni tappa, al minuto.
 */
const VPM_MULTIDECO = [
  { nome: "VPM-B +0: aria 40 m / 30 min, EAN50", input: { depth: 40, bottomMin: 30, deco: [EAN50] }, runtime: 65, prima: 21 },
  { nome: "VPM-B +0: Tx 18/45 60 m / 25 min", input: { depth: 60, bottomMin: 25, bottom: { o2: 18, he: 45, switchM: 0 }, deco: [EAN50, OSSIGENO] }, runtime: 71, prima: 36, tappe: [28, 29, 30, 31, 33, 35, 37, 40, 43, 48, 65] },
  { nome: "VPM-B +0: Tx 21/35 45 m / 25 min", input: { depth: 45, bottomMin: 25, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO] }, runtime: 49, prima: 21, tappe: [28, 29, 30, 31, 34, 43] },
  { nome: "VPM-B +0: Tx 10/70 90 m / 20 min", input: { depth: 90, bottomMin: 20, bottom: { o2: 10, he: 70, switchM: 0 }, deco: [EAN50, OSSIGENO] }, runtime: 154, prima: 69, tappe: [23, 24, 25, 26, 27, 28, 30, 31, 34, 36, 39, 43, 47, 52, 59, 67, 71, 76, 82, 91, 104, 148] },
  { nome: "VPM-B +2: Tx 18/45 60 m / 25 min", input: { vpmLevel: 2, depth: 60, bottomMin: 25, bottom: { o2: 18, he: 45, switchM: 0 }, deco: [EAN50, OSSIGENO] }, runtime: 77, prima: 39, tappe: [28, 29, 30, 31, 33, 35, 37, 39, 42, 46, 52, 71] },
  { nome: "VPM-B +2: CCR Tx 21/35 50 m / 40 min, SP 1.3, ultima tappa 3 m", input: { vpmLevel: 2, lastStop: 3, depth: 50, bottomMin: 40, bottom: { o2: 21, he: 35, switchM: 0 }, ccr: { discesa: 1.3, fondo: 1.3, deco: 1.3, diluente: { o2: 21, he: 35, switchM: 0 }, metabolismo: 1, rmv: 15 } }, runtime: 85, prima: 27, tappe: [43, 44, 45, 48, 51, 56, 61, 70, 82] },
];

for (const caso of VPM_MULTIDECO) {
  test(caso.nome, () => {
    const plan = planDive(base({ algo: "vpm", ...caso.input } as Partial<PlanInput> & Pick<PlanInput, "depth" | "bottomMin">));
    assert.ok(Math.abs(plan.runtime - caso.runtime) <= 2, `runtime ${plan.runtime} invece di ${caso.runtime}`);
    assert.equal(plan.firstStop, caso.prima);
    if (caso.tappe) {
      const fini = plan.segments.filter((r) => r.fase.startsWith("Sosta")).map((r) => Math.round(r.runtime));
      assert.equal(fini.length, caso.tappe.length, `tappe ${fini.join(",")}`);
      fini.forEach((fine, i) => assert.ok(Math.abs(fine - caso.tappe[i]) <= 1, `tappa ${i + 1}: ${fine} invece di ${caso.tappe[i]}`));
    }
  });
}

test("VPM-B: più prudenza, più decompressione", () => {
  const piano = (vpmLevel: number) => planDive(base({ algo: "vpm", vpmLevel, depth: 60, bottomMin: 25, bottom: { o2: 18, he: 45, switchM: 0 }, deco: [EAN50, OSSIGENO] })).runtime;
  for (let livello = 1; livello <= 5; livello += 1) assert.ok(piano(livello) >= piano(livello - 1), `+${livello}`);
});

test("altitudine: più in alto, più decompressione; senza altitudine resta il mare", () => {
  const piano = (altitudine?: number) => planDive(base({ depth: 40, bottomMin: 30, deco: [EAN50], acqua: "dolce", altitudine })).runtime;
  assert.equal(piano(0), piano(undefined));
  assert.ok(piano(1000) > piano(0));
  assert.ok(piano(2000) > piano(1000));
});

test("acqua dolce: alla stessa quota meno pressione che in mare", () => {
  const mare = planDive(base({ depth: 40, bottomMin: 30, bottom: { o2: 32, he: 0, switchM: 0 } }));
  const lago = planDive(base({ depth: 40, bottomMin: 30, bottom: { o2: 32, he: 0, switchM: 0 }, acqua: "dolce" }));
  assert.ok(lago.ppo2 < mare.ppo2);
  assert.ok(lago.runtime <= mare.runtime);
});

test("altitudine: l'intervallo di superficie scarica verso l'equilibrio della quota", () => {
  const luogo = { altitudine: 1500 };
  const prima = planDive(base({ depth: 30, bottomMin: 20, ...luogo }));
  const residuo = gasResiduo(intervalloSuperficie(prima.tissues, 24 * 60, luogo), luogo);
  assert.ok(Math.abs(residuo.bar - residuo.equilibrio) < 0.05);
  assert.ok(residuo.equilibrio < 0.7);
});

test("altitudine e lago come MultiDeco 4.24 (profondimetro calibrato in quota)", () => {
  const casi = [
    { altitudine: 0, acqua: "dolce" as const, runtime: 73 },
    { altitudine: 1000, acqua: "dolce" as const, runtime: 80 },
    { altitudine: 2000, acqua: "dolce" as const, runtime: 87 },
    { altitudine: 1000, acqua: "salata" as const, runtime: 81 },
  ];
  for (const caso of casi) {
    const plan = planDive(base({ depth: 40, bottomMin: 30, deco: [EAN50], altitudine: caso.altitudine, acqua: caso.acqua }));
    assert.ok(Math.abs(plan.runtime - caso.runtime) <= 3 + 1e-6, `${caso.acqua} ${caso.altitudine} m: ${plan.runtime} invece di ${caso.runtime}`);
    assert.equal(plan.firstStop, 21);
  }
});

test("CNS e OTU passano all'immersione dopo: il CNS si dimezza in 90 minuti", () => {
  const resto = ossigenoDopo(60, 150, 90);
  assert.ok(Math.abs(resto.cns - 30) < 1e-9);
  assert.equal(resto.otu, 150);
  assert.equal(ossigenoDopo(60, 150, 24 * 60).otu, 0);
  const sola = planDive(base({ depth: 30, bottomMin: 30, bottom: { o2: 32, he: 0, switchM: 0 } }));
  const dopo = planDive(base({ depth: 30, bottomMin: 30, bottom: { o2: 32, he: 0, switchM: 0 }, cnsIniziale: 20, otuIniziale: 40 }));
  assert.ok(Math.abs(dopo.cns - sola.cns - 20) < 1e-6);
  assert.ok(Math.abs(dopo.otu - sola.otu - 40) < 1e-6);
});

test("VPM-B ripetitiva: i nuclei schiacciati allungano la seconda immersione, meno con più superficie", () => {
  const piano = base({ algo: "vpm", depth: 45, bottomMin: 25, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO] });
  const prima = planDive(piano);
  assert.ok(prima.vpm?.maxGrad?.some((g) => g > 0.5));
  const seconda = (minuti: number, nuclei: boolean) =>
    planDive({ ...piano, start: intervalloSuperficie(prima.tissues, minuti), vpmPrima: nuclei ? { gradiente: prima.vpm!.maxGrad!, minuti } : undefined }).runtime;
  assert.ok(seconda(60, true) > seconda(60, false));
  assert.ok(seconda(60, true) >= seconda(240, true));
});

test("SCR passivo 1:10: il loop perde ossigeno col consumo, di più vicino alla superficie", () => {
  const scr = { rapporto: 10, metabolismo: 0.8, rmv: 20 };
  const fondo = miscelaLoop(30, 0, 32, 0, scr);
  // FO2 = 0,32 - 0,68 * 0,8 / (0,1 * 20 * 4 bar) = 0,252
  assert.ok(Math.abs(fondo.fo2 - 25.2) < 0.2);
  assert.ok(miscelaLoop(6, 0, 32, 0, scr).fo2 < fondo.fo2);
  assert.ok(Math.abs(miscelaLoop(30, 1.3, 32, 0).po2 - 1.3) < 0.05);
});

test("SCR passivo: in risalita passa al circuito aperto sul primo gas deco e conta il gas di rifornimento", () => {
  const dil = { o2: 21, he: 35, switchM: 0 };
  const ccr = { discesa: 0, fondo: 0, deco: 0, diluente: dil, metabolismo: 0.8, rmv: 20, passivo: 10 };
  const plan = planDive(base({ depth: 50, bottomMin: 40, bottom: dil, deco: [EAN50, OSSIGENO], ccr }));
  assert.ok(plan.segments.some((riga) => riga.gas === "SCR 1:10"));
  assert.ok(!plan.segments.some((riga) => riga.gas.startsWith("SCR") && riga.depth < 21 - 0.1));
  assert.ok(plan.segments.some((riga) => riga.gas === "EAN50"));
  assert.equal(plan.ccr?.o2Litri, 0);
  assert.ok((plan.ccr?.dilLitri ?? 0) > 400);
  assert.ok(plan.warnings.some((riga) => riga.startsWith("SCR: sopra")));
  // stesso profilo a circuito aperto: il loop passivo ha meno ossigeno, quindi deco più lunga
  const aperto = planDive(base({ depth: 50, bottomMin: 40, bottom: dil, deco: [EAN50, OSSIGENO] }));
  assert.ok(plan.runtime >= aperto.runtime);
  const grafico = serieGrafici(base({ depth: 50, bottomMin: 40, bottom: dil, deco: [EAN50, OSSIGENO], ccr }));
  assert.ok(grafico.campioni.length > 0);
});

test("SCR passivo senza gas deco: risale sul gas di fondo in circuito aperto da dove il loop diventa ipossico", () => {
  const dil = { o2: 32, he: 0, switchM: 0 };
  const plan = planDive(base({ depth: 30, bottomMin: 50, bottom: dil, ccr: { discesa: 0, fondo: 0, deco: 0, diluente: dil, metabolismo: 0.8, rmv: 20, passivo: 10 } }));
  assert.ok(plan.segments.some((riga) => riga.gas === "EAN32"));
  assert.ok(!plan.segments.some((riga) => riga.gas.startsWith("SCR") && riga.depth < 3));
});

test("MultiDeco SCR 1:10 (caduta di O2 inserita a mano): Tx 21/35 50 m / 40 min, EAN50 e ossigeno, runtime 121", () => {
  const dil = { o2: 21, he: 35, switchM: 0 };
  const plan = planDive(base({ depth: 50, bottomMin: 40, bottom: dil, deco: [EAN50, OSSIGENO], ccr: { discesa: 0, fondo: 0, deco: 0, diluente: dil, metabolismo: 0.8, rmv: 20, passivo: 10 } }));
  assert.ok(Math.abs(plan.runtime - 121) <= 1, `runtime ${plan.runtime}`);
  assert.equal(plan.firstStop, 30);
  assert.ok(Math.abs((plan.ccr?.fo2 ?? 0) - 15.7) < 0.2);
});

test("MultiDeco VPM-B ripetitiva: Tx 21/35 45 m / 25 min due volte, 30 min / 1 h / 2 h / 4 h di superficie", () => {
  const piano = base({ algo: "vpm", depth: 45, bottomMin: 25, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [EAN50, OSSIGENO] });
  const prima = planDive(piano);
  assert.ok(Math.abs(prima.runtime - 49) <= 1);
  const attesi: [number, number][] = [[30, 55], [60, 52], [120, 50], [240, 49]];
  for (const [minuti, runtime] of attesi) {
    const seconda = planDive({
      ...piano,
      start: intervalloSuperficie(prima.tissues, minuti),
      vpmPrima: { gradiente: prima.vpm!.maxGrad!, minuti, inizialeN2: prima.vpm!.inizialeN2, inizialeHe: prima.vpm!.inizialeHe },
    });
    assert.ok(Math.abs(seconda.runtime - runtime) <= 1, `${minuti} min: runtime ${seconda.runtime} invece di ${runtime}`);
  }
});

test("grafici: il soffitto c'è in decompressione e sparisce in superficie", () => {
  const input = { algo: "zhl16c" as const, gfLow: 30, gfHigh: 70, vpmLevel: 0, descent: 20, ascent: 10, lastStop: 6 as const, depth: 50, bottomMin: 30, bottom: { o2: 21, he: 35, switchM: 0 }, deco: [{ o2: 50, he: 0, switchM: 21 }, { o2: 100, he: 0, switchM: 6 }] };
  const plan = planDive(input);
  const campioni = serieGrafici(input).campioni;
  const fineFondo = campioni.find((c) => Math.abs(c.t - 30) < 0.01);
  assert.ok(fineFondo && fineFondo.soffitto > plan.firstStop - 6, `soffitto a fine fondo ${fineFondo?.soffitto}`);
  for (const c of campioni) assert.ok(c.soffitto <= c.depth + 0.6, `al minuto ${c.t} il soffitto ${c.soffitto} sta sotto la quota ${c.depth}`);
  assert.ok(campioni[campioni.length - 1].soffitto < 0.5);
});

test("non decompressione esatta: mai oltre il tempo in cui il soffitto lascia la superficie", () => {
  for (const depth of [18, 24, 30, 40]) {
    const ndl = tempoNonDeco(base({ depth, bottomMin: 20 }));
    if (ndl.oltre) continue;
    // Col vecchio margine di 0,5 m: primo minuto con tappa secondo planDive.
    let vecchio = 0;
    while (vecchio < 300 && planDive(base({ depth, bottomMin: vecchio + 1 })).firstStop <= 0) vecchio += 1;
    assert.ok(ndl.minuti <= vecchio, `${depth} m: ${ndl.minuti} > ${vecchio}`);
    // Un minuto dopo il limite il soffitto è già sotto la superficie.
    assert.ok(planDive(base({ depth, bottomMin: ndl.minuti + 1, ndlEsatto: true })).firstStop > 0);
    assert.equal(planDive(base({ depth, bottomMin: ndl.minuti, ndlEsatto: true })).firstStop, 0);
  }
});
