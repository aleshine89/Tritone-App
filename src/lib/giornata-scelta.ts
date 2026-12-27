import type { GiornoMare } from "@/lib/mare.functions";

// Parti senza server di «Giornata perfetta»: quale giorno del weekend e il testo dell'avviso (provate in giornata.test.ts).

export function giornoRoma(adesso = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(adesso);
}

export function piuGiorni(giorno: string, n: number): string {
  const d = new Date(`${giorno}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Sabato e domenica che vengono (da giovedì: +2 e +3). */
export function weekendDa(oggi: string): { sabato: string; domenica: string } {
  const dow = new Date(`${oggi}T12:00:00Z`).getUTCDay(); // 0 domenica … 6 sabato
  const finoASabato = (6 - dow + 7) % 7;
  const sabato = piuGiorni(oggi, finoASabato);
  return { sabato, domenica: piuGiorni(sabato, 1) };
}

/** Il giovedì del giro in corso: oggi se è giovedì, altrimenti il giovedì appena passato. */
export function giovediDelGiro(oggi: string): string {
  const dow = new Date(`${oggi}T12:00:00Z`).getUTCDay(); // 4 giovedì
  return piuGiorni(oggi, -((dow - 4 + 7) % 7));
}

/**
 * Quali punti leggere in questo giro, seguendo l'ordine degli iscritti e senza superare `massimo` punti diversi.
 * Un punto preferito da più persone si legge una volta sola. Chi non ci sta per intero aspetta il giro dopo:
 * guardare solo una parte dei suoi punti darebbe una risposta sbagliata.
 */
export function pianoLetture(iscritti: { userId: string; punti: number[] }[], massimo: number): { daLeggere: number[]; dentro: string[]; fuori: string[] } {
  const scelti = new Set<number>();
  const dentro: string[] = [];
  const fuori: string[] = [];
  for (const iscritto of iscritti) {
    const nuovi = new Set(iscritto.punti.filter((id) => !scelti.has(id)));
    if (scelti.size + nuovi.size > massimo) {
      fuori.push(iscritto.userId);
      continue;
    }
    for (const id of nuovi) scelti.add(id);
    dentro.push(iscritto.userId);
  }
  return { daLeggere: [...scelti], dentro, fuori };
}

export type Scelta = { puntoId: number; nome: string; lat: number; lon: number; giorno: GiornoMare; sabato: boolean };

/** Il giorno migliore del weekend tra i punti, se arriva al voto minimo. A parità vince il sabato. */
export function sceltaMigliore(
  punti: { id: number; nome: string; lat: number; lon: number; giorni: GiornoMare[] }[],
  votoMin: number,
  weekend: { sabato: string; domenica: string },
): { migliore: Scelta | null; altri: number } {
  const buone: Scelta[] = [];
  for (const p of punti) {
    for (const g of p.giorni) {
      if (g.giorno !== weekend.sabato && g.giorno !== weekend.domenica) continue;
      if (g.punteggio == null || g.punteggio < votoMin || g.giudizio === "no") continue;
      buone.push({ puntoId: p.id, nome: p.nome, lat: p.lat, lon: p.lon, giorno: g, sabato: g.giorno === weekend.sabato });
    }
  }
  buone.sort((a, b) => (b.giorno.punteggio ?? 0) - (a.giorno.punteggio ?? 0) || Number(b.sabato) - Number(a.sabato));
  const migliore = buone[0] ?? null;
  const altri = migliore ? new Set(buone.filter((s) => s.puntoId !== migliore.puntoId).map((s) => s.puntoId)).size : 0;
  return { migliore, altri };
}

export function testoAvviso(s: Scelta, altri: number): { title: string; body: string; link: string } {
  const quando = s.sabato ? "Sabato" : "Domenica";
  const title = `${quando} · ${s.nome}: mare ${String(s.giorno.punteggio).replace(".", ",")} su 10`;
  const pezzi = [
    s.giorno.onda != null ? `onda ${String(s.giorno.onda).replace(".", ",")} m` : "",
    s.giorno.acqua != null ? `acqua ${Math.round(s.giorno.acqua)}°` : "",
    s.giorno.vista != null ? `visibilità ~${s.giorno.vista} m` : "",
  ].filter(Boolean);
  const altro = altri === 1 ? " Buono anche un altro dei tuoi punti." : altri > 1 ? ` Buoni anche altri ${altri} dei tuoi punti.` : "";
  const frase = pezzi.join(", ");
  const body = `${frase ? `${frase[0].toUpperCase()}${frase.slice(1)}.` : ""}${altro} È una previsione: decidi tu sul posto. Tocca per vedere.`.trim();
  const link = `/condizioni?lat=${s.lat}&lon=${s.lon}&nome=${encodeURIComponent(s.nome)}`;
  return { title, body, link };
}

