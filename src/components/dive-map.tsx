import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as MappaLibre, Marker } from "maplibre-gl";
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
