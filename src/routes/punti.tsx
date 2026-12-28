import { numero } from "@/lib/format";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { Link, createFileRoute } from "@tanstack/react-router";
import type { GeoJSONSource, Map as MappaLibre, Marker } from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import { List, LocateFixed, Map as IconaMappa, Plus, Search, Star, X } from "lucide-react";
import { AppFrame, useFondale } from "@/components/app-frame";
import { FoglioBasso } from "@/components/foglio-basso";
import { VistiQui } from "@/components/visti-qui";
import { usePosizione } from "@/components/permesso-posizione";
import { Sagome } from "@/components/bello";
import { disegnoFondale } from "@/lib/disegno-fondale.js";
import { STILE_MAPPA, caricaMappa, coloraMappa, temaScuro } from "@/lib/mappa-base";
import { leggiMare, type GiornoMare } from "@/lib/mare.functions";
import { leggiGiornata } from "@/lib/giornata.functions";
import {
  COSE_COME,
  COSE_FONDALE,
  MAX_SPECIE_TIPICHE,
  cercaInfoPunto,
  ciAndiamo,
  creaPunto,
  eliminaPunto,
  listaPunti,
  modificaPunto,
  preferitoPunto,
  segnalaPunto,
  spostaPunto,
  visibilitaPunto,
  type DoppioneVicino,
  type FormaPunto,
  type MappaPunti,
  type PuntoMappa,
  type TipoSegnalazione,
} from "@/lib/punti.functions";
import { vociRicerca, type VoceRicerca } from "@/lib/punti-ricerca";
import { messaggioErrore, useT } from "@/lib/i18n";
import { useCatalogo } from "@/lib/scubadex-pigro";

export const Route = createFileRoute("/punti")({
  // ?apri=id apre la scheda di quel punto (dalla pagina del gestore).
  validateSearch: (search: Record<string, unknown>): { apri?: number } => {
    const n = Number(search.apri);
    return { apri: Number.isInteger(n) && n > 0 ? n : undefined };
  },
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <Punti />
    </AppFrame>
  );
}

const COLORI: Record<FormaPunto, string> = { secca: "#5eead4", relitto: "#e8b86d", parete: "#9db4ff", scogli: "#8fc98a", faraglioni: "#f0a6ca" };
const TIPO: Record<FormaPunto, string> = { secca: "Secca", relitto: "Relitto", parete: "Parete", scogli: "Scogli", faraglioni: "Faraglioni" };
const FILTRI: { forma: FormaPunto; nome: string }[] = [
  { forma: "secca", nome: "Secche" },
  { forma: "relitto", nome: "Relitti" },
  { forma: "parete", nome: "Pareti" },
  { forma: "scogli", nome: "Scogli" },
];
/** «Cosa c'è» (sua scelta del 14/12/2026): fondale (nel disegno) e com'è il punto. */
const COSA: Record<string, string> = {
  arco: "Arco",
  coralligeno: "Coralligeno",
  anfore: "Anfore",
  ancore: "Ancore",
  statua: "Statua",
  principianti: "Per principianti",
  corrente: "Spesso corrente",
  foto: "Bello per le foto",
  notturna: "Notturna",
  amp: "Area marina protetta",
  boa: "Boa d'ormeggio",
};
const gira = (lista: string[], voce: string) => (lista.includes(voce) ? lista.filter((v) => v !== voce) : [...lista, voce]);

const ENTRATA: Record<string, string> = { barca: "da barca", riva: "da riva", entrambe: "da riva e da barca" };
const REGIONI: Record<string, string> = {
  abruzzo: "Abruzzo",
  basilicata: "Basilicata",
  calabria: "Calabria",
  campania: "Campania",
  "emilia-romagna": "Emilia-Romagna",
  friuli: "Friuli Venezia Giulia",
  lazio: "Lazio",
  liguria: "Liguria",
  marche: "Marche",
  puglia: "Puglia",
  sardegna: "Sardegna",
  sicilia: "Sicilia",
  toscana: "Toscana",
  veneto: "Veneto",
};
const ITALIA: [[number, number], [number, number]] = [
  [6.6, 36.5],
  [18.6, 46.6],
];

type Area = { tipo: "regione" | "diving"; chiave: string; nome: string };
type Posizione = { lat: number; lon: number };

const norm = (testo: string) =>
  testo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const tutte = (testo: string, q: string) => {
  const n = norm(testo);
  return q.split(" ").every((parola) => n.includes(parola));
};

function distanzaKm(a: Posizione, b: Posizione): number {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(x));
}

function profondita(p: PuntoMappa, t: (s: string, v?: Record<string, string | number>) => string): string {
  if (p.max == null) return t("profondità non detta");
  if (p.min != null) return `${p.min}–${p.max} m`;
  return t("fino a {m} m", { m: p.max });
}

function Punti() {
  const t = useT();
  const gps = usePosizione();
  const [dati, setDati] = useState<MappaPunti | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [forma, setForma] = useState<FormaPunto | null>(null);
  const [maxProf, setMaxProf] = useState<number | null>(null);
  const [soloPreferiti, setSoloPreferiti] = useState(false);
  const [area, setArea] = useState<Area | null>(null);
  const [testo, setTesto] = useState("");
  const [risultatiAperti, setRisultatiAperti] = useState(false);
  const [lista, setLista] = useState(false);
  const [mappaRotta, setMappaRotta] = useState(false);
  const [aperto, setAperto] = useState<PuntoMappa | null>(null);
  const [io, setIo] = useState<Posizione | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [sposta, setSposta] = useState<{ punto: PuntoMappa | null; lat: number; lon: number; gps: boolean; modo: "segnala" | "diving" | "nuovo" } | null>(null);
  const [modulo, setModulo] = useState<ModuloAperto | null>(null);
  const [soloNascosti, setSoloNascosti] = useState(false);
  // Titolare e staff (e il gestore quando guarda come diving) vedono la parte dei diving.
  const frame = useFondale();
  const vistaDiving = frame.desk && !frame.comeCliente;
  // Il gestore (quando non guarda come diving o come cliente) vede tutto e può cambiare qualsiasi punto.
  const vistaGestore = frame.platform && !frame.comeCliente && frame.vista !== "club";
  const vista = vistaGestore ? ("gestore" as const) : vistaDiving ? ("diving" as const) : ("sub" as const);
  const come = vistaGestore ? "gestore" : undefined;
  // «Giornata perfetta» spenta (solo Pro): sotto la stella si propone l'avviso del weekend.
  const [giornataSpenta, setGiornataSpenta] = useState(false);
  useEffect(() => {
    if (!frame.abbonamento.proAperto) return;
    void leggiGiornata().then((g) => setGiornataSpenta(!g.acceso)).catch(() => undefined);
  }, [frame.abbonamento.proAperto]);

  const nodo = useRef<HTMLDivElement>(null);
  const mappa = useRef<MappaLibre | null>(null);
  const segnaposto = useRef<Marker | null>(null);
  const ioMarker = useRef<Marker | null>(null);
  const pronta = useRef(false);

  const dire = useCallback((messaggio: string) => {
    setAvviso(messaggio);
    window.setTimeout(() => setAvviso((ora) => (ora === messaggio ? null : ora)), 3200);
  }, []);

  useEffect(() => {
    let vivo = true;
    listaPunti({ data: { vista } })
      .then((risposta) => {
        if (vivo) setDati(risposta);
      })
      .catch((reason: unknown) => {
        if (vivo) setErrore(messaggioErrore(reason, "Non riesco a caricare i punti adesso."));
      });
    return () => {
      vivo = false;
    };
  }, [vista]);

  // Dopo un cambiamento di un diving: rilegge i punti e, se serve, riapre la scheda aggiornata.
  async function ricarica(apriId?: number) {
    try {
      const risposta = await listaPunti({ data: { vista } });
      setDati(risposta);
      if (apriId != null) setAperto(risposta.punti.find((x) => x.id === apriId) ?? null);
    } catch (reason) {
      dire(messaggioErrore(reason, "Non riesco a caricare i punti adesso."));
    }
  }

  const preferiti = useMemo(() => new Set(dati?.preferiti ?? []), [dati]);
  const nomiDiving = useMemo(() => new Map((dati?.diving ?? []).map((d) => [d.id, d])), [dati]);

  const visibili = useMemo(() => {
    if (!dati) return [];
    return dati.punti.filter(
      (p) =>
        (!forma || p.forma === forma) &&
        (!maxProf || (p.max != null && p.max <= maxProf)) &&
        (!soloPreferiti || preferiti.has(p.id)) &&
        (!soloNascosti || p.nascosto) &&
        (!area || (area.tipo === "regione" ? p.regione === area.chiave : p.diving.includes(Number(area.chiave)))),
    );
  }, [dati, forma, maxProf, soloPreferiti, soloNascosti, area, preferiti]);

  // La mappa: si accende una volta, i punti cambiano coi filtri.
  useEffect(() => {
    if (!nodo.current || !dati) return;
    let morto = false;
    let map: MappaLibre | null = null;
    const rotta = window.setTimeout(() => {
      if (!pronta.current && !morto) setMappaRotta(true);
    }, 10000);
    void caricaMappa()
      .then((libre) => {
        if (morto || !nodo.current) return;
        map = new libre.Map({
          container: nodo.current,
          style: STILE_MAPPA,
          bounds: ITALIA,
          dragRotate: false,
          pitchWithRotate: false,
          attributionControl: { compact: true },
        });
        map.touchZoomRotate.disableRotation();
        map.on("error", () => {
          if (!pronta.current && !morto) setMappaRotta(true);
        });
        map.on("load", () => {
          if (!map || morto) return;
          coloraMappa(map);
          map.addSource("punti", { type: "geojson", data: geojson([]), cluster: true, clusterRadius: 38, clusterMaxZoom: 9 });
          map.addLayer({ id: "gruppi", type: "circle", source: "punti", filter: ["has", "point_count"], paint: { "circle-color": "#1f8f84", "circle-opacity": 0.92, "circle-radius": ["step", ["get", "point_count"], 15, 10, 19, 40, 24], "circle-stroke-color": "#5eead4", "circle-stroke-width": 1.5 } });
          map.addLayer({ id: "numeri", type: "symbol", source: "punti", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13, "text-font": ["Noto Sans Bold"] }, paint: { "text-color": "#f4f1ea" } });
          map.addLayer({ id: "stella", type: "circle", source: "punti", filter: ["all", ["!", ["has", "point_count"]], ["==", ["get", "pref"], 1]], paint: { "circle-radius": 12, "circle-color": "#e8b86d", "circle-opacity": 0.35 } });
          map.addLayer({ id: "punto", type: "circle", source: "punti", filter: ["!", ["has", "point_count"]], paint: { "circle-radius": 7.5, "circle-color": ["match", ["get", "forma"], "secca", COLORI.secca, "relitto", COLORI.relitto, "parete", COLORI.parete, "scogli", COLORI.scogli, COLORI.faraglioni], "circle-stroke-color": "#04131a", "circle-stroke-width": 2, "circle-opacity": ["case", ["==", ["get", "nasc"], 1], 0.4, 1], "circle-stroke-opacity": ["case", ["==", ["get", "nasc"], 1], 0.5, 1] } });
          map.addLayer({ id: "nome", type: "symbol", source: "punti", filter: ["!", ["has", "point_count"]], minzoom: 10, layout: { "text-field": ["get", "nome"], "text-size": 12, "text-offset": [0, 1.25], "text-anchor": "top", "text-font": ["Noto Sans Regular"] }, paint: temaScuro() ? { "text-color": "#f4f1ea", "text-halo-color": "#04131a", "text-halo-width": 1.5 } : { "text-color": "#0b2a33", "text-halo-color": "#ffffff", "text-halo-width": 1.5 } });
          map.on("click", "gruppi", (event) => {
            const f = event.features?.[0];
            if (!f || !map) return;
            const sorgente = map.getSource("punti") as GeoJSONSource;
            void sorgente.getClusterExpansionZoom(Number(f.properties?.cluster_id)).then((zoom) => {
              const centro = (f.geometry as Point).coordinates as [number, number];
              map?.easeTo({ center: centro, zoom: zoom + 0.3 });
            });
          });
          map.on("click", "punto", (event) => {
            const id = Number(event.features?.[0]?.properties?.id);
            apriRef.current(id);
          });
          for (const strato of ["gruppi", "punto"]) {
            map.on("mouseenter", strato, () => map && (map.getCanvas().style.cursor = "pointer"));
            map.on("mouseleave", strato, () => map && (map.getCanvas().style.cursor = ""));
          }
          pronta.current = true;
          mappa.current = map;
          setMappaRotta(false);
          aggiornaRef.current();
        });
      })
      .catch(() => {
        if (!morto) setMappaRotta(true);
      });
    return () => {
      morto = true;
      window.clearTimeout(rotta);
      pronta.current = false;
      mappa.current = null;
      map?.remove();
    };
    // La mappa nasce una volta sola, quando arrivano i punti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati !== null]);

  const aggiorna = useCallback(() => {
    const map = mappa.current;
    if (!map || !pronta.current) return;
    (map.getSource("punti") as GeoJSONSource | undefined)?.setData(geojson(visibili, preferiti));
  }, [visibili, preferiti]);
  const aggiornaRef = useRef(aggiorna);
  aggiornaRef.current = aggiorna;
  useEffect(() => aggiorna(), [aggiorna]);

  const apri = useCallback(
    (id: number) => {
      const p = dati?.punti.find((x) => x.id === id);
      if (p) setAperto(p);
    },
    [dati],
  );
  const apriRef = useRef(apri);
  apriRef.current = apri;

  // Arrivo con ?apri=id: centra la mappa su quel punto e apre la scheda, una volta sola.
  const { apri: apriSubito } = Route.useSearch();
  const giaAperto = useRef(false);
  useEffect(() => {
    if (!apriSubito || !dati || giaAperto.current) return;
    const p = dati.punti.find((x) => x.id === apriSubito);
    if (!p) return;
    giaAperto.current = true;
    setAperto(p);
    const centra = () => mappa.current?.jumpTo({ center: [p.lon, p.lat], zoom: 12.5 });
    if (pronta.current) centra();
    else window.setTimeout(centra, 2500);
  }, [apriSubito, dati]);

  function vai(p: PuntoMappa) {
    const map = mappa.current;
    if (map && !lista) map.jumpTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 11) });
    setAperto(p);
  }

  function inquadra(punti: PuntoMappa[]) {
    const map = mappa.current;
    if (!map || !punti.length) return;
    const lon = punti.map((p) => p.lon);
    const lat = punti.map((p) => p.lat);
    map.fitBounds(
      [
        [Math.min(...lon) - 0.02, Math.min(...lat) - 0.02],
        [Math.max(...lon) + 0.02, Math.max(...lat) + 0.02],
      ],
      { padding: 40, maxZoom: 12.5, duration: 700 },
    );
  }

  function scegliArea(nuova: Area | null) {
    setArea(nuova);
    if (!nuova || !dati) return;
    inquadra(dati.punti.filter((p) => (nuova.tipo === "regione" ? p.regione === nuova.chiave : p.diving.includes(Number(nuova.chiave)))));
  }

  function vicinoAMe() {
    void gps.prendi(
      (pos) => {
        const qui = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setIo(qui);
        setAvviso(null);
        const map = mappa.current;
        if (!map) return;
        map.flyTo({ center: [qui.lon, qui.lat], zoom: 10.5, speed: 1.4 });
        void caricaMappa().then((libre) => {
          if (!mappa.current) return;
          if (!ioMarker.current) {
            const el = document.createElement("span");
            el.style.cssText = "display:block;width:16px;height:16px;border-radius:999px;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 0 6px rgba(59,130,246,.25)";
            ioMarker.current = new libre.Marker({ element: el });
          }
          ioMarker.current.setLngLat([qui.lon, qui.lat]).addTo(mappa.current);
        });
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 120000 },
    );
  }

  async function stella(p: PuntoMappa) {
    if (!dati) return;
    const acceso = !preferiti.has(p.id);
    setDati({ ...dati, preferiti: acceso ? [...dati.preferiti, p.id] : dati.preferiti.filter((id) => id !== p.id) });
    try {
      await preferitoPunto({ data: { id: p.id, acceso } });
      dire(acceso ? t("Tra i preferiti.") : t("Tolto dai preferiti."));
    } catch (reason) {
      setDati((ora) => (ora ? { ...ora, preferiti: acceso ? ora.preferiti.filter((id) => id !== p.id) : [...ora.preferiti, p.id] } : ora));
      dire(messaggioErrore(reason, "Non salvato. Riprova."));
    }
  }

  async function segnala(p: PuntoMappa, tipo: TipoSegnalazione, extra: { nota?: string; lat?: number; lon?: number } = {}) {
    try {
      await segnalaPunto({ data: { id: p.id, tipo, ...extra } });
      dire(t("Grazie: la segnalazione arriva a chi controlla i punti."));
      return true;
    } catch (reason) {
      dire(messaggioErrore(reason, "Segnalazione non inviata."));
      return false;
    }
  }

  // Il segnaposto da trascinare: «Posizione sbagliata» del sub, «Sposta il punto» e «Nuovo punto» del diving.
  function iniziaSposta(p: PuntoMappa | null, modo: "segnala" | "diving" | "nuovo") {
    setAperto(null);
    const map = mappa.current;
    if (!map || lista || mappaRotta) {
      dire(t("Per indicare il posto giusto serve la mappa."));
      return;
    }
    const centro = p ? { lat: p.lat, lon: p.lon } : { lat: map.getCenter().lat, lon: map.getCenter().lng };
    map.easeTo({ center: [centro.lon, centro.lat], zoom: Math.max(map.getZoom(), p ? 13.5 : 12), duration: 500 });
    setSposta({ punto: p, lat: centro.lat, lon: centro.lon, gps: false, modo });
    void caricaMappa().then((libre) => {
      if (!mappa.current) return;
      segnaposto.current?.remove();
      const el = document.createElement("div");
      el.style.cssText = "width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#e8b86d;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.5)";
      const m = new libre.Marker({ element: el, draggable: true, anchor: "bottom-left" }).setLngLat([centro.lon, centro.lat]).addTo(mappa.current);
      m.on("dragend", () => {
        const ll = m.getLngLat();
        setSposta((ora) => (ora ? { ...ora, lat: ll.lat, lon: ll.lng, gps: false } : ora));
      });
      segnaposto.current = m;
    });
  }

  // «Sono sopra il punto»: il diving è in barca sul punto e prende la posizione col GPS.
  function posizioneGps() {
    void gps.prendi(
      (pos) => {
        const qui = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setAvviso(null);
        segnaposto.current?.setLngLat([qui.lon, qui.lat]);
        mappa.current?.easeTo({ center: [qui.lon, qui.lat], zoom: Math.max(mappa.current.getZoom(), 14), duration: 500 });
        setSposta((ora) => (ora ? { ...ora, ...qui, gps: true } : ora));
        if (pos.coords.accuracy > 60) dire(t("Il GPS è impreciso (circa {m} m): se serve, ritocca il segnaposto.", { m: Math.round(pos.coords.accuracy) }));
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  async function confermaSposta() {
    if (!sposta) return;
    if (sposta.modo === "segnala" && sposta.punto) {
      if (await segnala(sposta.punto, "posizione", { lat: sposta.lat, lon: sposta.lon })) chiudiSposta();
      return;
    }
    if (sposta.modo === "nuovo") {
      setModulo({ punto: null, lat: sposta.lat, lon: sposta.lon, gps: sposta.gps });
      chiudiSposta();
      return;
    }
    if (!sposta.punto) return;
    try {
      const esito = await spostaPunto({ data: { id: sposta.punto.id, lat: sposta.lat, lon: sposta.lon, gps: sposta.gps, come } });
      dire(esito.proposta ? t("Lo usa anche un altro diving: la posizione nuova va al gestore, che decide.") : t("Posizione salvata."));
      chiudiSposta();
      await ricarica();
    } catch (reason) {
      dire(messaggioErrore(reason, "Non salvato. Riprova."));
    }
  }

  async function sceltaDiving(p: PuntoMappa, acceso: boolean) {
    try {
      await ciAndiamo({ data: { id: p.id, acceso } });
      dire(acceso ? (p.nascosto ? t("Fatto: ora i sub lo vedono e sanno che ci andate.") : t("Fatto: i sub vedono che ci andate.")) : t("Tolto dai vostri punti."));
      await ricarica(p.id);
    } catch (reason) {
      dire(messaggioErrore(reason, "Non salvato. Riprova."));
    }
  }

  async function cambiaVisibile(p: PuntoMappa, visibile: boolean) {
    try {
      await visibilitaPunto({ data: { id: p.id, visibile } });
      dire(visibile ? t("Ora i sub lo vedono.") : t("Nascosto ai sub."));
      await ricarica(p.id);
    } catch (reason) {
      dire(messaggioErrore(reason, "Non salvato. Riprova."));
    }
  }

  async function elimina(p: PuntoMappa) {
    try {
      await eliminaPunto({ data: { id: p.id, come } });
      setAperto(null);
      dire(t("Punto eliminato."));
      await ricarica();
    } catch (reason) {
      dire(messaggioErrore(reason, "Non salvato. Riprova."));
    }
  }

  function chiudiSposta() {
    segnaposto.current?.remove();
    segnaposto.current = null;
    setSposta(null);
  }

  const q = norm(testo);
  const trovati = useMemo(() => {
    if (!dati || !q) return null;
    const voto = (p: PuntoMappa) => (norm(p.nome).startsWith(q) ? 2 : tutte(p.nome, q) ? 1 : 0);
    const punti = dati.punti.filter((p) => tutte(`${p.nome} ${p.zona}`, q)).sort((a, b) => voto(b) - voto(a) || a.nome.localeCompare(b.nome, "it"));
    const regioni = Object.entries(REGIONI)
      .filter(([, nome]) => tutte(nome, q))
      .map(([chiave, nome]) => ({ chiave, nome, n: dati.punti.filter((p) => p.regione === chiave).length }))
      .filter((r) => r.n > 0);
    const diving = dati.diving.filter((d) => tutte(`${d.nome} ${d.citta}`, q)).map((d) => ({ ...d, n: dati.punti.filter((p) => p.diving.includes(d.id)).length }));
    return { punti, regioni, diving };
  }, [dati, q]);

  const elenco = useMemo(() => {
    const centro = io ?? (mappa.current ? { lat: mappa.current.getCenter().lat, lon: mappa.current.getCenter().lng } : { lat: 43.5101, lon: 13.6302 });
    const base = q ? visibili.filter((p) => tutte(`${p.nome} ${p.zona}`, q)) : visibili;
    return base
      .map((p) => ({ p, d: distanzaKm(centro, p) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 60);
    // lista si ricalcola quando la apri o cambiano i filtri
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibili, io, q, lista]);

  const vediLista = lista || mappaRotta;

  return (
    <div className="mx-auto max-w-xl">
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{t("Punti d'immersione")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Dove scendere: fondale, profondità e chi ci va.")}</p>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-mist" aria-hidden />
        <input
          value={testo}
          onChange={(event) => {
            setTesto(event.target.value);
            setRisultatiAperti(true);
          }}
          onFocus={() => setRisultatiAperti(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setRisultatiAperti(false);
          }}
          type="search"
          enterKeyHint="search"
          placeholder={t("Cerca punto, zona, regione o diving")}
          className="min-h-11 w-full rounded-full border border-line bg-deep pl-10 pr-4 text-sm outline-none placeholder:text-mist focus-visible:border-lagoon"
        />
        {risultatiAperti && trovati && !vediLista ? (
          <div className="absolute inset-x-0 top-12 z-20 max-h-80 overflow-y-auto rounded-2xl border border-line bg-deep p-1 shadow-2xl">
            {trovati.regioni.length ? <p className="px-3 pb-1 pt-2 text-xs uppercase tracking-wide text-mist">{t("Regioni")}</p> : null}
            {trovati.regioni.map((r) => (
              <button key={r.chiave} type="button" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-surface" onClick={() => { setTesto(""); setRisultatiAperti(false); scegliArea({ tipo: "regione", chiave: r.chiave, nome: r.nome }); }}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-lagoon">⌖</span>
                <span>{r.nome}<span className="block text-xs text-mist">{t("{n} punti", { n: r.n })}</span></span>
              </button>
            ))}
            {trovati.diving.length ? <p className="px-3 pb-1 pt-2 text-xs uppercase tracking-wide text-mist">{t("Diving")}</p> : null}
            {trovati.diving.map((d) => (
              <button key={d.id} type="button" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-surface" onClick={() => { setTesto(""); setRisultatiAperti(false); scegliArea({ tipo: "diving", chiave: String(d.id), nome: d.nome }); }}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-xs font-semibold text-lagoon">{d.nome.slice(0, 2).toUpperCase()}</span>
                <span>{d.nome}<span className="block text-xs text-mist">{[d.citta, t("ci va in {n} punti", { n: d.n })].filter(Boolean).join(" · ")}</span></span>
              </button>
            ))}
            {trovati.punti.length && (trovati.regioni.length || trovati.diving.length) ? <p className="px-3 pb-1 pt-2 text-xs uppercase tracking-wide text-mist">{t("Punti")}</p> : null}
            {trovati.punti.slice(0, 8).map((p) => (
              <button key={p.id} type="button" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-surface" onClick={() => { setTesto(""); setRisultatiAperti(false); vai(p); }}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLORI[p.forma] }} />
                <span className="min-w-0 flex-1">{p.nome}<span className="block text-xs text-mist">{p.zona} · {profondita(p, t)}</span></span>
                {preferiti.has(p.id) ? <Star className="size-4 fill-brass text-brass" aria-label={t("Preferito")} /> : null}
              </button>
            ))}
            {trovati.punti.length > 8 ? <p className="px-3 py-2 text-xs text-mist">{t("Altri {n}: scrivi qualche lettera in più.", { n: trovati.punti.length - 8 })}</p> : null}
            {!trovati.punti.length && !trovati.regioni.length && !trovati.diving.length ? <p className="px-3 py-3 text-sm text-mist">{t("Non trovo niente con questo nome. Se sai dov'è un punto che manca, dillo al tuo diving: lo aggiunge lui.")}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {area ? (
          <button type="button" className="flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-lagoon px-3 text-sm font-medium text-ink" onClick={() => scegliArea(null)}>
            <X className="size-3.5" aria-hidden />
            {area.tipo === "diving" ? t("Diving: {nome}", { nome: area.nome }) : area.nome}
          </button>
        ) : null}
        {FILTRI.map((f) => (
          <button key={f.forma} type="button" aria-pressed={forma === f.forma} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm ${forma === f.forma ? "border-lagoon bg-lagoon/20" : "border-line bg-deep"}`} onClick={() => setForma(forma === f.forma ? null : f.forma)}>
            <span className="size-2 rounded-full" style={{ background: COLORI[f.forma] }} />
            {t(f.nome)}
          </button>
        ))}
        {[18, 30].map((m) => (
          <button key={m} type="button" aria-pressed={maxProf === m} className={`min-h-11 shrink-0 rounded-full border px-3 text-sm ${maxProf === m ? "border-lagoon bg-lagoon/20" : "border-line bg-deep"}`} onClick={() => setMaxProf(maxProf === m ? null : m)}>
            {t("Fino a {m} m", { m })}
          </button>
        ))}
        <button type="button" aria-pressed={soloPreferiti} className={`flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-3 text-sm ${soloPreferiti ? "border-lagoon bg-surface font-medium text-foam" : "border-line bg-deep"}`} onClick={() => setSoloPreferiti(!soloPreferiti)}>
          <Star className={`size-3.5 ${soloPreferiti ? "fill-brass text-brass" : ""}`} aria-hidden />
          {t("Preferiti")}
        </button>
        {(vistaDiving || vistaGestore) && dati ? (
          <button type="button" aria-pressed={soloNascosti} className={`min-h-11 shrink-0 rounded-full border px-3 text-sm ${soloNascosti ? "border-lagoon bg-surface font-medium text-foam" : "border-line bg-deep"}`} onClick={() => setSoloNascosti(!soloNascosti)}>
            {t(vistaGestore ? "Nascosti ({n})" : "Da confermare ({n})", { n: dati.punti.filter((p) => p.nascosto).length })}
          </button>
        ) : null}
      </div>

      {vistaDiving && dati?.mioClub ? (
        <div className="mt-2 flex gap-2">
          <button type="button" className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-line bg-deep px-3 text-sm" onClick={() => dati.mioClub && scegliArea({ tipo: "diving", chiave: String(dati.mioClub.id), nome: dati.mioClub.nome })}>
            {t("I nostri punti ({n})", { n: dati.punti.filter((p) => dati.mioClub && p.diving.includes(dati.mioClub.id)).length })}
          </button>
          <button type="button" className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-full bg-lagoon px-3 text-sm font-semibold text-ink disabled:opacity-50" disabled={vediLista || sposta !== null} onClick={() => iniziaSposta(null, "nuovo")}>
            <Plus className="size-4" aria-hidden />
            {t("Nuovo punto")}
          </button>
        </div>
      ) : null}

      {vistaGestore && dati ? (
        <div className="mt-2 flex gap-2">
          <Link to="/punti-gestore" className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-line bg-deep px-3 text-sm">
            {t("Pagina del gestore")}
          </Link>
          <button type="button" className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-full bg-lagoon px-3 text-sm font-semibold text-ink disabled:opacity-50" disabled={vediLista || sposta !== null} onClick={() => iniziaSposta(null, "nuovo")}>
            <Plus className="size-4" aria-hidden />
            {t("Nuovo punto")}
          </button>
        </div>
      ) : null}

      {errore ? <Errore className="mt-4 text-sm">{errore}</Errore> : null}
      {!dati && !errore ? <Sagome righe={4} /> : null}

      {dati ? (
        <div className="relative mt-3">
          <div ref={nodo} className={`h-[calc(100dvh-22rem)] min-h-[320px] w-full overflow-hidden rounded-2xl border border-line bg-deep ${vediLista ? "hidden" : ""}`} />
          {!vediLista ? (
            <>
              <button type="button" className="absolute bottom-3 left-3 z-10 flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-deep/95 px-4 text-sm font-medium shadow-lg" onClick={() => {
                  setTesto("");
                  setLista(true);
                }}>
                <List className="size-4" aria-hidden />
                {t("Lista")}
              </button>
              <button type="button" className="absolute bottom-3 right-3 z-10 flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-deep/95 px-4 text-sm font-medium shadow-lg" onClick={vicinoAMe}>
                <LocateFixed className="size-4 text-lagoon" aria-hidden />
                {t("Vicino a me")}
              </button>
            </>
          ) : null}
          {sposta ? (
            <div className="absolute inset-x-3 top-3 z-10 rounded-2xl border border-warning/60 bg-deep/95 p-3 text-sm shadow-lg">
              <p>
                {sposta.modo === "segnala" && sposta.punto
                  ? t("Trascina il segnaposto dove sta davvero «{nome}», poi tocca Invia.", { nome: sposta.punto.nome })
                  : sposta.modo === "nuovo"
                    ? t("Trascina il segnaposto sul punto nuovo, oppure, se sei lì sopra in barca, usa il GPS.")
                    : t("Trascina il segnaposto dove sta davvero «{nome}», oppure, se sei lì sopra, usa il GPS.", { nome: sposta.punto?.nome ?? "" })}
              </p>
              {sposta.gps ? <p className="mt-1 text-xs text-lagoon">{t("✓ posizione dal GPS")}</p> : null}
              {sposta.modo !== "segnala" ? (
                <button type="button" className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-lagoon/60 px-3 text-lagoon" onClick={posizioneGps}>
                  <LocateFixed className="size-4" aria-hidden />
                  {t("Sono sopra il punto")}
                </button>
              ) : null}
              <div className="mt-2 flex gap-2">
                <button type="button" className="min-h-11 flex-1 rounded-full border border-line px-3" onClick={chiudiSposta}>{t("Annulla")}</button>
                <button type="button" className="min-h-11 flex-1 rounded-full bg-lagoon px-3 font-medium text-ink" onClick={() => void confermaSposta()}>
                  {sposta.modo === "segnala" ? t("Invia") : sposta.modo === "nuovo" ? t("Avanti") : t("Salva posizione")}
                </button>
              </div>
            </div>
          ) : null}

          {vediLista ? (
            <div className="grid gap-2">
              {mappaRotta ? <p className="rounded-2xl border border-line bg-deep px-3 py-2 text-sm text-mist">{t("La mappa non si è caricata: ecco i punti più vicini. Riprovo da solo.")}</p> : null}
              {!mappaRotta ? (
                <button type="button" className="flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-deep text-sm font-medium" onClick={() => setLista(false)}>
                  <IconaMappa className="size-4" aria-hidden />
                  {t("Torna alla mappa")}
                </button>
              ) : null}
              {elenco.length ? (
                elenco.map(({ p, d }) => (
                  <button key={p.id} type="button" className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-deep px-3 py-2 text-left" onClick={() => setAperto(p)}>
                    <span className="size-3 shrink-0 rounded-full" style={{ background: COLORI[p.forma] }} />
                    <span className="min-w-0 flex-1 text-sm">
                      {p.nome}
                      <span className="block text-xs text-mist">{p.zona} · {profondita(p, t)}</span>
                    </span>
                    {preferiti.has(p.id) ? <Star className="size-4 fill-brass text-brass" aria-hidden /> : null}
                    <span className="shrink-0 text-xs text-mist">{d < 10 ? numero(d, 1) : Math.round(d)} km</span>
                  </button>
                ))
              ) : (
                <p className="rounded-2xl border border-line bg-deep px-3 py-3 text-sm text-mist">{soloPreferiti ? t("Nessun preferito ancora: tocca la stella nella scheda di un punto.") : t("Nessun punto con questi filtri.")}</p>
              )}
            </div>
          ) : null}
          {avviso ? <p className="pointer-events-none fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl border border-line bg-deep px-4 py-3 text-center text-sm shadow-2xl">{avviso}</p> : null}
        </div>
      ) : null}

      <p className="mt-3 text-xs leading-snug text-mist">{t("Mappa © OpenStreetMap, OpenMapTiles, OpenFreeMap. Punti raccolti da siti dei diving, aree marine protette e parchi. Alcune informazioni sono state cercate in rete con l'aiuto dell'intelligenza artificiale e poi confermate da un diving. Posizioni e profondità sono indicative: controllale col tuo diving.")}</p>

      {gps.foglio}
      <FoglioBasso aperto={aperto !== null} onChiudi={() => setAperto(null)} titolo={aperto?.nome}>
        {aperto ? (
          <SchedaPunto
            p={aperto}
            preferito={preferiti.has(aperto.id)}
            diving={aperto.diving.map((id) => nomiDiving.get(id)).filter((d): d is NonNullable<typeof d> => Boolean(d))}
            onStella={() => void stella(aperto)}
            invitoGiornata={giornataSpenta && preferiti.has(aperto.id)}
            onSegnala={segnala}
            onSposta={() => iniziaSposta(aperto, "segnala")}
            parteDiving={
              vistaDiving && dati?.mioClub ? (
                <ParteDiving
                  p={aperto}
                  nostro={aperto.diving.includes(dati.mioClub.id)}
                  onCiAndiamo={(acceso) => void sceltaDiving(aperto, acceso)}
                  onSposta={() => iniziaSposta(aperto, "diving")}
                  onModifica={() => {
                    setModulo({ punto: aperto, lat: aperto.lat, lon: aperto.lon, gps: false });
                    setAperto(null);
                  }}
                  onElimina={() => void elimina(aperto)}
                />
              ) : vistaGestore ? (
                <ParteGestore
                  p={aperto}
                  onSposta={() => iniziaSposta(aperto, "diving")}
                  onModifica={() => {
                    setModulo({ punto: aperto, lat: aperto.lat, lon: aperto.lon, gps: false });
                    setAperto(null);
                  }}
                  onVisibile={(visibile) => void cambiaVisibile(aperto, visibile)}
                  onElimina={() => void elimina(aperto)}
                />
              ) : null
            }
          />
        ) : null}
      </FoglioBasso>

      <FoglioBasso aperto={modulo !== null} onChiudi={() => setModulo(null)} titolo={modulo?.punto ? t("Correggi «{nome}»", { nome: modulo.punto.nome }) : t("Nuovo punto")}>
        {modulo ? (
          <ModuloPunto
            key={modulo.punto?.id ?? `${modulo.lat},${modulo.lon}`}
            modulo={modulo}
            titolare={frame.owner && vistaDiving}
            come={come}
            onApri={(id) => {
              setModulo(null);
              apri(id);
            }}
            onFatto={(id, messaggio) => {
              setModulo(null);
              dire(messaggio);
              void ricarica(id);
            }}
          />
        ) : null}
      </FoglioBasso>
    </div>
  );
}

function geojson(punti: PuntoMappa[], preferiti: Set<number> = new Set()): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: punti.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lon, p.lat] },
      properties: { id: p.id, nome: p.nome, forma: p.forma, pref: preferiti.has(p.id) ? 1 : 0, nasc: p.nascosto ? 1 : 0 },
    })),
  };
}

const GIUDIZIO: Record<string, { testo: string; classe: string }> = {
  entra: { testo: "Favorevole", classe: "text-lagoon" },
  limite: { testo: "Al limite", classe: "text-warning" },
  no: { testo: "Meglio no", classe: "text-danger" },
};

/**
 * Sotto la nota del punto: quali dati sono nati da «Cerca info in rete» (la ricerca con l'IA del titolare) e sono stati
 * controllati dal diving prima di salvarli. Le fonti non si mostrano: restano al gestore.
 */
function DaRicerca({ campi }: { campi: readonly string[] }) {
  const t = useT();
  const voci = vociRicerca(campi);
  if (!voci.length) return null;
  const nomi: Record<VoceRicerca, string> = {
    forma: t("tipo di fondale"),
    profondita: t("profondità"),
    entrata: t("entrata"),
    assetto: t("assetto del relitto"),
    grotta: t("grotta"),
    gorgonie: t("gorgonie"),
    posidonia: t("posidonia"),
    note: t("note"),
  };
  return (
    <p className="mt-2 px-1 text-xs leading-snug text-mist">
      {t("Trovati in rete con l'aiuto dell'intelligenza artificiale e controllati da un diving: {campi}.", { campi: voci.map((voce) => nomi[voce]).join(", ") })}
    </p>
  );
}

function SchedaPunto({
  p,
  preferito,
  diving,
  onStella,
  onSegnala,
  onSposta,
  parteDiving,
  invitoGiornata,
}: {
  p: PuntoMappa;
  preferito: boolean;
  invitoGiornata?: boolean;
  diving: { id: number; nome: string; citta: string }[];
  onStella: () => void;
  onSegnala: (p: PuntoMappa, tipo: TipoSegnalazione, extra?: { nota?: string }) => Promise<boolean>;
  onSposta: () => void;
  /** nella vista diving prende il posto di «Segnala un errore» */
  parteDiving?: ReactNode;
}) {
  const t = useT();
  const [mare, setMare] = useState<GiornoMare | null | "attesa" | "niente">("attesa");
  const [scelte, setScelte] = useState(false);
  const [prof, setProf] = useState<{ min: string; max: string } | null>(null);
  const svg = useMemo(() => disegnoFondale({ forma: p.forma, min: p.min, max: p.max, assetto: p.assetto, grotta: p.grotta, gorgonie: p.gorgonie, posidonia: p.posidonia, entrata: p.entrata, note: p.note, quote: p.quote, cose: p.cose }) as string, [p]);

  useEffect(() => {
    let vivo = true;
    setMare("attesa");
    leggiMare({ data: { lat: p.lat, lon: p.lon } })
      .then((lettura) => {
        if (!vivo) return;
        if (!lettura.copertura) return setMare("niente");
        const oggi = lettura.giorni[2] ?? lettura.giorni[0] ?? null;
        setMare(oggi ?? "niente");
      })
      .catch(() => vivo && setMare("niente"));
    return () => {
      vivo = false;
    };
  }, [p.lat, p.lon]);

  const conferma = p.posizione === "gps" ? t("✓ posizione presa sul posto") : p.posizione === "diving" ? t("✓ confermato da un diving") : p.posizione === "indicativa" ? t("posizione approssimata") : "";

  return (
    <div className="pb-2">
      <p className="-mt-2 px-1 text-sm text-mist">{p.zona}</p>
      <div className="mt-3 overflow-hidden rounded-2xl border border-line">
        <svg viewBox="0 0 340 150" className="block h-auto w-full" role="img" aria-label={t("Disegno del fondale, indicativo")} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <p className="mt-1 px-1 text-xs text-mist">{t("Disegno indicativo, non in scala.")}</p>
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full border border-lagoon/60 px-2.5 py-1 text-lagoon">{profondita(p, t)}</span>
        <span className="rounded-full border border-line px-2.5 py-1">{t(TIPO[p.forma])}</span>
        {ENTRATA[p.entrata] ? <span className="rounded-full border border-line px-2.5 py-1">{t(ENTRATA[p.entrata])}</span> : null}
        {conferma ? <span className={`rounded-full border px-2.5 py-1 ${p.posizione === "indicativa" ? "border-line text-mist" : "border-lagoon/60 text-lagoon"}`}>{conferma}</span> : null}
      </div>
      {p.cose.some((c) => (COSE_COME as readonly string[]).includes(c)) ? (
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
          {COSE_COME.filter((c) => p.cose.includes(c)).map((c) => (
            <span key={c} className="rounded-full border border-lagoon/40 bg-lagoon/10 px-2.5 py-1">{t(COSA[c])}</span>
          ))}
        </div>
      ) : null}
      {p.posizione === "indicativa" && !parteDiving ? (
        <p className="mt-2 px-1 text-xs leading-relaxed text-mist">
          {t("Posizione approssimativa, presa dalle descrizioni dei diving.")}{" "}
          <button type="button" className="underline underline-offset-4" onClick={onSposta}>
            {t("Aiutaci a correggerla")}
          </button>
        </p>
      ) : null}
      {p.note ? <p className="mt-3 px-1 text-sm leading-relaxed">{p.note}</p> : null}
      <DaRicerca campi={p.daRicerca} />

      <p className="mt-4 px-1 text-xs text-mist">{t("Mare di oggi")}</p>
      {mare === "attesa" ? (
        <p className="mt-1 px-1 text-sm text-mist">{t("Leggo il mare…")}</p>
      ) : mare === "niente" || mare === null ? (
        <p className="mt-1 px-1 text-sm text-mist">{t("Per questo tratto di costa non ci sono dati.")}</p>
      ) : (
        <div className="mt-1 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-line bg-abyss/40 p-2.5">
            <strong className={`block text-base ${GIUDIZIO[mare.giudizio ?? ""]?.classe ?? ""}`}>{mare.giudizio ? t(GIUDIZIO[mare.giudizio].testo) : "—"}</strong>
            <span className="text-xs text-mist">{t("oggi")}</span>
          </div>
          <div className="rounded-2xl border border-line bg-abyss/40 p-2.5">
            <strong className="block text-base">{mare.onda != null ? `${numero(mare.onda, 1)} m` : "—"}</strong>
            <span className="text-xs text-mist">{t("onda")}</span>
          </div>
          <div className="rounded-2xl border border-line bg-abyss/40 p-2.5">
            <strong className="block text-base">{mare.acqua != null ? `${Math.round(mare.acqua)}°` : "—"}</strong>
            <span className="text-xs text-mist">{t("acqua")}</span>
          </div>
        </div>
      )}
      {mare && mare !== "attesa" && mare !== "niente" && mare.giudizio ? (
        <p className="mt-1 px-1 text-xs text-mist">{t("È un'indicazione: decide la guida.")}</p>
      ) : null}

      {p.specieTipiche.length ? <SpecieDelPunto ids={p.specieTipiche} /> : null}
      <VistiQui puntoId={p.id} />

      <p className="mt-4 px-1 text-xs text-mist">{t("Chi ci va?")}</p>
      {diving.length ? (
        <div className="mt-1 grid gap-1.5">
          {diving.map((d) => (
            <div key={d.id} className="flex min-h-11 items-center gap-2.5 rounded-2xl border border-line px-3 text-sm">
              <span className="grid size-7 place-items-center rounded-lg bg-surface text-xs font-semibold text-lagoon">{d.nome.slice(0, 2).toUpperCase()}</span>
              <span>{d.nome}</span>
              {d.citta ? <span className="text-mist">{d.citta}</span> : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-1 rounded-2xl border border-line px-3 py-2.5 text-sm text-mist">{t("Nessun diving l'ha ancora scelto")}</p>
      )}

      <div className="mt-4 flex gap-2">
        <button type="button" aria-pressed={preferito} aria-label={t("Preferito")} className="grid size-12 shrink-0 place-items-center rounded-full border border-line" onClick={onStella}>
          <Star className={`size-5 ${preferito ? "fill-brass text-brass" : ""}`} aria-hidden />
        </button>
        <Link to="/condizioni" search={{ lat: p.lat.toFixed(5), lon: p.lon.toFixed(5), nome: p.nome }} className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-lagoon text-sm font-semibold text-ink">
          {t("Condizioni del punto")}
        </Link>
      </div>
      {invitoGiornata ? (
        <Link to="/profilo" search={{ scuola: false, apri: "notifiche" }} hash="giornata-perfetta" className="mt-2 flex min-h-11 items-center gap-2 rounded-2xl border border-brass/50 bg-brass/10 px-3 text-sm">
          <span aria-hidden>🌊</span>
          <span className="min-w-0 flex-1">{t("Vuoi l'avviso quando il weekend qui è buono?")}</span>
          <span className="text-brass">{t("Giornata perfetta")} ›</span>
        </Link>
      ) : null}

      {parteDiving ? (
        parteDiving
      ) : !scelte ? (
        <button type="button" className="mx-auto mt-4 block min-h-11 px-3 text-sm text-mist underline underline-offset-4" onClick={() => setScelte(true)}>
          {t("Segnala un errore")}
        </button>
      ) : prof ? (
        <div className="mt-4 rounded-2xl border border-line p-3">
          <p className="text-sm">{t("Profondità giuste")}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input inputMode="numeric" value={prof.min} onChange={(e) => setProf({ ...prof, min: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} placeholder={t("Minima, m")} className="min-h-11 rounded-xl border border-line bg-abyss/40 px-3 text-sm outline-none focus-visible:border-lagoon" />
            <input inputMode="numeric" value={prof.max} onChange={(e) => setProf({ ...prof, max: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} placeholder={t("Massima, m")} className="min-h-11 rounded-xl border border-line bg-abyss/40 px-3 text-sm outline-none focus-visible:border-lagoon" />
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-full border border-line text-sm" onClick={() => setProf(null)}>{t("Annulla")}</button>
            <button
              type="button"
              className="min-h-11 flex-1 rounded-full bg-lagoon text-sm font-medium text-ink disabled:opacity-50"
              disabled={!prof.min && !prof.max}
              onClick={() => {
                const nota = prof.min && prof.max ? `${prof.min}–${prof.max} m` : prof.max ? `fino a ${prof.max} m` : `da ${prof.min} m`;
                void onSegnala(p, "profondita", { nota }).then((ok) => {
                  if (ok) {
                    setProf(null);
                    setScelte(false);
                  }
                });
              }}
            >
              {t("Invia")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-1.5">
          <p className="px-1 text-xs text-mist">{t("Cosa non va?")}</p>
          <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={onSposta}>
            {t("Posizione sbagliata")}<span aria-hidden>›</span>
          </button>
          <button
            type="button"
            className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm"
            onClick={() => {
              void onSegnala(p, "non_esiste").then((ok) => ok && setScelte(false));
            }}
          >
            {t("Il punto non esiste")}<span aria-hidden>›</span>
          </button>
          <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={() => setProf({ min: "", max: "" })}>
            {t("Profondità sbagliate")}<span aria-hidden>›</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Passo 2: la parte dei diving nella scheda, e il modulo per creare o correggere un punto.

function ParteDiving({
  p,
  nostro,
  onCiAndiamo,
  onSposta,
  onModifica,
  onElimina,
}: {
  p: PuntoMappa;
  nostro: boolean;
  onCiAndiamo: (acceso: boolean) => void;
  onSposta: () => void;
  onModifica: () => void;
  onElimina: () => void;
}) {
  const t = useT();
  const [elimina, setElimina] = useState(false);
  return (
    <div className="mt-4 grid gap-1.5">
      <p className="px-1 text-xs text-mist">{t("Per il vostro diving")}</p>
      {p.nascosto ? (
        <p className="rounded-2xl border border-warning/60 bg-warning/10 px-3 py-2.5 text-sm text-warning">
          {t("Da confermare: i sub non lo vedono ancora. Se ci andate, toccate «Ci andiamo» e diventa visibile.")}
        </p>
      ) : null}
      {nostro ? (
        <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-lagoon/60 bg-lagoon/10 px-3 text-sm">
          <span className="flex-1 font-medium text-lagoon">{t("✓ Ci andiamo")}</span>
          <button type="button" className="min-h-11 px-2 text-xs text-mist underline underline-offset-4" onClick={() => onCiAndiamo(false)}>
            {t("Non ci andiamo più")}
          </button>
        </div>
      ) : (
        <button type="button" className="min-h-12 rounded-full bg-lagoon text-sm font-semibold text-ink" onClick={() => onCiAndiamo(true)}>
          {t("Ci andiamo")}
        </button>
      )}
      <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={onSposta}>
        {t("Sposta il punto")}<span aria-hidden>›</span>
      </button>
      <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={onModifica}>
        {t("Correggi le informazioni")}<span aria-hidden>›</span>
      </button>
      {p.mio ? (
        elimina ? (
          <div className="rounded-2xl border border-danger/60 p-3 text-sm">
            <p>{t("Eliminare «{nome}»? Sparisce per tutti.", { nome: p.nome })}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="min-h-11 flex-1 rounded-full border border-line" onClick={() => setElimina(false)}>{t("Annulla")}</button>
              <button type="button" className="min-h-11 flex-1 rounded-full bg-danger font-medium text-white" onClick={onElimina}>{t("Elimina")}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="mx-auto mt-1 block min-h-11 px-3 text-sm text-danger underline underline-offset-4" onClick={() => setElimina(true)}>
            {t("Elimina il punto")}
          </button>
        )
      ) : null}
    </div>
  );
}

const ENTRATE_SCELTA: { valore: string; nome: string }[] = [
  { valore: "barca", nome: "da barca" },
  { valore: "riva", nome: "da riva" },
  { valore: "entrambe", nome: "da riva e da barca" },
];
const ASSETTI_SCELTA: { valore: string; nome: string }[] = [
  { valore: "dritto", nome: "Dritto" },
  { valore: "inclinato", nome: "Inclinato" },
  { valore: "capovolto", nome: "Capovolto" },
  { valore: "spezzato", nome: "Spezzato in due" },
  { valore: "pezzi", nome: "A pezzi" },
];

type ModuloAperto = { punto: PuntoMappa | null; lat: number; lon: number; gps: boolean };

function ModuloPunto({
  modulo,
  titolare,
  come,
  onFatto,
  onApri,
}: {
  modulo: ModuloAperto;
  titolare: boolean;
  come?: "gestore";
  onFatto: (id: number, messaggio: string) => void;
  onApri: (id: number) => void;
}) {
  const t = useT();
  const p = modulo.punto;
  const nomeLibero = !p || Boolean(p.mio);
  const [nome, setNome] = useState(p?.nome ?? "");
  const [forma, setForma] = useState<FormaPunto | null>(p?.forma ?? null);
  const [min, setMin] = useState(p?.min != null ? String(p.min) : "");
  const [max, setMax] = useState(p?.max != null ? String(p.max) : "");
  const [entrata, setEntrata] = useState(p?.entrata ?? "");
  const [assetto, setAssetto] = useState(p?.assetto ?? "");
  const [grotta, setGrotta] = useState(Boolean(p?.grotta));
  const [gorgonie, setGorgonie] = useState(Boolean(p?.gorgonie));
  const [posidonia, setPosidonia] = useState(Boolean(p?.posidonia));
  const [note, setNote] = useState(p?.note ?? "");
  const [cose, setCose] = useState<string[]>(p?.cose ?? []);
  const [specieTipiche, setSpecieTipiche] = useState<string[]>(p?.specieTipiche ?? []);
  const [doppioni, setDoppioni] = useState<DoppioneVicino[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [invio, setInvio] = useState(false);
  const [cerco, setCerco] = useState(false);
  const [trovate, setTrovate] = useState<string | null>(null);

  // «Cerca info in rete»: riempie solo i campi trovati; il diving controlla prima di salvare.
  async function cercaInfo() {
    setCerco(true);
    setErrore(null);
    setTrovate(null);
    try {
      const info = await cercaInfoPunto({ data: p ? { id: p.id } : { nome, lat: modulo.lat, lon: modulo.lon } });
      if (!info.trovato) {
        setTrovate(t("Non ho trovato pagine su questo punto: compilatelo voi."));
        return;
      }
      let n = 0;
      if (info.forma) { setForma(info.forma); n++; }
      if (info.min != null) { setMin(String(info.min)); n++; }
      if (info.max != null) { setMax(String(info.max)); n++; }
      if (info.entrata) { setEntrata(info.entrata); n++; }
      if (info.assetto) { setAssetto(info.assetto); n++; }
      if (info.grotta != null) { setGrotta(info.grotta); n++; }
      if (info.gorgonie != null) { setGorgonie(info.gorgonie); n++; }
      if (info.posidonia != null) { setPosidonia(info.posidonia); n++; }
      if (info.note && !note.trim()) { setNote(info.note); n++; }
      setTrovate(n ? t("Ho compilato {n} campi con quello che ho trovato in rete: controllateli prima di salvare.", { n }) : t("Non ho trovato pagine su questo punto: compilatelo voi."));
    } catch (reason) {
      setTrovate(messaggioErrore(reason, "Non ho trovato niente adesso. Riprova tra poco."));
    } finally {
      setCerco(false);
    }
  }

  const numero = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  const svg = useMemo(
    () =>
      forma
        ? (disegnoFondale({ forma, min: numero(min), max: numero(max), assetto, grotta, gorgonie, posidonia, entrata, note, quote: p?.quote ?? null, cose }) as string)
        : "",
    [forma, min, max, assetto, grotta, gorgonie, posidonia, entrata, note, cose, p],
  );

  async function salva(anche = false) {
    if (!forma) {
      setErrore(t("Scegli il tipo di punto."));
      return;
    }
    setInvio(true);
    setErrore(null);
    const campi = { forma, min: numero(min), max: numero(max), entrata, assetto, grotta, gorgonie, posidonia, note, cose, specieTipiche };
    try {
      if (p) {
        await modificaPunto({ data: { id: p.id, nome, ...campi, come } });
        onFatto(p.id, t("Informazioni salvate."));
      } else {
        const risposta = await creaPunto({ data: { nome, ...campi, lat: modulo.lat, lon: modulo.lon, gps: modulo.gps, anche, come } });
        if (risposta.id == null) setDoppioni(risposta.doppioni);
        else onFatto(risposta.id, t("Punto creato: i sub lo vedono già."));
      }
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non salvato. Riprova."));
    } finally {
      setInvio(false);
    }
  }

  const chip = (acceso: boolean) => `min-h-11 rounded-full border px-3 text-sm ${acceso ? "border-lagoon bg-lagoon/20" : "border-line"}`;
  const campo = "min-h-11 w-full rounded-xl border border-line bg-abyss/40 px-3 text-sm outline-none focus-visible:border-lagoon";

  if (doppioni) {
    return (
      <div className="pb-2">
        <p className="px-1 text-sm">{t("Qui vicino c'è già:")}</p>
        <div className="mt-2 grid gap-1.5">
          {doppioni.map((d) => (
            <button key={d.id} type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={() => onApri(d.id)}>
              <span>{d.nome}<span className="block text-xs text-mist">{d.metri < 15 ? t("proprio qui") : t("a {m} m", { m: d.metri })}</span></span>
              <span className="text-xs text-lagoon">{t("Apri")}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 px-1 text-xs text-mist">{t("Se è lo stesso punto, apritelo e spostatelo invece di crearne un altro.")}</p>
        {errore ? <Errore className="mt-2 px-1 text-sm">{errore}</Errore> : null}
        <div className="mt-3 flex gap-2">
          <button type="button" className="min-h-11 flex-1 rounded-full border border-line text-sm" onClick={() => setDoppioni(null)}>{t("Indietro")}</button>
          <button type="button" disabled={invio} className="min-h-11 flex-1 rounded-full bg-lagoon text-sm font-semibold text-ink disabled:opacity-50" onClick={() => void salva(true)}>{t("È un altro punto: crealo")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3 pb-2">
      {!p ? <p className="-mt-2 px-1 text-xs text-mist">{modulo.gps ? t("Posizione presa col GPS del telefono.") : t("Posizione scelta sulla mappa.")}</p> : null}
      <label className="grid gap-1 text-xs text-mist">
        {t("Nome")}
        {nomeLibero ? (
          <input value={nome} onChange={(e) => setNome(e.target.value.slice(0, 80))} placeholder={t("Es. Secca della Madonna")} className={campo} />
        ) : (
          <span className="px-1 text-sm text-current">{p?.nome} <span className="block text-xs text-mist">{t("Il nome lo cambia solo il diving che ha creato il punto.")}</span></span>
        )}
      </label>
      {titolare ? (
        <div>
          <button type="button" disabled={cerco || (!p && nome.trim().length < 3)} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-lagoon/60 px-3 text-sm text-lagoon disabled:opacity-50" onClick={() => void cercaInfo()}>
            <Search className="size-4" aria-hidden />
            {cerco ? t("Cerco in rete…") : t("Cerca info in rete")}
          </button>
          {trovate ? <p className="mt-1 px-1 text-xs text-warning">{trovate}</p> : <p className="mt-1 px-1 text-xs text-mist">{t("Solo per il titolare: l'IA legge cosa c'è in rete e propone i campi.")}</p>}
        </div>
      ) : null}
      <div>
        <p className="px-1 text-xs text-mist">{t("Tipo")}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(Object.keys(TIPO) as FormaPunto[]).map((f) => (
            <button key={f} type="button" aria-pressed={forma === f} className={`flex items-center gap-1.5 ${chip(forma === f)}`} onClick={() => setForma(f)}>
              <span className="size-2 rounded-full" style={{ background: COLORI[f] }} />
              {t(TIPO[f])}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-xs text-mist">
          {t("Minima, m")}
          <input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))} className={campo} />
        </label>
        <label className="grid gap-1 text-xs text-mist">
          {t("Massima, m")}
          <input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))} className={campo} />
        </label>
      </div>
      <div>
        <p className="px-1 text-xs text-mist">{t("Come si entra")}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {ENTRATE_SCELTA.map((e) => (
            <button key={e.valore} type="button" aria-pressed={entrata === e.valore} className={chip(entrata === e.valore)} onClick={() => setEntrata(entrata === e.valore ? "" : e.valore)}>
              {t(e.nome)}
            </button>
          ))}
        </div>
      </div>
      {forma === "relitto" ? (
        <div>
          <p className="px-1 text-xs text-mist">{t("Com'è il relitto")}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ASSETTI_SCELTA.map((a) => (
              <button key={a.valore} type="button" aria-pressed={assetto === a.valore} className={chip(assetto === a.valore)} onClick={() => setAssetto(assetto === a.valore ? "" : a.valore)}>
                {t(a.nome)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div>
        <p className="px-1 text-xs text-mist">{t("Cosa c'è sul fondale")}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={grotta} className={chip(grotta)} onClick={() => setGrotta(!grotta)}>{t("Grotta")}</button>
          <button type="button" aria-pressed={cose.includes("arco")} className={chip(cose.includes("arco"))} onClick={() => setCose(gira(cose, "arco"))}>{t(COSA.arco)}</button>
          <button type="button" aria-pressed={gorgonie} className={chip(gorgonie)} onClick={() => setGorgonie(!gorgonie)}>{t("Gorgonie")}</button>
          <button type="button" aria-pressed={posidonia} className={chip(posidonia)} onClick={() => setPosidonia(!posidonia)}>{t("Posidonia")}</button>
          {COSE_FONDALE.filter((c) => c !== "arco").map((c) => (
            <button key={c} type="button" aria-pressed={cose.includes(c)} className={chip(cose.includes(c))} onClick={() => setCose(gira(cose, c))}>{t(COSA[c])}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="px-1 text-xs text-mist">{t("Com'è")}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {COSE_COME.map((c) => (
            <button key={c} type="button" aria-pressed={cose.includes(c)} className={chip(cose.includes(c))} onClick={() => setCose(gira(cose, c))}>{t(COSA[c])}</button>
          ))}
        </div>
      </div>
      <SpecieTipiche scelte={specieTipiche} onCambia={setSpecieTipiche} />
      <label className="grid gap-1 text-xs text-mist">
        {t("Note per i sub")}
        <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 600))} rows={3} placeholder={t("Cosa si vede, dove si ormeggia, a cosa fare attenzione.")} className="w-full rounded-xl border border-line bg-abyss/40 px-3 py-2 text-sm outline-none focus-visible:border-lagoon" />
      </label>
      {svg ? (
        <div>
          <p className="px-1 text-xs text-mist">{t("Come lo vedranno i sub")}</p>
          <div className="mt-1 overflow-hidden rounded-2xl border border-line">
            <svg viewBox="0 0 340 150" className="block h-auto w-full" role="img" aria-label={t("Disegno del fondale, indicativo")} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
        </div>
      ) : null}
      {errore ? <Errore className="px-1 text-sm">{errore}</Errore> : null}
      <button type="button" disabled={invio || (nomeLibero && nome.trim().length < 3) || !forma} className="min-h-12 rounded-full bg-lagoon text-sm font-semibold text-ink disabled:opacity-50" onClick={() => void salva()}>
        {p ? t("Salva le correzioni") : t("Crea il punto")}
      </button>
    </div>
  );
}

// Passo 3: nella scheda, i comandi del gestore (qualsiasi punto, anche il nome).
function ParteGestore({
  p,
  onSposta,
  onModifica,
  onVisibile,
  onElimina,
}: {
  p: PuntoMappa;
  onSposta: () => void;
  onModifica: () => void;
  onVisibile: (visibile: boolean) => void;
  onElimina: () => void;
}) {
  const t = useT();
  const [elimina, setElimina] = useState(false);
  return (
    <div className="mt-4 grid gap-1.5">
      <p className="px-1 text-xs text-lagoon">{t("Gestore")}</p>
      {p.nascosto ? (
        <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-warning/60 bg-warning/10 px-3 text-sm">
          <span className="flex-1 text-warning">{t("Nascosto ai sub")}</span>
          <button type="button" className="min-h-11 rounded-full bg-lagoon px-3 text-xs font-semibold text-ink" onClick={() => onVisibile(true)}>{t("Mostralo")}</button>
        </div>
      ) : (
        <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={() => onVisibile(false)}>
          {t("Nascondi ai sub")}<span aria-hidden>›</span>
        </button>
      )}
      <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={onSposta}>
        {t("Sposta il punto")}<span aria-hidden>›</span>
      </button>
      <button type="button" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-left text-sm" onClick={onModifica}>
        {t("Correggi le informazioni")}<span aria-hidden>›</span>
      </button>
      <Link to="/punti-gestore" search={{ punto: p.id }} className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-sm">
        {t("Storico di questo punto")}<span aria-hidden>›</span>
      </Link>
      {elimina ? (
        <div className="rounded-2xl border border-danger/60 p-3 text-sm">
          <p>{t("Eliminare «{nome}»? Sparisce per tutti. Potrai rimetterlo dallo storico.", { nome: p.nome })}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-full border border-line" onClick={() => setElimina(false)}>{t("Annulla")}</button>
            <button type="button" className="min-h-11 flex-1 rounded-full bg-danger font-medium text-white" onClick={onElimina}>{t("Elimina")}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="mx-auto mt-1 block min-h-11 px-3 text-sm text-danger underline underline-offset-4" onClick={() => setElimina(true)}>
          {t("Elimina il punto")}
        </button>
      )}
    </div>
  );
}

/** Nella scheda del punto: le specie tipiche scelte dal diving (finché «Visti qui» non ha abbastanza logbook). */
function SpecieDelPunto({ ids }: { ids: string[] }) {
  const t = useT();
  const cat = useCatalogo();
  const nomi = ids.map((id) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id)).filter((s) => s != null);
  return (
    <div className="mt-4">
      <p className="px-1 text-xs text-mist">{t("Specie tipiche · secondo il diving")}</p>
      <ul className="mt-1 grid gap-1">
        {(cat ? nomi : []).map((s) => (
          <li key={s.id} className="flex items-baseline justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm">
            <span>{s.nomeComune}</span>
            <span className="truncate text-xs italic text-mist">{s.nomeScientifico}</span>
          </li>
        ))}
        {!cat ? <li className="px-1 text-sm text-mist">{t("Carico le specie…")}</li> : null}
      </ul>
    </div>
  );
}

/** Nel modulo del diving: fino a 5 specie tipiche dal catalogo Scubadex. */
function SpecieTipiche({ scelte, onCambia }: { scelte: string[]; onCambia: (ids: string[]) => void }) {
  const t = useT();
  const cat = useCatalogo();
  const [testo, setTesto] = useState("");
  const q = testo.trim().toLowerCase();
  const scheda = (id: string) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id);
  const trovate = q.length >= 2 && cat ? cat.CATALOGO_SCUBADEX.filter((s) => !scelte.includes(s.id) && `${s.nomeComune} ${s.nomeScientifico}`.toLowerCase().includes(q)).slice(0, 6) : [];
  const piene = scelte.length >= MAX_SPECIE_TIPICHE;
  return (
    <div>
      <p className="px-1 text-xs text-mist">{t("Specie tipiche (fino a 5)")}</p>
      <p className="px-1 text-xs leading-relaxed text-mist">{t("Quelle che i sub trovano quasi sempre. Poi le specie vere arriveranno dai logbook dei sub.")}</p>
      {scelte.length ? (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {scelte.map((id) => (
            <button key={id} type="button" className="min-h-11 rounded-full border border-lagoon bg-lagoon/20 px-3 text-sm" aria-label={t("Togli {nome}", { nome: scheda(id)?.nomeComune ?? id })} onClick={() => onCambia(scelte.filter((s) => s !== id))}>
              {scheda(id)?.nomeComune ?? id} <span aria-hidden>✕</span>
            </button>
          ))}
        </div>
      ) : null}
      {piene ? null : (
        <>
          <input value={testo} onChange={(e) => setTesto(e.target.value)} placeholder={t("Cerca una specie (es. cernia, polpo)")} className="mt-1.5 min-h-11 w-full rounded-full border border-line bg-abyss/40 px-4 text-sm outline-none focus-visible:border-lagoon" />
          {trovate.length ? (
            <ul className="mt-1 grid gap-1">
              {trovate.map((s) => (
                <li key={s.id}>
                  <button type="button" className="flex min-h-11 w-full items-baseline justify-between gap-3 rounded-xl border border-line px-3 text-left text-sm" onClick={() => { onCambia([...scelte, s.id]); setTesto(""); }}>
                    <span>{s.nomeComune}</span>
                    <span className="truncate text-xs italic text-mist">{s.nomeScientifico}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}
