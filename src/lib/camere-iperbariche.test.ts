// La proposta della camera iperbarica più vicina: l'elenco deve restare sano e la scelta quella attesa.
import assert from "node:assert/strict";
import test from "node:test";
import { CAMERE_IPERBARICHE, camereVicine, cercaCamere, distanzaKm, nomeConLuogo, numeriDaChiamare, telefoniInRiga } from "./camere-iperbariche.ts";

test("l'elenco è intero e ogni voce ha nome, luogo, telefono e coordinate in Italia", () => {
  assert.equal(CAMERE_IPERBARICHE.length, 55);
  const visti = new Set<string>();
  for (const camera of CAMERE_IPERBARICHE) {
    assert.ok(camera.nome.length > 3, camera.nome);
    assert.ok(camera.luogo.length > 2, camera.nome);
    assert.ok(camera.telefoni.length >= 1, camera.nome);
    for (const voce of camera.telefoni) assert.match(voce.numero, /^0\d{1,3} \d{5,8}$/, `${camera.nome}: ${voce.numero}`);
    assert.ok(camera.lat > 35 && camera.lat < 47.2 && camera.lon > 6.5 && camera.lon < 18.6, camera.nome);
    const chiave = nomeConLuogo(camera);
    assert.ok(!visti.has(chiave), `doppia: ${chiave}`);
    visti.add(chiave);
  }
});

test("la distanza in linea d'aria torna (Ancona–Ravenna, circa 140 km)", () => {
  const km = distanzaKm(43.617, 13.517, 44.42, 12.2);
  assert.ok(km > 130 && km < 150, String(km));
});

test("da Numana: le tre più vicine e poi la prima che dichiara le urgenze", () => {
  const vicine = camereVicine(43.51, 13.62);
  assert.deepEqual(
    vicine.map((camera) => camera.luogo),
    ["Porto Sant'Elpidio (FM)", "Fano (PU)", "San Marino", "Ravenna"],
  );
  assert.ok(vicine[0].km > 20 && vicine[0].km < 40, String(vicine[0].km));
  assert.equal(vicine[3].urgenze, true);
  assert.ok(vicine.every((camera, i) => i === 0 || camera.km >= vicine[i - 1].km));
});

test("se tra le tre più vicine una dichiara le urgenze non se ne aggiunge una quarta", () => {
  const vicine = camereVicine(45.44, 12.33); // Venezia
  assert.equal(vicine.length, 3);
  assert.equal(vicine[0].luogo, "Marghera (VE)");
});

test("lontano dall'Italia non propone niente", () => {
  assert.deepEqual(camereVicine(27.26, 33.81), []); // Hurghada
});

test("i numeri in riga, con quando rispondono", () => {
  const roma = CAMERE_IPERBARICHE.find((camera) => camera.luogo === "Roma");
  assert.ok(roma);
  assert.equal(telefoniInRiga(roma), "di giorno 06 49970424 · notte e festivi 06 49978024");
  assert.equal(telefoniInRiga(roma, (testo) => (testo === "di giorno" ? "daytime" : "night and holidays")), "daytime 06 49970424 · night and holidays 06 49978024");
});

test("dal telefono salvato escono i numeri da chiamare", () => {
  assert.deepEqual(numeriDaChiamare("di giorno 06 49970424 · notte e festivi 06 49978024"), [
    { testo: "di giorno 06 49970424", tel: "tel:+390649970424" },
    { testo: "notte e festivi 06 49978024", tel: "tel:+390649978024" },
  ]);
  assert.deepEqual(numeriDaChiamare("0544 500152"), [{ testo: "0544 500152", tel: "tel:+390544500152" }]);
  assert.deepEqual(numeriDaChiamare("+356 2123 4567"), [{ testo: "+356 2123 4567", tel: "tel:+35621234567" }]);
  assert.deepEqual(numeriDaChiamare("chiedere in segreteria"), [{ testo: "chiedere in segreteria", tel: null }]);
  assert.deepEqual(numeriDaChiamare(""), []);
});

test("la ricerca non bada ad accenti e maiuscole", () => {
  assert.deepEqual(cercaCamere("citta di brescia").map((camera) => camera.luogo), ["Brescia"]);
  assert.equal(cercaCamere("napoli").length, 4);
  assert.deepEqual(cercaCamere("x"), []);
});
