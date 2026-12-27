import type { Map as MappaLibre } from "maplibre-gl";

/**
 * Le mappe di Tritone: MapLibre + OpenFreeMap (gratis, senza chiave, fatte apposta per le app).
 * Prima le mappe prendevano le immagini da tile.openstreetmap.org, che non è pensato per un'app con tanti utenti.
 * Nomi in italiano; col tema scuro la mappa prende i colori dell'app, col tema chiaro resta chiara.
 */
export const STILE_MAPPA = "https://tiles.openfreemap.org/styles/positron";

/**
 * Crediti della mappa (OpenFreeMap, OpenMapTiles, OpenStreetMap) sempre scritti per intero, anche sulle mappe piccole.
 * Con `compact: false` MapLibre non li chiude mai nella «i». Si passa a `new libre.Map({ attributionControl: CREDITI_MAPPA })`.
 */
export const CREDITI_MAPPA = { compact: false } as const;

export type Libre = typeof import("maplibre-gl");

let caricata: Promise<Libre> | null = null;

/**
 * Il foglio di stile della mappa, se una prima volta non è arrivato (niente rete), resta rotto nella pagina e nessuno
 * lo richiede più: senza, la mappa si vede ma tasti e segnaposto finiscono fuori posto. Dopo una prova andata male
 * lo si richiede di nuovo (il browser non dice in modo sicuro se un foglio è arrivato: si rifà e basta).
 */
let stileDaRifare = false;
function rifaiStileMappa(): Promise<unknown> {
  if (!stileDaRifare || typeof document === "undefined") return Promise.resolve();
  const fogli = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="maplibre-gl"]')];
  return Promise.all(
    fogli.map(
      (rotto) =>
        new Promise<void>((ok, ko) => {
          const nuovo = document.createElement("link");
          nuovo.rel = "stylesheet";
          if (rotto.crossOrigin) nuovo.crossOrigin = rotto.crossOrigin;
          nuovo.href = rotto.href;
          nuovo.addEventListener("load", () => ok());
          // resta nella pagina anche se non arriva: alla prossima prova lo si ritrova e lo si richiede
          nuovo.addEventListener("error", () => ko(new Error("Stile della mappa non arrivato")));
          rotto.replaceWith(nuovo);
        }),
    ),
  ).then(() => {
    stileDaRifare = false;
  });
}

/** Carica MapLibre solo quando serve una mappa (pesa: non va nel primo caricamento dell'app). */
export function caricaMappa(): Promise<Libre> {
  if (!caricata) {
    const prova = Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")])
      .then(([mod]) => rifaiStileMappa().then(() => mod))
      .then((mod) => {
        const libre = mod as Libre & { default?: Libre };
        return typeof libre.Map === "function" ? libre : (libre.default ?? libre);
      });
    caricata = prova;
    // senza rete il codice della mappa non arriva: alla prossima richiesta si riprova, invece di restare fermi sull'errore
    prova.catch(() => {
      stileDaRifare = true;
      if (caricata === prova) caricata = null;
    });
  }
  return caricata;
}

export function temaScuro(): boolean {
  return typeof document !== "undefined" && !document.documentElement.classList.contains("chiara");
}

/** Da chiamare all'evento «load»: nomi in italiano e, col tema scuro, i colori dell'app. */
export function coloraMappa(map: MappaLibre, scuro = temaScuro()) {
  // Con CREDITI_MAPPA i crediti restano aperti e questa riga non fa niente.
  // Vale solo per una mappa nata con i crediti «compatti» (la mappa dei Punti, che in quell'angolo ha i suoi tasti
  // e i crediti scritti sotto): lì restano nella «i» e si aprono al tocco.
  map.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
  for (const strato of map.getStyle().layers ?? []) {
    try {
      if (strato.type === "symbol") {
        const testo = map.getLayoutProperty(strato.id, "text-field");
        if (testo && JSON.stringify(testo).includes("name")) {
          map.setLayoutProperty(strato.id, "text-field", ["coalesce", ["get", "name:it"], ["get", "name"]]);
        }
      }
      if (!scuro) continue;
      const acqua = /water|ocean|sea|lake|river|marine/.test(strato.id);
      if (strato.type === "background") map.setPaintProperty(strato.id, "background-color", "#16242b");
      else if (strato.type === "fill") map.setPaintProperty(strato.id, "fill-color", acqua ? "#0b3d4c" : "#141f24");
      else if (strato.type === "line") map.setPaintProperty(strato.id, "line-color", acqua ? "#0f4a5b" : "#2a3d44");
      else if (strato.type === "symbol") {
        map.setPaintProperty(strato.id, "text-color", acqua ? "#6fb7c4" : "#9fb3bb");
        map.setPaintProperty(strato.id, "text-halo-color", "#0c1a22");
      }
    } catch {
      /* uno strato senza quella proprietà: si lascia com'è */
    }
  }
}
