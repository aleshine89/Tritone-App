import { test } from "node:test";
import assert from "node:assert/strict";
import { byteDaDato, campo, crc32, creaZip, datiJson, paginaLeggimi, preparaCopia, sezione, type CopiaDati } from "./copia-dati.ts";

const copia = (): CopiaDati => ({
  versione: 1,
  creato: "2026-12-25T15:00:00.000Z",
  lingua: "it",
  persona: "Luca <Bianchi>",
  sezioni: [
    sezione("account", "Account", [campo("nome", "Nome", "Luca"), campo("vuoto", "Vuoto", "")]),
    sezione("logbook", "Logbook", [], { colonne: [campo("data", "Data"), campo("foto", "Foto")], righe: [{ data: "2026-08-15", foto: "Foto/logbook/1-2026-08-15.jpg" }] }),
    sezione("anagrafica", "Anagrafica", [], undefined, { busta: "{\"chiusa\":1}" }),
  ],
  file: [
    { percorso: "Foto/logbook/1-2026-08-15.jpg", tabella: "logbook_photos", id: "1", cifrato: false },
    { percorso: "Documenti/brevetto.jpg", tabella: "brevetti", id: "2", cifrato: true },
  ],
});

test("crc32 del controllo standard", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("byteDaDato legge base64, testo e data URL non base64", () => {
  assert.deepEqual([...byteDaDato("data:image/png;base64,QUJD")], [65, 66, 67]);
  assert.deepEqual([...byteDaDato("[1,2]")], [91, 49, 44, 50, 93]);
  assert.equal(new TextDecoder().decode(byteDaDato("data:text/plain,ciao%20mare")), "ciao mare");
});

test("lo zip ha intestazioni, indice e fine coerenti", () => {
  const zip = creaZip([{ nome: "à.txt", dati: new TextEncoder().encode("ciao") }, { nome: "b/c.bin", dati: new Uint8Array([1, 2, 3]) }], new Date(2026, 11, 25, 16, 0, 0));
  const v = new DataView(zip.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  const fine = zip.length - 22;
  assert.equal(v.getUint32(fine, true), 0x06054b50);
  assert.equal(v.getUint16(fine + 10, true), 2);
  const inizioIndice = v.getUint32(fine + 16, true);
  assert.equal(v.getUint32(inizioIndice, true), 0x02014b50);
  assert.equal(v.getUint32(inizioIndice + 16, true), crc32(new TextEncoder().encode("ciao")));
  assert.equal(v.getUint16(inizioIndice + 8, true) & 0x0800, 0x0800);
});

test("Leggimi: testi protetti, link ai file presenti, nota per quelli mancanti", () => {
  const html = paginaLeggimi(copia(), [{ percorso: "Documenti/brevetto.jpg", motivo: "chiuso" }]);
  assert.ok(html.includes("Luca &lt;Bianchi&gt;"));
  assert.ok(html.includes('<a href="Foto/logbook/1-2026-08-15.jpg">'));
  assert.ok(html.includes("Documenti/brevetto.jpg: chiuso"));
  assert.ok(!html.includes(">Vuoto<"));
});

test("dati.json: una voce per sezione, senza campi vuoti", () => {
  const j = JSON.parse(datiJson(copia())) as Record<string, { campi?: Record<string, string>; righe?: unknown[] }>;
  assert.deepEqual(j.account.campi, { nome: "Luca" });
  assert.equal(j.logbook.righe?.length, 1);
});

test("preparaCopia: apre l'anagrafica, mette i file e segna quelli che non si aprono", async () => {
  const { zip, mancanti } = await preparaCopia(
    copia(),
    async (f) => (f.cifrato ? "{\"busta\":1}" : "data:image/jpeg;base64,QUJD"),
    async (busta) => {
      if (busta === "{\"chiusa\":1}") return JSON.stringify({ codice_fiscale: "BNCLCU80A01H501X" });
      throw new Error("no");
    },
  );
  assert.deepEqual(mancanti.map((m) => m.percorso), ["Documenti/brevetto.jpg"]);
  const testo = new TextDecoder().decode(zip);
  assert.ok(testo.includes("Leggimi.html"));
  assert.ok(testo.includes("BNCLCU80A01H501X"));
  assert.ok(testo.includes("Foto/logbook/1-2026-08-15.jpg"));
});
