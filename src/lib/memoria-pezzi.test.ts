import assert from "node:assert/strict";
import { test } from "node:test";
import { memoriaPezzi } from "./memoria-pezzi.ts";

const pausa = () => new Promise((fatto) => setImmediate(fatto));

function conOrologio() {
  const orologio = { ora: 1_000_000 };
  return { orologio, adesso: () => orologio.ora };
}

test("un pezzo si scarica una volta sola finché non scade", async () => {
  const { orologio, adesso } = conOrologio();
  const memoria = memoriaPezzi<string>({ durata: 1000, ricordaErrore: 100, adesso });
  let scaricati = 0;
  const crea = async () => `pezzo ${(scaricati += 1)}`;
  assert.equal(await memoria.prendi("a", crea), "pezzo 1");
  orologio.ora += 999;
  assert.equal(await memoria.prendi("a", crea), "pezzo 1");
  assert.equal(scaricati, 1);
});

test("due richieste insieme fanno un solo scarico", async () => {
  const memoria = memoriaPezzi<string>({ durata: 1000, ricordaErrore: 100 });
  let scaricati = 0;
  const crea = async () => {
    scaricati += 1;
    await pausa();
    return "pezzo";
  };
  const [uno, due] = await Promise.all([memoria.prendi("a", crea), memoria.prendi("a", crea)]);
  assert.equal(uno, "pezzo");
  assert.equal(due, "pezzo");
  assert.equal(scaricati, 1);
});

test("scaduto il tempo si scarica di nuovo", async () => {
  const { orologio, adesso } = conOrologio();
  const memoria = memoriaPezzi<string>({ durata: 1000, ricordaErrore: 100, adesso });
  let scaricati = 0;
  const crea = async () => `pezzo ${(scaricati += 1)}`;
  await memoria.prendi("a", crea);
  orologio.ora += 1001;
  assert.equal(await memoria.prendi("a", crea), "pezzo 2");
  assert.equal(memoria.quanti(), 1);
});

test("un errore si ricorda per poco, poi si riprova", async () => {
  const { orologio, adesso } = conOrologio();
  const memoria = memoriaPezzi<string>({ durata: 10_000, ricordaErrore: 100, adesso });
  let prove = 0;
  const crea = async () => {
    prove += 1;
    if (prove === 1) throw new Error("giù");
    return "arrivato";
  };
  await assert.rejects(memoria.prendi("a", crea), /giù/);
  await pausa();
  orologio.ora += 50;
  await assert.rejects(memoria.prendi("a", crea), /giù/);
  assert.equal(prove, 1);
  orologio.ora += 51;
  assert.equal(await memoria.prendi("a", crea), "arrivato");
  assert.equal(prove, 2);
});

test("oltre il tetto di peso escono i pezzi usati da più tempo", async () => {
  const memoria = memoriaPezzi<number[]>({ durata: 10_000, ricordaErrore: 100, tettoPeso: 10, peso: (v) => v.length });
  const pezzo = (n: number) => async () => new Array<number>(n).fill(0);
  await memoria.prendi("a", pezzo(4));
  await memoria.prendi("b", pezzo(4));
  await pausa();
  assert.equal(memoria.peso(), 8);
  // «a» si usa di nuovo: adesso il più vecchio è «b».
  await memoria.prendi("a", pezzo(4));
  await memoria.prendi("c", pezzo(4));
  await pausa();
  assert.equal(memoria.peso(), 8);
  assert.equal(memoria.quanti(), 2);
  let rifatti = 0;
  await memoria.prendi("a", async () => {
    rifatti += 1;
    return [];
  });
  assert.equal(rifatti, 0, "«a» è rimasto");
  await memoria.prendi("b", async () => {
    rifatti += 1;
    return [0];
  });
  assert.equal(rifatti, 1, "«b» era uscito");
});

test("un pezzo più grande del tetto resta da solo e non rompe il conto", async () => {
  const memoria = memoriaPezzi<number[]>({ durata: 10_000, ricordaErrore: 100, tettoPeso: 10, peso: (v) => v.length });
  await memoria.prendi("a", async () => new Array<number>(3).fill(0));
  await memoria.prendi("grande", async () => new Array<number>(50).fill(0));
  await pausa();
  assert.equal(memoria.quanti(), 1);
  assert.equal(memoria.peso(), 50);
  await memoria.prendi("b", async () => new Array<number>(2).fill(0));
  await pausa();
  assert.equal(memoria.quanti(), 1);
  assert.equal(memoria.peso(), 2);
});

test("oltre il tetto di numero esce il più vecchio", async () => {
  const memoria = memoriaPezzi<string>({ durata: 10_000, ricordaErrore: 100, tettoNumero: 2 });
  await memoria.prendi("a", async () => "a");
  await memoria.prendi("b", async () => "b");
  await memoria.prendi("c", async () => "c");
  assert.equal(memoria.quanti(), 2);
  let rifatti = 0;
  await memoria.prendi("b", async () => {
    rifatti += 1;
    return "b";
  });
  assert.equal(rifatti, 0);
});

test("un pezzo uscito mentre arrivava non sporca il peso", async () => {
  const memoria = memoriaPezzi<number[]>({ durata: 10_000, ricordaErrore: 100, tettoNumero: 1, peso: (v) => v.length });
  let libera: (v: number[]) => void = () => undefined;
  const lenta = memoria.prendi("lenta", () => new Promise<number[]>((fatto) => (libera = fatto)));
  await memoria.prendi("svelta", async () => [1, 2]);
  await pausa();
  assert.equal(memoria.quanti(), 1);
  libera(new Array<number>(40).fill(0));
  assert.equal((await lenta).length, 40);
  await pausa();
  assert.equal(memoria.peso(), 2);
});
