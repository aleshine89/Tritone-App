// Chiara o scura, e testo grande. Le due scelte stanno sul telefono e valgono su tutta l'app.
// Lo stesso controllo gira anche prima dell'avvio, nello script di `__root.tsx`: se cambi le chiavi qui, cambiale lì.
const CHIAVE = "tritone-chiara";
const CHIAVE_GRANDE = "tritone-testo-grande";

/** «auto» = come il telefono. */
export type Tema = "auto" | "chiara" | "scura";

function leggi(chiave: string): string | null {
  try {
    return localStorage.getItem(chiave);
  } catch {
    return null;
  }
}

function scrivi(chiave: string, valore: string) {
  try {
    localStorage.setItem(chiave, valore);
  } catch {
    /* il telefono può bloccare la memoria locale */
  }
}

function telefonoChiaro(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches;
}

function applica(chiara: boolean) {
  document.documentElement.classList.toggle("chiara", chiara);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", chiara ? "#f4f7f5" : "#050d12");
}

/** La scelta salvata. Chi non ha mai scelto resta in scura, com'era. */
export function temaScelto(): Tema {
  const valore = leggi(CHIAVE);
  return valore === "1" ? "chiara" : valore === "auto" ? "auto" : "scura";
}

/** Se adesso l'app va mostrata in chiaro. */
export function temaChiaro(): boolean {
  const scelto = temaScelto();
  return scelto === "chiara" || (scelto === "auto" && telefonoChiaro());
}

export function impostaTema(tema: Tema) {
  scrivi(CHIAVE, tema === "chiara" ? "1" : tema === "auto" ? "auto" : "0");
  applica(temaChiaro());
}

/** Con «Come il telefono» l'app cambia insieme al telefono, anche mentre è aperta. Restituisce come smettere. */
export function seguiTelefono(): () => void {
  if (typeof matchMedia !== "function") return () => undefined;
  const media = matchMedia("(prefers-color-scheme: light)");
  const cambia = () => {
    if (temaScelto() === "auto") applica(media.matches);
  };
  // all'avvio rimette a posto anche il colore della barra del telefono
  applica(temaChiaro());
  media.addEventListener("change", cambia);
  return () => media.removeEventListener("change", cambia);
}

export function testoGrande(): boolean {
  return leggi(CHIAVE_GRANDE) === "1";
}

export function impostaTestoGrande(acceso: boolean) {
  scrivi(CHIAVE_GRANDE, acceso ? "1" : "0");
  document.documentElement.classList.toggle("grande", acceso);
}
