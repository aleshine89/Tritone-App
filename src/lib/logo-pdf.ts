import { useEffect, useState } from "react";
import { getClubLogo } from "@/lib/fondale.functions";
import type { LogoPdf } from "@/lib/foglio-pdf";

const giaPronti = new Map<number, LogoPdf | null>();

/** Logo del diving per i PDF scaricati dal telefono: lo ridisegna su fondo bianco e lo passa come JPEG. Null se non c'è. */
export async function logoPdfDelClub(clubId: number | null | undefined): Promise<LogoPdf | null> {
  if (!clubId) return null;
  if (giaPronti.has(clubId)) return giaPronti.get(clubId) ?? null;
  let logo: LogoPdf | null = null;
  try {
    const dataUrl = await getClubLogo({ data: { id: clubId } });
    if (dataUrl) logo = await comeJpeg(dataUrl);
  } catch {
    logo = null;
  }
  giaPronti.set(clubId, logo);
  return logo;
}

async function comeJpeg(dataUrl: string): Promise<LogoPdf | null> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const lato = 360;
  const scala = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scala));
  const h = Math.max(1, Math.round(img.naturalHeight * scala));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((fatto) => canvas.toBlob(fatto, "image/jpeg", 0.9));
  if (!blob) return null;
  return { tipo: "jpeg", dati: new Uint8Array(await blob.arrayBuffer()), w, h };
}

/** Il logo pronto prima del tocco: così «Condividi» parte subito, senza attese che il telefono non permette. */
export function useLogoPdf(clubId: number | null | undefined): LogoPdf | null {
  const [logo, setLogo] = useState<LogoPdf | null>(clubId ? (giaPronti.get(clubId) ?? null) : null);
  useEffect(() => {
    let live = true;
    void logoPdfDelClub(clubId).then((pronto) => {
      if (live) setLogo(pronto);
    });
    return () => {
      live = false;
    };
  }, [clubId]);
  return logo;
}
