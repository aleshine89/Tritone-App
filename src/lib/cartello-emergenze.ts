// Il cartello A4 con i numeri di emergenza, da stampare e appendere (legge 70/2026, art. 12 c.10).
// Qui c'è solo il disegno del foglio: chi lo stampa è la pagina Emergenze.
// Regole del disegno: si legge da lontano (il 112 è la cosa più grande), resta su una pagina, e i fondi colorati
// sono disegni e non «sfondi», perché molte stampanti gli sfondi non li stampano e il bianco su bianco sparirebbe.

export type NumeroCartello = { nome: string; numero: string };
export type CentroCartello = { nome: string; sede: string; telefono: string };
export type CameraCartello = { nome: string; telefono: string };
type Traduci = (testo: string, valori?: Record<string, string | number>) => string;

/** A cosa serve il numero, in due parole sotto il nome. */
function aCosaServe(nome: string, t: Traduci): string {
  if (nome === "Capitaneria di Porto") return t("Emergenze in mare");
  if (nome === "DAN Europe") return t("Assistenza medica per incidenti subacquei");
  return "";
}

const ROSSO = "#b3001b";

/** «DAN Europe» non si spezza su due righe. */
const unito = (v: string) => v.replace(/DAN Europe/g, "DAN&nbsp;Europe");

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** «di giorno 06 49970424» → la parola più leggera, il numero in grassetto. Quello che non è fatto così resta intero. */
function numeroConQuando(pezzo: string): string {
  const trovato = /^(\D+?)\s+(\+?\d[\d\s./-]*)$/.exec(pezzo);
  if (!trovato) return `<span class="cifre">${esc(pezzo)}</span>`;
  return `<span class="quando">${esc(trovato[1])}</span> <span class="cifre">${esc(trovato[2].trim())}</span>`;
}

const STILE = `
@page{size:A4;margin:12mm}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:#151515;-webkit-print-color-adjust:exact;print-color-adjust:exact}
p,h1,h2{margin:0}
.foglio{display:flex;flex-direction:column;min-height:258mm}
.testa{position:relative;overflow:hidden;border-radius:3mm;color:#fff;padding:8mm 9mm}
.testa>svg{position:absolute;left:0;top:0;width:100%;height:100%}
.testa-dentro{position:relative;display:flex;align-items:center;gap:7mm}
.cornetta{flex:none;width:19mm;height:19mm}
h1{font-size:33pt;line-height:1.05;font-weight:800;letter-spacing:-.3pt}
.centro{margin-top:2.2mm;font-size:13pt;line-height:1.3}
.centro b{font-weight:700}
.primo{margin-top:6mm;display:flex;align-items:stretch;border:1.1mm solid ${ROSSO};border-radius:3mm}
.primo-numero{flex:none;padding:5mm 8mm 4mm;text-align:center;border-right:.5mm solid ${ROSSO};color:${ROSSO}}
.primo-nome{font-size:11pt;font-weight:700;letter-spacing:1.6pt;text-transform:uppercase}
.primo-cifre{font-size:74pt;line-height:.95;font-weight:800;letter-spacing:-1pt}
.primo-cosa{flex:1;display:flex;flex-direction:column;justify-content:center;padding:5mm 7mm}
.primo-cosa p{text-wrap:balance}
.primo-cosa .forte{font-size:22pt;line-height:1.2;font-weight:700}
.primo-cosa .poi{margin-top:2.5mm;font-size:17pt;line-height:1.25;color:#333}
.numeri{margin-top:6mm;border-top:.45mm solid #151515}
.riga{display:flex;align-items:center;justify-content:space-between;gap:6mm;padding:4.6mm 1mm;border-bottom:.3mm solid #b9b9b9}
.riga:last-child{border-bottom:.45mm solid #151515}
.nome{font-size:19pt;line-height:1.15;font-weight:700}
.serve{margin-top:1.1mm;font-size:12pt;line-height:1.25;color:#444}
.num{flex:none;text-align:right;font-size:25pt;line-height:1.15;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.num.piu{font-size:17pt;line-height:1.4}
.num .quando{font-size:11.5pt;font-weight:400;color:#444}
.mano{margin-top:8mm;flex:1;display:flex;flex-direction:column}
.mano h2{font-size:10.5pt;font-weight:700;letter-spacing:1.6pt;text-transform:uppercase;color:#555}
.campi{margin-top:3mm;flex:1;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(23mm,1fr);gap:3mm}
.campo{border:.35mm solid #8a8a8a;border-radius:2.5mm;padding:3mm 4mm;font-size:11.5pt;line-height:1.25;color:#333}
.campo.largo{grid-column:1 / -1}
.piede{margin-top:6mm;padding-top:3mm;border-top:.3mm solid #b9b9b9;font-size:8.5pt;line-height:1.35;color:#555}
`;

// la cornetta è quella delle icone dell'app (Lucide)
const CORNETTA = `<svg class="cornetta" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#fff"/><g transform="translate(12 12)" fill="none" stroke="${ROSSO}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></g></svg>`;

/** La pagina intera del cartello, pronta da stampare. */
export function htmlCartello(
  numeri: NumeroCartello[],
  centro: CentroCartello | null,
  t: Traduci,
  /** la camera iperbarica scelta dal titolare: senza, resta il riquadro da scrivere a penna */
  camera: CameraCartello | null = null,
): string {
  // il 112 sta da solo, in grande; gli altri numeri in elenco, nell'ordine in cui si chiamano
  const primo = numeri.find((voce) => voce.numero === "112") ?? null;
  const altri = numeri.filter((voce) => voce !== primo).sort((a, b) => Number(b.nome === "DAN Europe") - Number(a.nome === "DAN Europe"));
  const righe = altri.map((voce) => {
    const serve = aCosaServe(voce.nome, t);
    return `<div class="riga"><div><p class="nome">${esc(t(voce.nome))}</p>${serve ? `<p class="serve">${esc(serve)}</p>` : ""}</div><p class="num">${esc(voce.numero)}</p></div>`;
  });
  // Più numeri (giorno, notte e festivi) vanno uno sotto l'altro, un po' più piccoli.
  const numeriCamera = (camera?.telefono ?? "").split("·").map((pezzo) => pezzo.trim()).filter(Boolean);
  if (camera?.nome) {
    const piu = numeriCamera.length > 1 || (numeriCamera[0] ?? "").length > 16;
    righe.push(
      `<div class="riga"><div><p class="nome">${esc(t("Camera iperbarica più vicina"))}</p><p class="serve">${esc(camera.nome)}</p></div><p class="num${piu ? " piu" : ""}">${numeriCamera.map((pezzo) => (piu ? numeroConQuando(pezzo) : esc(pezzo))).join("<br>")}</p></div>`,
    );
  }
  const dove = centro ? [centro.sede, centro.telefono].filter(Boolean).map(esc).join(" · ") : "";
  const testa = centro ? `<p class="centro"><b>${esc(centro.nome)}</b>${dove ? ` · ${dove}` : ""}</p>` : "";
  const campo = (testo: string, largo = false) => `<div class="campo${largo ? " largo" : ""}">${esc(testo)}</div>`;

  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(t("Numeri di emergenza"))}</title><style>${STILE}</style></head><body>
<div class="foglio">
<div class="testa"><svg preserveAspectRatio="none" viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" fill="${ROSSO}"/></svg><div class="testa-dentro">${CORNETTA}<div><h1>${esc(t("Numeri di emergenza"))}</h1>${testa}</div></div></div>
<div class="primo">${primo ? `<div class="primo-numero"><p class="primo-nome">${esc(t(primo.nome))}</p><p class="primo-cifre">${esc(primo.numero)}</p></div>` : ""}<div class="primo-cosa"><p class="forte">${esc(t("In pericolo di vita chiama prima il 112."))}</p><p class="poi">${unito(esc(t("Incidente subacqueo: 112, poi DAN Europe.")))}</p></div></div>
<div class="numeri">${righe.join("")}</div>
<div class="mano"><h2>${esc(t("Da completare a penna"))}</h2><div class="campi">${campo(t("Ossigeno e cassetta di primo soccorso si trovano:"), true)}${campo(camera?.nome ? t("Ospedale più vicino:") : t("Ospedale o camera iperbarica più vicina:"))}${campo(t("Responsabile del centro:"))}</div></div>
<p class="piede">${esc(t("Recapiti per le emergenze esposti ai sensi della legge 7 maggio 2026, n. 70, art. 12. Cartello stampato da Tritone."))}</p>
</div>
</body></html>`;
}
