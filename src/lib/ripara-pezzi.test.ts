// Il rimedio per un pezzo dell'app rimasto «non c'è» nella memoria del telefono (27/12/2026, ripara-pezzi.ts).
// Le righe scritte nella pagina si provano qui com'è scritto il loro testo, con un telefono finto.
import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { SCRITTO_RIPARA, pezziDellaPagina, pezzoNellErrore, pezzoNonArrivato } from "./ripara-pezzi.ts";

const SITO = "https://tritoneapp.it";
const PARTENZA = "/assets/index-NUOVA123.js";
const pagina = (partenza: string) =>
  `<!doctype html><html><head><script>var a=1</script><link rel="modulepreload" href="/assets/logbook-AbC.js"><link rel="stylesheet" href="/assets/styles-Q1.css"></head>` +
  `<body><script type="module" async src="${partenza}"></script></body></html>`;

type Chiesta = { url: string; cache: string };
type Risposta = { ok: boolean; tipo?: string; testo?: string } | "caduta";
type Telefono = {
  /** Cosa risponde il server (o la memoria del telefono) a ogni richiesta. */
  rispondi: (chiesta: Chiesta) => Risposta;
  /** Le richieste dei pezzi andate male in questa pagina, come le ricorda il browser. */
  andateMale?: string[];
  /** Le richieste dei pezzi andate bene in questa pagina. */
  arrivate?: string[];
  /** Safari: il browser ricorda le richieste ma non dice com'è andata ognuna. */
  senzaEsiti?: boolean;
  /** Ricariche da sole già fatte, in millisecondi fa. */
  ricaricheFa?: number[];
  rete?: boolean;
  viva?: boolean;
};

function telefono(dati: Telefono) {
  const chieste: Chiesta[] = [];
  const lette: string[] = [];
  const attese: number[] = [];
  const voce = (nome: string, esito: number) => (dati.senzaEsiti ? { name: SITO + nome } : { name: SITO + nome, responseStatus: esito });
  let ricariche = 0;
  const memoria = new Map<string, string>();
  if (dati.ricaricheFa) memoria.set("tritone-ripara", JSON.stringify(dati.ricaricheFa.map((fa) => Date.now() - fa)));
  const ascolti = new Map<string, (evento: unknown) => void>();
  const etichetta = { textContent: "Apro Tritone…" };
  const finestra: Record<string, unknown> = { __tritoneViva: dati.viva === true };
  const contesto = vm.createContext({
    window: finestra,
    location: { origin: SITO, pathname: "/", search: "", reload: () => (ricariche += 1) },
    sessionStorage: { getItem: (chiave: string) => memoria.get(chiave) ?? null, setItem: (chiave: string, valore: string) => memoria.set(chiave, valore) },
    navigator: { onLine: dati.rete !== false },
    performance: {
      getEntriesByType: () => [...(dati.andateMale ?? []).map((nome) => voce(nome, 404)), ...(dati.arrivate ?? []).map((nome) => voce(nome, 200))],
    },
    document: {
      querySelector: (cosa: string) => (cosa.startsWith(".apertura") ? etichetta : { getAttribute: () => PARTENZA }),
      querySelectorAll: () => [{ src: SITO + PARTENZA }, { href: SITO + "/assets/styles-Q1.css" }, { href: SITO + "/manifest.webmanifest" }],
    },
    fetch: async (url: string, opzioni: { cache?: string } = {}) => {
      const chiesta = { url: url.startsWith("/") ? SITO + url : url, cache: opzioni.cache ?? "default" };
      chieste.push(chiesta);
      const esito = dati.rispondi(chiesta);
      if (esito === "caduta") throw new TypeError("Failed to fetch");
      return {
        ok: esito.ok,
        headers: { get: () => esito.tipo ?? "application/javascript" },
        text: async () => esito.testo ?? "",
        arrayBuffer: async () => {
          lette.push(chiesta.url.replace(SITO, ""));
          return new ArrayBuffer(0);
        },
      };
    },
    addEventListener: (nome: string, ascolto: (evento: unknown) => void) => ascolti.set(nome, ascolto),
    // le attese si segnano e passano subito; quella di un minuto (troppe ricariche) resta ferma
    setTimeout: (lavoro: () => void, ms: number) => {
      attese.push(ms);
      if (ms < 60000) setImmediate(lavoro);
      return attese.length;
    },
    Promise,
    JSON,
    Date,
    Object,
    String,
    Boolean,
  });
  vm.runInContext(SCRITTO_RIPARA, contesto);
  const funzioni = finestra.__tritone as { ripara: (u?: string) => Promise<boolean>; riparti: (u?: string) => Promise<boolean> };
  const fermo = () => new Promise((ok) => setTimeout(ok, 40));
  return { ...funzioni, chieste, lette, attese, ascolti, fermo, etichetta, ricariche: () => ricariche, dei: (cache: string) => chieste.filter((c) => c.cache === cache).map((c) => c.url.replace(SITO, "")) };
}

const laPagina = (partenza = PARTENZA): Risposta => ({ ok: true, tipo: "text/html; charset=utf-8", testo: pagina(partenza) });

test("la pagina è rimasta indietro: si ricarica e basta, senza richiedere pezzi", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina("/assets/index-PIUNUOVA.js") : { ok: false }), andateMale: ["/assets/moduli-Vecchio.js"] });
  assert.equal(await t.riparti(SITO + "/assets/moduli-Vecchio.js"), true);
  assert.equal(t.ricariche(), 1);
  assert.deepEqual(t.dei("reload"), []);
});

test("un pezzo rimasto «non c'è» in memoria: si richiede al server saltando la memoria, poi si ricarica", async () => {
  const t = telefono({
    // dalla memoria del telefono arriva ancora «non c'è»; dal server, saltando la memoria, arriva il pezzo
    rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: c.cache === "reload" }),
    andateMale: ["/assets/logbook-AbC.js", "/assets/insieme-Zz9.js"],
  });
  assert.equal(await t.riparti(""), true);
  assert.equal(t.ricariche(), 1);
  assert.deepEqual(t.dei("reload").sort(), ["/assets/insieme-Zz9.js", "/assets/logbook-AbC.js"]);
  assert.deepEqual(t.lette.sort(), ["/assets/insieme-Zz9.js", "/assets/logbook-AbC.js"], "ogni pezzo si legge fino in fondo, così resta in memoria quello buono");
  // la pagina si legge senza passare dalla memoria e senza lasciarne
  assert.deepEqual(t.dei("no-store"), ["/"]);
});

test("il pezzo scritto nell'errore si richiede anche se tra le richieste andate male non c'è", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }), arrivate: [PARTENZA, "/assets/styles-Q1.css"] });
  assert.equal(await t.riparti(SITO + "/assets/uscite-K7.js"), true);
  assert.deepEqual(t.dei("reload"), ["/assets/uscite-K7.js"]);
});

test("se non si sa quale pezzo è, si richiedono quelli scritti nella pagina (solo i pezzi dell'app)", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }) });
  assert.equal(await t.ripara(""), true);
  assert.deepEqual(t.dei("reload").sort(), ["/assets/index-NUOVA123.js", "/assets/styles-Q1.css"]);
  assert.equal(t.ricariche(), 0, "ripara non ricarica");
});

test("Safari non dice com'è andata ogni richiesta: lì si richiedono tutti i pezzi chiesti dalla pagina", async () => {
  const t = telefono({
    rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }),
    andateMale: ["/assets/insieme-Zz9.js"],
    arrivate: [PARTENZA, "/assets/logbook-AbC.js"],
    senzaEsiti: true,
  });
  assert.equal(await t.riparti(""), true);
  assert.deepEqual(t.dei("reload").sort(), ["/assets/index-NUOVA123.js", "/assets/insieme-Zz9.js", "/assets/logbook-AbC.js", "/assets/styles-Q1.css"]);
  assert.equal(t.ricariche(), 1);
});

test("più pezzi che non arrivano uno dopo l'altro: si richiedono tutti, con una ricarica sola", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }), arrivate: [PARTENZA] });
  const errore = t.ascolti.get("error");
  errore?.({ target: { tagName: "LINK", href: SITO + "/assets/uno-A1.js" } });
  errore?.({ target: { tagName: "LINK", href: SITO + "/assets/due-B2.js" } });
  errore?.({ target: { tagName: "SCRIPT", src: SITO + PARTENZA } });
  await t.fermo();
  assert.deepEqual(t.dei("reload").sort(), ["/assets/due-B2.js", "/assets/index-NUOVA123.js", "/assets/uno-A1.js"]);
  assert.equal(t.ricariche(), 1);
});

test("i server non hanno ancora il pezzo: si riprova con attese più lunghe, e appena arriva si ricarica", async () => {
  let giri = 0;
  const t = telefono({
    rispondi: (c) => {
      if (c.url === SITO + "/") return laPagina();
      giri += 1;
      return { ok: giri >= 3 };
    },
    andateMale: ["/assets/logbook-AbC.js"],
  });
  assert.equal(await t.riparti(""), true);
  assert.deepEqual(t.attese, [400, 2000, 4000]);
  assert.equal(t.ricariche(), 1);
});

test("un pezzo che manca davvero: dopo dieci prove in due minuti ci si ferma, senza ricaricare", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: false }), andateMale: ["/assets/logbook-AbC.js"] });
  assert.equal(await t.riparti(""), false);
  assert.deepEqual(t.attese, [400, 2000, 4000, 6000, 8000, 10000, 15000, 20000, 30000, 30000]);
  assert.equal(t.dei("reload").length, 10);
  assert.equal(t.ricariche(), 0);
});

test("una pagina al posto del pezzo non vale come pezzo arrivato", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true, tipo: "text/html; charset=utf-8" }), andateMale: ["/assets/logbook-AbC.js"] });
  assert.equal(await t.riparti(""), false);
  assert.equal(t.ricariche(), 0);
});

test("senza rete non si ricarica: la copia sul telefono è l'unico modo di aprire l'app", async () => {
  const caduta = telefono({ rispondi: () => "caduta", andateMale: ["/assets/logbook-AbC.js"] });
  assert.equal(await caduta.riparti(""), false);
  assert.equal(caduta.ricariche(), 0);
  const spenta = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }), andateMale: ["/assets/logbook-AbC.js"], rete: false });
  assert.equal(await spenta.ripara(""), false);
  assert.deepEqual(spenta.dei("reload"), []);
});

test("le ricariche da sole sono al massimo tre in cinque minuti", async () => {
  const buono = (c: Chiesta): Risposta => (c.url === SITO + "/" ? laPagina() : { ok: true });
  const troppe = telefono({ rispondi: buono, andateMale: ["/assets/logbook-AbC.js"], ricaricheFa: [10_000, 60_000, 200_000] });
  assert.equal(await troppe.riparti(""), false);
  assert.equal(await troppe.riparti(""), false);
  assert.equal(troppe.ricariche(), 0);
  assert.deepEqual(troppe.chieste, [], "non si chiede nemmeno niente");
  assert.deepEqual(troppe.attese, [60000], "si riprova fra un minuto, una volta sola");
  // quelle più vecchie di cinque minuti non contano più
  const passate = telefono({ rispondi: buono, andateMale: ["/assets/logbook-AbC.js"], ricaricheFa: [10_000, 60_000, 400_000] });
  assert.equal(await passate.riparti(""), true);
  assert.equal(passate.ricariche(), 1);
});

test("due richieste insieme fanno una ricarica sola", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }), andateMale: ["/assets/logbook-AbC.js"] });
  const [prima, seconda] = await Promise.all([t.riparti(""), t.riparti(SITO + "/assets/logbook-AbC.js")]);
  assert.equal(prima && seconda, true);
  assert.equal(t.ricariche(), 1);
  assert.equal(t.dei("reload").length, 1);
});

test("un pezzo che non arriva prima che l'app parta: le righe nella pagina rimediano da sole", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }), arrivate: ["/assets/styles-Q1.css"] });
  t.ascolti.get("error")?.({ target: { tagName: "SCRIPT", src: SITO + PARTENZA } });
  await t.fermo();
  assert.equal(t.ricariche(), 1);
  assert.deepEqual(t.dei("reload"), [PARTENZA]);
  assert.equal(t.etichetta.textContent, "Aggiorno Tritone…", "sulla schermata d'apertura si dice cosa sta succedendo");
});

test("un'immagine rotta, un file di un altro sito o un errore dell'app non fanno ricaricare", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }) });
  const errore = t.ascolti.get("error");
  errore?.({ target: { tagName: "IMG", src: SITO + "/assets/foto-1.js" } });
  errore?.({ target: { tagName: "SCRIPT", src: "https://grok.com/grok-app-builder/extensions.js" } });
  errore?.({ target: { tagName: "LINK", href: SITO + "/manifest.webmanifest" } });
  errore?.({ target: t });
  errore?.({ target: null });
  await t.fermo();
  assert.equal(t.ricariche(), 0);
  assert.deepEqual(t.chieste, []);
});

test("con l'app partita le righe nella pagina non ricaricano da sole: decide l'app", async () => {
  const t = telefono({ rispondi: (c) => (c.url === SITO + "/" ? laPagina() : { ok: true }), viva: true });
  t.ascolti.get("error")?.({ target: { tagName: "LINK", href: SITO + "/assets/styles-Q1.css" } });
  t.ascolti.get("vite:preloadError")?.({});
  await t.fermo();
  assert.equal(t.ricariche(), 0);
  assert.deepEqual(t.chieste, []);
  assert.equal(t.etichetta.textContent, "Apro Tritone…");
});

test("l'errore di un pezzo non arrivato si riconosce in Chrome, Firefox e Safari", () => {
  assert.equal(pezzoNonArrivato(new TypeError("Failed to fetch dynamically imported module: https://tritoneapp.it/assets/moduli-AbC.js")), true);
  assert.equal(pezzoNonArrivato(new TypeError("error loading dynamically imported module: https://tritoneapp.it/assets/moduli-AbC.js")), true);
  assert.equal(pezzoNonArrivato(new TypeError("Importing a module script failed.")), true);
  assert.equal(pezzoNonArrivato("Importing a module script failed."), true);
  assert.equal(pezzoNonArrivato(new Error("Cannot read properties of undefined (reading 'default')")), false);
  assert.equal(pezzoNonArrivato(null), false);
});

test("dal messaggio d'errore si legge quale pezzo è, se il browser lo dice", () => {
  assert.equal(pezzoNellErrore(new TypeError("Failed to fetch dynamically imported module: https://tritoneapp.it/assets/moduli-AbC_9.js")), "https://tritoneapp.it/assets/moduli-AbC_9.js");
  assert.equal(pezzoNellErrore(new TypeError("Importing a module script failed.")), "");
  assert.equal(pezzoNellErrore(new Error("Unable to preload CSS for /assets/styles-Q1.css")), "");
  assert.equal(pezzoNellErrore(undefined), "");
});

test("i pezzi di una pagina si leggono una volta sola e come indirizzi interi", () => {
  assert.deepEqual(pezziDellaPagina(pagina(PARTENZA) + pagina(PARTENZA), SITO), [
    "https://tritoneapp.it/assets/logbook-AbC.js",
    "https://tritoneapp.it/assets/styles-Q1.css",
    "https://tritoneapp.it/assets/index-NUOVA123.js",
  ]);
  assert.deepEqual(pezziDellaPagina("<html></html>", SITO), []);
});
