import test from "node:test";
import assert from "node:assert/strict";
import { escMail, vesteMail } from "./mail-veste.ts";

const PIEDE = "Tritone di Mario Rossi · P. IVA 01234567890 · tritoneapp.it";

/** Toglie i tag e rimette i caratteri: quello che legge chi apre la mail. */
function soloTesto(html: string): string {
  return html
    .replace(/<br>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

test("la mail impaginata dice le stesse cose del testo, riga per riga", () => {
  const testo = `Il piano del diving scade tra 7 giorni.\nDopo la scadenza i moduli restano leggibili.\n\nRinnova qui: https://tritoneapp.it/piano?tipo=struttura\n\n${PIEDE}`;
  const letto = soloTesto(vesteMail(testo, PIEDE));
  for (const riga of testo.split("\n").filter(Boolean)) assert.ok(letto.includes(riga), `manca: ${riga}`);
});

test("un indirizzo da solo diventa un bottone, e resta scritto sotto", () => {
  const link = "https://tritoneapp.it/reset?token=abc&x=1";
  const html = vesteMail(`Apri questo link per scegliere una nuova password. Vale un'ora.\n\n${link}\n\n${PIEDE}`, PIEDE);
  assert.ok(html.includes(`<a href="${escMail(link)}"`));
  assert.ok(html.includes("Apri il link"));
  assert.equal(soloTesto(html).split(link).length - 1, 1, "l'indirizzo si legge una volta, sotto il bottone");
});

test("un indirizzo dentro una frase diventa un link senza il punto finale", () => {
  const html = vesteMail("Apri Tritone: https://tritoneapp.it/notifiche. Grazie.");
  assert.ok(html.includes('<a href="https://tritoneapp.it/notifiche" '));
  assert.ok(html.includes("</a>. Grazie."));
});

test("quello che scrive una persona non diventa mai codice della mail", () => {
  const html = vesteMail('Nota del cliente: <script>alert("ciao")</script> & saluti');
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;alert(&quot;ciao&quot;)&lt;/script&gt; &amp; saluti"));
});

test("il piede del venditore esce dalla scheda e si scrive una volta sola", () => {
  const html = vesteMail(`Ordine ricevuto.\n\n${PIEDE}`, PIEDE);
  assert.equal(html.split(escMail(PIEDE)).length - 1, 1);
  assert.ok(html.indexOf(escMail(PIEDE)) > html.lastIndexOf("</table>\n<div"), "il piede sta sotto la scheda");
});

test("senza piede in fondo al testo non si aggiunge niente", () => {
  const html = vesteMail("Solo una riga.", PIEDE);
  assert.ok(!html.includes(escMail(PIEDE)));
  assert.ok(soloTesto(html).includes("Solo una riga."));
});
