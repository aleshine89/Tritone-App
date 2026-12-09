import { FORMS, type FormDef } from "@/lib/forms";
import type { SubmissionListItem } from "@/lib/fondale.functions";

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

/** I moduli del giorno del subacqueo (fuori la scheda socio e la scheda staff, che valgono un anno). */
export function moduliDelGiornoSub(): FormDef[] {
  return FORMS.filter((form) => form.key !== SOCIO && form.key !== STAFF && form.group !== "attrezzatura" && form.group !== "staff");
}

export type GiornoIniziato = { clubId: number; clubNome: string; inviati: number; totale: number };

/**
 * Il diving per cui oggi hai cominciato i moduli (almeno uno inviato o in bozza) senza mandarli tutti.
 * Se non hai cominciato niente, null: la home non rimprovera chi oggi non si immerge.
 */
export function giornoIniziato(righe: SubmissionListItem[], oggi: string): GiornoIniziato | null {
  const chiavi = new Set(moduliDelGiornoSub().map((form) => form.key));
  const perDiving = new Map<number, { nome: string; inviati: Set<string>; tocco: string }>();
  for (const item of righe) {
    if (item.clubId == null) continue;
    const key = item.formKey === "scheda-cliente" ? "registro-immersione" : item.formKey;
    if (!chiavi.has(key) || !valeOggi(item, oggi)) continue;
    const voce = perDiving.get(item.clubId) ?? { nome: item.clubNome, inviati: new Set<string>(), tocco: "" };
    if (item.status === "inviato") voce.inviati.add(key);
    if (item.createdAt > voce.tocco) voce.tocco = item.createdAt;
    perDiving.set(item.clubId, voce);
  }
  const aperti = [...perDiving.entries()].filter(([, voce]) => voce.inviati.size < chiavi.size).sort((a, b) => b[1].tocco.localeCompare(a[1].tocco));
  if (!aperti.length) return null;
  const [clubId, voce] = aperti[0];
  return { clubId, clubNome: voce.nome, inviati: voce.inviati.size, totale: chiavi.size };
}
