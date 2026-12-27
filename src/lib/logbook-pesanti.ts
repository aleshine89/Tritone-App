/**
 * Firma della guida e foto del profilo: l'elenco del logbook non le porta più (27/12/2026).
 * Arrivano quando si apre un'immersione, e quelle aperte di recente restano sul telefono:
 * senza rete si rivedono lo stesso.
 */

export type PezziPesanti = { guidaFirma: string; profiloFoto: string };
type Voce = PezziPesanti & { id: number; quando: number };

type Memoria = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Quante immersioni restano in copia: le più vecchie escono. */
export const MASSIMO_PESANTI = 30;

const chiave = (userId: string) => `tritone-logbook-pesanti-${userId}`;

function leggi(memoria: Memoria, userId: string): Voce[] {
  try {
    const raw = JSON.parse(memoria.getItem(chiave(userId)) ?? "[]") as Voce[];
    return Array.isArray(raw) ? raw.filter((v) => v && Number.isInteger(v.id) && typeof v.guidaFirma === "string" && typeof v.profiloFoto === "string") : [];
  } catch {
    return [];
  }
}

function memoriaDelTelefono(): Memoria | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function leggiPesantiLocali(userId: string, id: number, memoria: Memoria | null = memoriaDelTelefono()): PezziPesanti | null {
  if (!memoria) return null;
  const voce = leggi(memoria, userId).find((v) => v.id === id);
  return voce ? { guidaFirma: voce.guidaFirma, profiloFoto: voce.profiloFoto } : null;
}

/** Salva la copia; se il telefono è pieno toglie le più vecchie finché ci sta, e alla peggio rinuncia senza errori. */
export function salvaPesantiLocali(userId: string, id: number, pezzi: PezziPesanti, adesso = Date.now(), memoria: Memoria | null = memoriaDelTelefono()): void {
  if (!memoria) return;
  if (!pezzi.guidaFirma && !pezzi.profiloFoto) {
    togliPesantiLocali(userId, id, memoria);
    return;
  }
  let voci = [{ id, quando: adesso, guidaFirma: pezzi.guidaFirma, profiloFoto: pezzi.profiloFoto }, ...leggi(memoria, userId).filter((v) => v.id !== id)]
    .sort((a, b) => b.quando - a.quando)
    .slice(0, MASSIMO_PESANTI);
  while (voci.length) {
    try {
      memoria.setItem(chiave(userId), JSON.stringify(voci));
      return;
    } catch {
      voci = voci.slice(0, Math.floor(voci.length / 2));
    }
  }
}

export function togliPesantiLocali(userId: string, id: number, memoria: Memoria | null = memoriaDelTelefono()): void {
  if (!memoria) return;
  const voci = leggi(memoria, userId);
  const resto = voci.filter((v) => v.id !== id);
  if (resto.length === voci.length) return;
  try {
    if (resto.length) memoria.setItem(chiave(userId), JSON.stringify(resto));
    else memoria.removeItem(chiave(userId));
  } catch {
    /* telefono pieno: la copia resta com'era */
  }
}

/** La guida ha firmato? Vale sia per la riga intera (con l'immagine) sia per quella leggera (solo il segno). */
export function haFirma(riga: { guidaFirma: string; firmata?: boolean }): boolean {
  return Boolean(riga.guidaFirma || riga.firmata);
}

/**
 * Mette firma e foto appena arrivate nella riga. Non tocca quello che la persona ha cambiato nel frattempo
 * (una foto del profilo nuova da «Scansiona», una firma appena fatta), e non rimette una firma
 * che l'elenco dice tolta.
 * `copia`: i pezzi messi poco prima dalla copia sul telefono, che quelli veri possono sostituire.
 */
export function unisciPesanti<T extends PezziPesanti & { firmata?: boolean; profiloConFoto?: boolean; leggera?: boolean }>(
  riga: T,
  pezzi: PezziPesanti,
  copia: PezziPesanti | null = null,
): T {
  const firma = riga.guidaFirma === "" || (copia && riga.guidaFirma === copia.guidaFirma) ? (riga.firmata ? pezzi.guidaFirma : riga.guidaFirma) : riga.guidaFirma;
  const foto = riga.profiloFoto === "" || (copia && riga.profiloFoto === copia.profiloFoto) ? (riga.profiloConFoto ? pezzi.profiloFoto : riga.profiloFoto) : riga.profiloFoto;
  return { ...riga, guidaFirma: firma, profiloFoto: foto, leggera: false };
}

/**
 * La riga senza immagini (firma, foto del profilo, miniatura). Resta il segno che ci sono,
 * così si ricaricano quando si apre l'immersione. Serve alla copia dell'elenco sul telefono quando lo spazio non basta.
 */
export function rigaSenzaImmagini<T extends PezziPesanti & { firmata?: boolean; profiloConFoto?: boolean; profiloMini?: string; leggera?: boolean }>(riga: T): T {
  const firmata = haFirma(riga);
  const conFoto = Boolean(riga.profiloFoto || riga.profiloConFoto);
  return { ...riga, guidaFirma: "", profiloFoto: "", profiloMini: "", firmata, profiloConFoto: conFoto, leggera: firmata || conFoto };
}

/** La miniatura della foto del profilo per l'elenco: una JPEG larga al massimo 240 punti, sotto i 24.000 caratteri. */
export async function miniaturaProfilo(foto: string): Promise<string> {
  if (typeof document === "undefined" || !foto.startsWith("data:image/")) return "";
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = foto;
  });
  if (!img || !img.width || !img.height) return "";
  for (const [largo, qualita] of [[240, 0.7], [240, 0.5], [180, 0.5], [120, 0.45]] as const) {
    const scala = Math.min(1, largo / img.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scala));
    canvas.height = Math.max(1, Math.round(img.height * scala));
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const mini = canvas.toDataURL("image/jpeg", qualita);
    if (mini.startsWith("data:image/jpeg;base64,") && mini.length < 24_000) return mini;
  }
  return "";
}
