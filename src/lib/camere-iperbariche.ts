/**
 * I centri iperbarici italiani, dall'elenco della SIMSI (Società Italiana di Medicina Subacquea ed Iperbarica),
 * https://simsi.it/centri-iperbarici-italiani/ : dati dichiarati «aggiornati ad agosto 2026», letti il 1° gennaio 2027.
 *
 * Servono a proporre al titolare la camera iperbarica più vicina al diving. La sceglie e la corregge lui:
 * solo dopo finisce sul cartello delle emergenze. L'app non la stampa mai da sola.
 *
 * - Qui NON ci sono i quattro centri che nell'elenco dichiarano di non fare urgenze 24 ore su 24.
 * - `urgenze` è vero solo se il centro lo dichiara nell'elenco. Falso vuol dire «non dichiarato», non «no».
 * - I numeri sono copiati dall'elenco; dove l'elenco ha un refuso evidente il numero non c'è.
 * - Le coordinate sono quelle della città o dell'ospedale, arrotondate: bastano per dire qual è la più vicina.
 *
 * Per aggiornare: rileggere la pagina della SIMSI, cambiare le voci qui e la data («dati di agosto 2026»)
 * nella frase in fondo alla scelta (`components/camera-iperbarica.tsx`) e nella sua traduzione.
 */

export type TelefonoCamera = {
  numero: string;
  /** quando risponde o a chi (in italiano: passa da `t`), se l'elenco lo dice */
  quando?: string;
};

export type CameraIperbarica = {
  nome: string;
  luogo: string;
  telefoni: TelefonoCamera[];
  urgenze: boolean;
  /** in italiano: passa da `t` */
  nota?: string;
  lat: number;
  lon: number;
};

export type CameraVicina = CameraIperbarica & { km: number };

const GIORNO = "di giorno";
const NOTTE = "notte e festivi";

export const CAMERE_IPERBARICHE: CameraIperbarica[] = [
  // Piemonte, Lombardia
  { nome: "OTIP Ossigenoterapia Iperbarica Piemontese", luogo: "Torino", telefoni: [{ numero: "011 3978900" }], urgenze: true, lat: 45.04, lon: 7.65 },
  { nome: "Centro iperbarico I Cedri", luogo: "Fara Novarese (NO)", telefoni: [{ numero: "0321 818111" }], urgenze: true, lat: 45.55, lon: 8.46 },
  { nome: "Ospedale Niguarda, Medicina Iperbarica", luogo: "Milano", telefoni: [{ numero: "02 64442269" }], urgenze: true, lat: 45.51, lon: 9.19 },
  { nome: "I.L.M.I. Istituto Lombardo Medicina Iperbarica", luogo: "Milano", telefoni: [{ numero: "02 30332647" }], urgenze: true, lat: 45.47, lon: 9.21 },
  { nome: "Casa di cura Habilita", luogo: "Zingonia (BG)", telefoni: [{ numero: "035 4815515" }, { numero: "035 4815511" }], urgenze: true, lat: 45.6, lon: 9.6 },
  { nome: "Istituto Clinico Città di Brescia, servizio OTI", luogo: "Brescia", telefoni: [{ numero: "030 37101" }, { numero: "030 3710358", quando: "reparto" }], urgenze: true, lat: 45.54, lon: 10.2 },
  // Trentino-Alto Adige, Veneto, Friuli-Venezia Giulia
  { nome: "Centro Iperbarico Bolzano", luogo: "Bolzano", telefoni: [{ numero: "0471 932525" }], urgenze: false, lat: 46.5, lon: 11.35 },
  { nome: "Istituto Iperbarico", luogo: "Villafranca di Verona (VR)", telefoni: [{ numero: "045 6300300" }], urgenze: true, lat: 45.35, lon: 10.84 },
  { nome: "OTI Medicale", luogo: "Torri di Quartesolo (VI)", telefoni: [{ numero: "0444 380240" }], urgenze: true, lat: 45.52, lon: 11.62 },
  { nome: "ATiP Associazione Tecnici Iperbarici", luogo: "Padova", telefoni: [{ numero: "049 8070843" }], urgenze: true, lat: 45.41, lon: 11.88 },
  { nome: "O.T.I. Services", luogo: "Marghera (VE)", telefoni: [{ numero: "041 5381182" }], urgenze: true, lat: 45.47, lon: 12.22 },
  { nome: "Ospedale di Cattinara, Anestesia e Rianimazione", luogo: "Trieste", telefoni: [{ numero: "040 3994304", quando: "per le urgenze" }, { numero: "040 3994178" }], urgenze: true, lat: 45.63, lon: 13.83 },
  // Liguria, Emilia-Romagna, San Marino
  { nome: "Policlinico San Martino, Ossigenoterapia Iperbarica", luogo: "Genova", telefoni: [{ numero: "010 5558759" }, { numero: "010 5558757" }], urgenze: true, lat: 44.41, lon: 8.97 },
  { nome: "Ospedale di Vaio, Anestesia Rianimazione e OTI", luogo: "Fidenza (PR)", telefoni: [{ numero: "0524 515238" }, { numero: "0524 515239" }], urgenze: true, lat: 44.87, lon: 10.06 },
  { nome: "Centro Iperbarico Bologna", luogo: "Quarto Inferiore (BO)", telefoni: [{ numero: "051 6061240" }], urgenze: false, lat: 44.53, lon: 11.43 },
  { nome: "Centro Iperbarico Ravenna", luogo: "Ravenna", telefoni: [{ numero: "0544 500152" }], urgenze: true, lat: 44.42, lon: 12.2 },
  { nome: "Casa di cura Domus Medica", luogo: "San Marino", telefoni: [{ numero: "0549 999630" }], urgenze: false, lat: 43.94, lon: 12.45 },
  // Toscana
  { nome: "Ce.M.I.S. Centro di Medicina Iperbarica e Subacquea", luogo: "Massa", telefoni: [{ numero: "0585 834141" }], urgenze: false, lat: 44.04, lon: 10.14 },
  { nome: "Ospedale Santa Chiara, Terapia Iperbarica", luogo: "Pisa", telefoni: [{ numero: "050 992738" }], urgenze: false, lat: 43.72, lon: 10.4 },
  { nome: "Policlinico Careggi, Medicina Iperbarica", luogo: "Firenze", telefoni: [{ numero: "055 7949100" }], urgenze: false, lat: 43.8, lon: 11.25 },
  { nome: "Ospedale Misericordia, Ossigenoterapia Iperbarica", luogo: "Grosseto", telefoni: [{ numero: "0564 485258" }], urgenze: false, lat: 42.78, lon: 11.12 },
  { nome: "Ospedale Elbano, Centro Iperbarico", luogo: "Portoferraio (LI)", telefoni: [{ numero: "0565 938511" }], urgenze: false, lat: 42.81, lon: 10.32 },
  // Marche, Lazio, Molise
  { nome: "Iperbarica Adriatica", luogo: "Fano (PU)", telefoni: [{ numero: "0721 825578" }], urgenze: false, lat: 43.84, lon: 13.02 },
  { nome: "Centro Iperbarico MAU", luogo: "Porto Sant'Elpidio (FM)", telefoni: [{ numero: "0734 904715" }], urgenze: false, lat: 43.26, lon: 13.76 },
  { nome: "Policlinico Umberto I, Anestesia e Rianimazione", luogo: "Roma", telefoni: [{ numero: "06 49970424", quando: GIORNO }, { numero: "06 49978024", quando: NOTTE }], urgenze: true, lat: 41.91, lon: 12.51 },
  { nome: "Centro Iperbarico Molisano", luogo: "Larino (CB)", telefoni: [{ numero: "0874 827443" }, { numero: "0874 827444" }], urgenze: false, lat: 41.8, lon: 14.91 },
  // Campania
  { nome: "Ospedale Cardarelli", luogo: "Napoli", telefoni: [{ numero: "081 7474102" }, { numero: "081 7474098" }], urgenze: true, lat: 40.86, lon: 14.23 },
  { nome: "Ospedale Santobono", luogo: "Napoli", telefoni: [{ numero: "081 2205790" }], urgenze: true, lat: 40.85, lon: 14.23 },
  { nome: "Policlinico Federico II", luogo: "Napoli", telefoni: [{ numero: "081 7464284" }, { numero: "081 7463548" }], urgenze: false, lat: 40.86, lon: 14.22 },
  { nome: "Centro IPAR", luogo: "Napoli, Soccavo", telefoni: [{ numero: "081 7282692" }], urgenze: false, lat: 40.84, lon: 14.19 },
  { nome: "IPER, Centri di Medicina Iperbarica", luogo: "Pozzuoli (NA)", telefoni: [{ numero: "081 5269339" }], urgenze: false, lat: 40.82, lon: 14.12 },
  { nome: "Clinica Villa dei Fiori", luogo: "Acerra (NA)", telefoni: [{ numero: "081 3190310" }], urgenze: false, lat: 40.95, lon: 14.37 },
  { nome: "Ospedale San Giovanni di Dio e Ruggi d'Aragona", luogo: "Salerno", telefoni: [{ numero: "089 672756" }, { numero: "089 673387" }], urgenze: true, lat: 40.66, lon: 14.8 },
  { nome: "Ce.M.S.I.", luogo: "Salerno", telefoni: [{ numero: "089 791323" }], urgenze: false, lat: 40.68, lon: 14.76 },
  // Puglia
  { nome: "Ospedale San Paolo, Medicina Iperbarica", luogo: "Bari", telefoni: [{ numero: "080 5843480" }], urgenze: false, lat: 41.12, lon: 16.8 },
  { nome: "Centro Ospedaliero Militare, Medicina Iperbarica", luogo: "Taranto", telefoni: [{ numero: "099 7750210" }], urgenze: false, lat: 40.47, lon: 17.24 },
  { nome: "Centro iperbarico NIKE", luogo: "Lecce", telefoni: [{ numero: "0832 352992" }], urgenze: false, lat: 40.35, lon: 18.17 },
  { nome: "Ospedale Sacro Cuore di Gesù, Medicina Iperbarica", luogo: "Gallipoli (LE)", telefoni: [{ numero: "0833 270738" }], urgenze: false, lat: 40.06, lon: 17.99 },
  // Sicilia
  { nome: "Azienda Ospedaliera Papardo, Centro Iperbarico", luogo: "Messina", telefoni: [{ numero: "090 3992745" }], urgenze: true, lat: 38.26, lon: 15.6 },
  { nome: "Policlinico Universitario, Medicina Iperbarica", luogo: "Messina, Gazzi", telefoni: [{ numero: "090 2212805" }], urgenze: false, lat: 38.17, lon: 15.54 },
  { nome: "Ospedale Civile, Medicina Iperbarica", luogo: "Lipari (ME)", telefoni: [{ numero: "090 9885246" }, { numero: "090 9885257" }], urgenze: false, lat: 38.47, lon: 14.95 },
  { nome: "Ospedale Cannizzaro, Centro Iperbarico", luogo: "Catania", telefoni: [{ numero: "095 7264611" }, { numero: "095 7264911" }], urgenze: false, lat: 37.54, lon: 15.11 },
  { nome: "Ospedale Umberto I, Anestesia e Rianimazione", luogo: "Siracusa", telefoni: [{ numero: "0931 724398" }], urgenze: true, lat: 37.07, lon: 15.28 },
  { nome: "Policlinico Paolo Giaccone, camera iperbarica", luogo: "Palermo", telefoni: [{ numero: "091 6552722" }, { numero: "091 6552729" }], urgenze: false, lat: 38.1, lon: 13.36 },
  { nome: "Ospedale Civico, Ossigenoterapia Iperbarica", luogo: "Palermo", telefoni: [{ numero: "091 6665104" }], urgenze: false, lat: 38.1, lon: 13.36 },
  { nome: "Ospedale di Partinico, Centro Iperbarico", luogo: "Partinico (PA)", telefoni: [{ numero: "091 7031168", quando: GIORNO }, { numero: "091 7031205", quando: NOTTE }], urgenze: true, lat: 38.05, lon: 13.12 },
  { nome: "Poliambulatorio di Ustica, Terapia Iperbarica", luogo: "Ustica (PA)", telefoni: [{ numero: "091 8449630" }], urgenze: false, lat: 38.71, lon: 13.19 },
  { nome: "Ospedale S. Antonio Abate, Terapia Iperbarica", luogo: "Trapani", telefoni: [{ numero: "0923 809475" }], urgenze: false, lat: 38.02, lon: 12.54 },
  { nome: "Servizio di Terapia Iperbarica A.S.L.", luogo: "Favignana (TP)", telefoni: [{ numero: "0923 92283" }], urgenze: false, lat: 37.93, lon: 12.33 },
  { nome: "Ospedale Nagar, Terapia Iperbarica", luogo: "Pantelleria (TP)", telefoni: [{ numero: "0923 911844" }], urgenze: false, lat: 36.83, lon: 11.95 },
  { nome: "Ospedale Giovanni Paolo II, camera iperbarica", luogo: "Sciacca (AG)", telefoni: [{ numero: "0925 962346", quando: GIORNO }, { numero: "0925 962559", quando: NOTTE }], urgenze: false, lat: 37.51, lon: 13.08 },
  { nome: "Poliambulatorio di Lampedusa, Terapia Iperbarica", luogo: "Lampedusa (AG)", telefoni: [{ numero: "091 7037917" }], urgenze: false, nota: "Aperta dal 1° maggio al 31 ottobre.", lat: 35.5, lon: 12.61 },
  // Sardegna
  { nome: "Ospedale Paolo Merlo", luogo: "La Maddalena (SS)", telefoni: [{ numero: "0789 791200" }], urgenze: false, lat: 41.21, lon: 9.41 },
  { nome: "Centro Iperbarico Sassarese", luogo: "Sassari", telefoni: [{ numero: "079 310514" }], urgenze: false, lat: 40.73, lon: 8.56 },
  { nome: "Ospedale Marino, Rianimazione e Medicina Iperbarica", luogo: "Cagliari", telefoni: [{ numero: "070 6094424", quando: GIORNO }, { numero: "070 6094345", quando: NOTTE }], urgenze: false, lat: 39.21, lon: 9.16 },
];

/** Chilometri in linea d'aria tra due punti. */
export function distanzaKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const rad = Math.PI / 180;
  const dLat = (latB - latA) * rad;
  const dLon = (lonB - lonA) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(latA * rad) * Math.cos(latB * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Oltre questa distanza in linea d'aria non si propone niente: il diving è lontano dall'Italia. */
export const TROPPO_LONTANA_KM = 400;

/**
 * Le camere da proporre a chi sta in quel punto: le tre più vicine e, se tra quelle non ce n'è una che dichiara
 * le urgenze 24 ore su 24, anche la più vicina che le dichiara. In ordine di distanza.
 */
export function camereVicine(lat: number, lon: number): CameraVicina[] {
  const tutte = CAMERE_IPERBARICHE.map((camera) => ({ ...camera, km: Math.round(distanzaKm(lat, lon, camera.lat, camera.lon)) }))
    .filter((camera) => camera.km <= TROPPO_LONTANA_KM)
    .sort((a, b) => a.km - b.km);
  const prime = tutte.slice(0, 3);
  if (!prime.some((camera) => camera.urgenze)) {
    const conUrgenze = tutte.find((camera) => camera.urgenze);
    if (conUrgenze) prime.push(conUrgenze);
  }
  return prime;
}

/** I numeri in una riga, come vanno sul cartello: «0544 500152» oppure «di giorno 06 49970424 · notte e festivi 06 49978024». */
export function telefoniInRiga(camera: CameraIperbarica, t: (testo: string) => string = (testo) => testo): string {
  return camera.telefoni.map((voce) => (voce.quando ? `${t(voce.quando)} ${voce.numero}` : voce.numero)).join(" · ");
}

/** I pezzi del telefono salvato («di giorno 06 49970424 · notte e festivi 06 49978024»), ognuno col numero da chiamare. */
export function numeriDaChiamare(telefono: string): { testo: string; tel: string | null }[] {
  return telefono
    .split("·")
    .map((pezzo) => pezzo.trim())
    .filter(Boolean)
    .map((testo) => {
      const trovato = /\+?\d[\d\s./-]{3,}\d/.exec(testo);
      if (!trovato) return { testo, tel: null };
      const cifre = trovato[0].replace(/[^\d+]/g, "");
      return { testo, tel: `tel:${cifre.startsWith("+") ? cifre : `+39${cifre}`}` };
    });
}

/** Il nome come va sul cartello: «Centro Iperbarico Ravenna, Ravenna». */
export function nomeConLuogo(camera: CameraIperbarica): string {
  return `${camera.nome}, ${camera.luogo}`;
}

/** Cerca nell'elenco per città o nome, senza badare a maiuscole e accenti. */
export function cercaCamere(q: string): CameraIperbarica[] {
  const piega = (testo: string) =>
    testo
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const cerca = piega(q.trim());
  if (cerca.length < 2) return [];
  return CAMERE_IPERBARICHE.filter((camera) => piega(`${camera.luogo} ${camera.nome}`).includes(cerca));
}
