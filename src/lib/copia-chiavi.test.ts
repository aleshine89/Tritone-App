import assert from "node:assert/strict";
import test from "node:test";
import { ALFABETO, LUNGHEZZA_CODICE, apriChiaveCopia, apriPortachiavi, chiudiChiaveCopia, chiudiPortachiavi, creaChiaveCopia, creaCodice, formattaCodice, normalizzaCodice, pubblicaDaPrivata, unisciChiavi } from "./copia-chiavi.ts";

const GIRI_PROVA = 1000;

test("il codice ha 24 caratteri dell'alfabeto e cambia ogni volta", () => {
  const visti = new Set<string>();
  for (let i = 0; i < 50; i += 1) {
    const codice = creaCodice();
    assert.equal(codice.length, LUNGHEZZA_CODICE);
    for (const lettera of codice) assert.ok(ALFABETO.includes(lettera));
    visti.add(codice);
  }
  assert.equal(visti.size, 50);
});

test("il codice si scrive a gruppi e si rilegge anche scritto male", () => {
  const codice = "K7PM3XQA9TREWB4N0123ABCD";
  assert.equal(formattaCodice(codice), "K7PM-3XQA-9TRE-WB4N-0123-ABCD");
  assert.equal(normalizzaCodice("k7pm 3xqa-9tre wb4n-o123-abcd"), codice);
  assert.equal(normalizzaCodice("K7PM-3XQA-9TRE-WB4N-0I23-ABCD"), "K7PM3XQA9TREWB4N0123ABCD");
  assert.equal(normalizzaCodice("K7PM-3XQA"), "");
  assert.equal(normalizzaCodice("U7PM3XQA9TREWB4N0123ABCD"), "");
});

test("la chiave della copia si apre solo col codice giusto", async () => {
  const kb = creaChiaveCopia();
  const codice = creaCodice();
  const chiusa = await chiudiChiaveCopia(kb, formattaCodice(codice), GIRI_PROVA);
  assert.equal(await apriChiaveCopia(chiusa, codice.toLowerCase()), kb);
  await assert.rejects(apriChiaveCopia(chiusa, creaCodice()), /Codice non giusto/);
});

test("il portachiavi si chiude e si riapre con la chiave della copia", async () => {
  const kb = creaChiaveCopia();
  const chiavi = [{ tipo: "mia" as const, privata: "AAA", pubblica: "BBB" }, { tipo: "centro" as const, privata: "CCC", clubId: 3 }];
  const chiuso = await chiudiPortachiavi(kb, chiavi);
  assert.deepEqual(await apriPortachiavi(kb, chiuso), chiavi);
  await assert.rejects(apriPortachiavi(creaChiaveCopia(), chiuso));
});

test("unendo le chiavi non si perde niente e non ci sono doppioni", () => {
  const a = [{ tipo: "mia" as const, privata: "1" }, { tipo: "centro" as const, privata: "2" }];
  const b = [{ tipo: "mia" as const, privata: "2" }, { tipo: "mia" as const, privata: "3" }];
  assert.deepEqual(unisciChiavi(a, b).map((item) => item.privata), ["1", "2", "3"]);
});

test("dalla privata si ritrova la sua pubblica", async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const b64 = (buf: ArrayBuffer) => Buffer.from(new Uint8Array(buf)).toString("base64");
  const privata = b64(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const pubblica = b64(await crypto.subtle.exportKey("spki", pair.publicKey));
  assert.equal(await pubblicaDaPrivata(privata), pubblica);
});

test("cassaforte: si riapre con la chiave del telefono e solo per la stessa persona", async () => {
  const { chiudiCassaforte, apriCassaforte, creaChiaveCopia, creaIdTelefono } = await import("./copia-chiavi.ts");
  const chiave = creaChiaveCopia();
  // segni lunghi col trattino: in un testo cifrato non capitano per caso (due lettere sole sì, ogni tanto)
  const chiavi = [{ tipo: "mia" as const, privata: "PRIVATA-DI-PROVA", pubblica: "BBBB" }, { tipo: "centro" as const, privata: "CCCC", clubId: 3 }];
  const copia = { userId: "u1", kb: "COPIA-DI-PROVA", creata: 1, salvato: true };
  const testo = await chiudiCassaforte(chiave, { userId: "u1", chiavi, copia });
  assert.ok(!testo.includes("PRIVATA-DI-PROVA") && !testo.includes("COPIA-DI-PROVA"));
  const aperta = await apriCassaforte<typeof copia>(chiave, testo, "u1");
  assert.deepEqual(aperta.chiavi, chiavi);
  assert.deepEqual(aperta.copia, copia);
  await assert.rejects(apriCassaforte(chiave, testo, "u2"));
  await assert.rejects(apriCassaforte(creaChiaveCopia(), testo, "u1"));
  assert.match(creaIdTelefono(), /^[a-f0-9]{32}$/);
});
