import { createServerFn } from "@tanstack/react-start";
import { aGruppi } from "@/lib/a-gruppi";
import { authMiddleware } from "@/lib/auth/middleware";

/**
 * Più domande al server in una richiesta sola (27/12/2026). Si possono chiedere insieme solo queste:
 * letture leggere di chi chiama, più il segno di presenza e il conteggio della pagina.
 * Ogni domanda passa dalla sua funzione di sempre, con i suoi controlli: qui non si salta niente.
 * Fuori restano apposta le chiavi (statoChiavi), i dati cifrati (getAnagrafica) e le risposte pesanti
 * (foto del profilo, logo, logbook): la risposta arriva tutta insieme, e una foto farebbe aspettare i numeri.
 */
export const NOMI_INSIEME = [
  "segnaPresenza",
  "segnaleNovita",
  "listScadenze",
  "contaPagina",
  "mieRichiesteStaff",
  "listSubmissions",
  "riepilogoLogbook",
  "mieiDiving",
  "convalideInAttesa",
  "listBrevetti",
  "listDocumenti",
  "listKit",
  "viaggiDaCompilare",
  "contaModuliDaLeggere",
  "scadenzeDelDiving",
  "listUscite",
  "listaViaggi",
  "listaSoci",
  "moduliDiOggi",
  "preparaDiving",
] as const;
export type NomeInsieme = (typeof NOMI_INSIEME)[number];
/** Quello che torna da una funzione: dati semplici, come li manda ogni funzione del server. */
export type ValoreInsieme = string | number | boolean | null | ValoreInsieme[] | { [chiave: string]: ValoreInsieme };
export type RispostaInsieme = { ok: true; valore: ValoreInsieme } | { ok: false; errore?: string };
export const MASSIMO_INSIEME = 16;

export const chiamateInsieme = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as { domande?: unknown }) : {};
    const lista = Array.isArray(raw.domande) ? raw.domande.slice(0, MASSIMO_INSIEME) : [];
    return {
      domande: lista.map((voce) => {
        const una = voce && typeof voce === "object" ? (voce as { nome?: unknown; dati?: unknown }) : {};
        return { nome: typeof una.nome === "string" ? una.nome : "", dati: una.dati };
      }),
    };
  })
  .handler(async ({ data }): Promise<RispostaInsieme[]> => {
    const [fondale, viaggi, soci, logbook, uscite] = await Promise.all([
      import("@/lib/fondale.functions"),
      import("@/lib/viaggi.functions"),
      import("@/lib/soci.functions"),
      import("@/lib/logbook.functions"),
      import("@/lib/uscite.functions"),
    ]);
    const chiedi = (nome: string, dati: unknown): Promise<unknown> | null => {
      const con = { data: dati } as never;
      switch (nome as NomeInsieme) {
        case "segnaPresenza":
          return fondale.segnaPresenza();
        case "segnaleNovita":
          return fondale.segnaleNovita();
        case "listScadenze":
          return fondale.listScadenze();
        case "contaPagina":
          return fondale.contaPagina(con);
        case "mieRichiesteStaff":
          return fondale.mieRichiesteStaff();
        case "listSubmissions":
          return fondale.listSubmissions(con);
        case "riepilogoLogbook":
          return logbook.riepilogoLogbook(con);
        case "mieiDiving":
          return soci.mieiDiving();
        case "convalideInAttesa":
          return logbook.convalideInAttesa();
        case "listBrevetti":
          return fondale.listBrevetti();
        case "listDocumenti":
          return fondale.listDocumenti();
        case "listKit":
          return fondale.listKit();
        case "viaggiDaCompilare":
          return viaggi.viaggiDaCompilare();
        case "contaModuliDaLeggere":
          return fondale.contaModuliDaLeggere();
        case "scadenzeDelDiving":
          return fondale.scadenzeDelDiving();
        case "listUscite":
          return uscite.listUscite(con);
        case "listaViaggi":
          return viaggi.listaViaggi();
        case "listaSoci":
          return soci.listaSoci();
        case "moduliDiOggi":
          return uscite.moduliDiOggi();
        case "preparaDiving":
          return uscite.preparaDiving();
        default:
          return null;
      }
    };
    // Insieme, al massimo 8 per volta. Una che non va non ferma le altre: a chi l'ha chiesta torna il suo errore,
    // con lo stesso messaggio che avrebbe ricevuto chiedendola da sola.
    return aGruppi(
      data.domande.map(({ nome, dati }) => async (): Promise<RispostaInsieme> => {
        try {
          const attesa = chiedi(nome, dati);
          if (!attesa) return { ok: false };
          return { ok: true, valore: ((await attesa) ?? null) as ValoreInsieme };
        } catch (motivo) {
          return motivo instanceof Error && motivo.message ? { ok: false, errore: motivo.message } : { ok: false };
        }
      }),
      8,
    );
  });
