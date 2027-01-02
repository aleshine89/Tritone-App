import { FORMS, type FormDef } from "@/lib/forms";
import type { SubmissionListItem } from "@/lib/fondale.functions";
import { formatGiornoLungo, formatGiornoMese } from "@/lib/format";
import type { Traduci } from "@/lib/i18n";
import { copreQuando, quandoAncoraBuono, quandoValido, tipoQuando, type Quando } from "@/lib/moduli-quando";
import { moduliRichiesti } from "@/lib/attivita-moduli";

export const SOCIO = "scheda-socio";
export const STAFF = "scheda-istruttore";

/** Giorno (AAAA-MM-GG) nell'ora del telefono, così «oggi» cambia a mezzanotte italiana e non a quella UTC. */
export function giornoLocale(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Un modulo del giorno vale oggi se oggi è tra i giorni dell'uscita scelti; senza giorni scelti, se è stato mandato oggi. */
export function valeOggi(item: SubmissionListItem, oggi: string): boolean {
  if (item.periodoDal && item.periodoAl) return item.periodoDal <= oggi && oggi <= item.periodoAl;
  return giornoLocale(item.createdAt) === oggi;
}

/** Un modulo del giorno vale per i giorni scelti in «Per quando?» se li copre tutti. */
export function valePer(item: SubmissionListItem, quando: Quando): boolean {
  return copreQuando({ periodoDal: item.periodoDal, periodoAl: item.periodoAl, giornoInvio: giornoLocale(item.createdAt) }, quando);
}

/** «per oggi», «per domani», «per sabato 2 gennaio», «dal 2 al 4 gennaio»: il pezzo da mettere dentro una frase. */
export function perQuando(quando: Quando, oggi: string, t: Traduci): string {
  switch (tipoQuando(quando, oggi)) {
    case "oggi":
      return t("per oggi");
    case "domani":
      return t("per domani");
    case "giorno":
      return t("per {giorno}", { giorno: formatGiornoLungo(quando.dal) });
    default:
      return t("dal {inizio} al {fine}", { inizio: formatGiornoMese(quando.dal), fine: formatGiornoMese(quando.al) });
  }
}

const RICORDA_QUANDO = "tritone-moduli-quando";
/** I giorni scelti in «Compila un modulo» del diving: sono del cliente, non di chi compila (2/1/2027). */
const RICORDA_QUANDO_BANCO = "tritone-moduli-quando-banco";

/** La scelta di «Per quando?» fatta in questa scheda del browser, finché non è passata. Altrimenti oggi. */
export function leggiQuando(oggi: string, banco = false): Quando {
  try {
    const letto = JSON.parse(sessionStorage.getItem(banco ? RICORDA_QUANDO_BANCO : RICORDA_QUANDO) ?? "null") as { dal?: unknown; al?: unknown } | null;
    return quandoAncoraBuono(quandoValido(letto?.dal, letto?.al), oggi) ?? { dal: oggi, al: oggi };
  } catch {
    return { dal: oggi, al: oggi };
  }
}

export function ricordaQuando(quando: Quando, banco = false) {
  try {
    sessionStorage.setItem(banco ? RICORDA_QUANDO_BANCO : RICORDA_QUANDO, JSON.stringify(quando));
  } catch {
    /* va bene anche senza */
  }
}

/** I moduli del giorno del subacqueo (fuori la scheda socio e la scheda staff, che valgono un anno). */
export function moduliDelGiornoSub(): FormDef[] {
  return FORMS.filter((form) => form.key !== SOCIO && form.key !== STAFF && form.group !== "attrezzatura" && form.group !== "staff");
}

export type GiornoIniziato = { clubId: number; clubNome: string; inviati: number; totale: number };

/**
 * Il diving per cui oggi hai cominciato i moduli (almeno uno inviato o in bozza) senza mandarli tutti.
 * Se non hai cominciato niente, null: la home non rimprovera chi oggi non si immerge.
 * Quanti ne servono lo dice l'attività scritta nel modulo più recente («Cosa vieni a fare?»); senza, vale l'immersione.
 */
export function giornoIniziato(righe: SubmissionListItem[], oggi: string): GiornoIniziato | null {
  const chiavi = new Set(moduliDelGiornoSub().map((form) => form.key));
  const perDiving = new Map<number, { nome: string; inviati: Set<string>; tocco: string; attivita: string; toccoAttivita: string }>();
  for (const item of righe) {
    if (item.clubId == null) continue;
    const key = item.formKey === "scheda-cliente" ? "registro-immersione" : item.formKey;
    if (!chiavi.has(key) || !valeOggi(item, oggi)) continue;
    const voce = perDiving.get(item.clubId) ?? { nome: item.clubNome, inviati: new Set<string>(), tocco: "", attivita: "", toccoAttivita: "" };
    if (item.status === "inviato") voce.inviati.add(key);
    if (item.createdAt > voce.tocco) voce.tocco = item.createdAt;
    if (item.attivita && item.createdAt >= voce.toccoAttivita) {
      voce.attivita = item.attivita;
      voce.toccoAttivita = item.createdAt;
    }
    perDiving.set(item.clubId, voce);
  }
  const aperti = [...perDiving.entries()]
    .map(([clubId, voce]) => {
      const servono = moduliRichiesti(voce.attivita);
      return { clubId, voce, inviati: servono.filter((k) => voce.inviati.has(k)).length, totale: servono.length };
    })
    .filter((x) => x.inviati < x.totale)
    .sort((a, b) => b.voce.tocco.localeCompare(a.voce.tocco));
  if (!aperti.length) return null;
  const { clubId, voce, inviati, totale } = aperti[0];
  return { clubId, clubNome: voce.nome, inviati, totale };
}
