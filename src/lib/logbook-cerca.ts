// 27/12/2026 — La ricerca nel logbook: «Cerca posto o compagno».
// Si cerca nel punto, nella località, nel compagno, nel centro e nella guida. Maiuscole e accenti non contano;
// se scrivi più parole devono esserci tutte. Trova anche l'anno («2024») e il giorno come si legge («14/08»).

export type RigaCercabile = { data: string; localita: string; punto: string; buddy: string; centro?: string; guidaNome?: string };

const piano = (testo: string): string => testo.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** «2026-08-14» → «14/08/2026»; una data scritta in altro modo resta com'è. */
function giornoLetto(data: string): string {
  const pezzi = /^(\d{4})-(\d{2})-(\d{2})/.exec(data);
  return pezzi ? `${pezzi[3]}/${pezzi[2]}/${pezzi[1]}` : data;
}

/** Le immersioni che contengono tutte le parole scritte. Senza parole tornano tutte, nello stesso ordine. */
export function cercaNelLogbook<T extends RigaCercabile>(righe: T[], testo: string): T[] {
  const parole = piano(testo).split(/\s+/).filter(Boolean);
  if (!parole.length) return righe;
  return righe.filter((riga) => {
    const dove = piano([riga.punto, riga.localita, riga.buddy, riga.centro ?? "", riga.guidaNome ?? "", riga.data, giornoLetto(riga.data)].join(" "));
    return parole.every((parola) => dove.includes(parola));
  });
}
