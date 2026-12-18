import { chiaviCentro, cifra, cifraFile, decifra, decifraFile } from "@/lib/cifrario";
import { CAMPI_CHIUSI, chiaveSanitaria, formByKey, haCampiChiusi, medicalAlert } from "@/lib/forms";

/**
 * Moduli dei viaggi: i dati sanitari e quelli riservati si chiudono sul telefono, come nelle schede normali.
 * - `cifrato`: per il club che organizza (chiave del centro);
 * - `cifratoOspite`: per il diving che ospita, se è su Tritone e ha la chiave;
 * - `cifratoMio`: per chi compila dal suo account, così può riaprire il suo modulo.
 * Il server vede solo le buste.
 */
export type ChiaviViaggio = { organizzatore: string; ospite: string };

export function campoChiusoViaggio(formKey: string, key: string): boolean {
  if (formKey === "questionario-medico") return chiaveSanitaria(key);
  const form = formByKey(formKey);
  if (!form || !haCampiChiusi(form)) return false;
  return (CAMPI_CHIUSI as readonly string[]).includes(key) || key === "firma";
}

export async function chiudiModuloViaggio(
  formKey: string,
  campi: Record<string, string>,
  chiavi: ChiaviViaggio,
  opzioni: { completo: boolean; precedente?: Record<string, string>; mio?: boolean },
): Promise<Record<string, string>> {
  const aperti: Record<string, string> = {};
  const chiusi: Record<string, string> = {};
  for (const [key, value] of Object.entries(campi)) {
    if (key === "cifrato" || key === "cifratoOspite" || key === "cifratoMio" || key === "completo") continue;
    if (campoChiusoViaggio(formKey, key)) {
      if (value) chiusi[key] = value;
    } else aperti[key] = value;
  }
  const prima = opzioni.precedente ?? {};
  if (!Object.keys(chiusi).length) {
    // niente di nuovo da chiudere: tengo le buste già salvate
    for (const key of ["cifrato", "cifratoOspite", "cifratoMio", "sintesi"]) if (prima[key]) aperti[key] = prima[key];
    if (prima.cifrato) aperti.completo = opzioni.completo || prima.completo === "si" ? "si" : "";
    return aperti;
  }
  if (!chiavi.organizzatore) throw new Error("Il titolare del club non ha ancora creato la chiave del centro: i dati sanitari e riservati non si possono salvare.");
  const testo = JSON.stringify(chiusi);
  aperti.cifrato = await cifra(chiavi.organizzatore, testo);
  if (chiavi.ospite) aperti.cifratoOspite = await cifra(chiavi.ospite, testo);
  if (opzioni.mio) aperti.cifratoMio = (await cifraFile(testo)).busta;
  if (formKey === "questionario-medico") {
    aperti.sintesi = chiusi.med_esito === "approvato" ? "approvato" : chiusi.med_esito === "non-approvato" ? "non-approvato" : medicalAlert(chiusi) ? "positiva" : "nessuna";
  }
  aperti.completo = opzioni.completo ? "si" : "";
  return aperti;
}

/** Riapre le buste con la chiave che c'è sul telefono (del centro o personale). Se non si aprono, restano i campi visibili. */
export async function apriModuloViaggio(campi: Record<string, string>): Promise<{ campi: Record<string, string>; chiuso: boolean }> {
  const buste = [campi.cifrato, campi.cifratoOspite].filter((item): item is string => Boolean(item));
  const base: Record<string, string> = {};
  for (const [key, value] of Object.entries(campi)) {
    if (key === "cifrato" || key === "cifratoOspite" || key === "cifratoMio" || key === "completo") continue;
    base[key] = value;
  }
  if (!buste.length && !campi.cifratoMio) return { campi: base, chiuso: false };
  for (const chiave of chiaviCentro()) {
    for (const busta of buste) {
      try {
        return { campi: { ...base, ...(JSON.parse(await decifra(chiave, busta)) as Record<string, string>) }, chiuso: false };
      } catch {
        /* provo la prossima */
      }
    }
  }
  if (campi.cifratoMio) {
    try {
      return { campi: { ...base, ...(JSON.parse(await decifraFile(campi.cifratoMio)) as Record<string, string>) }, chiuso: false };
    } catch {
      /* non è il suo telefono */
    }
  }
  return { campi: base, chiuso: true };
}

/** Stesso controllo del server per i moduli compilati dal club o da foto, fatto prima di chiudere i dati. */
export function completoDalClub(formKey: string, campi: Record<string, string>): boolean {
  if (!campi.firma?.trim()) return false;
  if (formKey === "registro-immersione") return Boolean(campi.didattica && campi.livello && campi.numero_brevetto);
  if (formKey === "brevetto-esperienza") return Boolean(campi.didattica && campi.livello && campi.numero_brevetto && campi.ultima_immersione);
  if (formKey === "questionario-medico") return campi.dichiarazione_veritiera === "si" && Boolean(campi.data_compilazione) && ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"].every((key) => campi[key] === "si" || campi[key] === "no");
  return campi.ho_letto_rischi === "si" && campi.consenso_invio === "si" && Boolean(campi.data_compilazione);
}

/** La foto del modulo firmato su carta: chiusa per il club e, se c'è, per il diving ospite. */
export async function chiudiFotoViaggio(foto: string, chiavi: ChiaviViaggio): Promise<string> {
  if (!foto) return "";
  if (!chiavi.organizzatore) throw new Error("Il titolare del club non ha ancora creato la chiave del centro: la foto non si può salvare.");
  const o = await cifra(chiavi.organizzatore, foto);
  const h = chiavi.ospite ? await cifra(chiavi.ospite, foto) : "";
  return JSON.stringify(h ? { o, h } : { o });
}

export async function apriFotoViaggio(foto: string): Promise<string> {
  if (!foto) return "";
  if (foto.startsWith("data:image/")) return foto;
  const chiavi = chiaviCentro();
  if (!chiavi.length) return "";
  try {
    const parsed = JSON.parse(foto) as { o?: string; h?: string };
    for (const chiave of chiavi) {
      for (const busta of [parsed.o, parsed.h]) {
        if (!busta) continue;
        try {
          return await decifra(chiave, busta);
        } catch {
          /* provo l'altra */
        }
      }
    }
  } catch {
    /* foto illeggibile */
  }
  return "";
}
