/**
 * Miniature delle foto del logbook e delle specie aggiunte dal subacqueo (27/12/2026).
 * Negli elenchi viaggia la miniatura; la foto intera si chiede al server solo quando serve.
 * La miniatura la prepara il telefono: il server controlla solo che sia una JPEG piccola.
 */
const MINI_TETTO_SERVER = 60_000;
const MINI_TETTO = 54_000;
/** Lato lungo e qualità, dal più bello al più leggero: si tiene il primo che sta sotto il tetto. */
const PASSI = [
  [480, 0.72],
  [480, 0.55],
  [400, 0.55],
  [320, 0.5],
  [240, 0.5],
] as const;

/** Sul server: la miniatura arrivata dal telefono, oppure niente se non è una JPEG (o WebP) piccola. */
export function miniFotoValida(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  return /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(text) && text.length < MINI_TETTO_SERVER ? text : "";
}

/** Sul telefono: la miniatura di una foto (lato lungo al massimo 480 punti, sotto i 54.000 caratteri). Vuota se non riesce. */
export async function miniaturaFoto(foto: string): Promise<string> {
  if (typeof document === "undefined" || !foto.startsWith("data:image/")) return "";
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = foto;
  });
  if (!img || !img.width || !img.height) return "";
  for (const [lato, qualita] of PASSI) {
    const scala = Math.min(1, lato / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scala));
    canvas.height = Math.max(1, Math.round(img.height * scala));
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const mini = canvas.toDataURL("image/jpeg", qualita);
    if (mini.startsWith("data:image/jpeg;base64,") && mini.length < MINI_TETTO) return mini;
  }
  return "";
}
