import assert from "node:assert/strict";
import { test } from "node:test";
import { chiChiamaIlGiro, PAUSA_GIRO_MS } from "./giri.ts";

const con = (valori: Record<string, string>) => ({ get: (nome: string) => valori[nome] ?? null });

test("con la chiave su Vercel passa solo chi la porta", () => {
  assert.equal(chiChiamaIlGiro("segreta", con({ authorization: "Bearer segreta" })), "chiave");
  assert.equal(chiChiamaIlGiro("segreta", con({ authorization: "Bearer altra" })), "no");
  assert.equal(chiChiamaIlGiro("segreta", con({ "user-agent": "vercel-cron/1.0" })), "no");
  assert.equal(chiChiamaIlGiro("segreta", con({})), "no");
});

test("senza chiave passa chi si presenta come Vercel Cron, ma col freno", () => {
  assert.equal(chiChiamaIlGiro(undefined, con({ "user-agent": "vercel-cron/1.0" })), "cron");
  assert.equal(chiChiamaIlGiro("", con({ "user-agent": "vercel-cron/1.0" })), "cron");
  assert.equal(chiChiamaIlGiro(undefined, con({ "user-agent": "Mozilla/5.0" })), "no");
  assert.equal(chiChiamaIlGiro(undefined, con({ authorization: "Bearer qualcosa" })), "no");
  assert.equal(chiChiamaIlGiro(undefined, con({})), "no");
});

test("il freno è di dieci minuti", () => {
  assert.equal(PAUSA_GIRO_MS, 600_000);
});
