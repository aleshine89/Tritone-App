// Appello del registro condiviso tra le guide (gruppo 2, 18/12/2026).
// Ogni telefono tiene il suo stato e lo scambia col server: per ogni persona vince il tocco più recente.
import type { StatoAppello } from "@/lib/fondale.functions";

/** Appello e rientro come li vede questo telefono. */
export type StatoAppelloTelefono<R, C> = {
  appello: Record<number, string>;
  diversi: number[];
  rientri: Record<number, R>;
  nonImmersi: number[];
  comune: C;
  /** ora (ms) dell'ultimo tocco per persona ("r12") e per «uguale per tutti» ("comune") */
  tempi: Record<string, number>;
  /** tocchi non ancora arrivati al server */
  daInviare: string[];
};

export const chiaveRiga = (rigaId: number) => `r${rigaId}`;

/** Unisce la risposta del server allo stato del telefono. `inviati` = tocchi mandati con questa richiesta (chiave → ora). */
export function unisciAppello<R, C>(
  locale: StatoAppelloTelefono<R, C>,
  server: Pick<StatoAppello, "voci"> & { comune: { valore: C; quando: number } | null },
  inviati: Record<string, number>,
): StatoAppelloTelefono<R, C> {
  // Un tocco resta da inviare solo se è cambiato mentre la richiesta era in viaggio.
  const daInviare = locale.daInviare.filter((chiave) => inviati[chiave] === undefined || locale.tempi[chiave] !== inviati[chiave]);
  const appello = { ...locale.appello };
  const rientri = { ...locale.rientri };
  const tempi = { ...locale.tempi };
  let diversi = [...locale.diversi];
  let nonImmersi = [...locale.nonImmersi];
  let comune = locale.comune;
  for (const voce of server.voci) {
    const chiave = chiaveRiga(voce.rigaId);
    const mio = tempi[chiave] ?? 0;
    if (daInviare.includes(chiave) && mio >= voce.quando) continue;
    if (!daInviare.includes(chiave) && mio > voce.quando) continue;
    if (voce.su) appello[voce.rigaId] = voce.su;
    else delete appello[voce.rigaId];
    nonImmersi = voce.nonImmerso ? [...new Set([...nonImmersi, voce.rigaId])] : nonImmersi.filter((item) => item !== voce.rigaId);
    diversi = voce.diverso ? [...new Set([...diversi, voce.rigaId])] : diversi.filter((item) => item !== voce.rigaId);
    if (voce.diverso && voce.rientro) rientri[voce.rigaId] = voce.rientro as R;
    tempi[chiave] = voce.quando;
  }
  if (server.comune) {
    const mio = tempi.comune ?? 0;
    const tengoIlMio = daInviare.includes("comune") ? mio >= server.comune.quando : mio > server.comune.quando;
    if (!tengoIlMio) {
      comune = server.comune.valore;
      tempi.comune = server.comune.quando;
    }
  }
  return { appello, diversi, rientri, nonImmersi, comune, tempi, daInviare };
}
