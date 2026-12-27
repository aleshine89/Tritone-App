import assert from "node:assert/strict";
import { test } from "node:test";
import { creaCoda, type Domanda, type Risposta } from "./insieme-coda.ts";

/** Un orologio a mano: le cose programmate partono quando lo dico io. */
function aMano() {
  const inAttesa: (() => void)[] = [];
  return {
    programma: (fai: () => void) => void inAttesa.push(fai),
    scatta: () => inAttesa.splice(0).forEach((fai) => fai()),
    quante: () => inAttesa.length,
  };
}
const respiro = () => new Promise((fatto) => setImmediate(fatto));

test("le domande dello stesso momento partono in una richiesta sola, ognuna con la sua risposta", async () => {
  const orologio = aMano();
  const mandate: Domanda[][] = [];
  const chiedi = creaCoda({
    attesa: 10,
    massimo: 16,
    programma: orologio.programma,
    manda: async (domande) => {
      mandate.push(domande);
      return domande.map((d): Risposta => ({ ok: true, valore: `insieme:${d.nome}:${JSON.stringify(d.dati)}` }));
    },
  });
  let sole = 0;
  const sola = async () => `sola ${(sole += 1)}`;
  const tutte = Promise.all([chiedi("a", undefined, sola), chiedi("b", { anno: 2026 }, sola), chiedi("c", null, sola)]);
  assert.equal(orologio.quante(), 1, "un solo scatto programmato");
  orologio.scatta();
  assert.deepEqual(await tutte, ["insieme:a:undefined", 'insieme:b:{"anno":2026}', "insieme:c:null"]);
  assert.equal(mandate.length, 1);
  assert.deepEqual(mandate[0].map((d) => d.nome), ["a", "b", "c"]);
  assert.equal(sole, 0);
});

test("una domanda rimasta sola parte da sola, senza richiesta insieme", async () => {
  const orologio = aMano();
  let mandate = 0;
  const chiedi = creaCoda({ attesa: 10, massimo: 16, programma: orologio.programma, manda: async () => ((mandate += 1), []) });
  const una = chiedi("a", undefined, async () => "da sola");
  orologio.scatta();
  assert.equal(await una, "da sola");
  assert.equal(mandate, 0);
});

test("se la richiesta insieme non va, ognuna si richiede da sola", async () => {
  const orologio = aMano();
  const chiedi = creaCoda({
    attesa: 10,
    massimo: 16,
    programma: orologio.programma,
    manda: async () => {
      throw new Error("rete giù");
    },
  });
  const tutte = Promise.all([chiedi("a", undefined, async () => "a sola"), chiedi("b", undefined, async () => "b sola")]);
  orologio.scatta();
  assert.deepEqual(await tutte, ["a sola", "b sola"]);
});

test("una domanda con errore: arriva il messaggio del server, senza chiederla due volte", async () => {
  const orologio = aMano();
  let richieste = 0;
  const chiedi = creaCoda({
    attesa: 10,
    massimo: 16,
    programma: orologio.programma,
    manda: async (domande) => domande.map((d): Risposta => (d.nome === "rotta" ? { ok: false, errore: "Pagina non valida." } : { ok: true, valore: d.nome })),
  });
  const buona = chiedi("buona", undefined, async () => "non serve");
  const rotta = chiedi("rotta", undefined, async () => ((richieste += 1), "non deve partire"));
  orologio.scatta();
  assert.equal(await buona, "buona");
  await assert.rejects(rotta, (motivo: unknown) => motivo instanceof Error && motivo.message === "Pagina non valida.");
  assert.equal(richieste, 0);
});

test("un pezzo tornato senza risposta né messaggio si richiede da solo, gli altri non ne risentono", async () => {
  const orologio = aMano();
  const chiedi = creaCoda({
    attesa: 10,
    massimo: 16,
    programma: orologio.programma,
    manda: async (domande) => domande.map((d): Risposta => (d.nome === "rotta" ? { ok: false } : { ok: true, valore: d.nome })),
  });
  const buona = chiedi("buona", undefined, async () => "non serve");
  const rotta = chiedi("rotta", undefined, async () => {
    throw new Error("Scrivi almeno due lettere.");
  });
  orologio.scatta();
  assert.equal(await buona, "buona");
  await assert.rejects(rotta, /Scrivi almeno due lettere\./);
});

test("risposte in numero sbagliato: non ci si fida, ognuna si richiede da sola", async () => {
  const orologio = aMano();
  const chiedi = creaCoda({ attesa: 10, massimo: 16, programma: orologio.programma, manda: async () => [{ ok: true, valore: "una sola" }] });
  const tutte = Promise.all([chiedi("a", undefined, async () => "a sola"), chiedi("b", undefined, async () => "b sola")]);
  orologio.scatta();
  assert.deepEqual(await tutte, ["a sola", "b sola"]);
});

test("oltre il massimo parte subito un gruppo, e il resto con il gruppo dopo", async () => {
  const orologio = aMano();
  const gruppi: number[] = [];
  const chiedi = creaCoda({
    attesa: 10,
    massimo: 3,
    programma: orologio.programma,
    manda: async (domande) => {
      gruppi.push(domande.length);
      return domande.map((d): Risposta => ({ ok: true, valore: d.nome }));
    },
  });
  const tutte = Promise.all(["a", "b", "c", "d", "e"].map((nome) => chiedi(nome, undefined, async () => "sola")));
  await respiro();
  assert.deepEqual(gruppi, [3], "il primo gruppo è partito senza aspettare");
  orologio.scatta();
  assert.deepEqual(await tutte, ["a", "b", "c", "d", "e"]);
  assert.deepEqual(gruppi, [3, 2]);
});

test("dopo un gruppo, le domande nuove ne fanno un altro", async () => {
  const orologio = aMano();
  let mandate = 0;
  const chiedi = creaCoda({
    attesa: 10,
    massimo: 16,
    programma: orologio.programma,
    manda: async (domande) => ((mandate += 1), domande.map((d): Risposta => ({ ok: true, valore: d.nome }))),
  });
  const primo = Promise.all([chiedi("a", undefined, async () => ""), chiedi("b", undefined, async () => "")]);
  orologio.scatta();
  await primo;
  const secondo = Promise.all([chiedi("c", undefined, async () => ""), chiedi("d", undefined, async () => "")]);
  orologio.scatta();
  assert.deepEqual(await secondo, ["c", "d"]);
  assert.equal(mandate, 2);
});
