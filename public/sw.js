self.smileVersion = "20261227c";

// ───── Avvio senza rete (27/12/2026) ─────
// Il telefono tiene una copia delle pagine aperte e dei pezzi dell'app (/assets/), divisa per versione:
// restano la versione in uso e quella di prima, le più vecchie si cancellano da sole.
// Con la rete la pagina arriva dal server, come sempre; senza rete, o se il server non risponde in tempo, si apre la copia.
// Non si toccano mai: le chiamate al server (/_serverFn/, /api/), tutto ciò che non è una lettura (GET),
// gli altri siti, /__grok/ e la pagina d'installazione (?install=1).
const PREFISSO = "tritone-";
const CACHE_FISSI = PREFISSO + "fissi";
const CACHE_META = PREFISSO + "meta";
const CHIAVE_VERSIONI = "/__tritone/versioni";
/** Quanto si aspetta il server prima di aprire la copia (se c'è). */
const ATTESA_PAGINA = 4000;
/** Pagine tenute per versione: le più vecchie escono, la home mai. */
const MASSIMO_PAGINE = 30;
const UN_GIORNO = 86_400_000;

/**
 * Cosa fare di una richiesta: "pagina" (una pagina dell'app), "pezzo" (un file di /assets/, col nome che cambia
 * a ogni versione), "fisso" (logo, icone, copertine dei tutorial, lettore dei documenti) oppure null: non si tocca.
 */
function comeTrattare(richiesta, origine) {
  if (!richiesta || richiesta.method !== "GET" || richiesta.range) return null;
  let url;
  try {
    url = new URL(richiesta.url);
  } catch {
    return null;
  }
  if (url.origin !== origine) return null;
  const percorso = url.pathname;
  if (richiesta.mode === "navigate") {
    if (/^\/(api|_serverFn|__grok|__tritone|auth|\.well-known)(\/|$)/.test(percorso)) return null;
    // un file (PDF, immagine, pagina .html): lo apre il browser da solo
    if (/\.[A-Za-z0-9]{2,5}$/.test(percorso)) return null;
    if (url.searchParams.has("install")) return null;
    return "pagina";
  }
  if (percorso.startsWith("/assets/")) return "pezzo";
  if (/^\/(brand|tutorial)\/.+\.(png|jpe?g|webp|svg)$/i.test(percorso)) return "fisso";
  if (percorso.startsWith("/tesseract/")) return "fisso";
  return null;
}

/** La versione dell'app scritta nella pagina: il nome del file da cui parte (es. "index-fXqWa5M0"). */
function leggiImpronta(html) {
  for (const tag of String(html).match(/<script\b[^>]*>/g) ?? []) {
    if (!/\btype="module"/.test(tag)) continue;
    const trovato = /\bsrc="\/assets\/([A-Za-z0-9_-]{1,80})\.js"/.exec(tag);
    if (trovato) return trovato[1];
  }
  return "";
}

/** I pezzi che la pagina chiede per partire. */
function pezziDi(html) {
  const trovati = String(html).match(/["']\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2?)(?=["'])/g) ?? [];
  return [...new Set(trovati.map((voce) => voce.slice(1)))].slice(0, 150);
}

/** I caratteri (solo woff2, quelli che i telefoni usano) scritti dentro un foglio di stile. */
function caratteriDi(css) {
  const trovati = String(css).match(/url\(["']?\/assets\/[A-Za-z0-9_.-]+\.woff2(?=["']?\))/g) ?? [];
  return [...new Set(trovati.map((voce) => voce.slice(voce.indexOf("/assets/"))))].slice(0, 20);
}

const nomeCache = (versione) => PREFISSO + "v-" + versione;

/** La pagina di riserva, quando manca la rete e sul telefono non c'è ancora nessuna copia. */
function paginaSenzaRete() {
  const html =
    '<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<meta name="theme-color" content="#050d12"><title>Tritone</title><style>' +
    "html,body{height:100%;margin:0}body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;box-sizing:border-box;" +
    "background:#050d12;color:#eef6f4;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center}" +
    "h1{font-size:22px;font-weight:600;margin:0}p{margin:0;max-width:22rem;font-size:15px;line-height:1.5;color:#9fb4b8}" +
    "button{margin-top:10px;min-height:48px;padding:0 28px;border:0;border-radius:999px;background:#5eead4;color:#04141a;font-size:16px;font-weight:600}" +
    "</style></head><body><h1>Sei senza rete</h1><p>Tritone si apre appena torna il segnale.</p>" +
    '<p lang="en">No connection. Tritone opens as soon as the signal is back.</p>' +
    '<button type="button" onclick="location.reload()">Riprova</button>' +
    '<script>addEventListener("online",function(){location.reload()})</' + "script></body></html>";
  // 200 e non un errore: dentro l'app Android una pagina in errore fa uscire dalla schermata intera
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

let statoVersioni = null;
/** Le versioni di cui il telefono ha la copia: l'ultima è quella in uso, prima c'è quella precedente. */
function versioni() {
  if (!statoVersioni) {
    statoVersioni = caches
      .open(CACHE_META)
      .then((cache) => cache.match(CHIAVE_VERSIONI))
      .then((risposta) => (risposta ? risposta.json() : []))
      .then((lista) => (Array.isArray(lista) ? lista.filter((voce) => typeof voce === "string" && voce) : []))
      .catch(() => []);
  }
  return statoVersioni;
}

async function pulisci(tenute) {
  const buone = new Set([CACHE_FISSI, CACHE_META, ...tenute.map(nomeCache)]);
  for (const nome of await caches.keys()) {
    if (nome.startsWith(PREFISSO) && !buone.has(nome)) await caches.delete(nome);
  }
}

async function usaVersione(impronta) {
  const note = await versioni();
  if (note[note.length - 1] === impronta) return;
  const nuove = [...note.filter((voce) => voce !== impronta), impronta].slice(-2);
  const meta = await caches.open(CACHE_META);
  await meta.put(CHIAVE_VERSIONI, new Response(JSON.stringify(nuove), { headers: { "content-type": "application/json" } }));
  statoVersioni = Promise.resolve(nuove);
  await pulisci(nuove);
}

// Le scritture vanno una dopo l'altra: così un pezzo finisce sempre nella versione della pagina che l'ha chiesto.
let coda = Promise.resolve();
function inCoda(lavoro) {
  const fatto = coda.then(lavoro);
  coda = fatto.catch(() => undefined);
  return fatto;
}

const buona = (risposta) => Boolean(risposta) && risposta.status === 200 && risposta.type === "basic";
/** Un pezzo dell'app arrivato davvero: non un «non c'è», e nemmeno una pagina al posto del pezzo. */
const pezzoBuono = (risposta) => buona(risposta) && !String(risposta.headers.get("content-type") ?? "").includes("text/html");

/**
 * Chiede un pezzo al server. Se arriva «non c'è» può essere una risposta rimasta nella memoria del telefono dai
 * secondi in cui una versione nuova andava online (27/12/2026): allora lo si richiede saltando quella memoria,
 * e la risposta buona ne prende il posto. Se manca davvero, torna la prima risposta.
 */
async function prendiPezzo(richiesta) {
  const prima = await (typeof richiesta === "string" ? fetch(richiesta, { credentials: "same-origin" }) : fetch(richiesta));
  if (pezzoBuono(prima)) return prima;
  try {
    const indirizzo = typeof richiesta === "string" ? richiesta : richiesta.url;
    const seconda = await fetch(indirizzo, { credentials: "same-origin", cache: "reload" });
    if (pezzoBuono(seconda)) return seconda;
  } catch {
    // rete caduta nel frattempo: vale la prima risposta
  }
  return prima;
}
const paginaBuona = (risposta) => buona(risposta) && String(risposta.headers.get("content-type") ?? "").includes("text/html");

/** Tiene la copia di una pagina arrivata dal server. Torna versione e testo, o null se non è una pagina dell'app. */
async function tieniPagina(indirizzo, risposta) {
  const html = await risposta.text();
  const impronta = leggiImpronta(html);
  if (!impronta) return null;
  await usaVersione(impronta);
  const cache = await caches.open(nomeCache(impronta));
  await cache.put(indirizzo, new Response(html, { status: 200, headers: { "content-type": risposta.headers.get("content-type") || "text/html; charset=utf-8" } }));
  const pagine = (await cache.keys()).filter((voce) => {
    const url = new URL(voce.url);
    return !url.pathname.startsWith("/assets/") && !(url.pathname === "/" && !url.search);
  });
  for (const vecchia of pagine.slice(0, Math.max(0, pagine.length - MASSIMO_PAGINE))) await cache.delete(vecchia);
  return { impronta, html };
}

/** Legge una pagina dal server e ne tiene la copia (la home quando serve, senza che nessuno l'abbia aperta). */
async function rinfresca(indirizzo) {
  const risposta = await fetch(indirizzo, { credentials: "same-origin", cache: "no-store", headers: { accept: "text/html" } });
  if (!paginaBuona(risposta) || risposta.redirected) return null;
  return inCoda(() => tieniPagina(indirizzo, risposta));
}

/** Fa in modo che un pezzo sia nella copia di questa versione. Torna false solo se la rete è caduta. */
async function assicura(cache, url) {
  if (await cache.match(url, { ignoreVary: true })) return true;
  // c'è già nella versione di prima (un pezzo rimasto uguale): si copia, senza riscaricarlo
  const altrove = await caches.match(url, { ignoreVary: true });
  if (altrove) {
    await cache.put(url, altrove);
    return true;
  }
  try {
    const risposta = await prendiPezzo(url);
    if (pezzoBuono(risposta)) await cache.put(url, risposta);
    return true;
  } catch {
    return false;
  }
}

/** I pezzi che la pagina ha caricato prima che questo file la seguisse (alla prima apertura): si tengono anche quelli. */
async function tieniPezzi(versione, lista) {
  const cache = await caches.open(nomeCache(versione));
  for (const voce of lista.slice(0, 250)) {
    if (typeof voce !== "string") continue;
    if (comeTrattare({ method: "GET", url: voce, mode: "cors", range: false }, self.location.origin) !== "pezzo") continue;
    if (!(await assicura(cache, voce))) return;
  }
}

/** Dopo una pagina nuova: i suoi pezzi devono esserci tutti, e la home della stessa versione pure. */
async function completa(indirizzo, tenuta, attesa) {
  if (!tenuta) return;
  // la pagina sta caricando gli stessi pezzi: si aspetta, poi si prende solo quello che manca
  if (attesa) await new Promise((ok) => setTimeout(ok, attesa));
  const cache = await caches.open(nomeCache(tenuta.impronta));
  const elenco = pezziDi(tenuta.html);
  for (let indice = 0; indice < elenco.length; indice += 1) {
    const pezzo = elenco[indice];
    const url = new URL(pezzo, self.location.origin).href;
    if (!(await assicura(cache, url))) return; // rete caduta: ci si riprova alla prossima pagina
    // i caratteri non sono scritti nella pagina ma nel foglio di stile: si prendono da lì
    if (pezzo.endsWith(".css")) {
      const foglio = await cache.match(url, { ignoreVary: true });
      for (const carattere of foglio ? caratteriDi(await foglio.text()) : []) {
        if (!elenco.includes(carattere)) elenco.push(carattere);
      }
    }
  }
  const home = new URL("/", self.location.origin).href;
  if (indirizzo !== home && !(await cache.match(home, { ignoreVary: true }))) {
    const altra = await rinfresca(home).catch(() => null);
    if (altra) await completa(home, altra, 0);
  }
}

/**
 * La copia da aprire quando la rete manca: la stessa pagina, poi la stessa senza parametri, poi la home.
 * Alla home si arriva con «#senza-rete=<pagina chiesta>»: l'app porta lì se quella pagina è già sul telefono,
 * altrimenti dice che si apre quando torna il segnale (pwa.tsx).
 */
async function copiaPagina(url, soloEsatta) {
  const ordine = [...(await versioni())].reverse();
  const cerca = async (indirizzo) => {
    for (const versione of ordine) {
      const trovata = await (await caches.open(nomeCache(versione))).match(indirizzo, { ignoreVary: true });
      if (trovata) return trovata;
    }
    return null;
  };
  const esatta = await cerca(url.href);
  if (esatta || soloEsatta) return esatta;
  const senzaParametri = url.origin + url.pathname;
  if (url.search && (await cerca(senzaParametri))) return Response.redirect(senzaParametri, 302);
  const home = url.origin + "/";
  if (url.pathname !== "/" && (await cerca(home))) {
    return Response.redirect(home + "#senza-rete=" + encodeURIComponent(url.pathname + url.search), 302);
  }
  return null;
}

/**
 * Finisce quando l'ultima pagina chiesta al server è arrivata ed è stata letta (o non è arrivata affatto):
 * da lì la versione in uso è quella giusta. Serve quando il server tarda e intanto si è aperta la copia.
 */
let ultimaLettura = Promise.resolve();

async function rispondiPagina(event) {
  const url = new URL(event.request.url);
  let finita;
  ultimaLettura = new Promise((ok) => {
    finita = ok;
  });
  const rete = fetch(event.request).then(
    (risposta) => {
      if (paginaBuona(risposta)) {
        const copia = risposta.clone();
        const lettura = inCoda(() => tieniPagina(url.href, copia));
        lettura.then(finita, finita);
        event.waitUntil(lettura.then((tenuta) => completa(url.href, tenuta, 5000)).catch(() => undefined));
      } else finita();
      return risposta;
    },
    (errore) => {
      finita();
      throw errore;
    },
  );
  let orologio;
  const scaduta = new Promise((ok) => {
    orologio = setTimeout(() => ok(null), ATTESA_PAGINA);
  });
  try {
    const prima = await Promise.race([rete, scaduta]);
    if (prima) {
      // server in errore: meglio la copia, se c'è, che una pagina d'errore
      if (prima.status >= 500) return (await copiaPagina(url, true).catch(() => null)) || prima;
      return prima;
    }
    // il server tarda: si apre la copia di questa pagina, e intanto quella nuova si finisce di scaricare
    const copia = await copiaPagina(url, true).catch(() => null);
    if (copia) {
      event.waitUntil(rete.catch(() => undefined));
      return copia;
    }
    return await rete;
  } catch {
    const copia = await copiaPagina(url, false).catch(() => null);
    return copia || paginaSenzaRete();
  } finally {
    clearTimeout(orologio);
  }
}

async function rispondiPezzo(event) {
  const indirizzo = event.request.url;
  const note = await versioni().catch(() => []);
  const inUso = note[note.length - 1];
  for (const versione of [...note].reverse()) {
    const cache = await caches.open(nomeCache(versione));
    const tenuto = await cache.match(indirizzo, { ignoreVary: true });
    if (!tenuto) continue;
    // un pezzo rimasto uguale dalla versione di prima: passa anche in quella in uso, così non si perde
    if (versione !== inUso) {
      const copia = tenuto.clone();
      event.waitUntil(caches.open(nomeCache(inUso)).then((nuova) => nuova.put(indirizzo, copia)).catch(() => undefined));
    }
    return tenuto;
  }
  const risposta = await prendiPezzo(event.request);
  if (pezzoBuono(risposta)) {
    const copia = risposta.clone();
    event.waitUntil(
      inCoda(async () => {
        const ora = await versioni();
        const versione = ora[ora.length - 1];
        if (versione) await (await caches.open(nomeCache(versione))).put(indirizzo, copia);
      }).catch(() => undefined),
    );
  }
  return risposta;
}

async function rispondiFisso(event) {
  const indirizzo = event.request.url;
  const cache = await caches.open(CACHE_FISSI);
  const rinnova = async () => {
    const risposta = await fetch(event.request);
    if (buona(risposta)) {
      const copia = risposta.clone();
      event.waitUntil(
        copia
          .blob()
          .then((corpo) => {
            const intestazioni = new Headers(copia.headers);
            intestazioni.set("x-tritone-messa", String(Date.now()));
            return cache.put(indirizzo, new Response(corpo, { status: 200, headers: intestazioni }));
          })
          .catch(() => undefined),
      );
    }
    return risposta;
  };
  const tenuto = await cache.match(indirizzo, { ignoreVary: true });
  if (!tenuto) return rinnova();
  // i nomi di questi file non cambiano: una volta al giorno, in sottofondo, si guarda se ce n'è uno nuovo
  if (Date.now() - Number(tenuto.headers.get("x-tritone-messa") || 0) > UN_GIORNO) event.waitUntil(rinnova().catch(() => undefined));
  return tenuto;
}

/**
 * La pagina dice con che versione sta girando: se il telefono ne conosce una più nuova, la pagina si aggiorna.
 * Se chi la usa è dentro l'app (dentro), si fa anche in modo che la home e i pezzi già caricati siano in copia.
 */
async function confronta(cliente, dati) {
  await ultimaLettura;
  const home = new URL("/", self.location.origin).href;
  const ultima = (lista) => lista[lista.length - 1];
  const dentro = dati.dentro === true;
  let inUso = ultima(await versioni());
  // Si legge la home dal server solo se serve: la pagina è partita senza rete (chiedi), oppure sul telefono
  // la home di questa versione non c'è ancora (prima volta, o app sempre aperta da un avviso).
  const manca = !inUso || !(await (await caches.open(nomeCache(inUso))).match(home, { ignoreVary: true }));
  if (dentro && (dati.chiedi || manca)) {
    const tenuta = await rinfresca(home).catch(() => null);
    inUso = ultima(await versioni());
    if (tenuta) await completa(home, tenuta, 0);
  }
  const sua = typeof dati.impronta === "string" ? dati.impronta : "";
  if (inUso && sua && inUso !== sua) cliente.postMessage({ tipo: "tritone-versione-nuova" });
  else if (dentro && inUso && Array.isArray(dati.pezzi)) await tieniPezzi(inUso, dati.pezzi);
}

self.addEventListener("message", (event) => {
  const dati = event.data;
  if (!dati || dati.tipo !== "tritone-sono" || !event.source) return;
  event.waitUntil(confronta(event.source, dati).catch(() => undefined));
});

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  // Qui solo cose brevi: finché l'attivazione non finisce, le richieste delle pagine aspettano.
  event.waitUntil(
    self.clients
      .claim()
      .then(() => versioni())
      .then((note) => pulisci(note))
      .catch(() => undefined),
  );
});

self.addEventListener("push", (event) => {
  let payload = { title: "Tritone", body: "Nuovo avviso nel quaderno.", url: "/notifiche" };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    // Il testo di riserva basta.
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      // L'app aperta viene avvisata: guarda subito le novità, senza aspettare il suo controllo periodico.
      for (const client of list) {
        try {
          client.postMessage({ tipo: "tritone-avviso" });
        } catch {
          // una finestra che non risponde non ferma la notifica
        }
      }
      const visibile = list.some((client) => client.visibilityState === "visible");
      if (visibile && !payload.foreground) return;
      return self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/brand/icona-192.png",
        badge: "/brand/mark-192.png",
        data: { url: payload.url || "/notifiche" },
      });
    }),
  );
});

self.addEventListener("fetch", (event) => {
  // Tutto quello che non è in elenco lo fa il browser da solo, come prima.
  let tipo = null;
  try {
    const richiesta = event.request;
    tipo = comeTrattare({ method: richiesta.method, url: richiesta.url, mode: richiesta.mode, range: richiesta.headers.has("range") }, self.location.origin);
  } catch {
    return;
  }
  if (!tipo) return;
  const rispondi = tipo === "pagina" ? rispondiPagina : tipo === "pezzo" ? rispondiPezzo : rispondiFisso;
  // qualunque intoppo della copia: si va in rete come se questo file non ci fosse
  event.respondWith(rispondi(event).catch(() => fetch(event.request)));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/notifiche", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (list) => {
      for (const client of list) {
        if ("navigate" in client && typeof client.navigate === "function") {
          try {
            await client.navigate(target);
            return client.focus();
          } catch {
            /* apre una finestra nuova */
          }
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
