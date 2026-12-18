export type Algo = "zhl16b" | "zhl16c" | "vpm";

export const CHIAVE_PIANO_LOGBOOK = "tritone-piano-logbook";

export type Gas = { o2: number; he: number; switchM: number };

export type TissueState = { n2: number[]; he: number[] };

export type PlanInput = {
  algo: Algo;
  depth: number;
  /** Solo per tempoNonDeco: senza tappa solo se il soffitto (GF alto) è proprio in superficie, non fino a 0,5 m. */
  ndlEsatto?: boolean;
  /** Runtime a cui inizia la risalita, in minuti. La discesa è già compresa. */
  bottomMin: number;
  gfLow: number;
  gfHigh: number;
  vpmLevel: number;
  descent: number;
  ascent: number;
  lastStop: 3 | 5 | 6;
  bottom: Gas;
  deco: Gas[];
  /** Tessuti già carichi, dopo un intervallo di superficie. Senza, si parte da saturati in aria. */
  start?: TissueState;
  /** Gas di deco perso: da questa quota in su non si usa più. L'indice è nella lista deco. */
  perdi?: { indice: number; daM: number };
  /** Se presente, il fondo è a circuito chiuso. Il gas di fondo è il diluente. */
  ccr?: {
    discesa: number;
    fondo: number;
    deco: number;
    diluente: Gas;
    metabolismo: number;
    rmv: number;
    /** SCR passivo: rapporto di scarico 1:N (es. 10). Senza, è un CCR a setpoint costante. */
    passivo?: number;
  };
  /** Tratti in quota dopo il fondo, prima della risalita finale. */
  livelli?: { depth: number; minutes: number }[];
  /** Quota a cui si passa al circuito aperto sui gas di bailout. Solo con ccr. */
  bailoutDa?: number;
  /** Altitudine del punto d'immersione, in metri sul mare. Senza, livello del mare. */
  altitudine?: number;
  /** Acqua salata (mare, predefinita) o dolce (lago). */
  acqua?: "salata" | "dolce";
  /** CNS (%) e OTU già accumulati nelle immersioni prima, dopo l'intervallo di superficie (vedi ossigenoDopo). */
  cnsIniziale?: number;
  otuIniziale?: number;
  /** VPM-B ripetitiva: gradiente massimo dell'immersione prima (per compartimento), i suoi gradienti iniziali e i minuti di superficie. */
  vpmPrima?: { gradiente: number[]; minuti: number; inizialeN2?: number[]; inizialeHe?: number[] };
};

/** Dove ci si immerge: altitudine e tipo d'acqua. */
export type Luogo = { altitudine?: number; acqua?: "salata" | "dolce" };

export type Segment = {
  fase: string;
  /** Quota di partenza del tratto, in metri. */
  da: number;
  depth: number;
  minutes: number;
  gas: string;
  runtime: number;
};

export type PlanResult = {
  segments: Segment[];
  runtime: number;
  decoMin: number;
  ppo2: number;
  end: number;
  cns: number;
  otu: number;
  warnings: string[];
  firstStop: number;
  tissues: TissueState;
  /** Solo VPM-B: i gradienti ammessi finali, per i grafici dei tessuti. */
  vpm?: GradientiVpm;
  /** Litri di ossigeno metabolico e di diluente, e la miscela del loop in fondo. */
  ccr?: { o2Litri: number; dilLitri: number; fo2: number; fhe: number; scr?: boolean };
};

const N = 16;
const HT_N2 = [5, 8, 12.5, 18.5, 27, 38.3, 54.3, 77, 109, 146, 187, 239, 305, 390, 498, 635];
const HT_HE = [1.88, 3.02, 4.72, 6.99, 10.21, 14.48, 20.53, 29.11, 41.2, 55.19, 70.69, 90.34, 115.29, 147.42, 188.24, 240.03];
const B_N2 = [0.5578, 0.6514, 0.7222, 0.7825, 0.8126, 0.8434, 0.8693, 0.891, 0.9092, 0.9222, 0.9319, 0.9403, 0.9477, 0.9544, 0.9602, 0.9653];
const A_HE = [1.6189, 1.383, 1.1919, 1.0458, 0.922, 0.8205, 0.7305, 0.6502, 0.595, 0.5545, 0.5333, 0.5189, 0.5181, 0.5176, 0.5172, 0.5119];
const B_HE = [0.477, 0.5747, 0.6527, 0.7223, 0.7582, 0.7957, 0.8279, 0.8553, 0.8757, 0.8903, 0.8997, 0.9073, 0.9122, 0.9171, 0.9217, 0.9267];
const A_N2: Record<"zhl16b" | "zhl16c", number[]> = {
  zhl16b: [1.1696, 1, 0.8618, 0.7562, 0.6667, 0.56, 0.4947, 0.45, 0.4187, 0.3798, 0.3497, 0.3223, 0.285, 0.2737, 0.2523, 0.2327],
  zhl16c: [1.1696, 1, 0.8618, 0.7562, 0.62, 0.5043, 0.441, 0.4, 0.375, 0.35, 0.3295, 0.3065, 0.2835, 0.261, 0.248, 0.2327],
};

const SURFACE_MARE = 1.01325;
/** Pressione in superficie e bar per metro d'acqua: le imposta conAmbiente per ogni calcolo. */
let SURFACE = SURFACE_MARE;
/** Acqua salata: 1 bar ogni 10 m (come MultiDeco). Acqua dolce: 3% in meno. */
const BAR_M_SALATA = 0.1;
const BAR_M_DOLCE = 0.1 / 1.03;
let BAR_M = BAR_M_SALATA;

/** Pressione atmosferica a una quota, atmosfera standard. */
export function pressioneAltitudine(metri: number): number {
  const h = Math.min(6000, Math.max(0, metri));
  return SURFACE_MARE * Math.pow(1 - 2.25577e-5 * h, 5.25588);
}

/** Esegue un calcolo con il vapore dell'algoritmo e la pressione del luogo, poi rimette i valori di prima. */
function conAmbiente<T>(algo: Algo | null, luogo: (Luogo & { ccr?: PlanInput["ccr"] }) | undefined, calcolo: () => T): T {
  const prima = { VAPOR, SURFACE, BAR_M, SCR };
  if (algo) VAPOR = algo === "vpm" ? VAPORE_VPM : VAPORE_BUHLMANN;
  SURFACE = pressioneAltitudine(luogo?.altitudine ?? 0);
  BAR_M = luogo?.acqua === "dolce" ? BAR_M_DOLCE : BAR_M_SALATA;
  const ccr = luogo?.ccr;
  SCR = ccr?.passivo && ccr.passivo > 1 ? { scarico: 1 / ccr.passivo, vo2: Math.max(0, ccr.metabolismo), rmv: Math.max(1, ccr.rmv) } : null;
  try {
    return calcolo();
  } finally {
    VAPOR = prima.VAPOR;
    SURFACE = prima.SURFACE;
    BAR_M = prima.BAR_M;
    SCR = prima.SCR;
  }
}

/** SCR passivo in corso (lo imposta conAmbiente): frazione scaricata, ossigeno consumato e ventilazione in L/min. */
let SCR: { scarico: number; vo2: number; rmv: number } | null = null;

/** Gas di rifornimento dell'SCR passivo, in litri di superficie al minuto: scarico più ossigeno consumato. */
function rifornimentoScr(depth: number): number {
  if (!SCR) return 0;
  return SCR.scarico * SCR.rmv * ambient(depth) / SURFACE + SCR.vo2;
}

/** Quota più bassa a cui il loop passivo resta sopra 0,16 bar di ossigeno. 0 se va bene anche in superficie. */
function quotaIpossicaScr(dil: Gas, finoA: number): number {
  for (let q = 0; q <= finoA; q += 0.5) {
    if (loopAt(q, 0, dil).po2 >= 0.16) return q;
  }
  return finoA;
}

/** Quota in metri a cui c'è questa pressione. */
function quotaDa(pressione: number): number {
  return (pressione - SURFACE) / BAR_M;
}
/** Vapore acqueo negli alveoli: 0,0627 bar per Bühlmann; il VPM-B di Baker usa 0,0493. Lo sceglie planDive. */
const VAPORE_BUHLMANN = 0.0627;
const VAPORE_VPM = 0.0493;
let VAPOR = VAPORE_BUHLMANN;
const K_N2 = HT_N2.map((ht) => Math.LN2 / ht);
const K_HE = HT_HE.map((ht) => Math.LN2 / ht);

/** Raggi critici VPM-B a +0 (micron 0,55 e 0,45) e i moltiplicatori dei livelli di prudenza da +0 a +5. */
const R_N2 = 0.55e-6;
const R_HE = 0.45e-6;
const VPM_BUMP = [1, 1.05, 1.12, 1.22, 1.35, 1.5];

type Load = TissueState;

function emptyLoad(): Load {
  const n2 = Array.from({ length: N }, () => (SURFACE - VAPOR) * 0.7902);
  const he = Array.from({ length: N }, () => 0);
  return { n2, he };
}

function clone(load: Load): Load {
  return { n2: load.n2.slice(), he: load.he.slice() };
}

const ARIA: Gas = { o2: 21, he: 0, switchM: 0 };

/** In superficie si respira aria: l'azoto e l'elio ancora nei tessuti scendono verso l'equilibrio. */
export function intervalloSuperficie(load: TissueState, minutes: number, luogo?: Luogo): TissueState {
  return conAmbiente(null, luogo, () => {
    const next = clone(load);
    expose(next, ARIA, 0, 0, Math.max(0, minutes));
    return next;
  });
}

/**
 * Ossigeno che resta dopo un intervallo di superficie: il CNS si dimezza ogni 90 minuti,
 * l'OTU si somma su tutta la giornata e si azzera dopo 24 ore.
 */
export function ossigenoDopo(cns: number, otu: number, minuti: number): { cns: number; otu: number } {
  const m = Math.max(0, minuti);
  return { cns: Math.max(0, cns) * Math.pow(0.5, m / 90), otu: m >= 24 * 60 ? 0 : Math.max(0, otu) };
}

export function gasResiduo(load: TissueState, luogo?: Luogo): { bar: number; equilibrio: number } {
  return conAmbiente(null, luogo, () => {
    let bar = 0;
    for (let i = 0; i < N; i += 1) bar = Math.max(bar, load.n2[i] + load.he[i]);
    return { bar, equilibrio: (SURFACE - VAPOR) * 0.7902 };
  });
}

function ambient(depth: number): number {
  return SURFACE + depth * BAR_M;
}

function fractions(gas: Gas): { o2: number; he: number; n2: number } {
  const o2 = gas.o2 / 100;
  const he = gas.he / 100;
  return { o2, he, n2: Math.max(0, 1 - o2 - he) };
}

function inspired(gas: Gas, depth: number): { n2: number; he: number } {
  const dry = Math.max(0, ambient(depth) - VAPOR);
  const mix = fractions(gas);
  return { n2: dry * mix.n2, he: dry * mix.he };
}

function schreiner(p0: number, pi0: number, pi1: number, k: number, minutes: number): number {
  if (minutes <= 0) return p0;
  const r = (pi1 - pi0) / minutes;
  const e = Math.exp(-k * minutes);
  return pi0 + r * (minutes - 1 / k) - (pi0 - p0 - r / k) * e;
}

function expose(load: Load, gas: Gas, from: number, to: number, minutes: number) {
  if (minutes <= 0) return;
  const a = inspired(gas, from);
  const b = inspired(gas, to);
  for (let i = 0; i < N; i += 1) {
    load.n2[i] = schreiner(load.n2[i], a.n2, b.n2, K_N2[i], minutes);
    load.he[i] = schreiner(load.he[i], a.he, b.he, K_HE[i], minutes);
  }
}

function ceilingBuhl(load: Load, algo: "zhl16b" | "zhl16c", gf: number): number {
  let worst = 0;
  const g = Math.min(1, Math.max(0.05, gf));
  for (let i = 0; i < N; i += 1) {
    const pt = load.n2[i] + load.he[i];
    const ratio = pt > 1e-9 ? load.he[i] / pt : 0;
    const a = A_N2[algo][i] * (1 - ratio) + A_HE[i] * ratio;
    const b = B_N2[i] * (1 - ratio) + B_HE[i] * ratio;
    const amb = (pt - g * a) / (g / b + 1 - g);
    const depth = quotaDa(amb);
    if (depth > worst) worst = depth;
  }
  return Math.max(0, worst);
}

function gasName(gas: Gas): string {
  const o2 = Math.round(gas.o2);
  const he = Math.round(gas.he);
  if (he <= 0 && o2 >= 99) return "Ossigeno";
  if (he <= 0 && o2 >= 20 && o2 <= 22) return "Aria";
  if (he <= 0) return `EAN${o2}`;
  return `Tx ${o2}/${he}`;
}

const FASCE_CNS: [number, number][] = [
  [0.6, 720],
  [0.7, 570],
  [0.8, 450],
  [0.9, 360],
  [1, 300],
  [1.1, 240],
  [1.2, 210],
  [1.3, 180],
  [1.4, 150],
  [1.5, 120],
  [1.6, 45],
];

/**
 * Minuti NOAA per il 100% del CNS, interpolati in linea retta tra una riga e l'altra della tabella
 * (come MultiDeco da 0,6 a 1,5, verificato il 15/12/2026). Da 1,6 a 1,65 resta il limite NOAA di 45 minuti:
 * è la stessa tolleranza del cambio gas (ossigeno a 6 m = 1,61 con la pressione vera in superficie).
 * Sopra 1,65 la NOAA non dà limiti: il limite scende in fretta (a 1,7 circa 20 minuti; MultiDeco è ancora più severo).
 * Sotto 0,6 non conta.
 */
function limiteCns(ppo2: number): number | null {
  if (ppo2 < 0.6 - 1e-9) return null;
  if (ppo2 > 1.65) return 45 * Math.exp(-(ppo2 - 1.65) / 0.064);
  if (ppo2 > 1.6) return 45;
  for (let i = 1; i < FASCE_CNS.length; i += 1) {
    const [p0, m0] = FASCE_CNS[i - 1];
    const [p1, m1] = FASCE_CNS[i];
    if (ppo2 <= p1 + 1e-9) return m0 + ((ppo2 - p0) / (p1 - p0)) * (m1 - m0);
  }
  return FASCE_CNS[0][1];
}

function otuPerMin(ppo2: number): number {
  if (ppo2 <= 0.5) return 0;
  return ((ppo2 - 0.5) / 0.5) ** 0.83;
}

/** Come MultiDeco: ogni tappa finisce su un minuto intero di runtime. Ogni tappa, dalla prima in poi, dura quindi almeno fino al minuto intero successivo, viaggio compreso. */
function finoAlMinuto(runtime: number): number {
  // si riparte al minuto intero successivo, anche se si arriva proprio allo scoccare del minuto
  return Math.floor(runtime + 1e-6) + 1 - runtime;
}

const minutiRighe = (righe: { minutes: number }[]) => righe.reduce((somma, riga) => somma + riga.minutes, 0);

function snapUp(depth: number, step: number, last: number): number {
  if (depth <= 0.05) return 0;
  const grid = Math.ceil((depth - 1e-6) / step) * step;
  return Math.max(last, grid);
}

/** Da 6 m in su la risalita è a 1 m/min. Più fondo resta la velocità impostata. */
const QUOTA_LENTA = 6;

function minutiRisalita(da: number, a: number, ascent: number): number {
  if (da <= a) return 0;
  const veloce = Math.max(0, da - Math.max(a, QUOTA_LENTA));
  const lento = Math.max(0, Math.min(da, QUOTA_LENTA) - Math.max(0, a));
  return veloce / Math.max(1, ascent) + lento / 1;
}

/** Spezza sul confine dei 6 m, così il profilo mostra il cambio di velocità. */
function quoteRisalita(da: number, a: number): number[] {
  if (da <= a + 1e-6) return [];
  if (da > QUOTA_LENTA + 0.05 && a < QUOTA_LENTA - 0.05) return [QUOTA_LENTA, a];
  return [a];
}

function pickGas(depth: number, bottom: Gas, deco: Gas[]): Gas {
  let chosen = bottom;
  for (const gas of deco) {
    if (gas.switchM + 0.05 < depth) continue;
    const ppo2 = fractions(gas).o2 * ambient(depth);
    if (ppo2 > 1.65) continue;
    if (fractions(gas).o2 >= fractions(chosen).o2) chosen = gas;
  }
  return chosen;
}

// ---------------------------------------------------------------------------
// VPM-B: il modello a bolle di Erik Baker (VPMDECO con la compensazione di Boyle).
// Pressioni in bar (1 bar = 10 m, come il resto del pianificatore), raggi in metri, tensioni superficiali in N/m.
// ---------------------------------------------------------------------------
const VPM_GAMMA = 0.0179;
const VPM_GAMMA_C = 0.257;
/** Parametro del volume critico, 7500 fsw·min come in VPMDECO, in Pa·min. */
const VPM_LAMBDA_PA = (7500 / 33) * 101325;
/** Gradiente a cui i nuclei diventano impermeabili: 8,2 atm. */
const VPM_IMPERM = 8.2 * 1.01325;
const VPM_RIGENERA = 20160;
/** Ossigeno e anidride carbonica nei tessuti: 102 mmHg. */
const VPM_ALTRI = (102 / 760) * 1.01325;
const PA = 1e5;

type Esposizione = (load: Load, from: number, to: number, minutes: number) => void;

/** Raggi critici e massima pressione di schiacciamento di ogni compartimento, per azoto ed elio. */
type StatoVpm = { raggioN2: number[]; raggioHe: number[]; crushN2: number[]; crushHe: number[] };

/** Gradienti ammessi (bar) e i dati che servono al volume critico. */
export type GradientiVpm = {
  n2: number[];
  he: number[];
  inizialeN2: number[];
  inizialeHe: number[];
  crushN2: number[];
  crushHe: number[];
  /** Gradiente massimo raggiunto alle tappe (bar), per la VPM-B ripetitiva. */
  maxGrad?: number[];
};

/**
 * Raggi critici di partenza. Nella ripetitiva i nuclei schiacciati dall'immersione prima non si sono ancora rigenerati:
 * il raggio cresce e il gradiente ammesso cala (VPM_REPETITIVE_ALGORITHM di Baker).
 */
function statoVpm(livello: number, prima?: PlanInput["vpmPrima"]): StatoVpm {
  const bump = VPM_BUMP[Math.min(VPM_BUMP.length - 1, Math.max(0, Math.round(livello)))];
  const regola = (r0: number, i: number, inizialiPrima?: number[]) => {
    const g = prima?.gradiente[i] ?? 0;
    const gPa = g * PA;
    // Baker: si confronta con il gradiente iniziale consentito dell'immersione prima (dopo schiacciamento e rigenerazione)
    const iniziale = inizialiPrima?.[i] != null ? inizialiPrima[i] * PA : (2 * VPM_GAMMA * (VPM_GAMMA_C - VPM_GAMMA)) / (r0 * VPM_GAMMA_C);
    if (!(gPa > iniziale)) return r0;
    const nuovo = (2 * VPM_GAMMA * (VPM_GAMMA_C - VPM_GAMMA)) / (gPa * VPM_GAMMA_C);
    return r0 + (r0 - nuovo) * Math.exp(-Math.max(0, prima?.minuti ?? 0) / VPM_RIGENERA);
  };
  return {
    raggioN2: Array.from({ length: N }, (_, i) => regola(R_N2 * bump, i, prima?.inizialeN2)),
    raggioHe: Array.from({ length: N }, (_, i) => regola(R_HE * bump, i, prima?.inizialeHe)),
    crushN2: Array.from({ length: N }, () => 0),
    crushHe: Array.from({ length: N }, () => 0),
  };
}

/** Ripercorre la risalita e tiene, per ogni compartimento, il gradiente più alto all'arrivo a una tappa (CALC_MAX_ACTUAL_GRADIENT). */
function gradientiMassimi(load: Load, da: number, righe: { depth: number; minutes: number; kind: "move" | "stop" }[], esponi: (l: Load, riga: number, from: number) => void): number[] {
  const work = clone(load);
  const massimo = Array.from({ length: N }, () => 0);
  let qui = da;
  righe.forEach((riga, indice) => {
    if (riga.kind === "stop") {
      for (let i = 0; i < N; i += 1) massimo[i] = Math.max(massimo[i], work.n2[i] + work.he[i] + VPM_ALTRI - ambient(riga.depth));
    }
    esponi(work, indice, qui);
    qui = riga.depth;
  });
  return massimo;
}

/** Radice di a·r³ − b·r² − c = 0 tra basso e alto (la funzione cambia segno nell'intervallo). */
function radiceRaggio(a: number, b: number, c: number, basso: number, alto: number): number {
  const f = (r: number) => a * r * r * r - b * r * r - c;
  let lo = basso;
  let hi = alto;
  let flo = f(lo);
  for (let n = 0; n < 100; n += 1) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if ((fm < 0) === (flo < 0)) {
      lo = mid;
      flo = fm;
    } else hi = mid;
    if (hi - lo < 1e-15) break;
  }
  return (lo + hi) / 2;
}

/** Dopo un tratto in discesa: pressione di schiacciamento dei nuclei (CALC_CRUSHING_PRESSURE). */
function schiacciaVpm(stato: StatoVpm, prima: Load, dopo: Load, from: number, to: number, minutes: number, esponi: Esposizione) {
  if (to <= from + 1e-6 || minutes <= 0) return;
  const pFine = ambient(to);
  const pelle = 2 * (VPM_GAMMA_C - VPM_GAMMA);
  for (let i = 0; i < N; i += 1) {
    const tensioneFine = dopo.n2[i] + dopo.he[i] + VPM_ALTRI;
    const gradFine = pFine - tensioneFine;
    let crushN2 = gradFine;
    let crushHe = gradFine;
    if (gradFine > VPM_IMPERM) {
      // punto in cui il nucleo diventa impermeabile, cercato lungo il tratto
      let lo = 0;
      let hi = minutes;
      let pOnset = pFine;
      let tOnset = tensioneFine;
      for (let n = 0; n < 40; n += 1) {
        const t = (lo + hi) / 2;
        const quota = from + ((to - from) * t) / minutes;
        const prova = clone(prima);
        esponi(prova, from, quota, t);
        const tensione = prova.n2[i] + prova.he[i] + VPM_ALTRI;
        pOnset = ambient(quota);
        tOnset = tensione;
        if (pOnset - tensione > VPM_IMPERM) hi = t;
        else lo = t;
      }
      const dopoOnset = (raggio: number) => {
        const rOnset = 1 / ((VPM_IMPERM * PA) / pelle + 1 / raggio);
        const a = (pFine - pOnset) * PA + tOnset * PA + pelle / rOnset;
        const c = tOnset * PA * rOnset ** 3;
        const rFine = radiceRaggio(a, pelle, c, pelle / a, rOnset);
        return (VPM_IMPERM * PA + (pFine - pOnset) * PA + tOnset * PA * (1 - rOnset ** 3 / rFine ** 3)) / PA;
      };
      crushN2 = dopoOnset(stato.raggioN2[i]);
      crushHe = dopoOnset(stato.raggioHe[i]);
    }
    stato.crushN2[i] = Math.max(stato.crushN2[i], crushN2);
    stato.crushHe[i] = Math.max(stato.crushHe[i], crushHe);
  }
}

/** Rigenerazione dei nuclei e gradienti iniziali (NUCLEAR_REGENERATION e CALC_INITIAL_ALLOWABLE_GRADIENT). */
function gradientiInizialiVpm(stato: StatoVpm, minutiImmersione: number): GradientiVpm {
  const pelle = 2 * (VPM_GAMMA_C - VPM_GAMMA);
  const calcola = (raggio: number, crush: number) => {
    const crushPa = Math.max(0, crush) * PA;
    const rFine = 1 / (crushPa / pelle + 1 / raggio);
    const rRig = raggio + (rFine - raggio) * Math.exp(-minutiImmersione / VPM_RIGENERA);
    const denominatore = rRig * (raggio - rFine);
    const rapporto = Math.abs(denominatore) > 1e-30 ? (rFine * (raggio - rRig)) / denominatore : 1;
    const gPa = (2 * VPM_GAMMA * (VPM_GAMMA_C - VPM_GAMMA)) / (rRig * VPM_GAMMA_C);
    return { g: gPa / PA, crush: Math.max(0, crush) * rapporto };
  };
  const n2 = stato.raggioN2.map((r, i) => calcola(r, stato.crushN2[i]));
  const he = stato.raggioHe.map((r, i) => calcola(r, stato.crushHe[i]));
  return {
    n2: n2.map((x) => x.g),
    he: he.map((x) => x.g),
    inizialeN2: n2.map((x) => x.g),
    inizialeHe: he.map((x) => x.g),
    crushN2: n2.map((x) => x.crush),
    crushHe: he.map((x) => x.crush),
  };
}

function gradientePesato(load: Load, i: number, gN2: number, gHe: number): number {
  const pt = load.n2[i] + load.he[i];
  return pt > 1e-9 ? (gHe * load.he[i] + gN2 * load.n2[i]) / pt : gN2;
}

/** Compensazione di Boyle: il nucleo si espande salendo dalla prima tappa, il gradiente ammesso cala (BOYLES_LAW_COMPENSATION). */
function gradienteBoyle(g: number, pPrima: number, pDopo: number): number {
  if (g <= 1e-9 || pDopo >= pPrima - 1e-9) return g;
  const r1 = (2 * VPM_GAMMA) / (g * PA);
  const a = pDopo * PA;
  const c = (pPrima * PA + (2 * VPM_GAMMA) / r1) * r1 ** 3;
  const r = radiceRaggio(a, -2 * VPM_GAMMA, c, r1, r1 * Math.cbrt(pPrima / pDopo));
  return (2 * VPM_GAMMA) / r / PA;
}

/** Quota più alta raggiungibile con i gradienti dati. Con primaTappa e prossima applica la compensazione di Boyle. */
function soffittoVpm(load: Load, gr: GradientiVpm, primaTappa = 0, prossima = 0): number {
  const pPrima = ambient(primaTappa);
  const pDopo = ambient(Math.max(0, prossima));
  let peggiore = 0;
  for (let i = 0; i < N; i += 1) {
    const gN2 = primaTappa > 0 ? gradienteBoyle(gr.n2[i], pPrima, pDopo) : gr.n2[i];
    const gHe = primaTappa > 0 ? gradienteBoyle(gr.he[i], pPrima, pDopo) : gr.he[i];
    const tollerata = load.n2[i] + load.he[i] + VPM_ALTRI - gradientePesato(load, i, gN2, gHe);
    const quota = quotaDa(tollerata);
    if (quota > peggiore) peggiore = quota;
  }
  return Math.max(0, peggiore);
}

/** Prima tappa VPM: soffitto arrotondato, poi più fonda finché la risalita non sfora (PROJECTED_ASCENT). */
function primaTappaVpm(load: Load, gr: GradientiVpm, da: number, step: number, last: number, sali: (load: Load, from: number, to: number) => void): number {
  const soffitto = soffittoVpm(load, gr);
  if (soffitto <= 0.05) return 0;
  let tappa = snapUp(soffitto, step, last);
  while (tappa < da - 1e-6) {
    const prova = clone(load);
    sali(prova, da, tappa);
    const p = ambient(tappa);
    let sfora = false;
    for (let i = 0; i < N; i += 1) {
      const ammessa = p + gradientePesato(load, i, gr.n2[i], gr.he[i]) - VPM_ALTRI;
      if (prova.n2[i] + prova.he[i] > ammessa + 1e-9) sfora = true;
    }
    if (!sfora) break;
    tappa += step;
  }
  return Math.min(tappa, snapUp(da, step, last));
}

/** Minuti dall'inizio della risalita a quando un compartimento comincia a cedere gas (CALC_START_OF_DECO_ZONE). */
function inizioZonaDeco(load: Load, da: number, ascent: number, sali: Esposizione): number {
  const prova = clone(load);
  const passo = 0.1;
  const minutiPasso = passo / Math.max(1, ascent);
  let quota = da;
  let minuti = 0;
  while (quota > 0) {
    for (let i = 0; i < N; i += 1) {
      if (prova.n2[i] + prova.he[i] + VPM_ALTRI >= ambient(quota)) return minuti;
    }
    const meta = Math.max(0, quota - passo);
    sali(prova, quota, meta, minutiPasso);
    quota = meta;
    minuti += minutiPasso;
  }
  return minuti;
}

/** Tempo di volume di fase dopo l'arrivo in superficie, per compartimento (CALC_SURFACE_PHASE_VOLUME_TIME). */
function tempoSuperficieVpm(load: Load): number[] {
  const azotoSuperficie = (SURFACE - VAPOR) * 0.7902;
  return Array.from({ length: N }, (_, i) => {
    const he = load.he[i];
    const n2 = load.n2[i];
    const kHe = K_HE[i];
    const kN2 = K_N2[i];
    if (n2 > azotoSuperficie) return (he / kHe + (n2 - azotoSuperficie) / kN2) / (he + n2 - azotoSuperficie);
    if (he > 1e-9 && he + n2 >= azotoSuperficie) {
      const tZero = (1 / (kN2 - kHe)) * Math.log((azotoSuperficie - n2) / he);
      const integrale = (he / kHe) * (1 - Math.exp(-kHe * tZero)) + ((n2 - azotoSuperficie) / kN2) * (1 - Math.exp(-kN2 * tZero));
      return integrale / (he + n2 - azotoSuperficie);
    }
    return 0;
  });
}

/** Nuovi gradienti dal volume critico (CRITICAL_VOLUME). */
function volumeCriticoVpm(gr: GradientiVpm, tempi: number[]): GradientiVpm {
  const nuovo = (g0: number, crush: number, t: number) => {
    const g0Pa = g0 * PA;
    const crushPa = crush * PA;
    const b = g0Pa + (VPM_LAMBDA_PA * VPM_GAMMA) / (VPM_GAMMA_C * t);
    const c = (VPM_GAMMA * VPM_GAMMA * VPM_LAMBDA_PA * crushPa) / (VPM_GAMMA_C * VPM_GAMMA_C * t);
    const disc = Math.max(0, b * b - 4 * c);
    return (b + Math.sqrt(disc)) / 2 / PA;
  };
  return {
    ...gr,
    n2: gr.inizialeN2.map((g, i) => nuovo(g, gr.crushN2[i], Math.max(1e-3, tempi[i]))),
    he: gr.inizialeHe.map((g, i) => nuovo(g, gr.crushHe[i], Math.max(1e-3, tempi[i]))),
  };
}

/**
 * Ciclo del volume critico: rifà la risalita con i gradienti nuovi finché i tempi di volume di fase non cambiano più di un minuto.
 * sale(gr) calcola la risalita; rtSuperficie è il runtime all'arrivo in superficie, rtZona quello di inizio della zona deco.
 */
function cicloVpm<T extends { deco: number; tissues: Load }>(
  iniziali: GradientiVpm,
  sale: (gr: GradientiVpm) => T,
  durata: (risalita: T) => number,
): { risalita: T; gradienti: GradientiVpm } {
  let gradienti = iniziali;
  let risalita = sale(gradienti);
  let ultimi: number[] = Array.from({ length: N }, () => 0);
  for (let giro = 0; giro < 30; giro += 1) {
    if (risalita.deco <= 0) break;
    const fase = durata(risalita);
    const superficie = tempoSuperficieVpm(risalita.tissues);
    const tempi = superficie.map((t) => fase + t);
    if (tempi.every((t, i) => Math.abs(t - ultimi[i]) <= 1)) break;
    ultimi = tempi;
    gradienti = volumeCriticoVpm(iniziali, tempi);
    risalita = sale(gradienti);
  }
  return { risalita, gradienti };
}

/** END sull'azoto. Ossigeno ed elio non sono narcotici. fn2 è la frazione, da 0 a 1. */
export function endAzoto(depth: number, fn2: number): number {
  return Math.max(0, (depth + 10) * (Math.max(0, fn2) / 0.79) - 10);
}

function planDiveOc(input: PlanInput): PlanResult {
  const warnings: string[] = [];
  const bottom = input.bottom;
  const mix = fractions(bottom);
  if (mix.o2 + mix.he > 1.001) warnings.push("Ossigeno e elio insieme superano il 100%.");
  const ppo2 = mix.o2 * ambient(input.depth);
  const end = endAzoto(input.depth, mix.n2);
  if (ppo2 > 1.4) warnings.push(`PpO2 di fondo ${ppo2.toFixed(2)} bar: sopra 1.40.`);
  if (ppo2 > 1.6) warnings.push("PpO2 di fondo sopra 1.60: miscela non usabile a questa quota.");
  if (ppo2 < 0.18) warnings.push("PpO2 di fondo sotto 0.18: ipossica a questa quota.");
  else if (mix.o2 * SURFACE < 0.18) {
    warnings.push("In superficie questa miscela è ipossica: non respirarla prima della quota in cui la PpO2 sale.");
  }
  for (const gas of input.deco) {
    if (gas.o2 + gas.he > 100.5) warnings.push(`${gasName(gas)}: ossigeno e elio superano il 100%.`);
    if (gas.switchM >= input.depth) {
      warnings.push(`${gasName(gas)}: il cambio a ${Math.round(gas.switchM)} m non è sopra il fondo, resta fuori dal piano.`);
      continue;
    }
    const switchPo2 = fractions(gas).o2 * ambient(Math.max(0, gas.switchM));
    if (switchPo2 > 1.65) {
      warnings.push(`${gasName(gas)} a ${Math.round(gas.switchM)} m ha PpO2 ${switchPo2.toFixed(2)} bar, oltre 1.65: non viene scelta.`);
    }
  }

  const buhl = input.algo === "vpm" ? "zhl16c" : input.algo;
  const load = input.start ? clone(input.start) : emptyLoad();
  let cns = Math.max(0, input.cnsIniziale ?? 0);
  let otu = Math.max(0, input.otuIniziale ?? 0);
  const addTox = (gas: Gas, depth: number, minutes: number) => {
    const po2 = fractions(gas).o2 * ambient(depth);
    otu += otuPerMin(po2) * minutes;
  };

  const descentMin = input.depth / Math.max(1, input.descent);
  // Il tempo impostato è il runtime di uscita dal fondo: la discesa non si somma.
  const fondoMin = Math.max(0, input.bottomMin - descentMin);
  if (input.bottomMin + 1e-6 < descentMin) {
    warnings.push("Il tempo di fondo è più corto della discesa: la risalita inizia appena raggiunta la quota.");
  }
  const vpmStato = statoVpm(input.vpmLevel, input.vpmPrima);
  const primaDiscesa = clone(load);
  expose(load, bottom, 0, input.depth, descentMin);
  addTox(bottom, input.depth / 2, descentMin);
  schiacciaVpm(vpmStato, primaDiscesa, load, 0, input.depth, descentMin, (l, a, b, m) => expose(l, bottom, a, b, m));
  expose(load, bottom, input.depth, input.depth, fondoMin);
  addTox(bottom, input.depth, fondoMin);
  const vpmIniziali = gradientiInizialiVpm(vpmStato, descentMin + fondoMin);

  const gfLow = input.gfLow / 100;
  const gfHigh = input.gfHigh / 100;
  const step = 3;
  const last = input.lastStop;
  const decoAlla = (depth: number) => {
    const perso = input.perdi;
    if (!perso || perso.indice < 0 || perso.indice >= input.deco.length) return input.deco;
    if (depth > perso.daM + 0.05) return input.deco;
    return input.deco.filter((_, index) => index !== perso.indice);
  };

  const build = (gr: GradientiVpm | null) => {
    const work = clone(load);
    let first: number;
    if (gr) {
      first = primaTappaVpm(work, gr, input.depth, step, last, (l, a, b) => expose(l, bottom, a, b, minutiRisalita(a, b, input.ascent)));
    } else {
      const high = ceilingBuhl(work, buhl, gfHigh);
      const low = ceilingBuhl(work, buhl, gfLow);
      first = high <= (input.ndlEsatto ? 1e-6 : 0.5) ? 0 : snapUp(Math.max(high, low), step, last);
    }
    if (first > input.depth) first = snapUp(input.depth, step, last);
    const rows: { depth: number; minutes: number; gas: Gas; kind: "move" | "stop" }[] = [];
    const tox: { gas: Gas; depth: number; minutes: number }[] = [];
    const addToxHold = (gasNow: Gas, depth: number, minutes: number) => {
      tox.push({ gas: gasNow, depth, minutes });
    };
    if (first <= 0) {
      const rows: { depth: number; minutes: number; gas: Gas; kind: "move" | "stop" }[] = [];
      let qui = input.depth;
      for (const meta of quoteRisalita(qui, 0)) {
        const minutes = minutiRisalita(qui, meta, input.ascent);
        expose(work, bottom, qui, meta, minutes);
        addToxHold(bottom, (qui + meta) / 2, minutes);
        rows.push({ depth: meta, minutes, gas: bottom, kind: "move" });
        qui = meta;
      }
      return { rows, first: 0, deco: 0, tox, tissues: work };
    }

    const switches = input.deco
      .map((gas) => gas.switchM)
      .filter((depth) => depth < input.depth - 0.1 && depth > first)
      .sort((a, b) => b - a);
    let cursor = input.depth;
    let gas = bottom;
    const ascendTo = (target: number) => {
      for (const meta of quoteRisalita(cursor, target)) {
        const minutes = minutiRisalita(cursor, meta, input.ascent);
        expose(work, gas, cursor, meta, minutes);
        addToxHold(gas, (cursor + meta) / 2, minutes);
        rows.push({ depth: meta, minutes, gas, kind: "move" });
        cursor = meta;
      }
    };
    let deco = 0;
    for (const depth of switches) {
      ascendTo(depth);
      gas = pickGas(depth, bottom, decoAlla(depth));
      // VPM-B come MultiDeco: al cambio gas ci si ferma fino al minuto intero successivo
      const cambio = gr ? finoAlMinuto(descentMin + fondoMin + minutiRighe(rows)) : 0;
      if (cambio > 0) {
        expose(work, gas, depth, depth, cambio);
        addToxHold(gas, depth, cambio);
        rows.push({ depth, minutes: cambio, gas, kind: "stop" });
        deco += cambio;
      }
    }
    if (cursor > first) ascendTo(first);

    let depth = first;
    while (depth >= last - 0.01) {
      gas = pickGas(depth, bottom, decoAlla(depth));
      const next = depth <= last + 0.01 ? 0 : Math.max(last, depth - step);
      const target = next <= 0 ? 0 : next;
      let wait = finoAlMinuto(descentMin + fondoMin + minutiRighe(rows));
      for (let guard = 0; guard < 300; guard += 1) {
        const trial = clone(work);
        if (wait > 0) expose(trial, gas, depth, depth, wait);
        const gf = gfHigh + (gfLow - gfHigh) * (target / Math.max(first, 0.1));
        const ceil = gr ? soffittoVpm(trial, gr, first, target) : ceilingBuhl(trial, buhl, gf);
        if (ceil <= target + 1e-6) break;
        wait += 1;
      }
      if (wait >= 300) warnings.push("Sosta oltre 300 minuti: piano interrotto.");
      if (wait > 0) {
        expose(work, gas, depth, depth, wait);
        addToxHold(gas, depth, wait);
        rows.push({ depth, minutes: wait, gas, kind: "stop" });
        deco += wait;
      }
      if (next <= 0) {
        for (const meta of quoteRisalita(depth, 0)) {
          const minutes = minutiRisalita(depth, meta, input.ascent);
          expose(work, gas, depth, meta, minutes);
          addToxHold(gas, (depth + meta) / 2, minutes);
          rows.push({ depth: meta, minutes, gas, kind: "move" });
          depth = meta;
        }
        break;
      }
      for (const meta of quoteRisalita(depth, next)) {
        const minutes = minutiRisalita(depth, meta, input.ascent);
        expose(work, gas, depth, meta, minutes);
        addToxHold(gas, (depth + meta) / 2, minutes);
        rows.push({ depth: meta, minutes, gas, kind: "move" });
        depth = meta;
      }
    }
    return { rows, first, deco, tox, tissues: work };
  };

  let gradientiVpm: GradientiVpm | undefined;
  let built: ReturnType<typeof build>;
  if (input.algo === "vpm") {
    const rtFondo = descentMin + fondoMin;
    const zona = rtFondo + inizioZonaDeco(load, input.depth, input.ascent, (l, a, b, m) => expose(l, bottom, a, b, m));
    const esito = cicloVpm(vpmIniziali, build, (risalita) => rtFondo + minutiRighe(risalita.rows) - zona);
    built = esito.risalita;
    const righe = esito.risalita.rows;
    const maxGrad = gradientiMassimi(load, input.depth, righe, (l, k, da) => expose(l, righe[k].gas, da, righe[k].depth, righe[k].minutes));
    gradientiVpm = { ...esito.gradienti, maxGrad };
  } else built = build(null);
  for (const dose of built.tox ?? []) addTox(dose.gas, dose.depth, dose.minutes);

  const tratti = [
    { gas: bottom, depth: input.depth / 2, minutes: descentMin },
    { gas: bottom, depth: input.depth, minutes: fondoMin },
    ...(built.tox ?? []),
  ];
  for (const tratto of tratti) {
    const po2 = fractions(tratto.gas).o2 * ambient(tratto.depth);
    const limite = limiteCns(po2);
    if (limite != null && tratto.minutes > 0) cns += (tratto.minutes / limite) * 100;
  }

  const segments: Segment[] = [];
  let runtime = 0;
  const push = (fase: string, da: number, depth: number, minutes: number, gas: Gas) => {
    runtime += minutes;
    segments.push({ fase, da, depth, minutes, gas: gasName(gas), runtime });
  };
  push("Discesa", 0, input.depth, descentMin, bottom);
  if (fondoMin > 0) push("Fondo", input.depth, input.depth, fondoMin, bottom);
  let decoMin = 0;
  let firstActual = 0;
  let quota = input.depth;
  for (const row of built.rows) {
    if (row.kind === "stop") {
      if (firstActual === 0) firstActual = row.depth;
      decoMin += row.minutes;
      push(`Sosta ${Math.round(row.depth)} m`, row.depth, row.depth, row.minutes, row.gas);
      quota = row.depth;
      continue;
    }
    const da = quota;
    quota = row.depth;
    const name = gasName(row.gas);
    const prev = segments[segments.length - 1];
    if (prev?.fase.startsWith("Risalita") && prev.gas === name && ((prev.da >= 6 && prev.depth >= 6 && row.depth >= 6) || (prev.da <= 6 && prev.depth <= 6 && row.depth <= 6))) {
      runtime += row.minutes;
      prev.minutes += row.minutes;
      prev.depth = row.depth;
      prev.runtime = runtime;
      prev.fase = row.depth <= 0 ? "Risalita in superficie" : `Risalita a ${Math.round(row.depth)} m`;
      continue;
    }
    push(row.depth <= 0 ? "Risalita in superficie" : `Risalita a ${Math.round(row.depth)} m`, da, row.depth, row.minutes, row.gas);
  }
  if (firstActual <= 0) warnings.push("Nessuna sosta decompressiva. Resta prudente una sosta di sicurezza di 3 minuti intorno ai 5 m.");
  if (cns > 80) warnings.push(`CNS ${Math.round(cns)}%: carico di ossigeno alto.`);
  if (otu > 300 && (input.otuIniziale ?? 0) > 0) warnings.push(`OTU della giornata ${Math.round(otu)}: oltre 300, il limite per più giorni di immersioni di fila.`);
  if (end > 30) warnings.push(`END ${end.toFixed(0)} m: narcosi da tenere d'occhio.`);

  return {
    segments,
    runtime,
    decoMin,
    ppo2,
    end,
    cns,
    otu,
    warnings,
    firstStop: firstActual,
    tissues: built.tissues,
    vpm: gradientiVpm,
  };
}

type RigaSalita = { depth: number; minutes: number; gas: Gas | string; kind: "move" | "stop" };

function loopAt(depth: number, setpoint: number, dil: Gas) {
  const dry = Math.max(0.2, ambient(depth) - VAPOR);
  const mix = fractions(dil);
  if (SCR) {
    // SCR passivo: ogni respiro se ne scarica una parte fissa e la si rimpiazza con gas fresco.
    // Il consumo di ossigeno abbassa la frazione del loop: FO2 = Fs - (1 - Fs) * VO2 / scarico.
    const scarico = Math.max(0.01, SCR.scarico * SCR.rmv * ambient(depth) / SURFACE);
    const fo2 = Math.max(0, mix.o2 - (1 - mix.o2) * SCR.vo2 / scarico);
    const inerte = mix.n2 + mix.he;
    const resto = dry * (1 - fo2);
    const pn2 = inerte > 1e-6 ? resto * (mix.n2 / inerte) : 0;
    const phe = inerte > 1e-6 ? resto * (mix.he / inerte) : 0;
    return { po2: dry * fo2, pn2, phe, fo2, fhe: phe / dry, fn2: pn2 / dry };
  }
  const po2Dil = dry * mix.o2;
  const po2Max = dry;
  let po2: number;
  let pn2: number;
  let phe: number;
  if (setpoint >= po2Max - 1e-6) {
    po2 = po2Max;
    pn2 = 0;
    phe = 0;
  } else if (setpoint <= po2Dil + 1e-6) {
    // il diluente da solo supera il setpoint: per l'ossigeno conta la ppO2 vera, per i tessuti si fa come MultiDeco
    // e si tiene il gas inerte del setpoint (più inerte, quindi più prudente)
    po2 = po2Dil;
    const inerte = mix.n2 + mix.he;
    const resto = Math.max(0, dry - setpoint);
    pn2 = inerte > 1e-6 ? resto * (mix.n2 / inerte) : 0;
    phe = inerte > 1e-6 ? resto * (mix.he / inerte) : 0;
  } else {
    po2 = setpoint;
    const inert = mix.n2 + mix.he;
    const prem = Math.max(0, dry - po2);
    if (inert <= 1e-6) {
      pn2 = 0;
      phe = 0;
    } else {
      pn2 = prem * (mix.n2 / inert);
      phe = prem * (mix.he / inert);
    }
  }
  return { po2, pn2, phe, fo2: po2 / dry, fhe: phe / dry, fn2: pn2 / dry };
}

function quoteLoop(from: number, to: number, setpoint: number, dil: Gas): number[] {
  if (SCR) {
    // il loop passivo cambia piano con la quota: tratti da un metro
    const passi = Math.max(1, Math.ceil(Math.abs(to - from)));
    return Array.from({ length: passi + 1 }, (_, k) => from + (to - from) * (k / passi));
  }
  const fo2 = fractions(dil).o2;
  const limiti = [from];
  const candidati = [setpoint + VAPOR <= SURFACE ? -1 : quotaDa(setpoint + VAPOR)];
  if (fo2 > 0.02) candidati.push(quotaDa(setpoint / fo2 + VAPOR));
  const basso = Math.min(from, to);
  const alto = Math.max(from, to);
  for (const quota of candidati) {
    if (quota > basso + 0.05 && quota < alto - 0.05) limiti.push(quota);
  }
  limiti.push(to);
  limiti.sort((a, b) => (to >= from ? a - b : b - a));
  return limiti;
}

function exposeLoop(load: Load, from: number, to: number, minutes: number, setpoint: number, dil: Gas, onPo2: (po2: number, minutes: number) => void) {
  if (minutes <= 0) return;
  const quote = quoteLoop(from, to, setpoint, dil);
  const span = Math.max(0.001, Math.abs(to - from));
  if (Math.abs(to - from) < 0.001) {
    const qui = loopAt(from, setpoint, dil);
    for (let i = 0; i < N; i += 1) {
      load.n2[i] = schreiner(load.n2[i], qui.pn2, qui.pn2, K_N2[i], minutes);
      load.he[i] = schreiner(load.he[i], qui.phe, qui.phe, K_HE[i], minutes);
    }
    onPo2(qui.po2, minutes);
    return;
  }
  for (let s = 1; s < quote.length; s += 1) {
    const a = quote[s - 1];
    const b = quote[s];
    const parte = Math.abs(b - a) / span * minutes;
    const da = loopAt(a, setpoint, dil);
    const aFine = loopAt(b, setpoint, dil);
    for (let i = 0; i < N; i += 1) {
      load.n2[i] = schreiner(load.n2[i], da.pn2, aFine.pn2, K_N2[i], parte);
      load.he[i] = schreiner(load.he[i], da.phe, aFine.phe, K_HE[i], parte);
    }
    onPo2((da.po2 + aFine.po2) / 2, parte);
  }
}

function etichettaSp(setpoint: number) {
  if (SCR) return `SCR 1:${Math.round(1 / SCR.scarico)}`;
  return `SP ${setpoint.toFixed(2)}`;
}

/** Miscela inspirata sul loop a una quota. fo2 e fhe sono in percentuale. */
export function miscelaLoop(depth: number, setpoint: number, o2: number, he: number, passivo?: { rapporto: number; metabolismo: number; rmv: number }) {
  const ccr = passivo ? { discesa: 0, fondo: 0, deco: 0, diluente: { o2, he, switchM: 0 }, metabolismo: passivo.metabolismo, rmv: passivo.rmv, passivo: passivo.rapporto } : undefined;
  return conAmbiente(null, { ccr }, () => {
    const loop = loopAt(depth, setpoint, { o2, he, switchM: 0 });
    return { po2: loop.po2, fo2: loop.fo2 * 100, fhe: loop.fhe * 100, fn2: loop.fn2 * 100, end: endAzoto(depth, loop.fn2) };
  });
}

/** CCR, livelli e bailout. Il circuito aperto quadrato resta in planDiveOc. */
function planDiveEsteso(input: PlanInput, livelli: { depth: number; minutes: number }[]): PlanResult {
  const warnings: string[] = [];
  const ccr = input.ccr;
  const bottom = ccr?.diluente ?? input.bottom;
  const mix = fractions(bottom);
  if (mix.o2 + mix.he > 1.001) warnings.push("Ossigeno e elio insieme superano il 100%.");
  const loopFondo = ccr ? loopAt(input.depth, ccr.fondo, bottom) : null;
  const ppo2 = loopFondo ? loopFondo.po2 : mix.o2 * ambient(input.depth);
  const end = loopFondo ? endAzoto(input.depth, loopFondo.fn2) : endAzoto(input.depth, mix.n2);
  if (!ccr) {
    if (ppo2 > 1.4) warnings.push(`PpO2 di fondo ${ppo2.toFixed(2)} bar: sopra 1.40.`);
    if (ppo2 > 1.6) warnings.push("PpO2 di fondo sopra 1.60: miscela non usabile a questa quota.");
    if (ppo2 < 0.18) warnings.push("PpO2 di fondo sotto 0.18: ipossica a questa quota.");
  } else {
    if (ppo2 > 1.4) warnings.push(`PpO2 di fondo ${ppo2.toFixed(2)} bar: sopra 1.40.`);
    if (ppo2 > 1.6) warnings.push("PpO2 di fondo sopra 1.60: miscela non usabile a questa quota.");
    const dilPo2 = mix.o2 * Math.max(0.2, ambient(input.depth) - VAPOR);
    if (SCR) {
      if (ppo2 < 0.18) warnings.push(`SCR: in fondo il loop ha PpO2 ${ppo2.toFixed(2)} bar, ipossico.`);
      const sicura = quotaIpossicaScr(bottom, input.depth);
      if (sicura > 0) warnings.push(`SCR: sopra ${Math.ceil(sicura)} m il loop scende sotto 0,16 bar di ossigeno. Respira dal circuito aperto finché non sei sotto quella quota, in discesa e in risalita.`);
    } else if (ccr.fondo <= dilPo2 + 0.02) warnings.push("A questa quota il diluente supera il setpoint: il loop è il diluente.");
  }
  if (mix.o2 * SURFACE < 0.18) {
    warnings.push("In superficie questa miscela è ipossica: non respirarla prima della quota in cui la PpO2 sale.");
  }
  for (const gas of input.deco) {
    if (gas.o2 + gas.he > 100.5) warnings.push(`${gasName(gas)}: ossigeno e elio superano il 100%.`);
    if (gas.switchM >= input.depth) {
      warnings.push(`${gasName(gas)}: il cambio a ${Math.round(gas.switchM)} m non è sopra il fondo, resta fuori dal piano.`);
      continue;
    }
    const switchPo2 = fractions(gas).o2 * ambient(Math.max(0, gas.switchM));
    if (switchPo2 > 1.65) {
      warnings.push(`${gasName(gas)} a ${Math.round(gas.switchM)} m ha PpO2 ${switchPo2.toFixed(2)} bar, oltre 1.65: non viene scelta.`);
    }
  }

  const buhl = input.algo === "vpm" ? "zhl16c" : input.algo;
  const load = input.start ? clone(input.start) : emptyLoad();
  let cns = Math.max(0, input.cnsIniziale ?? 0);
  let otu = Math.max(0, input.otuIniziale ?? 0);
  let dilLitri = 0;
  let minutiCcr = 0;
  const tossico = (po2: number, minutes: number) => {
    otu += otuPerMin(po2) * minutes;
    const limite = limiteCns(po2);
    if (limite != null && minutes > 0) cns += (minutes / limite) * 100;
  };
  const vpmStato = statoVpm(input.vpmLevel, input.vpmPrima);
  const applicaOc = (gas: Gas, from: number, to: number, minutes: number) => {
    if (minutes <= 0) return;
    const prima = to > from ? clone(load) : null;
    expose(load, gas, from, to, minutes);
    if (prima) schiacciaVpm(vpmStato, prima, load, from, to, minutes, (l, a, b, m) => expose(l, gas, a, b, m));
    tossico(fractions(gas).o2 * ambient((from + to) / 2), minutes);
  };
  const applicaCcr = (from: number, to: number, minutes: number, setpoint: number) => {
    if (!ccr || minutes <= 0) return;
    const prima = to > from ? clone(load) : null;
    exposeLoop(load, from, to, minutes, setpoint, bottom, tossico);
    if (prima) schiacciaVpm(vpmStato, prima, load, from, to, minutes, (l, a, b, m) => exposeLoop(l, a, b, m, setpoint, bottom, () => undefined));
    minutiCcr += minutes;
    if (SCR) dilLitri += rifornimentoScr((from + to) / 2) * minutes;
    else if (to > from + 0.05) {
      const media = (ambient(from) + ambient(to)) / 2;
      dilLitri += ccr.rmv * minutes * (media / SURFACE);
    }
  };

  const descentMin = input.depth / Math.max(1, input.descent);
  const fondoMin = Math.max(0, input.bottomMin - descentMin);
  if (input.bottomMin + 1e-6 < descentMin) {
    warnings.push("Il tempo di fondo è più corto della discesa: la risalita inizia appena raggiunta la quota.");
  }
  if (ccr) applicaCcr(0, input.depth, descentMin, ccr.discesa);
  else applicaOc(bottom, 0, input.depth, descentMin);
  if (ccr) applicaCcr(input.depth, input.depth, fondoMin, ccr.fondo);
  else applicaOc(bottom, input.depth, input.depth, fondoMin);

  const trattiExtra: { fase: string; da: number; depth: number; minutes: number; gas: Gas | string }[] = [];
  let cursor = input.depth;
  const decoAlla = (depth: number) => {
    const perso = input.perdi;
    if (!perso || perso.indice < 0 || perso.indice >= input.deco.length) return input.deco;
    if (depth > perso.daM + 0.05) return input.deco;
    return input.deco.filter((_, index) => index !== perso.indice);
  };
  const muoviVerso = (meta: number) => {
    if (ccr) {
      const salendo = meta < cursor;
      const tappe = salendo ? quoteRisalita(cursor, meta) : [meta];
      for (const tappa of tappe) {
        const minuti = salendo ? minutiRisalita(cursor, tappa, input.ascent) : Math.abs(tappa - cursor) / Math.max(1, input.descent);
        applicaCcr(cursor, tappa, minuti, tappa > cursor ? ccr.discesa : ccr.fondo);
        trattiExtra.push({
          fase: tappa > cursor ? "Discesa" : `Risalita a ${Math.round(tappa)} m`,
          da: cursor,
          depth: tappa,
          minutes: minuti,
          gas: etichettaSp(tappa > cursor ? ccr.discesa : ccr.fondo),
        });
        cursor = tappa;
      }
      return;
    }
    if (meta > cursor) {
      const gas = pickGas(meta, bottom, decoAlla(meta));
      const minuti = (meta - cursor) / Math.max(1, input.descent);
      applicaOc(gas, cursor, meta, minuti);
      trattiExtra.push({ fase: "Discesa", da: cursor, depth: meta, minutes: minuti, gas });
      cursor = meta;
      return;
    }
    const quote = decoAlla(cursor)
      .map((gas) => gas.switchM)
      .filter((depth) => depth < cursor - 0.1 && depth > meta + 0.05)
      .sort((a, b) => b - a);
    let gas = pickGas(cursor, bottom, decoAlla(cursor));
    const vai = (target: number) => {
      for (const tappa of quoteRisalita(cursor, target)) {
        const minuti = minutiRisalita(cursor, tappa, input.ascent);
        applicaOc(gas, cursor, tappa, minuti);
        trattiExtra.push({ fase: `Risalita a ${Math.round(tappa)} m`, da: cursor, depth: tappa, minutes: minuti, gas });
        cursor = tappa;
        gas = pickGas(tappa, bottom, decoAlla(tappa));
      }
    };
    for (const depth of quote) vai(depth);
    if (cursor > meta + 0.05) vai(meta);
  };
  for (const livello of livelli) {
    const meta = livello.depth;
    if (Math.abs(meta - cursor) > 0.4) {
      if (meta + 1 < cursor) {
        const soffitto = input.algo === "vpm" ? soffittoVpm(load, gradientiInizialiVpm(vpmStato, 0)) : ceilingBuhl(load, buhl, input.gfHigh / 100);
        if (meta + 1 < soffitto) warnings.push("Tra un livello e l'altro la risalita passa oltre la quota di decompressione.");
      }
      muoviVerso(meta);
    }
    const gasLivello = ccr ? etichettaSp(ccr.fondo) : pickGas(meta, bottom, decoAlla(meta));
    if (ccr) applicaCcr(meta, meta, livello.minutes, ccr.fondo);
    else applicaOc(gasLivello as Gas, meta, meta, livello.minutes);
    trattiExtra.push({ fase: `Livello ${Math.round(meta)} m`, da: meta, depth: meta, minutes: livello.minutes, gas: gasLivello });
  }

  const partenza = cursor;
  const rtPartenza = descentMin + fondoMin + minutiRighe(trattiExtra);
  const vpmIniziali = gradientiInizialiVpm(vpmStato, rtPartenza);
  const gfLow = input.gfLow / 100;
  const gfHigh = input.gfHigh / 100;
  const step = 3;
  const last = input.lastStop;

  const salitaOc = (work: Load, da: number, gasFondo: Gas, gr: GradientiVpm | null, rt0: number, primaFissa = 0) => {
    const rows: RigaSalita[] = [];
    const tox: { gas: Gas; depth: number; minutes: number }[] = [];
    let first: number;
    if (gr) {
      const gasQui = pickGas(da, gasFondo, decoAlla(da));
      first = primaTappaVpm(work, gr, da, step, last, (l, a, b) => expose(l, gasQui, a, b, minutiRisalita(a, b, input.ascent)));
    } else {
      const alta = ceilingBuhl(work, buhl, gfHigh);
      const bassa = ceilingBuhl(work, buhl, gfLow);
      first = alta <= (input.ndlEsatto ? 1e-6 : 0.5) ? 0 : snapUp(Math.max(alta, bassa), step, last);
    }
    if (first > da) first = snapUp(da, step, last);
    const rifBoyle = Math.max(primaFissa, first);
    if (first <= 0) {
      const rows: RigaSalita[] = [];
      let qui = da;
      for (const meta of quoteRisalita(qui, 0)) {
        const minutes = minutiRisalita(qui, meta, input.ascent);
        expose(work, gasFondo, qui, meta, minutes);
        tox.push({ gas: gasFondo, depth: (qui + meta) / 2, minutes });
        rows.push({ depth: meta, minutes, gas: gasFondo, kind: "move" });
        qui = meta;
      }
      return { rows, first: 0, deco: 0, tox, tissues: work };
    }
    const switches = decoAlla(da)
      .map((gas) => gas.switchM)
      .filter((depth) => depth < da - 0.1 && depth > first)
      .sort((a, b) => b - a);
    let qui = da;
    let gas = pickGas(da, gasFondo, decoAlla(da));
    const vai = (target: number) => {
      for (const meta of quoteRisalita(qui, target)) {
        const minutes = minutiRisalita(qui, meta, input.ascent);
        expose(work, gas, qui, meta, minutes);
        tox.push({ gas, depth: (qui + meta) / 2, minutes });
        rows.push({ depth: meta, minutes, gas, kind: "move" });
        qui = meta;
      }
    };
    let deco = 0;
    for (const depth of switches) {
      vai(depth);
      gas = pickGas(depth, gasFondo, decoAlla(depth));
      // VPM-B come MultiDeco: al cambio gas ci si ferma fino al minuto intero successivo
      const cambio = gr ? finoAlMinuto(rt0 + minutiRighe(rows)) : 0;
      if (cambio > 0) {
        expose(work, gas, depth, depth, cambio);
        tox.push({ gas, depth, minutes: cambio });
        rows.push({ depth, minutes: cambio, gas, kind: "stop" });
        deco += cambio;
      }
    }
    if (qui > first) vai(first);
    let depth = first;
    while (depth >= last - 0.01) {
      gas = pickGas(depth, gasFondo, decoAlla(depth));
      const next = depth <= last + 0.01 ? 0 : Math.max(last, depth - step);
      let wait = finoAlMinuto(rt0 + minutiRighe(rows));
      for (let guard = 0; guard < 300; guard += 1) {
        const trial = clone(work);
        if (wait > 0) expose(trial, gas, depth, depth, wait);
        const gf = gfHigh + (gfLow - gfHigh) * ((next <= 0 ? 0 : next) / Math.max(first, 0.1));
        const ceil = gr ? soffittoVpm(trial, gr, rifBoyle, next <= 0 ? 0 : next) : ceilingBuhl(trial, buhl, gf);
        if (ceil <= (next <= 0 ? 0 : next) + 1e-6) break;
        wait += 1;
      }
      if (wait >= 300) warnings.push("Sosta oltre 300 minuti: piano interrotto.");
      if (wait > 0) {
        expose(work, gas, depth, depth, wait);
        tox.push({ gas, depth, minutes: wait });
        rows.push({ depth, minutes: wait, gas, kind: "stop" });
        deco += wait;
      }
      for (const meta of quoteRisalita(depth, next <= 0 ? 0 : next)) {
        const minutes = minutiRisalita(depth, meta, input.ascent);
        expose(work, gas, depth, meta, minutes);
        tox.push({ gas, depth: (depth + meta) / 2, minutes });
        rows.push({ depth: meta, minutes, gas, kind: "move" });
        depth = meta;
      }
      if (next <= 0) break;
    }
    return { rows, first, deco, tox, tissues: work };
  };

  // SCR passivo: in risalita si passa al circuito aperto sul primo gas deco, o dove il loop diventerebbe ipossico
  const primoDeco = Math.max(-1, ...input.deco.filter((gas) => gas.switchM < input.depth && fractions(gas).o2 * ambient(Math.max(0, gas.switchM)) <= 1.65).map((gas) => gas.switchM));
  const bailoutScr = SCR ? Math.max(primoDeco, Math.ceil(quotaIpossicaScr(bottom, input.depth))) : null;
  const salitaCcr = (gr: GradientiVpm | null) => {
    const work = clone(load);
    const rows: RigaSalita[] = [];
    const sp = ccr?.deco ?? 1.3;
    const bail = ccr && input.bailoutDa != null && input.bailoutDa >= 0 ? input.bailoutDa : SCR ? bailoutScr : null;
    let qui = partenza;
    let first = 0;
    let deco = 0;
    const muovi = (target: number) => {
      const tappe = quoteRisalita(qui, target);
      const mete = tappe.length > 0 ? tappe : qui > target + 0.05 ? [target] : [];
      for (const meta of mete) {
        const minutes = minutiRisalita(qui, meta, input.ascent);
        exposeLoop(work, qui, meta, minutes, sp, bottom, () => undefined);
        rows.push({ depth: meta, minutes, gas: etichettaSp(sp), kind: "move" });
        qui = meta;
      }
    };
    const sosta = (depth: number, minutes: number) => {
      exposeLoop(work, depth, depth, minutes, sp, bottom, () => undefined);
      rows.push({ depth, minutes, gas: etichettaSp(sp), kind: "stop" });
      deco += minutes;
    };
    const soffitto = () => {
      if (gr) {
        // VPM-B: dalla prima tappa in poi ci si ferma a ogni quota della griglia
        if (first > 0) return qui <= 0.05 ? 0 : snapUp(qui, step, last);
        return primaTappaVpm(work, gr, qui, step, last, (l, a, b) => exposeLoop(l, a, b, minutiRisalita(a, b, input.ascent), sp, bottom, () => undefined));
      }
      const alta = ceilingBuhl(work, buhl, gfHigh);
      const bassa = ceilingBuhl(work, buhl, gfLow);
      let stop = alta <= (input.ndlEsatto ? 1e-6 : 0.5) ? 0 : snapUp(Math.max(alta, bassa), step, last);
      if (stop > qui) stop = snapUp(qui, step, last);
      return stop;
    };
    for (let guardia = 0; guardia < 40 && qui > 0.05; guardia += 1) {
      if (bail != null && qui <= bail + 0.15) {
        const aperto = salitaOc(work, qui, bottom, gr, rtPartenza + minutiRighe(rows), first);
        rows.push(...aperto.rows);
        first = first || aperto.first;
        deco += aperto.deco;
        return { rows, first, deco, tissues: aperto.tissues, tox: [] as { gas: Gas; depth: number; minutes: number }[] };
      }
      const stop = soffitto();
      if (first === 0 && stop > 0) first = stop;
      if (stop <= 0) {
        muovi(0);
        break;
      }
      if (bail != null && bail < qui - 0.1 && bail >= stop - 0.1) {
        muovi(bail);
        continue;
      }
      if (qui > stop + 0.1) muovi(stop);
      const next = stop <= last + 0.01 ? 0 : Math.max(last, stop - step);
      let obiettivo = next <= 0 ? 0 : next;
      if (bail != null && bail < stop - 0.05 && bail > obiettivo) obiettivo = bail;
      let wait = finoAlMinuto(rtPartenza + minutiRighe(rows));
      for (let guard = 0; guard < 300; guard += 1) {
        const trial = clone(work);
        if (wait > 0) exposeLoop(trial, stop, stop, wait, sp, bottom, () => undefined);
        const gf = gfHigh + (gfLow - gfHigh) * (obiettivo / Math.max(first, 0.1));
        const ceil = gr ? soffittoVpm(trial, gr, first, obiettivo) : ceilingBuhl(trial, buhl, gf);
        if (ceil <= obiettivo + 1e-6) break;
        wait += 1;
      }
      if (wait >= 300) warnings.push("Sosta oltre 300 minuti: piano interrotto.");
      if (wait > 0) sosta(stop, wait);
      muovi(obiettivo);
      if (obiettivo <= 0) break;
    }
    if (qui > 0.5) warnings.push("Risalita incompleta: il piano si è fermato prima della superficie.");
    return { rows, first, deco, tissues: work, tox: [] as { gas: Gas; depth: number; minutes: number }[] };
  };

  const sale = (gr: GradientiVpm | null) => (ccr ? salitaCcr(gr) : salitaOc(clone(load), partenza, bottom, gr, rtPartenza));
  let gradientiVpm: GradientiVpm | undefined;
  let built: ReturnType<typeof sale>;
  if (input.algo === "vpm") {
    const gasPartenza = pickGas(partenza, bottom, decoAlla(partenza));
    const sali: Esposizione = ccr
      ? (l, a, b, m) => exposeLoop(l, a, b, m, ccr.deco, bottom, () => undefined)
      : (l, a, b, m) => expose(l, gasPartenza, a, b, m);
    const zona = rtPartenza + inizioZonaDeco(load, partenza, input.ascent, sali);
    const esito = cicloVpm(vpmIniziali, sale, (risalita) => rtPartenza + minutiRighe(risalita.rows) - zona);
    built = esito.risalita;
    const righe = esito.risalita.rows;
    const maxGrad = gradientiMassimi(load, partenza, righe, (l, k, da) => {
      const riga = righe[k];
      if (typeof riga.gas === "string") exposeLoop(l, da, riga.depth, riga.minutes, ccr?.deco ?? 1.3, bottom, () => undefined);
      else expose(l, riga.gas, da, riga.depth, riga.minutes);
    });
    gradientiVpm = { ...esito.gradienti, maxGrad };
  } else built = sale(null);
  if (!ccr) {
    for (const dose of built.tox ?? []) tossico(fractions(dose.gas).o2 * ambient(dose.depth), dose.minutes);
  }

  const segments: Segment[] = [];
  let runtime = 0;
  const push = (fase: string, da: number, depth: number, minutes: number, gas: Gas | string) => {
    if (minutes <= 0) return;
    runtime += minutes;
    segments.push({ fase, da, depth, minutes, gas: typeof gas === "string" ? gas : gasName(gas), runtime });
  };
  push("Discesa", 0, input.depth, descentMin, ccr ? etichettaSp(ccr.discesa) : bottom);
  if (fondoMin > 0) push("Fondo", input.depth, input.depth, fondoMin, ccr ? etichettaSp(ccr.fondo) : bottom);
  for (const tratto of trattiExtra) push(tratto.fase, tratto.da, tratto.depth, tratto.minutes, tratto.gas);
  let decoMin = 0;
  let firstActual = 0;
  let quota = partenza;
  const etichetta = (gas: Gas | string) => (typeof gas === "string" ? gas : gasName(gas));
  for (const row of built.rows) {
    if (row.kind === "stop") {
      if (firstActual === 0) firstActual = row.depth;
      decoMin += row.minutes;
      push(`Sosta ${Math.round(row.depth)} m`, row.depth, row.depth, row.minutes, row.gas);
      quota = row.depth;
      continue;
    }
    const da = quota;
    quota = row.depth;
    const name = etichetta(row.gas);
    const prev = segments[segments.length - 1];
    if (prev?.fase.startsWith("Risalita") && prev.gas === name && ((prev.da >= 6 && prev.depth >= 6 && row.depth >= 6) || (prev.da <= 6 && prev.depth <= 6 && row.depth <= 6))) {
      runtime += row.minutes;
      prev.minutes += row.minutes;
      prev.depth = row.depth;
      prev.runtime = runtime;
      prev.fase = row.depth <= 0 ? "Risalita in superficie" : `Risalita a ${Math.round(row.depth)} m`;
      continue;
    }
    push(row.depth <= 0 ? "Risalita in superficie" : `Risalita a ${Math.round(row.depth)} m`, da, row.depth, row.minutes, row.gas);
  }
  if (ccr) {
    let da = partenza;
    for (const row of built.rows) {
      const prof = row.kind === "stop" ? row.depth : (da + row.depth) / 2;
      if (typeof row.gas === "string") {
        minutiCcr += row.minutes;
        if (SCR) dilLitri += rifornimentoScr(Math.max(0, prof)) * row.minutes;
        tossico(loopAt(Math.max(0, prof), ccr.deco, bottom).po2, row.minutes);
      } else {
        tossico(fractions(row.gas).o2 * ambient(Math.max(0, prof)), row.minutes);
      }
      da = row.depth;
    }
  }
  if (firstActual <= 0) warnings.push("Nessuna sosta decompressiva. Resta prudente una sosta di sicurezza di 3 minuti intorno ai 5 m.");
  if (cns > 80) warnings.push(`CNS ${Math.round(cns)}%: carico di ossigeno alto.`);
  if (otu > 300 && (input.otuIniziale ?? 0) > 0) warnings.push(`OTU della giornata ${Math.round(otu)}: oltre 300, il limite per più giorni di immersioni di fila.`);
  if (end > 30) warnings.push(`END ${end.toFixed(0)} m: narcosi da tenere d'occhio.`);

  return {
    segments,
    runtime,
    decoMin,
    ppo2,
    end,
    cns,
    otu,
    warnings,
    firstStop: firstActual,
    tissues: built.tissues,
    vpm: gradientiVpm,
    ccr: ccr
      ? { o2Litri: SCR ? 0 : ccr.metabolismo * minutiCcr, dilLitri, fo2: loopFondo ? loopFondo.fo2 * 100 : bottom.o2, fhe: loopFondo ? loopFondo.fhe * 100 : bottom.he, scr: SCR != null }
      : undefined,
  };
}

export function planDive(input: PlanInput): PlanResult {
  return conAmbiente(input.algo, input, () => {
    const livelli = (input.livelli ?? []).filter((livello) => livello.minutes > 0 && livello.depth >= 3 && livello.depth <= 150);
    const piano = !input.ccr && livelli.length === 0 ? planDiveOc(input) : planDiveEsteso(input, livelli);
    const quota = input.altitudine ?? 0;
    if (quota >= 300) {
      piano.warnings.push(`Altitudine ${Math.round(quota)} m: in superficie ${SURFACE.toFixed(2)} bar. Il piano considera i tessuti già adattati alla quota: se sei salito da poco dal livello del mare, aspetta qualche ora o aggiungi prudenza.`);
    }
    if (quota >= 300 && input.algo === "vpm") {
      piano.warnings.push("VPM-B in altitudine: i raggi dei nuclei non vengono corretti per la quota. Confronta il piano con un altro strumento.");
    }
    return piano;
  });
}

/** Runtime di uscita dal fondo, discesa compresa, prima che compaia una sosta. 300 con oltre=true: ancora in curva. */
export function tempoNonDeco(input: PlanInput): { minuti: number; oltre: boolean } {
  const obbligo = (bottomMin: number) => planDive({ ...input, bottomMin, ndlEsatto: true }).firstStop > 0;
  if (!obbligo(300)) return { minuti: 300, oltre: true };
  if (obbligo(0)) return { minuti: 0, oltre: false };
  let lo = 0;
  let hi = 300;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (obbligo(mid)) hi = mid;
    else lo = mid;
  }
  return { minuti: lo, oltre: false };
}

const DENSITA_BAR = { o2: 1.331, n2: 1.165, he: 0.166 };

/** Densità del gas di fondo alla quota, in g/L, a circa 20 °C. */
export function densitaFondo(o2: number, he: number, depth: number): number {
  const fo2 = o2 / 100;
  const fhe = he / 100;
  const fn2 = Math.max(0, 1 - fo2 - fhe);
  const p = SURFACE + depth / 10;
  return p * (fo2 * DENSITA_BAR.o2 + fn2 * DENSITA_BAR.n2 + fhe * DENSITA_BAR.he);
}

/** Litri di superficie di ogni gas. Il fondo usa il consumo di fondo, tappe e risalite quello di decompressione. */
export function litriPerGas(segments: Segment[], sacFondo: number, sacDeco: number): { gas: string; litri: number }[] {
  const map = new Map<string, number>();
  for (const row of segments) {
    if (row.gas.startsWith("SP ") || row.gas.startsWith("SCR ")) continue;
    const fondo = row.fase === "Discesa" || row.fase === "Fondo" || row.fase.startsWith("Livello");
    const sac = fondo ? sacFondo : sacDeco;
    const pMedia = SURFACE + (row.da + row.depth) / 20;
    const litri = sac * row.minutes * (pMedia / SURFACE);
    if (litri <= 0) continue;
    map.set(row.gas, (map.get(row.gas) ?? 0) + litri);
  }
  return [...map.entries()].map(([gas, litri]) => ({ gas, litri }));
}

const COMPARTI_GRAFICO = [0, 2, 4, 6, 8, 12];

export type CampioneGrafico = {
  t: number;
  depth: number;
  ppo2: number;
  end: number;
  gas: string;
  cambio: boolean;
  sosta: boolean;
  /** Setpoint nominale, solo in CCR. */
  setpoint: number | null;
  /** Pressioni parziali alveolari degli inerti, in bar. */
  pn2: number;
  phe: number;
  /** Azoto e elio nel comparto più carico, in bar. */
  n2Tessuto: number;
  heTessuto: number;
  /** Percentuale del limite del modello, un valore per comparto mostrato. */
  tessuti: number[];
  /** Pressione del gas inerte in ogni tessuto, in bar. */
  carichi: number[];
  /** Valore M del modello in ogni tessuto, alla quota del campione, in bar. */
  limiti: number[];
  /** Valore M di Bühlmann, a + Pamb / b, in ogni tessuto. */
  valoriM: number[];
  /** Quota più alta a cui si può salire in quel momento, in metri (0 = superficie libera). */
  soffitto: number;
};

export type CambioIbcd = {
  t: number;
  depth: number;
  da: string;
  a: string;
  pn2: number;
  phe: number;
  deltaN2: number;
  deltaHe: number;
  /** Azoto che sale di almeno 0,5 bar mentre l'elio scende: rischio di controdiffusione. */
  rischio: boolean;
};

export type SerieGrafici = {
  campioni: CampioneGrafico[];
  cambi: CambioIbcd[];
  compartimenti: string[];
  semitempi: string[];
  piccoPo2: number;
  oltreEnd: boolean;
  oltreTessuti: boolean;
  rischioIbcd: boolean;
};

type RespiroSegmento = { nome: string; ccr: boolean; sp: number; gas: Gas };

function leggiGasSegmento(nome: string, diluente: Gas): RespiroSegmento {
  const sp = /^SP\s+([0-9]+(?:[.,][0-9]+)?)/.exec(nome);
  if (sp) return { nome, ccr: true, sp: Number(sp[1].replace(",", ".")), gas: diluente };
  if (nome.startsWith("SCR ")) return { nome, ccr: true, sp: 0, gas: diluente };
  if (nome === "Aria") return { nome, ccr: false, sp: 0, gas: { o2: 21, he: 0, switchM: 0 } };
  if (nome === "Ossigeno") return { nome, ccr: false, sp: 0, gas: { o2: 100, he: 0, switchM: 0 } };
  const ean = /^EAN(\d+)/.exec(nome);
  if (ean) return { nome, ccr: false, sp: 0, gas: { o2: Number(ean[1]), he: 0, switchM: 0 } };
  const tx = /^Tx\s+(\d+)\/(\d+)/.exec(nome);
  if (tx) return { nome, ccr: false, sp: 0, gas: { o2: Number(tx[1]), he: Number(tx[2]), switchM: 0 } };
  return { nome, ccr: false, sp: 0, gas: diluente };
}

function respiroSegmento(spec: RespiroSegmento, depth: number): { ppo2: number; end: number; n2: number; he: number } {
  if (spec.ccr) {
    const loop = loopAt(depth, spec.sp, spec.gas);
    return { ppo2: loop.po2, end: endAzoto(depth, loop.fn2), n2: loop.pn2, he: loop.phe };
  }
  const mix = fractions(spec.gas);
  const alveolo = inspired(spec.gas, depth);
  return { ppo2: mix.o2 * ambient(depth), end: endAzoto(depth, mix.n2), n2: alveolo.n2, he: alveolo.he };
}

function gfAllaQuota(depth: number, first: number, gfLow: number, gfHigh: number): number {
  const basso = gfLow / 100;
  const alto = gfHigh / 100;
  if (first <= 0) return alto;
  const quota = Math.min(Math.max(0, depth), first);
  return alto + (basso - alto) * (quota / first);
}

function inertiPiuCarichi(load: TissueState): { n2: number; he: number } {
  let n2 = load.n2[0] ?? 0;
  let he = load.he[0] ?? 0;
  let best = n2 + he;
  for (let i = 1; i < N; i += 1) {
    const tot = load.n2[i] + load.he[i];
    if (tot > best) {
      best = tot;
      n2 = load.n2[i];
      he = load.he[i];
    }
  }
  return { n2, he };
}

function percentualiTessuti(load: Load, depth: number, input: PlanInput, firstStop: number, limiteVpm: ((depth: number, i: number, load: Load) => number) | null): number[] {
  const buhl = input.algo === "vpm" ? "zhl16c" : input.algo;
  const gf = gfAllaQuota(depth, firstStop, input.gfLow, input.gfHigh);
  const g = Math.min(1, Math.max(0.05, gf));
  const p = ambient(depth);
  return COMPARTI_GRAFICO.map((i) => {
    const pt = load.n2[i] + load.he[i];
    let limite: number;
    if (limiteVpm) limite = limiteVpm(depth, i, load);
    else {
      const ratio = pt > 1e-9 ? load.he[i] / pt : 0;
      const a = A_N2[buhl][i] * (1 - ratio) + A_HE[i] * ratio;
      const b = B_N2[i] * (1 - ratio) + B_HE[i] * ratio;
      limite = p * (g / b + 1 - g) + g * a;
    }
    if (!Number.isFinite(limite) || limite <= 0.05) return 0;
    return (pt / limite) * 100;
  });
}

function valoriTessuto(load: Load, depth: number, input: PlanInput, firstStop: number, limiteVpm: ((depth: number, i: number, load: Load) => number) | null): { carichi: number[]; limiti: number[]; valoriM: number[] } {
  const buhl = input.algo === "vpm" ? "zhl16c" : input.algo;
  const gf = gfAllaQuota(depth, firstStop, input.gfLow, input.gfHigh);
  const g = Math.min(1, Math.max(0.05, gf));
  const p = ambient(depth);
  const carichi: number[] = [];
  const limiti: number[] = [];
  const valoriM: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const pt = (load.n2[i] ?? 0) + (load.he[i] ?? 0);
    carichi.push(pt);
    const ratio = pt > 1e-9 ? (load.he[i] ?? 0) / pt : 0;
    const a = A_N2[buhl][i] * (1 - ratio) + A_HE[i] * ratio;
    const b = B_N2[i] * (1 - ratio) + B_HE[i] * ratio;
    const m = b > 0 ? a + p / b : 0;
    valoriM.push(Number.isFinite(m) ? m : 0);
    let limite: number;
    if (limiteVpm) limite = limiteVpm(depth, i, load);
    else limite = p * (g / b + 1 - g) + g * a;
    limiti.push(Number.isFinite(limite) ? limite : 0);
  }
  return { carichi, limiti, valoriM };
}

/** Campioni lungo il piano già calcolato: PpO2, END, tessuti e cambi gas. Non modifica il piano. */
export function serieGrafici(input: PlanInput): SerieGrafici {
  const plan = planDive(input);
  return conAmbiente(input.algo, input, () => serieConVapore(input, plan));
}

function serieConVapore(input: PlanInput, plan: PlanResult): SerieGrafici {
  const diluente = input.ccr?.diluente ?? input.bottom;
  const vuota: SerieGrafici = {
    campioni: [],
    cambi: [],
    compartimenti: COMPARTI_GRAFICO.map((i) => String(HT_N2[i])),
    semitempi: HT_N2.map(String),
    piccoPo2: 0,
    oltreEnd: false,
    oltreTessuti: false,
    rischioIbcd: false,
  };
  if (plan.segments.length === 0) return vuota;

  const gr = plan.vpm;
  const limiteVpm = input.algo === "vpm" && gr
    ? (depth: number, i: number, carico: Load) => {
        const p = ambient(depth);
        const boyle = plan.firstStop > 0 && depth < plan.firstStop;
        const gN2 = boyle ? gradienteBoyle(gr.n2[i], ambient(plan.firstStop), p) : gr.n2[i];
        const gHe = boyle ? gradienteBoyle(gr.he[i], ambient(plan.firstStop), p) : gr.he[i];
        return p + gradientePesato(carico, i, gN2, gHe) - VPM_ALTRI;
      }
    : null;

  const load = input.start ? clone(input.start) : emptyLoad();
  const soffittoCampione = (carico: Load, depth: number) => {
    if (input.algo === "vpm" && gr) return soffittoVpm(carico, gr, plan.firstStop, depth);
    const algo = input.algo === "vpm" ? "zhl16c" : input.algo;
    return ceilingBuhl(carico, algo, gfAllaQuota(depth, plan.firstStop, input.gfLow, input.gfHigh));
  };
  const campioni: CampioneGrafico[] = [];
  const cambi: CambioIbcd[] = [];
  const registra = (t: number, depth: number, spec: RespiroSegmento, cambio: boolean, sosta: boolean) => {
    const res = respiroSegmento(spec, depth);
    const inerti = inertiPiuCarichi(load);
    const valori = valoriTessuto(load, depth, input, plan.firstStop, limiteVpm);
    campioni.push({
      t,
      depth,
      ppo2: res.ppo2,
      end: res.end,
      gas: spec.nome,
      cambio,
      sosta,
      setpoint: spec.ccr ? spec.sp : null,
      pn2: res.n2,
      phe: res.he,
      n2Tessuto: inerti.n2,
      heTessuto: inerti.he,
      tessuti: percentualiTessuti(load, depth, input, plan.firstStop, limiteVpm),
      carichi: valori.carichi,
      limiti: valori.limiti,
      valoriM: valori.valoriM,
      soffitto: soffittoCampione(load, depth),
    });
  };

  let ultimo = leggiGasSegmento(plan.segments[0].gas, diluente);
  registra(0, 0, ultimo, false, false);
  for (const segment of plan.segments) {
    const spec = leggiGasSegmento(segment.gas, diluente);
    const t0 = Math.max(0, segment.runtime - segment.minutes);
    const sosta = segment.fase.startsWith("Sosta") || segment.fase.startsWith("Livello");
    if (spec.nome !== ultimo.nome) {
      const prima = respiroSegmento(ultimo, segment.da);
      const dopo = respiroSegmento(spec, segment.da);
      const deltaN2 = dopo.n2 - prima.n2;
      const deltaHe = dopo.he - prima.he;
      const rischio = deltaN2 >= 0.5 && deltaHe < -0.05;
      cambi.push({
        t: t0,
        depth: segment.da,
        da: ultimo.nome,
        a: spec.nome,
        pn2: dopo.n2,
        phe: dopo.he,
        deltaN2,
        deltaHe,
        rischio,
      });
      registra(t0, segment.da, spec, true, sosta);
      ultimo = spec;
    }
    const steps = Math.max(1, Math.ceil(segment.minutes));
    const dt = segment.minutes / steps;
    for (let step = 1; step <= steps; step += 1) {
      const d0 = segment.da + (segment.depth - segment.da) * ((step - 1) / steps);
      const d1 = segment.da + (segment.depth - segment.da) * (step / steps);
      if (spec.ccr) exposeLoop(load, d0, d1, dt, spec.sp, spec.gas, () => undefined);
      else expose(load, spec.gas, d0, d1, dt);
      registra(t0 + dt * step, d1, spec, false, sosta);
    }
  }

  let piccoPo2 = 0;
  let oltreEnd = false;
  let oltreTessuti = false;
  for (const punto of campioni) {
    if (punto.ppo2 > piccoPo2) piccoPo2 = punto.ppo2;
    if (punto.end > 30) oltreEnd = true;
    if (punto.tessuti.some((valore) => valore > 105)) oltreTessuti = true;
  }
  return {
    campioni,
    cambi,
    compartimenti: vuota.compartimenti,
    semitempi: vuota.semitempi,
    piccoPo2,
    oltreEnd,
    oltreTessuti,
    rischioIbcd: cambi.some((cambio) => cambio.rischio),
  };
}
