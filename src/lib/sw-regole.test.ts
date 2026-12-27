// Le regole di public/sw.js su cosa tenere in copia e cosa lasciare stare (27/12/2026).
// sw.js è un file semplice, non passa dalla costruzione dell'app: qui lo si carica com'è e si provano le sue funzioni.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { improntaDa } from "./versione-pagina.ts";

type Richiesta = { method: string; url: string; mode: string; range: boolean };
type Regole = {
  comeTrattare: (richiesta: Richiesta, origine: string) => "pagina" | "pezzo" | "fisso" | null;
  leggiImpronta: (html: string) => string;
  pezziDi: (html: string) => string[];
  caratteriDi: (css: string) => string[];
  paginaSenzaRete: () => Response;
  prendiPezzo: (richiesta: string | { url: string }) => Promise<Finta>;
};
/** Una risposta finta: quello che sw.js guarda di una risposta vera. */
type Finta = { status: number; type: string; headers: Headers; nome: string };

const SITO = "https://tritoneapp.it";

function carica(altro: Record<string, unknown> = {}): Regole {
  const ascolti: string[] = [];
  const contesto = vm.createContext({
    self: { addEventListener: (nome: string) => ascolti.push(nome), location: { origin: SITO } },
    URL,
    Response,
    Headers,
    setTimeout,
    clearTimeout,
    ...altro,
  });
  vm.runInContext(readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8"), contesto);
  assert.deepEqual(ascolti.sort(), ["activate", "fetch", "install", "message", "notificationclick", "push"]);
  return contesto as unknown as Regole;
}

const regole = carica();
const chiedi = (url: string, altro: Partial<Richiesta> = {}) =>
  regole.comeTrattare({ method: "GET", url: SITO + url, mode: "no-cors", range: false, ...altro }, SITO);
const apri = (url: string) => chiedi(url, { mode: "navigate" });

test("le pagine dell'app si tengono in copia", () => {
  for (const url of ["/", "/logbook", "/moduli", "/uscite", "/personale?voce=specie", "/nuova/scheda-socio", "/scheda/12", "/smile", "/login"]) {
    assert.equal(apri(url), "pagina", url);
  }
});

test("le chiamate al server non si toccano mai", () => {
  for (const url of ["/_serverFn/abc", "/api/versione", "/api/auth/callback/google?code=1", "/api/stripe-webhook"]) {
    assert.equal(chiedi(url, { mode: "cors" }), null, url);
    assert.equal(apri(url), null, url);
    assert.equal(chiedi(url, { method: "POST", mode: "cors" }), null, url);
  }
});

test("niente che non sia una lettura, niente pezzi a metà, niente altri siti", () => {
  assert.equal(chiedi("/logbook", { method: "POST", mode: "navigate" }), null);
  assert.equal(chiedi("/assets/index-abc.js", { method: "HEAD" }), null);
  assert.equal(chiedi("/assets/index-abc.js", { range: true }), null);
  assert.equal(regole.comeTrattare({ method: "GET", url: "https://grok.com/grok-app-builder/extensions.js", mode: "no-cors", range: false }, SITO), null);
  assert.equal(regole.comeTrattare({ method: "GET", url: "https://tiles.openfreemap.org/planet/1/2/3.pbf", mode: "cors", range: false }, SITO), null);
  assert.equal(regole.comeTrattare({ method: "GET", url: "non è un indirizzo", mode: "navigate", range: false }, SITO), null);
});

test("le cose di Grok, la pagina d'installazione e i file aperti come pagina restano al browser", () => {
  for (const url of ["/__grok/manifest.webmanifest", "/__grok/icon-180.png", "/?install=1", "/?install=1&platform=ios", "/legali/termini.pdf", "/manuale-istruzioni-tritone.pdf", "/.well-known/assetlinks.json", "/auth/popup?providerId=google"]) {
    assert.equal(apri(url), null, url);
  }
  assert.equal(chiedi("/__grok/icon-180.png"), null);
  assert.equal(chiedi("/sw.js?v=1", { mode: "same-origin" }), null);
  assert.equal(chiedi("/manifest.webmanifest", { mode: "cors" }), null);
});

test("i pezzi dell'app e i file fissi si tengono, video e PDF no", () => {
  assert.equal(chiedi("/assets/index-fXqWa5M0.js", { mode: "cors" }), "pezzo");
  assert.equal(chiedi("/assets/styles-CDLLedJO.css"), "pezzo");
  assert.equal(chiedi("/assets/outfit-latin-400-normal-x.woff2", { mode: "cors" }), "pezzo");
  assert.equal(chiedi("/brand/mark-384.webp"), "fisso");
  assert.equal(chiedi("/brand/icona-192.png?v=14"), "fisso");
  assert.equal(chiedi("/tutorial/copertina-uscita.jpg"), "fisso");
  assert.equal(chiedi("/tesseract/doc/ita.traineddata.gz", { mode: "cors" }), "fisso");
  assert.equal(chiedi("/tesseract/core/tesseract-core-simd-lstm.wasm.js", { mode: "cors" }), "fisso");
  assert.equal(chiedi("/tutorial/apri-uscita.mp4"), null);
  assert.equal(chiedi("/legali/termini.pdf", { mode: "cors" }), null);
  assert.equal(chiedi("/smile/foto.jpg"), null);
  assert.equal(chiedi("/og.jpg"), null);
});

test("la versione si legge dal file da cui parte la pagina, come fa la pagina stessa", () => {
  const html =
    '<html><head><script>try{}catch(e){}</script><script src="https://grok.com/grok-app-builder/extensions.js" defer></script>' +
    '<link rel="modulepreload" href="/assets/index-fXqWa5M0.js"/><link rel="modulepreload" href="/assets/index-D9zR23Rp.js"/>' +
    '<link rel="stylesheet" href="/assets/styles-CDLLedJO.css"/></head><body>' +
    '<script type="module" async="" src="/assets/index-fXqWa5M0.js"></script></body></html>';
  assert.equal(regole.leggiImpronta(html), "index-fXqWa5M0");
  assert.equal(improntaDa("/assets/index-fXqWa5M0.js"), "index-fXqWa5M0");
  // l'ordine degli attributi non conta
  assert.equal(regole.leggiImpronta('<script async src="/assets/entry_a-B.js" type="module"></script>'), "entry_a-B");
  // in prova sul computer i file hanno altri nomi: nessuna versione, nessuna copia
  assert.equal(regole.leggiImpronta('<script type="module" src="/@vite/client"></script><script type="module" src="/src/client.tsx"></script>'), "");
  assert.equal(regole.leggiImpronta('<script src="/assets/vecchio.js"></script>'), "");
  assert.equal(regole.leggiImpronta(""), "");
  assert.equal(improntaDa("/src/client.tsx"), "");
  assert.equal(improntaDa("https://altro.sito/assets/index-a.js"), "");
  assert.equal(improntaDa(null), "");
});

test("i pezzi da tenere sono quelli scritti nella pagina, una volta sola", () => {
  const html =
    '<link rel="stylesheet" href="/assets/styles-CDLLedJO.css"/><link rel="modulepreload" href="/assets/index-fXqWa5M0.js"/>' +
    '<link rel="modulepreload" href="/assets/react-DiVRNtpo.js"/><script type="module" src="/assets/index-fXqWa5M0.js"></script>' +
    '<img src="/brand/mark-384.webp"/><a href="https://altro.sito/assets/no.js">x</a>';
  assert.deepEqual([...regole.pezziDi(html)].sort(), ["/assets/index-fXqWa5M0.js", "/assets/react-DiVRNtpo.js", "/assets/styles-CDLLedJO.css"]);
  // anche quelli scritti nei dati della pagina, tra virgolette
  assert.deepEqual([...regole.pezziDi('{"preloads":["/assets/logbook-DkyYZPQk.js","/assets/app-frame-CkHcXEyX.js"]}')], ["/assets/logbook-DkyYZPQk.js", "/assets/app-frame-CkHcXEyX.js"]);
  assert.deepEqual([...regole.pezziDi("niente")], []);
});

test("i caratteri si leggono dal foglio di stile, solo nel formato che i telefoni usano", () => {
  const css =
    '@font-face{font-family:Outfit;src:url(/assets/outfit-latin-400-normal-BGsTXAXT.woff2)format("woff2"),url(/assets/outfit-latin-400-normal-DMwTpYkH.woff)format("woff")}' +
    "@font-face{font-family:Fraunces;src:url('/assets/fraunces-latin-500-normal-DnGCNyPD.woff2')format('woff2')}" +
    '.a{background:url(/brand/mark-384.webp)}.b{src:url(/assets/outfit-latin-400-normal-BGsTXAXT.woff2)}.c{src:url(https://altro.sito/assets/x.woff2)}';
  assert.deepEqual([...regole.caratteriDi(css)], ["/assets/outfit-latin-400-normal-BGsTXAXT.woff2", "/assets/fraunces-latin-500-normal-DnGCNyPD.woff2"]);
  assert.deepEqual([...regole.caratteriDi("")], []);
});

test("la pagina di riserva non è un errore e non resta in memoria", async () => {
  const pagina = regole.paginaSenzaRete();
  assert.equal(pagina.status, 200);
  assert.equal(pagina.headers.get("cache-control"), "no-store");
  const testo = await pagina.text();
  assert.match(testo, /Sei senza rete/);
  assert.match(testo, /Riprova/);
  assert.match(testo, /addEventListener\("online"/);
});

// 27/12/2026: un pezzo rimasto «non c'è» nella memoria del telefono (vedi ripara-pezzi.ts)
function conServer(rispondi: (cache: string, giro: number) => Finta | "caduta") {
  const chieste: string[] = [];
  const regoleConServer = carica({
    fetch: async (_richiesta: unknown, opzioni: { cache?: string } = {}) => {
      const cache = opzioni.cache ?? "default";
      chieste.push(cache);
      const esito = rispondi(cache, chieste.length);
      if (esito === "caduta") throw new TypeError("Failed to fetch");
      return esito;
    },
  });
  return { chieste, prendiPezzo: regoleConServer.prendiPezzo };
}
const finta = (nome: string, status: number, tipo = "application/javascript; charset=utf-8"): Finta => ({ nome, status, type: "basic", headers: new Headers({ "content-type": tipo }) });
const PEZZO = SITO + "/assets/logbook-AbC.js";

test("un pezzo che arriva bene si chiede una volta sola", async () => {
  const server = conServer(() => finta("buono", 200));
  assert.equal((await server.prendiPezzo({ url: PEZZO })).nome, "buono");
  assert.deepEqual(server.chieste, ["default"]);
});

test("un pezzo che arriva «non c'è» si richiede saltando la memoria del telefono", async () => {
  const server = conServer((cache) => (cache === "reload" ? finta("dal server", 200) : finta("dalla memoria", 404, "text/html; charset=utf-8")));
  assert.equal((await server.prendiPezzo({ url: PEZZO })).nome, "dal server");
  assert.deepEqual(server.chieste, ["default", "reload"]);
  // anche quando lo chiede sw.js per tenerlo in copia (con l'indirizzo e basta)
  const altro = conServer((cache) => (cache === "reload" ? finta("dal server", 200) : finta("dalla memoria", 404)));
  assert.equal((await altro.prendiPezzo(PEZZO)).nome, "dal server");
});

test("una pagina al posto del pezzo non vale: si richiede", async () => {
  const server = conServer((cache) => (cache === "reload" ? finta("pezzo", 200) : finta("pagina", 200, "text/html; charset=utf-8")));
  assert.equal((await server.prendiPezzo({ url: PEZZO })).nome, "pezzo");
});

test("un pezzo che manca davvero resta «non c'è», senza insistere oltre", async () => {
  const server = conServer((cache) => finta(cache === "reload" ? "seconda" : "prima", 404, "text/html; charset=utf-8"));
  const risposta = await server.prendiPezzo({ url: PEZZO });
  assert.equal(risposta.nome, "prima");
  assert.equal(risposta.status, 404);
  assert.deepEqual(server.chieste, ["default", "reload"]);
});

test("se la rete cade mentre si richiede, vale la prima risposta; se cade subito, è un errore di rete come sempre", async () => {
  const server = conServer((cache) => (cache === "reload" ? "caduta" : finta("prima", 404)));
  assert.equal((await server.prendiPezzo({ url: PEZZO })).nome, "prima");
  const spenta = conServer(() => "caduta");
  await assert.rejects(() => spenta.prendiPezzo({ url: PEZZO }), /Failed to fetch/);
});
