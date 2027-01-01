import assert from "node:assert/strict";
import { test } from "node:test";
import { htmlCartello } from "./cartello-emergenze.ts";

const NUMERI = [
  { nome: "Capitaneria di Porto", numero: "1530" },
  { nome: "Emergenza", numero: "112" },
  { nome: "DAN Europe", numero: "+39 06 4211 5685" },
];
const CENTRO = { nome: "Due Maree Diving", sede: "Numana", telefono: "071 0000000" };
const t = (testo: string) => testo;
/** Solo le scritte, senza lo stile e i segni della pagina. */
const scritto = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/<br>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

test("cartello: il 112 sta da solo in grande, una volta sola, e gli altri numeri seguono con DAN Europe per primo", () => {
  const html = htmlCartello(NUMERI, CENTRO, t);
  assert.equal((html.match(/class="primo-cifre">112</g) ?? []).length, 1);
  assert.equal((html.match(/class="num">112</g) ?? []).length, 0);
  const testo = scritto(html);
  assert.ok(testo.indexOf("DAN Europe Assistenza medica per incidenti subacquei +39 06 4211 5685") > 0, testo);
  assert.ok(testo.indexOf("Capitaneria di Porto Emergenze in mare 1530") > testo.indexOf("+39 06 4211 5685"), testo);
  assert.match(testo, /In pericolo di vita chiama prima il 112\. Incidente subacqueo: 112, poi DAN Europe\./);
});

test("cartello: in testa il nome del centro, con sede e telefono solo se ci sono", () => {
  assert.match(scritto(htmlCartello(NUMERI, CENTRO, t)), /Numeri di emergenza Due Maree Diving · Numana · 071 0000000/);
  const soloNome = scritto(htmlCartello(NUMERI, { nome: "Due Maree Diving", sede: "", telefono: "" }, t));
  assert.match(soloNome, /Numeri di emergenza Due Maree Diving EMERGENZA|Numeri di emergenza Due Maree Diving Emergenza/);
  assert.ok(!soloNome.includes("Due Maree Diving ·"));
  assert.ok(!htmlCartello(NUMERI, null, t).includes('class="centro"'));
});

test("cartello senza camera iperbarica: nessuna riga della camera, e il riquadro a penna chiede ospedale o camera", () => {
  const testo = scritto(htmlCartello(NUMERI, CENTRO, t, null));
  assert.ok(!testo.includes("Camera iperbarica più vicina"));
  assert.ok(testo.includes("Ospedale o camera iperbarica più vicina:"));
  assert.match(testo, /Da completare a penna Ossigeno e cassetta di primo soccorso si trovano: Ospedale o camera iperbarica più vicina: Responsabile del centro:/);
});

test("cartello con la camera iperbarica: riga con nome e numero, e a penna resta solo l'ospedale", () => {
  const testo = scritto(htmlCartello(NUMERI, CENTRO, t, { nome: "Centro Iperbarico Ravenna, Ravenna", telefono: "0544 500152" }));
  assert.ok(testo.includes("Camera iperbarica più vicina Centro Iperbarico Ravenna, Ravenna 0544 500152"), testo);
  assert.ok(testo.includes("Ospedale più vicino:"));
  assert.ok(!testo.includes("Ospedale o camera iperbarica più vicina:"));
});

test("cartello con due numeri della camera: uno sotto l'altro, con la parola («di giorno») più leggera del numero", () => {
  const html = htmlCartello(NUMERI, CENTRO, t, { nome: "Policlinico Umberto I, Roma", telefono: "di giorno 06 49970424 · notte e festivi 06 49978024" });
  assert.ok(html.includes('<p class="num piu"><span class="quando">di giorno</span> <span class="cifre">06 49970424</span><br><span class="quando">notte e festivi</span> <span class="cifre">06 49978024</span></p>'), html);
  // un numero scritto in un altro modo resta intero
  const strano = htmlCartello(NUMERI, CENTRO, t, { nome: "Camera di prova", telefono: "0544 500152 interno 3 · chiedere del medico" });
  assert.ok(strano.includes('<span class="cifre">0544 500152 interno 3</span><br><span class="cifre">chiedere del medico</span>'), strano);
});

test("cartello: quello che scrive il titolare non diventa mai codice della pagina", () => {
  const html = htmlCartello(NUMERI, { nome: "<b>Centro</b> & \"figli\"", sede: "<script>", telefono: "" }, t, { nome: "<img src=x>", telefono: "<i>1</i>" });
  assert.ok(!/<script>|<img|<i>|<b>Centro/.test(html.replace(/<style>[\s\S]*?<\/style>/, "")));
  assert.ok(html.includes("&lt;b&gt;Centro&lt;/b&gt; &amp; &quot;figli&quot;"));
});

test("cartello: sta su un foglio A4 e i fondi colorati sono disegni, non sfondi che la stampante salta", () => {
  const html = htmlCartello(NUMERI, CENTRO, t);
  assert.match(html, /@page\{size:A4;margin:12mm\}/);
  assert.ok(!/background/.test(html), "nessuno sfondo: il rosso della testa è un disegno");
  assert.match(html, /<rect width="10" height="10" fill="#b3001b"\/>/);
});
