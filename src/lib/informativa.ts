export const INFORMATIVA_VERSION = "2026-12-16";

export type TitolareTesto = { nome: string; sede: string; email: string };

export function paragrafiInformativa(titolare: TitolareTesto): string[] {
  const nome = titolare.nome.trim();
  const chi = nome
    ? `${nome}${titolare.sede.trim() ? `, ${titolare.sede.trim()}` : ""}${titolare.email.trim() ? `, ${titolare.email.trim()}` : ""}`
    : "il gestore di Tritone. Nome e sede si inseriscono dalla Gestione, e da quel momento compaiono qui";
  return [
    `Titolare del trattamento dell'account, del logbook e dei Tools è ${chi}.`,
    "Quei dati servono a farti entrare, a tenere il diario e i documenti personali. Senza, l'app non funziona: è il contratto con te.",
    "La scheda che invii a una scuola è di quella scuola. Tritone la custodisce e non la passa ad altre scuole.",
    "Codice fiscale, numero del documento e contatto di emergenza sono chiusi con la chiave della scuola. Lo staff vede il nome e che il documento c'è. Il numero lo apre il titolare sul suo telefono.",
    "Le risposte sanitarie sono chiuse allo stesso modo. Lo staff vede solo se c'è una risposta positiva, non le singole domande.",
    "Certificato medico, assicurazione e foto del brevetto sono chiusi sul tuo telefono. Sul server resta la scadenza, che serve al registro.",
    "Il registro dell'uscita si conserva almeno sei mesi. Account, logbook e Tools restano finché non chiudi l'account. Le bozze le cancelli quando vuoi. Quello che elimini resta 30 giorni nel cestino, da cui lo puoi rimettere, poi si cancella per sempre.",
    "Dal Profilo puoi scaricare una copia dei tuoi dati o eliminare l'account. Puoi anche chiedere di correggerli. Le schede già inviate restano alla scuola: le serve per il registro.",
    "Non c'è pubblicità e i dati non si vendono.",
    // 26/12/2026: i cookie di accesso sono più d'uno e sul telefono resta la memoria tecnica dell'app. Verificato nel codice
    // (cookie di better-auth, localStorage di tema, lingua, bozze, logbook-offline, cifrario, anagrafica, sessione nota; script Google dell'accesso).
    "Cookie e memoria del telefono. L'app non usa cookie di tracciamento né di pubblicità. Usa solo cookie tecnici, che servono a tenerti dentro l'account. Sul telefono restano salvati il tema, la lingua, le bozze dei moduli, il logbook in attesa di invio e le chiavi che proteggono i dati sanitari. Resta anche una copia dei tuoi dati, per aprire l'app e precompilare i moduli con poca rete. Se entri con Google, Google può usare i suoi cookie.",
    "Per capire quali funzioni si usano di più, l'app conta in forma anonima le pagine aperte: si registrano solo il giorno, la pagina e se chi la apre usa l'app come subacqueo o come diving. Non si salvano nome, account, indirizzo IP o orario, e non è possibile risalire a chi ha aperto cosa.",
    "Nella scheda di un punto d'immersione, «Visti qui» mostra quante immersioni hanno segnalato ogni specie, mese per mese. Sono numeri di tutti insieme degli ultimi tre anni, senza nomi, e una specie compare solo se l'hanno segnata almeno tre sub diversi in quel punto.",
    "Se candidi una foto per il catalogo delle specie, Tritone ne tiene una copia. Se viene scelta, gli altri la vedono con il tuo nome e l'iniziale del cognome. La ritiri quando vuoi dallo Scubadex e la copia si cancella.",
    "Se attivi le notifiche sul telefono, Tritone tiene l'indirizzo tecnico che il browser dà per consegnarle. Gli avvisi passano dal servizio di notifica del telefono (Google, Apple, Microsoft o Mozilla, secondo il browser) già chiusi: li legge solo il tuo telefono. Scegli tu quali ricevere e le ore di silenzio.",
    "Giornata perfetta (Pro): una volta a settimana Tritone guarda le previsioni del mare nei tuoi punti preferiti e, se il weekend arriva al voto che hai scelto, ti avvisa. Usa solo i preferiti, non la posizione del telefono.",
    "«Ritocca una foto» lavora solo sul telefono: la foto non viene mandata da nessuna parte.",
    "Se una guida firma un'immersione nel tuo logbook, Tritone tiene con la firma il giorno e l'ora, l'account della guida se firma dal suo, il tipo di browser e di telefono (senza indirizzo IP) e un'impronta dei dati firmati. Serve a provare chi ha firmato, quando e che cosa. Se correggi un'immersione firmata, la firma vecchia resta segnata come superata. Tutto si cancella con l'immersione (dopo i 30 giorni del cestino) o con l'account.",
    "Questa informativa è il testo dell'app, versione del 25 dicembre 2026. Non sostituisce il parere di chi segue la privacy, né il contratto con il diving.",
  ];
}
