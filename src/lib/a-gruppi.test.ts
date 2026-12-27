import assert from "node:assert/strict";
import { test } from "node:test";
import { aGruppi } from "./a-gruppi.ts";

const pausa = (ms: number) => new Promise((fatto) => setTimeout(fatto, ms));

test("le risposte tornano nell'ordine dei compiti, anche se finiscono in un altro ordine", async () => {
  const esito = await aGruppi(
    [
      async () => {
        await pausa(30);
        return "lento";
      },
      async () => 7,
      async () => {
        await pausa(5);
        return { ok: true };
      },
    ],
    3,
  );
  assert.deepEqual(esito, ["lento", 7, { ok: true }]);
});

test("mai più compiti insieme del tetto, e partono tutti", async () => {
  let aperti = 0;
  let massimo = 0;
  let partiti = 0;
  const compito = async () => {
    partiti += 1;
    aperti += 1;
    massimo = Math.max(massimo, aperti);
    await pausa(8);
    aperti -= 1;
    return partiti;
  };
  const esito = await aGruppi(Array.from({ length: 11 }, () => compito), 4);
  assert.equal(esito.length, 11);
  assert.equal(partiti, 11);
  assert.equal(massimo, 4);
});

test("con più posto che compiti partono tutti subito", async () => {
  let aperti = 0;
  let massimo = 0;
  const compito = async () => {
    aperti += 1;
    massimo = Math.max(massimo, aperti);
    await pausa(5);
    aperti -= 1;
  };
  await aGruppi([compito, compito, compito], 10);
  assert.equal(massimo, 3);
});

test("se un compito sbaglia l'errore è il suo, e quelli non ancora partiti non partono", async () => {
  let partiti = 0;
  const buono = async () => {
    partiti += 1;
    await pausa(5);
  };
  const rotto = async () => {
    partiti += 1;
    throw new Error("database giù");
  };
  await assert.rejects(aGruppi([rotto, buono, buono, buono, buono, buono], 2), /database giù/);
  await pausa(30);
  assert.ok(partiti <= 3, `partiti ${partiti}`);
});

test("nessun compito, nessuna risposta; un tetto sbagliato vale uno", async () => {
  assert.deepEqual(await aGruppi([], 4), []);
  assert.deepEqual(await aGruppi([async () => 1, async () => 2], 0), [1, 2]);
});
