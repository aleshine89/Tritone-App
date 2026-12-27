// 27/12/2026 — Al primo avvio «Chi sei?» parte già con il nome dell'account (di solito quello di Google):
// chi entra non lo riscrive, e se è sbagliato lo corregge prima di continuare.

/** Divide il nome dell'account in nome e cognome. Se non sembra un nome (mail, numeri, una parola sola) lascia vuoto. */
export function nomeDaAccount(mostrato: string | null | undefined): { nome: string; cognome: string } {
  const pulito = (mostrato ?? "").replace(/\s+/g, " ").trim();
  if (!pulito || pulito.includes("@") || /\d/.test(pulito)) return { nome: "", cognome: "" };
  const parole = pulito.split(" ");
  if (parole.length < 2) return { nome: "", cognome: "" };
  return { nome: parole[0], cognome: parole.slice(1).join(" ") };
}
