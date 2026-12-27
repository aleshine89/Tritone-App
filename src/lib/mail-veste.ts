/**
 * La veste delle mail di Tritone: testata scura col tridente, scheda bianca, piede piccolo sotto.
 * Solo tabelle e stili in linea, come vogliono i programmi di posta. Il testo della mail non cambia:
 * qui lo si impagina soltanto, e la versione di solo testo parte sempre insieme.
 */

const INCHIOSTRO = "#0b1f2a";
const GRIGIO = "#4e6168";
const TURCHESE = "#2fd4bd";
const TURCHESE_SCURO = "#0b645d";
const CARATTERE = "Arial,Helvetica,sans-serif";

export function escMail(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/** Il bottone turchese delle mail. */
export function bottoneMail(link: string, scritta: string): string {
  return `<a href="${escMail(link)}" style="display:inline-block;background:${TURCHESE};color:${INCHIOSTRO};text-decoration:none;font-weight:bold;font-size:16px;border-radius:999px;padding:13px 26px;">${escMail(scritta)}</a>`;
}

/** Testata, scheda e piede: dentro ci vanno le righe (`<tr>`) della mail. */
export function guscioMail(righe: string, piede = ""): string {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#eef3f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f5;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:${CARATTERE};color:${INCHIOSTRO};">
<tr><td align="center" style="background:#050e12;padding:22px 24px 18px;border-bottom:3px solid ${TURCHESE};">
<img src="https://tritoneapp.it/brand/mark-192.png" width="56" height="56" alt="" style="display:block;border:0;">
<div style="font-size:13px;letter-spacing:3px;color:#9fe7da;margin-top:8px;">TRITONE</div>
</td></tr>
${righe}
</table>
${piede ? `<div style="max-width:520px;font-family:${CARATTERE};font-size:12px;line-height:1.5;color:${GRIGIO};margin-top:12px;">${escMail(piede)}</div>` : ""}
</td></tr></table></body></html>`;
}

/** Gli indirizzi scritti nel testo diventano link; il punto o la virgola in fondo restano fuori. */
function conLink(testoPulito: string): string {
  return testoPulito.replace(/https?:\/\/[^\s<>"]+/g, (trovato) => {
    const coda = /(?:[.,;:!?)]|&#39;|&quot;)+$/.exec(trovato)?.[0] ?? "";
    const indirizzo = coda ? trovato.slice(0, -coda.length) : trovato;
    return `<a href="${indirizzo}" style="color:${TURCHESE_SCURO};word-break:break-word;overflow-wrap:anywhere;">${indirizzo}</a>${coda}`;
  });
}

/**
 * Impagina una mail scritta come testo semplice: ogni capoverso resta com'è, un indirizzo da solo su una riga
 * diventa un bottone (con l'indirizzo scritto sotto), e il piede del venditore esce dalla scheda.
 */
export function vesteMail(testo: string, piede = ""): string {
  let corpo = testo.replace(/\r\n/g, "\n").trim();
  let sotto = "";
  if (piede && corpo.endsWith(piede)) {
    corpo = corpo.slice(0, -piede.length).trim();
    sotto = piede;
  }
  const blocchi = corpo.split(/\n{2,}/).map((blocco) => blocco.trim()).filter(Boolean);
  const righe = blocchi.map((blocco, i) => {
    const sopra = i === 0 ? 26 : 0;
    if (/^https?:\/\/\S+$/.test(blocco)) {
      return `<tr><td align="center" style="padding:${sopra + 4}px 28px 16px;">${bottoneMail(blocco, "Apri il link")}<div style="font-size:12px;line-height:1.5;color:${GRIGIO};margin-top:10px;word-break:break-word;overflow-wrap:anywhere;">${escMail(blocco)}</div></td></tr>`;
    }
    return `<tr><td style="padding:${sopra}px 28px 14px;font-size:15px;line-height:1.6;">${conLink(escMail(blocco)).replace(/\n/g, "<br>")}</td></tr>`;
  });
  return guscioMail(`${righe.join("\n")}\n<tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>`, sotto);
}
