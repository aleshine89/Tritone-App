import type { FormDef } from "@/lib/forms";

/**
 * Versioni dei moduli firmati (26/12/2026, suo «Ok modifica tutto», chat Programmo; CAD art. 20 c. 1-bis).
 * Un modulo inviato è firmato col dito: vale come prova solo se si sa cosa c'era scritto quando è stato firmato.
 * Per questo ogni invio e ogni correzione lasciano una riga in `scheda_versioni` (migrations/0101), e quando
 * arriva una correzione il contenuto di prima resta conservato lì.
 *
 * Qui solo le parti pure (provate in scheda-versioni.test.ts): il testo su cui si calcola l'impronta.
 */

/** «invio» = l'ha inviato chi l'ha compilato; «correzione» = cambiato dopo l'invio; «trovata» = inviato prima del 26/12/2026, com'era alla prima correzione. */
export type MotivoVersione = "invio" | "correzione" | "trovata";

/** Una versione di prima, conservata: si può riaprire per leggerla. */
export type VersionePrima = { numero: number; motivo: MotivoVersione; salvataIl: string };

/**
 * Il testo su cui si calcola l'impronta SHA-256 del contenuto: le chiavi in ordine alfabetico, una coppia per riga,
 * scritte in JSON. Chiunque, rifacendo il conto sugli stessi dati, ritrova la stessa impronta.
 * L'impronta fotografa il contenuto com'era salvato in quel momento: se poi le buste chiuse vengono richiuse
 * con una chiave nuova, o il diving assegna il numero di tessera, il contenuto salvato cambia senza una versione nuova.
 */
export function testoDaImprontare(payload: Record<string, string>): string {
  return Object.keys(payload)
    .sort()
    .map((chiave) => `${JSON.stringify(chiave)}:${JSON.stringify(payload[chiave] ?? "")}`)
    .join("\n");
}

/**
 * Il testo del modulo che la persona ha davanti quando firma: titolo, testo legale, domande e spunte.
 * La sua impronta dice quale testo è stato firmato, anche se più avanti il modulo cambia.
 */
export function testoDelModulo(form: FormDef): string {
  const righe = [form.key, form.title, form.legal];
  for (const campo of form.fields) {
    if (campo.type === "section") righe.push(["section", campo.title, campo.hint ?? ""].join("\t"));
    else if (campo.type === "note") righe.push(["note", campo.text].join("\t"));
    else {
      const pezzi: string[] = [campo.type, campo.key, campo.label];
      if (campo.type === "select" || campo.type === "checks") pezzi.push(campo.options.map((voce) => voce.label).join("|"));
      if (campo.type === "check" && campo.ritirato) pezzi.push("ritirato");
      righe.push(pezzi.join("\t"));
    }
  }
  return righe.join("\n");
}

/**
 * Dal pezzo dopo il cancelletto dell'indirizzo al numero della versione: «versione-2», oppure «versione-2-lettura»
 * quando ci si arriva da una scheda aperta in sola lettura (così, tornando indietro, resta in sola lettura).
 */
export function versioneDaIndirizzo(hash: string): { numero: number; lettura: boolean } | null {
  const trovato = /^#?versione-(\d{1,4})(-lettura)?$/.exec(hash);
  if (!trovato) return null;
  const numero = Number(trovato[1]);
  return numero > 0 ? { numero, lettura: Boolean(trovato[2]) } : null;
}
