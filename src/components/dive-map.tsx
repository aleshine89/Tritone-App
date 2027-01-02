import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as MappaLibre, Marker } from "maplibre-gl";
import { raggruppaVicini } from "@/lib/citta-posizione";
import { CREDITI_MAPPA, STILE_MAPPA, caricaMappa, coloraMappa } from "@/lib/mappa-base";
import { useT } from "@/lib/i18n";

const CONERO: [number, number] = [13.622, 43.5506];

function pallino(colore: string, misura: number): HTMLElement {
  const el = document.createElement("span");
  el.style.cssText = `display:block;width:${misura}px;height:${misura}px;border-radius:999px;background:${colore};border:2px solid #071316;cursor:pointer`;
  return el;
}

/** Senza rete il codice della mappa non arriva: lo si dice nel riquadro, e si riprova da soli quando torna il segnale. */
function useMappaMancante() {
  const [manca, setManca] = useState(false);
  const [giro, setGiro] = useState(0);
  const segna = useCallback(() => setManca(true), []);
  useEffect(() => {
    if (!manca) return;
    const riprova = () => {
      setManca(false);
      setGiro((n) => n + 1);
    };
    window.addEventListener("online", riprova);
    return () => window.removeEventListener("online", riprova);
  }, [manca]);
  return { manca, giro, segna };
}

function AvvisoMappa() {
  const t = useT();
  return <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-mist">{t("La mappa si apre quando torna il segnale.")}</p>;
}

/** Mappa con un punto da scegliere (tocco o trascinamento). Stesse proprietà di prima, ora su MapLibre + OpenFreeMap. */
export function DiveMap({
  lat,
  lng,
  onPick,
}: {
  lat: string;
  lng: string;
  onPick?: (lat: string, lng: string) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MappaLibre | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const pickRef = useRef(onPick);
  const latRef = useRef(lat);
  const lngRef = useRef(lng);
  const [ready, setReady] = useState(false);
  const { manca, giro, segna } = useMappaMancante();
  pickRef.current = onPick;
  latRef.current = lat;
  lngRef.current = lng;

  useEffect(() => {
    if (!node.current) return;
    let dead = false;
    let map: MappaLibre | null = null;
    void caricaMappa().then((libre) => {
      if (dead || !node.current) return;
      const has = latRef.current !== "" && lngRef.current !== "";
      const start: [number, number] = has ? [Number(lngRef.current), Number(latRef.current)] : CONERO;
      map = new libre.Map({
        container: node.current,
        style: STILE_MAPPA,
        center: start,
        zoom: has ? 15 : 11,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: CREDITI_MAPPA,
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new libre.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => map && coloraMappa(map));
      map.on("click", (event) => {
        if (!pickRef.current) return;
        pickRef.current(event.lngLat.lat.toFixed(6), event.lngLat.lng.toFixed(6));
      });
      mapRef.current = map;
      setReady(true);
    }, () => {
      if (!dead) segna();
    });
    return () => {
      dead = true;
      markerRef.current = null;
      mapRef.current = null;
      setReady(false);
      map?.remove();
    };
  }, [giro, segna]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let dead = false;
    void caricaMappa().then((libre) => {
      if (dead || mapRef.current !== map) return;
      const has = lat !== "" && lng !== "";
      if (!has) {
        markerRef.current?.remove();
        markerRef.current = null;
        return;
      }
      const point: [number, number] = [Number(lng), Number(lat)];
      if (!markerRef.current) {
        const marker = new libre.Marker({ element: pallino("#d6a84f", 18), draggable: Boolean(pickRef.current) }).setLngLat(point).addTo(map);
        marker.on("dragend", () => {
          const next = marker.getLngLat();
          pickRef.current?.(next.lat.toFixed(6), next.lng.toFixed(6));
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLngLat(point);
      }
      map.easeTo({ center: point, zoom: Math.max(map.getZoom(), 15), duration: 500 });
    });
    return () => {
      dead = true;
    };
  }, [lat, lng, ready]);

  return (
    <div className="relative w-full">
      <div ref={node} className="z-0 h-64 w-full overflow-hidden rounded-xl bg-deep" />
      {manca ? <AvvisoMappa /> : null}
    </div>
  );
}

/** Mappa con più punti (il logbook): un pallino per immersione, nome al tocco. */
export function DiveAtlas({ points }: { points: { lat: string; lng: string; label: string }[] }) {
  const node = useRef<HTMLDivElement>(null);
  const key = points.map((item) => `${item.lat},${item.lng},${item.label}`).join("|");
  const { manca, giro, segna } = useMappaMancante();

  useEffect(() => {
    if (!node.current) return;
    const spots = points.filter((item) => item.lat && item.lng && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)));
    if (!spots.length) return;
    let dead = false;
    let map: MappaLibre | null = null;
    void caricaMappa().then((libre) => {
      if (dead || !node.current) return;
      const lons = spots.map((item) => Number(item.lng));
      const lats = spots.map((item) => Number(item.lat));
      map = new libre.Map({
        container: node.current,
        style: STILE_MAPPA,
        bounds: [
          [Math.min(...lons) - 0.01, Math.min(...lats) - 0.01],
          [Math.max(...lons) + 0.01, Math.max(...lats) + 0.01],
        ],
        fitBoundsOptions: { padding: 30, maxZoom: 13 },
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: CREDITI_MAPPA,
      });
      map.touchZoomRotate.disableRotation();
      map.on("load", () => map && coloraMappa(map));
      for (const item of spots) {
        const popup = new libre.Popup({ offset: 10, closeButton: false }).setText(item.label);
        new libre.Marker({ element: pallino("#5eead4", 14) }).setLngLat([Number(item.lng), Number(item.lat)]).setPopup(popup).addTo(map);
      }
    }, () => {
      if (!dead) segna();
    });
    return () => {
      dead = true;
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, giro]);

  return (
    <div className="relative w-full">
      <div ref={node} className="z-0 h-64 w-full overflow-hidden rounded-card bg-deep" />
      {manca ? <AvvisoMappa /> : null}
    </div>
  );
}

export type LuogoSullaMappa = { chiave: string; nome: string; lat: number; lon: number; quanti: number };

const ITALIA: [number, number] = [12.6, 42.3];
/**
 * Sotto questa distanza sullo schermo due pallini si coprirebbero: diventano un grappolo.
 * È il raggio dell'area da toccare (tonda, 44 px): più vicini di così, il tocco sul centro di uno finirebbe sull'altro.
 */
const RAGGIO_GRAPPOLO = 22;

/** Il pallino di un paese (o di più paesi vicini): area da toccare di 44 px, dentro il cerchio col numero dei diving se sono più d'uno. */
function pallinoLuogo(etichetta: string, quanti: number, scelto: boolean, onTocco: () => void): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", etichetta);
  el.setAttribute("aria-pressed", scelto ? "true" : "false");
  el.style.cssText = "display:flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border:0;border-radius:999px;background:transparent;cursor:pointer";
  const cerchio = document.createElement("span");
  const misura = quanti > 1 ? 26 : 20;
  cerchio.style.cssText = `display:flex;align-items:center;justify-content:center;width:${misura}px;height:${misura}px;border-radius:999px;background:${scelto ? "#d6a84f" : "#5eead4"};border:2px solid #071316;color:#071316;font:600 12px/1 system-ui,sans-serif;box-shadow:0 0 0 ${scelto ? 3 : 0}px rgba(214,168,79,0.35)`;
  if (quanti > 1) cerchio.textContent = String(quanti);
  el.appendChild(cerchio);
  el.addEventListener("click", (event) => {
    event.stopPropagation();
    onTocco();
  });
  return el;
}

// in alto c'è posto anche per il pallino che da vicino sta sopra il nome del paese
const BORDI = { top: 60, bottom: 44, left: 34, right: 52 };
/**
 * Da vicino la mappa scrive il nome del paese proprio sul suo punto, e il pallino lo coprirebbe:
 * da questa distanza in poi il pallino sta poco sopra il punto, col nome che si legge sotto.
 * Da lontano resta sul punto: lì uno spostamento di pochi punti sarebbero decine di chilometri.
 */
const VICINO_DA = 10;
const SOPRA_IL_NOME: [number, number] = [0, -26];

/**
 * Mappa dei diving (2/1/2027): un pallino per ogni paese dove c'è almeno un diving; al tocco si sceglie il paese.
 * Paesi che a quella distanza si coprirebbero stanno in un pallino solo, col totale: toccandolo la mappa si avvicina e li separa.
 * La mappa si inquadra da sola sui paesi che riceve; se cambia solo il paese scelto non si sposta.
 */
export function MappaLuoghi({
  luoghi,
  scelti,
  onScegli,
  descrivi,
  etichetta,
}: {
  luoghi: LuogoSullaMappa[];
  /** le chiavi dei paesi scelti (più d'una se si è toccato un pallino di paesi vicini) */
  scelti: string[];
  onScegli: (chiavi: string[]) => void;
  /** cosa dice un pallino a chi usa la lettura dello schermo: il primo paese dà il nome */
  descrivi: (chiavi: string[], quanti: number) => string;
  /** il nome del riquadro per chi usa la lettura dello schermo */
  etichetta: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MappaLibre | null>(null);
  const segni = useRef<Marker[]>([]);
  const scegliRef = useRef(onScegli);
  const descriviRef = useRef(descrivi);
  const sceltiPrima = useRef(0);
  const [ready, setReady] = useState(false);
  // a ogni cambio di distanza i grappoli si rifanno: paesi che prima si coprivano ora possono stare separati
  const [distanza, setDistanza] = useState(0);
  const { manca, giro, segna } = useMappaMancante();
  scegliRef.current = onScegli;
  descriviRef.current = descrivi;
  // cambia solo quando cambiano i paesi (non il paese scelto): è il momento di inquadrare di nuovo
  const insieme = luoghi.map((item) => `${item.chiave}:${item.quanti}`).join("|");
  const sceltiTesto = scelti.join("|");

  useEffect(() => {
    if (!node.current) return;
    let dead = false;
    let map: MappaLibre | null = null;
    void caricaMappa().then((libre) => {
      if (dead || !node.current) return;
      map = new libre.Map({
        container: node.current,
        style: STILE_MAPPA,
        center: ITALIA,
        zoom: 4.2,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: CREDITI_MAPPA,
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new libre.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => map && coloraMappa(map));
      map.on("zoomend", () => setDistanza((n) => n + 1));
      mapRef.current = map;
      setReady(true);
    }, () => {
      if (!dead) segna();
    });
    return () => {
      dead = true;
      segni.current = [];
      mapRef.current = null;
      setReady(false);
      map?.remove();
    };
  }, [giro, segna]);

  const inquadra = useCallback((map: MappaLibre, quali: LuogoSullaMappa[], vicino: number) => {
    if (!quali.length) return;
    const lons = quali.map((item) => item.lon);
    const lats = quali.map((item) => item.lat);
    map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: BORDI, maxZoom: vicino, duration: 500 },
    );
  }, []);

  // i pallini: si rifanno quando cambiano i paesi, il paese scelto o la distanza
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let dead = false;
    void caricaMappa().then((libre) => {
      if (dead || mapRef.current !== map) return;
      for (const segno of segni.current) segno.remove();
      const perChiave = new Map(luoghi.map((item) => [item.chiave, item]));
      const offset: [number, number] = map.getZoom() >= VICINO_DA ? SOPRA_IL_NOME : [0, 0];
      const grappoli = raggruppaVicini(
        luoghi.map((item) => {
          const punto = map.project([item.lon, item.lat]);
          return { chiave: item.chiave, nome: item.nome, x: punto.x, y: punto.y, quanti: item.quanti };
        }),
        RAGGIO_GRAPPOLO,
      );
      segni.current = grappoli.map((grappolo) => {
        const dentro = grappolo.chiavi.map((chiave) => perChiave.get(chiave)).filter((item): item is LuogoSullaMappa => Boolean(item));
        const scelto = grappolo.chiavi.some((chiave) => scelti.includes(chiave));
        const el = pallinoLuogo(descriviRef.current(grappolo.chiavi, grappolo.quanti), grappolo.quanti, scelto, () => {
          scegliRef.current(grappolo.chiavi);
          // più paesi in un pallino: ci si avvicina finché si separano
          if (dentro.length > 1) inquadra(map, dentro, 12);
        });
        const lon = dentro.reduce((somma, item) => somma + item.lon, 0) / dentro.length;
        const lat = dentro.reduce((somma, item) => somma + item.lat, 0) / dentro.length;
        return new libre.Marker({ element: el, offset }).setLngLat([lon, lat]).addTo(map);
      });
    });
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insieme, sceltiTesto, ready, distanza]);

  // l'inquadratura: tutti i paesi dentro, senza avvicinarsi troppo quando il paese è uno solo
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    inquadra(map, luoghi, 11);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insieme, ready]);

  // tolta la scelta («Tutti i posti») si torna a vedere tutti i paesi
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready && sceltiPrima.current > 0 && scelti.length === 0) inquadra(map, luoghi, 11);
    sceltiPrima.current = scelti.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceltiTesto, ready]);

  return (
    <div className="relative w-full" role="group" aria-label={etichetta}>
      <div ref={node} className="z-0 h-64 w-full overflow-hidden rounded-xl bg-deep" />
      {manca ? <AvvisoMappa /> : null}
    </div>
  );
}
