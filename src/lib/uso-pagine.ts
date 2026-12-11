import { contaPagina } from "@/lib/fondale.functions";

/** Statistiche d'uso anonime: si manda solo il nome della pagina e se chi la apre è un subacqueo o un diving. */
type TipoUso = "subacqueo" | "diving";
let tipoAttuale: TipoUso | null = null;
let ultimo = { chiave: "", quando: 0 };

export function impostaTipoUso(tipo: TipoUso | null) {
  tipoAttuale = tipo;
}

export function contaUso(pagina: string) {
  if (!tipoAttuale) return;
  // la stessa pagina montata due volte di fila (cambio di cornice, profilo che si ricarica) vale una volta sola
  const adesso = Date.now();
  const chiave = `${tipoAttuale}|${pagina}`;
  if (ultimo.chiave === chiave && adesso - ultimo.quando < 1500) return;
  ultimo = { chiave, quando: adesso };
  void contaPagina({ data: { pagina, tipo: tipoAttuale } }).catch(() => undefined);
}

const NON_CONTARE = new Set(["login", "auth", "api", "accettazioni", "inizia", "condizioni", "tessera"]);

/** Dal percorso al nome da contare: «/scheda/123» → «scheda», «/personale?voce=mod» → «personale:mod». */
export function nomePagina(path: string, voce?: string): string | null {
  const primo = path.split("/").filter(Boolean)[0] ?? "home";
  if (NON_CONTARE.has(primo)) return null;
  const nome = voce && /^[a-z]+$/.test(voce) ? `${primo}:${voce}` : primo;
  return /^[a-z0-9:/_.-]{1,60}$/.test(nome) ? nome : null;
}

export const NOMI_USO: Record<string, string> = {
  home: "Home",
  logbook: "Logbook",
  moduli: "Moduli",
  nuova: "Compila un modulo",
  scheda: "Apri una scheda",
  archivio: "Archivio moduli",
  personale: "Documenti personali",
  "personale:brevetti": "Brevetti",
  "personale:assicurazione": "Assicurazione",
  "personale:medico": "Certificato medico",
  "personale:attrezzatura": "Attrezzatura personale",
  "personale:specie": "Specie (ScubaDex)",
  "personale:tools": "Tools",
  "personale:mod": "MOD & CNS",
  "personale:checklist": "Checklist",
  "personale:pianifica": "Pianifica",
  "personale:emergenze": "Emergenze",
  "cerca-diving": "Cerca diving",
  notifiche: "Notifiche",
  profilo: "Profilo",
  "profilo:dati": "Profilo · I tuoi dati",
  "profilo:staff": "Profilo · Diving e staff",
  "profilo:diving": "Profilo · Dati del diving",
  "profilo:notifiche": "Profilo · Notifiche e aspetto",
  "profilo:aiuto": "Profilo · Aiuto",
  "profilo:privacy": "Profilo · Sicurezza e privacy",
  "profilo:invita": "Profilo · Invita un amico",
  piano: "Piano Pro",
  uscite: "Uscite",
  attrezzatura: "Manutenzione attrezzatura",
  soci: "Soci",
  "attivita-soci": "Attività dei soci",
  "comunicazioni-soci": "Comunicazioni ai soci",
  grafici: "Grafici",
  smile: "Smile",
  manuale: "Manuale scaricato",
};

export function nomeUso(chiave: string): string {
  if (NOMI_USO[chiave]) return NOMI_USO[chiave];
  if (chiave.startsWith("video:")) return `Video · ${chiave.slice(6).replace(/^\d+-/, "").replace(/-/g, " ")}`;
  return chiave;
}
