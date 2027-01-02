import {
  contaModuliDaLeggere,
  contaPagina,
  listBrevetti,
  listDocumenti,
  listKit,
  listScadenze,
  listSubmissions,
  mieRichiesteStaff,
  scadenzeDelDiving,
  segnaPresenza,
  segnaleNovita,
} from "@/lib/fondale.functions";
import {
  listUscite,
  moduliDiOggi,
  preparaDiving,
} from "@/lib/uscite.functions";
import {
  convalideInAttesa,
  riepilogoLogbook,
} from "@/lib/logbook.functions";
import {
  listaSoci,
  mieiDiving,
} from "@/lib/soci.functions";
import { creaCoda } from "@/lib/insieme-coda";
import { chiamateInsieme, MASSIMO_INSIEME, type NomeInsieme, type RispostaInsieme } from "@/lib/insieme.functions";
import { listaViaggi, viaggiDaCompilare } from "@/lib/viaggi.functions";

/**
 * Le domande leggere al server che partono nello stesso momento (all'apertura della home sono una dozzina)
 * viaggiano in una richiesta sola. Ogni funzione qui sotto si usa come quella di sempre e dà la stessa
 * risposta: se è sola, o se la richiesta insieme non va, parte da sola come prima.
 */
const chiedi = creaCoda({
  attesa: 12,
  massimo: MASSIMO_INSIEME,
  manda: (domande) => chiamateInsieme({ data: { domande } }) as Promise<RispostaInsieme[]>,
  // Con l'app in secondo piano il telefono rallenta i timer anche di un minuto: lì si parte subito, senza aspettare.
  programma: (fai, ms) => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") queueMicrotask(fai);
    else setTimeout(fai, ms);
  },
});

function senza<T>(nome: NomeInsieme, sola: () => Promise<T>): () => Promise<T> {
  return () => chiedi(nome, undefined, sola);
}

function con<D, T>(nome: NomeInsieme, sola: (opzioni: { data: D }) => Promise<T>): (opzioni: { data: D }) => Promise<T> {
  return (opzioni) => chiedi(nome, opzioni.data, () => sola(opzioni));
}

export const insieme = {
  segnaPresenza: senza("segnaPresenza", () => segnaPresenza()),
  segnaleNovita: senza("segnaleNovita", () => segnaleNovita()),
  listScadenze: senza("listScadenze", () => listScadenze()),
  contaPagina: con("contaPagina", (opzioni: Parameters<typeof contaPagina>[0]) => contaPagina(opzioni)),
  mieRichiesteStaff: senza("mieRichiesteStaff", () => mieRichiesteStaff()),
  listSubmissions: con("listSubmissions", (opzioni: Parameters<typeof listSubmissions>[0]) => listSubmissions(opzioni)),
  riepilogoLogbook: con("riepilogoLogbook", (opzioni: Parameters<typeof riepilogoLogbook>[0]) => riepilogoLogbook(opzioni)),
  mieiDiving: senza("mieiDiving", () => mieiDiving()),
  convalideInAttesa: senza("convalideInAttesa", () => convalideInAttesa()),
  listBrevetti: senza("listBrevetti", () => listBrevetti()),
  listDocumenti: senza("listDocumenti", () => listDocumenti()),
  listKit: senza("listKit", () => listKit()),
  viaggiDaCompilare: senza("viaggiDaCompilare", () => viaggiDaCompilare()),
  // la home del diving
  contaModuliDaLeggere: senza("contaModuliDaLeggere", () => contaModuliDaLeggere()),
  scadenzeDelDiving: senza("scadenzeDelDiving", () => scadenzeDelDiving()),
  /** Senza periodo: le uscite che servono alla home. */
  listUscite: senza("listUscite", () => listUscite()),
  listaViaggi: senza("listaViaggi", () => listaViaggi()),
  listaSoci: senza("listaSoci", () => listaSoci()),
  moduliDiOggi: senza("moduliDiOggi", () => moduliDiOggi()),
  preparaDiving: senza("preparaDiving", () => preparaDiving()),
};
