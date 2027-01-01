// «Sei in regola?» (1/1/2027): le cinque cose che il titolare tiene d'occhio, ognuna con la sua luce.
// Qui ci sono solo i conti, senza database: si provano da soli (in-regola.test.ts).
// Le regole sono quelle che l'app usa già altrove: un documento vale se non ha scadenza o se non è ancora scaduto
// (report dei controlli), «in scadenza» vuol dire entro 30 giorni (registro attrezzatura, scadenze della Home).
import { scadenzaStato } from "./format.ts";
import { statoPezzo } from "./attrezzatura-pezzi.ts";

/** rosso = scaduto o in ritardo; giallo = manca in Tritone o scade entro 30 giorni; verde = a posto; vuoto = niente da guardare. */
export type Luce = "rosso" | "giallo" | "verde" | "vuoto";
export type AreaChiave = "registri" | "staff" | "polizze" | "soccorso" | "attrezzatura";
export type Motivo =
  | "registro-aperto"
  | "brevetto-assente"
  | "brevetto-scaduto"
  | "brevetto-scade"
  | "medico-assente"
  | "medico-scaduto"
  | "medico-scade"
  | "polizza-assente"
  | "polizza-scaduta"
  | "polizza-scade"
  | "infortuni-scaduta"
  | "infortuni-scade"
  | "scheda-assente"
  | "scheda-vecchia"
  | "soccorso-scaduto"
  | "soccorso-scade"
  | "attrezzo-scaduto"
  | "attrezzo-revisione"
  | "attrezzo-scade";

/** Una cosa da sistemare: chi o che cosa, perché, e il giorno che conta (scadenza o data dell'uscita). */
export type RigaRegola = { luce: "rosso" | "giallo"; motivo: Motivo; chi: string; data: string };
export type AreaRegola = { chiave: AreaChiave; luce: Luce; righe: RigaRegola[]; guardati: number };
export type SeiInRegola = { oggi: string; aree: AreaRegola[] };

export type SchedaStaff = {
  /** giorno dell'invio, AAAA-MM-GG */
  inviataIl: string;
  scadenzaSoccorso: string;
  /** false = non è coperto dalla polizza infortuni del centro: conta la scadenza della sua */
  infortuniDelCentro: boolean;
  infortuniScadenza: string;
};

export type PersonaStaff = {
  nome: string;
  /** le scadenze dei documenti caricati, una per documento (null o vuoto = senza scadenza) */
  brevetti: (string | null)[];
  medico: (string | null)[];
  polizza: (string | null)[];
  /** l'ultima scheda istruttore o guida inviata a questo diving */
  scheda: SchedaStaff | null;
};

export type DatiRegola = {
  /** uscite di giorni passati col registro ancora aperto */
  registri: { data: string; dove: string }[];
  staff: PersonaStaff[];
  /** l'ultimo intervento di ogni pezzo del registro attrezzatura */
  attrezzi: { nome: string; esito: string; tipo: string; scadenza: string }[];
};

const GIORNO = /^\d{4}-\d{2}-\d{2}$/;

function giorno(value: string | null | undefined): string {
  const day = (value ?? "").slice(0, 10);
  return GIORNO.test(day) ? day : "";
}

/** AAAA-MM-GG un anno dopo (il 29 febbraio diventa il 28): la scheda dello staff vale un anno dall'invio. */
function unAnnoDopo(day: string): string {
  const [a, m, g] = day.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a + 1, m, 0)).getUTCDate();
  return `${a + 1}-${String(m).padStart(2, "0")}-${String(Math.min(g, ultimo)).padStart(2, "0")}`;
}

/**
 * Un gruppo di documenti dello stesso tipo (più brevetti, più certificati): manca, è scaduto, scade presto o è a posto.
 * Vale il migliore: basta un documento buono. «Scade» solo se tutti quelli buoni hanno una data e la più lontana è entro 30 giorni.
 */
function giudicaDocumenti(scadenze: (string | null)[], oggi: string): { stato: "assente" | "scaduto" | "scade" | "ok"; data: string } {
  if (!scadenze.length) return { stato: "assente", data: "" };
  const date = scadenze.map(giorno);
  if (date.some((day) => !day)) return { stato: "ok", data: "" };
  const ultima = [...date].sort().at(-1) ?? "";
  if (ultima < oggi) return { stato: "scaduto", data: ultima };
  return scadenzaStato(ultima, oggi) === "in-scadenza" ? { stato: "scade", data: ultima } : { stato: "ok", data: ultima };
}

function area(chiave: AreaChiave, righe: RigaRegola[], guardati: number): AreaRegola {
  // prima il rosso, poi il giallo; dentro ogni colore prima la data più vecchia
  // prima il rosso; tra i gialli dell'attrezzatura prima «da revisionare», come nel registro; poi per data e per nome
  const revisione = (riga: RigaRegola) => (riga.motivo === "attrezzo-revisione" ? 0 : 1);
  const ordinate = [...righe].sort(
    (a, b) =>
      (a.luce === b.luce ? 0 : a.luce === "rosso" ? -1 : 1) ||
      revisione(a) - revisione(b) ||
      (a.data || "9999").localeCompare(b.data || "9999") ||
      a.chi.localeCompare(b.chi),
  );
  const luce: Luce = ordinate.some((riga) => riga.luce === "rosso") ? "rosso" : ordinate.length ? "giallo" : guardati ? "verde" : "vuoto";
  return { chiave, luce, righe: ordinate, guardati };
}

export function giudica(oggi: string, dati: DatiRegola): SeiInRegola {
  // 1) registri: un'uscita di ieri o prima col registro aperto è in ritardo
  const registri = dati.registri
    .filter((uscita) => giorno(uscita.data) && giorno(uscita.data) < oggi)
    .map((uscita): RigaRegola => ({ luce: "rosso", motivo: "registro-aperto", chi: uscita.dove, data: giorno(uscita.data) }));

  // 2) staff: brevetto e certificato medico; 3) polizze; 4) primo soccorso
  const staff: RigaRegola[] = [];
  const polizze: RigaRegola[] = [];
  const soccorso: RigaRegola[] = [];
  for (const persona of dati.staff) {
    const chi = persona.nome;
    const brevetto = giudicaDocumenti(persona.brevetti, oggi);
    if (brevetto.stato === "assente") staff.push({ luce: "giallo", motivo: "brevetto-assente", chi, data: "" });
    if (brevetto.stato === "scaduto") staff.push({ luce: "rosso", motivo: "brevetto-scaduto", chi, data: brevetto.data });
    if (brevetto.stato === "scade") staff.push({ luce: "giallo", motivo: "brevetto-scade", chi, data: brevetto.data });
    const medico = giudicaDocumenti(persona.medico, oggi);
    if (medico.stato === "assente") staff.push({ luce: "giallo", motivo: "medico-assente", chi, data: "" });
    if (medico.stato === "scaduto") staff.push({ luce: "rosso", motivo: "medico-scaduto", chi, data: medico.data });
    if (medico.stato === "scade") staff.push({ luce: "giallo", motivo: "medico-scade", chi, data: medico.data });

    const polizza = giudicaDocumenti(persona.polizza, oggi);
    if (polizza.stato === "assente") polizze.push({ luce: "giallo", motivo: "polizza-assente", chi, data: "" });
    if (polizza.stato === "scaduto") polizze.push({ luce: "rosso", motivo: "polizza-scaduta", chi, data: polizza.data });
    if (polizza.stato === "scade") polizze.push({ luce: "giallo", motivo: "polizza-scade", chi, data: polizza.data });
    const scheda = persona.scheda;
    if (scheda && !scheda.infortuniDelCentro) {
      const infortuni = scadenzaStato(giorno(scheda.infortuniScadenza), oggi);
      if (infortuni === "scaduta") polizze.push({ luce: "rosso", motivo: "infortuni-scaduta", chi, data: giorno(scheda.infortuniScadenza) });
      if (infortuni === "in-scadenza") polizze.push({ luce: "giallo", motivo: "infortuni-scade", chi, data: giorno(scheda.infortuniScadenza) });
    }

    if (!scheda) {
      soccorso.push({ luce: "giallo", motivo: "scheda-assente", chi, data: "" });
    } else {
      const fino = giorno(scheda.inviataIl) ? unAnnoDopo(giorno(scheda.inviataIl)) : "";
      const abilitazione = scadenzaStato(giorno(scheda.scadenzaSoccorso), oggi);
      if (abilitazione === "scaduta") soccorso.push({ luce: "rosso", motivo: "soccorso-scaduto", chi, data: giorno(scheda.scadenzaSoccorso) });
      else if (abilitazione === "in-scadenza") soccorso.push({ luce: "giallo", motivo: "soccorso-scade", chi, data: giorno(scheda.scadenzaSoccorso) });
      // la scheda vale un anno: dopo va rimandata, anche se l'abilitazione è ancora buona
      if (fino && fino < oggi) soccorso.push({ luce: "giallo", motivo: "scheda-vecchia", chi, data: fino });
    }
  }

  // 5) attrezzatura: come nel registro (scaduto, da revisionare, scade entro 30 giorni); i pezzi fuori servizio non contano
  const conStato = dati.attrezzi.map((pezzo) => ({ pezzo, stato: statoPezzo({ esito: pezzo.esito, tipo: pezzo.tipo, scadenza: giorno(pezzo.scadenza) }, oggi) }));
  const inServizio = conStato.filter((voce) => voce.stato !== "fuori");
  const attrezzi: RigaRegola[] = [];
  for (const { pezzo, stato } of inServizio) {
    if (stato === "scaduta") attrezzi.push({ luce: "rosso", motivo: "attrezzo-scaduto", chi: pezzo.nome, data: giorno(pezzo.scadenza) });
    else if (stato === "revisione") attrezzi.push({ luce: "giallo", motivo: "attrezzo-revisione", chi: pezzo.nome, data: giorno(pezzo.scadenza) });
    else if (stato === "in-scadenza") attrezzi.push({ luce: "giallo", motivo: "attrezzo-scade", chi: pezzo.nome, data: giorno(pezzo.scadenza) });
  }

  return {
    oggi,
    aree: [
      // i registri si guardano sempre: senza uscite in ritardo la luce è verde
      area("registri", registri, 1),
      area("staff", staff, dati.staff.length),
      area("polizze", polizze, dati.staff.length),
      area("soccorso", soccorso, dati.staff.length),
      area("attrezzatura", attrezzi, inServizio.length),
    ],
  };
}

/** La luce di tutta la pagina: la peggiore tra le aree. */
export function luceDiTutto(aree: AreaRegola[]): "rosso" | "giallo" | "verde" {
  if (aree.some((voce) => voce.luce === "rosso")) return "rosso";
  if (aree.some((voce) => voce.luce === "giallo")) return "giallo";
  return "verde";
}
