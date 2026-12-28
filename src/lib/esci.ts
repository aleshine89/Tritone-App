import { signOut } from "@/lib/auth/client";
import { copiaLocale, tutteLeChiavi, togliTutteLeChiavi } from "@/lib/cifrario";
import { tOra } from "@/lib/i18n";
import { chiedi } from "@/components/chiedi";
import { chiudiNellaCassaforte } from "@/lib/cassaforte";

/**
 * Uscire dall'account (gruppo 3): prima di salutare il telefono si dimentica di chi è uscito.
 * Via le chiavi dei documenti, l'anagrafica, le copie dei moduli a metà e l'elenco del logbook,
 * così chi entra dopo sullo stesso telefono non trova niente. Le chiavi restano solo chiuse nella
 * cassaforte del telefono (cassaforte.ts, 18/12/2026): chi rientra con lo stesso account le ritrova senza codice.
 * Altrove (o dopo «Togli le mie chiavi da questo telefono») si ritrovano col codice di recupero.
 * Restano solo le cose non ancora inviate (immersioni in coda, registro con dati da mandare).
 */

export const ESCI_ANNULLATO = "Uscita annullata.";

function datiDaInviare(valore: string | null): boolean {
  if (!valore) return false;
  try {
    const memoria = JSON.parse(valore) as { coda?: unknown; daInviare?: unknown[] };
    return Boolean(memoria.coda) || (Array.isArray(memoria.daInviare) && memoria.daInviare.length > 0);
  } catch {
    return false;
  }
}

/** Toglie dal telefono i dati della persona che esce. */
export function pulisciTelefono() {
  if (typeof localStorage === "undefined") return;
  togliTutteLeChiavi();
  const via: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key === "tritone-anagrafica" || key === "tritone-sessione-nota" || key === "tritone-utente-noto" || key.startsWith("tritone-modulo-") || key.startsWith("tritone-logbook-elenco-") || key.startsWith("tritone-logbook-bozza-") || key.startsWith("tritone-chiavi-")) via.push(key);
    else if (key.startsWith("tritone-registro-") && !datiDaInviare(localStorage.getItem(key))) via.push(key);
  }
  for (const key of via) localStorage.removeItem(key);
  try {
    sessionStorage.removeItem("tritone-pezzo-attrezzatura");
  } catch {
    /* niente */
  }
}

/**
 * Al posto di signOut. Prima chiude le chiavi nella cassaforte del telefono. Se non riesce (rete giù)
 * o se non si vuole (senzaCassaforte), e il codice di recupero non è mai stato salvato,
 * prima avvisa: chi annulla resta dentro e gli si apre la schermata del codice.
 */
export async function esci(redirectTo = "/", opzioni: { senzaDomanda?: boolean; userId?: string; senzaCassaforte?: boolean } = {}): Promise<void> {
  const inCassaforte = !opzioni.senzaCassaforte && typeof window !== "undefined" && tutteLeChiavi().length > 0 ? await chiudiNellaCassaforte() : false;
  if (!inCassaforte && !opzioni.senzaDomanda && typeof window !== "undefined" && tutteLeChiavi().length) {
    const salvato = opzioni.userId ? Boolean(copiaLocale(opzioni.userId)?.salvato) : soloCopiaSalvata();
    if (!salvato) {
      const ok = await chiedi({
        testo: tOra("Uscire senza il codice di recupero? Non l'hai ancora salvato. Uscendo, le chiavi dei tuoi documenti si cancellano da questo telefono e senza il codice non si riaprono più."),
        si: tOra("Esci lo stesso"),
        no: tOra("Resto e salvo il codice"),
        grave: true,
      });
      if (!ok) {
        window.dispatchEvent(new CustomEvent("tritone-chiavi-apri", { detail: "crea" }));
        throw new Error(ESCI_ANNULLATO);
      }
    }
  }
  pulisciTelefono();
  await signOut(redirectTo);
}

function soloCopiaSalvata(): boolean {
  try {
    const parsed = JSON.parse(localStorage.getItem("tritone-copia-chiavi") ?? "null") as { salvato?: boolean } | null;
    return Boolean(parsed?.salvato);
  } catch {
    return false;
  }
}
