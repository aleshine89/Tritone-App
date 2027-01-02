// Il giro dei moduli al banco del diving (2/1/2027): i dati del cliente scritti in un modulo passano a quelli che seguono,
// solo dentro lo stesso giro, e spariscono con lui.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { avanzaGiro, chiudiGiro, clienteDelGiro, iniziaGiro, leggiGiro, postoNelGiro, ricordaClienteGiro } from "./giro-moduli.ts";

const memoria = new Map<string, string>();
(globalThis as unknown as { sessionStorage: unknown }).sessionStorage = {
  getItem: (k: string) => memoria.get(k) ?? null,
  setItem: (k: string, v: string) => void memoria.set(k, String(v)),
  removeItem: (k: string) => void memoria.delete(k),
};

const GIORNI = { dal: "2027-01-02", al: "2027-01-02" };
const ANNA = { nome: "Anna", cognome: "Riva", data_nascita: "1990-05-14" };

beforeEach(() => memoria.clear());

test("senza giro non c'è nessun cliente, e ricordarlo non fa niente", () => {
  assert.deepEqual(clienteDelGiro("questionario-medico"), {});
  ricordaClienteGiro("questionario-medico", ANNA);
  assert.equal(leggiGiro(), null);
});

test("i dati scritti nel primo modulo si ritrovano in quello dopo, e si sommano", () => {
  iniziaGiro(1, ["registro-immersione", "questionario-medico", "brevetto-esperienza"], { quando: GIORNI });
  assert.deepEqual(clienteDelGiro("registro-immersione"), {}, "il primo modulo parte in bianco");
  ricordaClienteGiro("registro-immersione", ANNA);
  assert.deepEqual(avanzaGiro("registro-immersione"), { prossimo: "questionario-medico", fatti: 1, totale: 3 });
  assert.deepEqual(clienteDelGiro("questionario-medico"), ANNA);
  ricordaClienteGiro("questionario-medico", { telefono: "3331234567", nome: "Anna Maria" });
  avanzaGiro("questionario-medico");
  assert.deepEqual(clienteDelGiro("brevetto-esperienza"), { ...ANNA, nome: "Anna Maria", telefono: "3331234567" });
  assert.deepEqual(postoNelGiro("brevetto-esperienza"), { numero: 3, totale: 3 });
});

test("un modulo fuori dal giro non riceve i dati del cliente", () => {
  iniziaGiro(1, ["registro-immersione", "questionario-medico"], { quando: GIORNI });
  ricordaClienteGiro("registro-immersione", ANNA);
  assert.deepEqual(clienteDelGiro("scheda-socio"), {});
  // e un modulo che non è del giro non ci scrive
  ricordaClienteGiro("scheda-socio", { nome: "Altro" });
  assert.deepEqual(clienteDelGiro("questionario-medico"), ANNA);
});

test("finito o chiuso il giro i dati del cliente non ci sono più, e un giro nuovo parte in bianco", () => {
  iniziaGiro(1, ["registro-immersione", "questionario-medico"], { quando: GIORNI });
  ricordaClienteGiro("registro-immersione", ANNA);
  avanzaGiro("registro-immersione");
  ricordaClienteGiro("questionario-medico", ANNA);
  assert.deepEqual(avanzaGiro("questionario-medico"), { prossimo: null, fatti: 2, totale: 2 });
  assert.equal(leggiGiro(), null);
  assert.deepEqual(clienteDelGiro("questionario-medico"), {});

  iniziaGiro(1, ["registro-immersione", "questionario-medico"], { quando: GIORNI });
  ricordaClienteGiro("registro-immersione", ANNA);
  chiudiGiro();
  assert.deepEqual(clienteDelGiro("questionario-medico"), {});
  iniziaGiro(1, ["registro-immersione", "questionario-medico"], { quando: GIORNI });
  assert.deepEqual(clienteDelGiro("questionario-medico"), {}, "il cliente di prima non passa al giro dopo");
});

test("solo testi: un valore che non è un testo non passa", () => {
  iniziaGiro(1, ["registro-immersione", "questionario-medico"], { quando: GIORNI });
  ricordaClienteGiro("registro-immersione", { nome: "Anna", vuoto: "", numero: 3 as unknown as string });
  assert.deepEqual(clienteDelGiro("questionario-medico"), { nome: "Anna" });
});
