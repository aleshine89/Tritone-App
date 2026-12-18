import { aggiungiChiavi, copiaLocale, salvaCopiaLocale, tutteLeChiavi, type CopiaLocale } from "@/lib/cifrario";
import { apriCassaforte, chiudiCassaforte, creaIdTelefono } from "@/lib/copia-chiavi";
import { chiaveCassaforte, togliCassaforte } from "@/lib/chiavi.functions";

/**
 * Cassaforte del telefono (18/12/2026). Chi esce e rientra sullo stesso telefono non riscrive il codice.
 * - Uscendo: le chiavi (e la chiave della copia di sicurezza) si chiudono con la chiave di questo telefono,
 *   che sta solo sul server; sul telefono resta solo il testo chiuso, sotto «tritone-cassaforte-<persona>».
 * - Rientrando con lo stesso account: il server ridà la chiave, le chiavi tornano, la cassaforte si svuota.
 * - Un'altra persona sullo stesso telefono non la apre: il server le dà solo la sua chiave.
 * - «Togli le mie chiavi da questo telefono»: il server cancella la chiave, il telefono il testo chiuso.
 */

const ID_TELEFONO = "tritone-telefono-id";
const PREFISSO = "tritone-cassaforte-";

function idTelefono(): string {
  let id = localStorage.getItem(ID_TELEFONO) ?? "";
  if (!/^[a-f0-9]{32}$/.test(id)) {
    id = creaIdTelefono();
    localStorage.setItem(ID_TELEFONO, id);
  }
  return id;
}

/** C'è una cassaforte di questa persona su questo telefono? */
export function cassaforteSulTelefono(userId: string): boolean {
  try {
    return Boolean(userId && localStorage.getItem(PREFISSO + userId));
  } catch {
    return false;
  }
}

/**
 * Prima di uscire: chiude le chiavi nella cassaforte. Vero se è riuscito (o se non c'era niente da chiudere).
 * Serve la sessione ancora aperta: va chiamata prima di signOut.
 */
export async function chiudiNellaCassaforte(): Promise<boolean> {
  if (typeof localStorage === "undefined") return false;
  const chiavi = tutteLeChiavi();
  if (!chiavi.length) return true;
  try {
    const { chiave, userId } = await chiaveCassaforte({ data: { telefonoId: idTelefono(), crea: true } });
    if (!chiave || !userId) return false;
    const testo = await chiudiCassaforte<CopiaLocale>(chiave, { userId, chiavi, copia: copiaLocale(userId) });
    localStorage.setItem(PREFISSO + userId, testo);
    return true;
  } catch {
    return false;
  }
}

/** Appena entrati: se su questo telefono c'è la cassaforte di questa persona, rimette le chiavi. Vero se le ha rimesse. */
export async function apriLaCassaforte(userId: string): Promise<boolean> {
  if (typeof localStorage === "undefined" || !userId) return false;
  const testo = localStorage.getItem(PREFISSO + userId);
  if (!testo) return false;
  let chiave: string | null;
  try {
    chiave = (await chiaveCassaforte({ data: { telefonoId: idTelefono(), crea: false } })).chiave;
  } catch {
    return false; // rete giù: si riprova al prossimo avvio
  }
  if (!chiave) {
    // la chiave sul server non c'è più (tolta dal Profilo o scaduta): il testo chiuso non serve più
    localStorage.removeItem(PREFISSO + userId);
    return false;
  }
  try {
    const aperta = await apriCassaforte<CopiaLocale>(chiave, testo, userId);
    if (aperta.copia && aperta.copia.userId === userId && !copiaLocale(userId)) salvaCopiaLocale(aperta.copia);
    if (aperta.chiavi.length) aggiungiChiavi(aperta.chiavi);
    localStorage.removeItem(PREFISSO + userId);
    return aperta.chiavi.length > 0;
  } catch {
    // testo rovinato o chiave cambiata: resta il codice di recupero
    localStorage.removeItem(PREFISSO + userId);
    return false;
  }
}

/** «Togli le mie chiavi da questo telefono»: dopo, uscendo, le chiavi non restano. */
export async function dimenticaQuestoTelefono(userId: string): Promise<void> {
  await togliCassaforte({ data: { telefonoId: idTelefono() } });
  try {
    localStorage.removeItem(PREFISSO + userId);
  } catch {
    /* niente */
  }
}
