import assert from "node:assert/strict";
import test from "node:test";
import { dataDi } from "./leggi-computer.ts";

test("le date con l'anno davanti si leggono giuste", () => {
  assert.equal(dataDi("2024-06-01 10:12"), "2024-06-01");
  assert.equal(dataDi("Dive 2024/6/1"), "2024-06-01");
  assert.equal(dataDi("2024.12.31"), "2024-12-31");
});

test("le date all'italiana restano giuste", () => {
  assert.equal(dataDi("01/06/2024"), "2024-06-01");
  assert.equal(dataDi("1.6.24"), "2024-06-01");
  assert.equal(dataDi("15-08-2023 09:40"), "2023-08-15");
});

test("un giorno che non esiste non passa", () => {
  assert.equal(dataDi("31/02/2024"), "");
  assert.equal(dataDi("2024-02-30"), "");
});
