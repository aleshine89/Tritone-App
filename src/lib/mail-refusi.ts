// Refusi comuni nella mail («gmial.com», «gmail.it», «hotmal.it») e scorciatoia per aprire la posta.

const DOMINI = [
  "gmail.com",
  "hotmail.it",
  "hotmail.com",
  "outlook.it",
  "outlook.com",
  "live.it",
  "libero.it",
  "yahoo.it",
  "yahoo.com",
  "icloud.com",
  "virgilio.it",
  "alice.it",
  "tiscali.it",
  "tim.it",
  "fastwebnet.it",
  "email.it",
  "inwind.it",
  "me.com",
];

/** Errori frequenti che la distanza tra lettere non prende (dominio giusto, finale sbagliato). */
const FISSI: Record<string, string> = {
  "gmail.it": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmail.om": "gmail.com",
  "googlemail.it": "googlemail.com",
  "libero.com": "libero.it",
  "virgilio.com": "virgilio.it",
  "alice.com": "alice.it",
  "tiscali.com": "tiscali.it",
  "icloud.it": "icloud.com",
};

function distanza(a: string, b: string): number {
  const riga = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prima = riga[0]!;
    riga[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tieni = riga[j]!;
      riga[j] = Math.min(riga[j]! + 1, riga[j - 1]! + 1, prima + (a[i - 1] === b[j - 1] ? 0 : 1));
      prima = tieni;
    }
  }
  return riga[b.length]!;
}

/** La mail corretta se il dominio sembra un refuso di uno comune, altrimenti null. */
export function correggiMail(email: string): string | null {
  const pulita = email.trim().toLowerCase();
  const at = pulita.lastIndexOf("@");
  if (at < 1) return null;
  const nome = pulita.slice(0, at);
  const dominio = pulita.slice(at + 1);
  if (!dominio.includes(".") || dominio.length < 4) return null;
  if (DOMINI.includes(dominio) || dominio === "googlemail.com") return null;
  const fisso = FISSI[dominio];
  if (fisso) return `${nome}@${fisso}`;
  let migliore: string | null = null;
  let minima = 3;
  for (const giusto of DOMINI) {
    const d = distanza(dominio, giusto);
    if (d < minima) {
      minima = d;
      migliore = giusto;
    }
  }
  // un solo errore per i domini corti, fino a due per quelli lunghi
  if (!migliore || minima === 0 || (minima === 2 && migliore.length < 9)) return null;
  return `${nome}@${migliore}`;
}

/** Link per aprire la posta di chi usa i servizi più comuni. */
export function postaDi(email: string): { nome: string; url: string; promozioni: boolean } | null {
  const dominio = email.trim().toLowerCase().split("@")[1] ?? "";
  if (dominio === "gmail.com" || dominio === "googlemail.com") return { nome: "Gmail", url: "https://mail.google.com/mail/u/0/#search/from%3Atritoneapp.it", promozioni: true };
  if (/^(hotmail|outlook|live|msn)\./.test(dominio)) return { nome: "Outlook", url: "https://outlook.live.com/mail/", promozioni: false };
  if (dominio === "libero.it" || dominio === "inwind.it" || dominio === "iol.it" || dominio === "blu.it") return { nome: "Libero Mail", url: "https://mail1.libero.it/", promozioni: false };
  if (dominio === "virgilio.it") return { nome: "Virgilio Mail", url: "https://mail.virgilio.it/", promozioni: false };
  if (dominio.startsWith("yahoo.")) return { nome: "Yahoo Mail", url: "https://mail.yahoo.com/", promozioni: false };
  if (dominio === "icloud.com" || dominio === "me.com" || dominio === "mac.com") return { nome: "iCloud Mail", url: "https://www.icloud.com/mail/", promozioni: false };
  return null;
}
