// 27/12/2026 — Un pezzo dell'app rimasto «non c'è» nella memoria del telefono.
//
// Cos'è successo: nei secondi in cui una versione nuova va online, una parte delle richieste finisce ancora ai
// server con la versione di prima, che i pezzi nuovi (/assets/…) non li ha e risponde «non c'è». Quella risposta
// partiva con «ricordala per un anno»: il telefono non richiedeva più il pezzo e l'app restava bloccata, anche
// chiudendola e riaprendola. Da questa versione la risposta non si ricorda più (vite.config.ts), ma un telefono
// può averne una in memoria da prima, o prenderla dalla versione di prima mentre questa va online.
//
// Il rimedio sta in due posti:
// - SCRITTO_RIPARA: poche righe scritte dentro la pagina (__root.tsx), che partono prima dell'app. Se un pezzo non
//   arriva, guardano se la pagina è rimasta indietro (allora basta ricaricare) oppure se il pezzo è rimasto
//   «non c'è» in memoria: in quel caso lo richiedono al server saltando la memoria, e poi ricaricano.
//   Intanto, sulla schermata d'apertura, «Apro Tritone…» diventa «Aggiorno Tritone…».
// - public/sw.js (prendiPezzo): fa la stessa cosa per i pezzi chiesti dopo, senza nemmeno ricaricare.
// Se i server non hanno ancora il pezzo si riprova per due minuti, a intervalli che si allungano.
// Le ricariche da sole sono al massimo tre in cinque minuti.

/**
 * Le righe scritte nella pagina. Sono testo semplice, senza costruzione: girano anche quando il file da cui
 * l'app parte non è arrivato. Lasciano in window.__tritone due funzioni, usate anche dall'app.
 */
export const SCRITTO_RIPARA = `(function () {
  var CHIAVE = "tritone-ripara";
  var ATTESE = [0, 2000, 4000, 6000, 8000, 10000, 15000, 20000, 30000, 30000];
  var base = location.origin + "/assets/";
  var riparando = null;
  var partendo = null;
  var piuTardi = 0;
  var colpevoli = {};
  function nostro(u) {
    return typeof u === "string" && u.indexOf(base) === 0;
  }
  function recenti() {
    try {
      var lista = JSON.parse(sessionStorage.getItem(CHIAVE) || "[]");
      var ora = Date.now();
      return lista.filter(function (t) {
        return typeof t === "number" && ora - t < 300000;
      });
    } catch (e) {
      return null;
    }
  }
  function partenzaDi(testo) {
    var da = 0;
    for (;;) {
      var a = testo.indexOf("<script", da);
      if (a < 0) return "";
      var z = testo.indexOf(">", a);
      if (z < 0) return "";
      var tag = testo.slice(a, z);
      var s = tag.indexOf('src="/assets/');
      if (s >= 0 && tag.indexOf('type="module"') >= 0) return tag.slice(s + 5, tag.indexOf('"', s + 5));
      da = z;
    }
  }
  function miaPartenza() {
    var nodo = document.querySelector('script[type="module"][src^="/assets/"]');
    return nodo ? nodo.getAttribute("src") : "";
  }
  function paginaIndietro() {
    return fetch(location.pathname + location.search, { cache: "no-store", credentials: "same-origin", headers: { accept: "text/html" } })
      .then(function (r) {
        return r.ok ? r.text() : "";
      })
      .then(
        function (testo) {
          var nuova = partenzaDi(testo);
          var mia = miaPartenza();
          return Boolean(nuova && mia && nuova !== mia);
        },
        function () {
          return null;
        }
      );
  }
  function segna(colpevole) {
    if (nostro(colpevole)) colpevoli[colpevole] = 1;
  }
  function daRileggere() {
    var visti = {};
    var chiesti = [];
    var saGliEsiti = false;
    Object.keys(colpevoli).forEach(function (u) {
      visti[u] = 1;
    });
    try {
      performance.getEntriesByType("resource").forEach(function (voce) {
        if (!nostro(voce.name)) return;
        chiesti.push(voce.name);
        if (!(voce.responseStatus > 0)) return;
        saGliEsiti = true;
        if (voce.responseStatus >= 400) visti[voce.name] = 1;
      });
    } catch (e) {}
    // Chrome dice com'è andata ogni richiesta: bastano i pezzi andati male. Safari non lo dice: lì si richiedono
    // tutti i pezzi che la pagina ha chiesto o che ha scritti dentro (succede solo quando un pezzo non arriva).
    if (saGliEsiti && Object.keys(visti).length) return Object.keys(visti);
    chiesti.forEach(function (u) {
      visti[u] = 1;
    });
    [].forEach.call(document.querySelectorAll("script[src],link[href]"), function (nodo) {
      var u = nodo.src || nodo.href;
      if (nostro(u)) visti[u] = 1;
    });
    return Object.keys(visti).slice(0, 200);
  }
  function rileggi(u) {
    return fetch(u, { cache: "reload", credentials: "same-origin" })
      .then(function (r) {
        if (!r.ok || String(r.headers.get("content-type") || "").indexOf("text/html") >= 0) return false;
        // si legge fino in fondo: solo così la risposta buona prende il posto di quella rimasta in memoria
        return r.arrayBuffer().then(function () {
          return true;
        });
      })
      .then(null, function () {
        return false;
      });
  }
  function ripara(colpevole) {
    segna(colpevole);
    if (riparando) return riparando;
    var arrivati = {};
    var giro = 0;
    riparando = new Promise(function (fine) {
      function prova() {
        if (navigator.onLine === false) {
          fine(false);
          return;
        }
        var lista = daRileggere().filter(function (u) {
          return !arrivati[u];
        });
        Promise.all(lista.map(rileggi)).then(function (esiti) {
          var mancano = 0;
          lista.forEach(function (u, i) {
            if (esiti[i]) arrivati[u] = 1;
            else mancano += 1;
          });
          if (!mancano) {
            fine(true);
            return;
          }
          giro += 1;
          if (giro >= ATTESE.length) {
            fine(false);
            return;
          }
          setTimeout(prova, ATTESE[giro]);
        });
      }
      setTimeout(prova, 400);
    });
    riparando.then(function () {
      riparando = null;
    });
    return riparando;
  }
  function riparti(colpevole) {
    segna(colpevole);
    if (partendo) return partendo;
    var prima = recenti();
    if (!prima) return Promise.resolve(false);
    if (prima.length >= 3) {
      if (!piuTardi) {
        piuTardi = setTimeout(function () {
          piuTardi = 0;
          if (!window.__tritoneViva) riparti(colpevole);
        }, 60000);
      }
      return Promise.resolve(false);
    }
    partendo = paginaIndietro()
      .then(function (indietro) {
        if (indietro === null) return false;
        return indietro ? true : ripara(colpevole);
      })
      .then(function (via) {
        if (!via) {
          partendo = null;
          return false;
        }
        try {
          sessionStorage.setItem(CHIAVE, JSON.stringify(prima.concat(Date.now())));
        } catch (e) {
          partendo = null;
          return false;
        }
        location.reload();
        return true;
      });
    return partendo;
  }
  function avvisa() {
    try {
      var riga = document.querySelector(".apertura .etichetta p");
      if (!riga) return;
      if (riga.textContent === "Apro Tritone…") riga.textContent = "Aggiorno Tritone…";
      else if (riga.textContent === "Opening Tritone…") riga.textContent = "Updating Tritone…";
    } catch (e) {}
  }
  function daSola(colpevole) {
    if (window.__tritoneViva) return;
    riparti(colpevole);
    avvisa();
    setTimeout(avvisa, 1500);
    setTimeout(avvisa, 4000);
  }
  addEventListener(
    "error",
    function (evento) {
      var nodo = evento.target;
      if (!nodo || nodo === window || !nodo.tagName) return;
      var u = nodo.src || nodo.href;
      if ((nodo.tagName === "SCRIPT" || nodo.tagName === "LINK") && nostro(u)) daSola(u);
    },
    true
  );
  addEventListener("vite:preloadError", function () {
    daSola("");
  });
  window.__tritone = { ripara: ripara, riparti: riparti };
})();`;

type Riparatore = {
  /** Richiede al server, saltando la memoria del telefono, i pezzi che non sono arrivati. True se ora ci sono tutti. */
  ripara: (colpevole?: string) => Promise<boolean>;
  /** Come ripara, poi ricarica la pagina (subito, se è la pagina a essere rimasta indietro). False se non ha ricaricato. */
  riparti: (colpevole?: string) => Promise<boolean>;
};

type Finestra = Window & { __tritone?: Riparatore; __tritoneViva?: boolean };

function riparatore(): Riparatore | null {
  if (typeof window === "undefined") return null;
  return (window as Finestra).__tritone ?? null;
}

/** L'errore del browser quando un pezzo dell'app non arriva (Chrome, Firefox e Safari lo dicono in modi diversi). */
export function pezzoNonArrivato(error: unknown): boolean {
  const testo = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return /dynamically imported module|module script failed|Importing a module script failed/i.test(testo);
}

/** L'indirizzo del pezzo scritto nel messaggio d'errore, se il browser lo dice ("" se non c'è). */
export function pezzoNellErrore(error: unknown): string {
  const testo = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return /https?:\/\/[^\s"'()<>]+\/assets\/[^\s"'()<>]+/.exec(testo)?.[0] ?? "";
}

/** Rimette a posto i pezzi non arrivati, senza ricaricare. */
export function riparaPezzi(error?: unknown): Promise<boolean> {
  return riparatore()?.ripara(pezzoNellErrore(error)) ?? Promise.resolve(false);
}

/** Rimette a posto e ricarica. Torna false se non ha ricaricato: senza rete, pezzo che manca davvero, o troppi tentativi. */
export function ripartiConPezziBuoni(error?: unknown): Promise<boolean> {
  return riparatore()?.riparti(pezzoNellErrore(error)) ?? Promise.resolve(false);
}

/** L'app è partita: da qui decide lei quando ricaricare (pwa.tsx), le righe nella pagina non lo fanno più da sole. */
export function segnaAppViva(viva: boolean) {
  if (typeof window !== "undefined") (window as Finestra).__tritoneViva = viva;
}

/** I pezzi che una pagina chiede per partire, come indirizzi interi. */
export function pezziDellaPagina(html: string, origine: string): string[] {
  const trovati = html.match(/["']\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)(?=["'])/g) ?? [];
  return [...new Set(trovati.map((voce) => origine + voce.slice(1)))].slice(0, 150);
}

/**
 * La versione che il server ha adesso è raggiungibile per intero? Si legge la home e si chiede al server ogni
 * pezzo che cita, senza scaricarlo e senza passare dalla memoria del telefono. Serve prima di ricaricare per un
 * aggiornamento: nei primi secondi dopo una pubblicazione non tutti i server hanno già i pezzi nuovi.
 */
export async function versioneRaggiungibile(): Promise<boolean> {
  try {
    const risposta = await fetch("/", { cache: "no-store", credentials: "same-origin", headers: { accept: "text/html" } });
    if (!risposta.ok) return false;
    const pezzi = pezziDellaPagina(await risposta.text(), window.location.origin);
    if (!pezzi.length) return false;
    const esiti = await Promise.all(
      pezzi.map((pezzo) =>
        fetch(pezzo, { method: "HEAD", cache: "no-store" }).then(
          (esito) => esito.ok,
          () => false,
        ),
      ),
    );
    return esiti.every(Boolean);
  } catch {
    return false;
  }
}
