import assert from "node:assert/strict";
import { test } from "node:test";
import { MASSIMO_PESANTI, haFirma, leggiPesantiLocali, rigaSenzaImmagini, salvaPesantiLocali, togliPesantiLocali, unisciPesanti } from "./logbook-pesanti.ts";

function memoriaFinta(capienza = Infinity) {
  const dati = new Map<string, string>();
  return {
    dati,
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > capienza) throw new Error("QuotaExceededError");
      dati.set(k, v);
    },
    removeItem: (k: string) => void dati.delete(k),
  };
}

test("la copia sul telefono si salva e si rilegge, per persona", () => {
  const m = memoriaFinta();
  salvaPesantiLocali("anna", 7, { guidaFirma: "F7", profiloFoto: "P7" }, 100, m);
  assert.deepEqual(leggiPesantiLocali("anna", 7, m), { guidaFirma: "F7", profiloFoto: "P7" });
  assert.equal(leggiPesantiLocali("anna", 8, m), null);
  assert.equal(leggiPesantiLocali("bruno", 7, m), null);
});

test("restano le ultime aperte, le più vecchie escono", () => {
  const m = memoriaFinta();
  for (let i = 1; i <= MASSIMO_PESANTI + 5; i += 1) salvaPesantiLocali("anna", i, { guidaFirma: `F${i}`, profiloFoto: "" }, i, m);
  assert.equal(leggiPesantiLocali("anna", 1, m), null);
  assert.equal(leggiPesantiLocali("anna", 5, m), null);
  assert.deepEqual(leggiPesantiLocali("anna", 6, m), { guidaFirma: "F6", profiloFoto: "" });
  assert.deepEqual(leggiPesantiLocali("anna", MASSIMO_PESANTI + 5, m), { guidaFirma: `F${MASSIMO_PESANTI + 5}`, profiloFoto: "" });
});

test("riaprire un'immersione la porta in cima senza raddoppiarla", () => {
  const m = memoriaFinta();
  salvaPesantiLocali("anna", 1, { guidaFirma: "vecchia", profiloFoto: "" }, 1, m);
  salvaPesantiLocali("anna", 2, { guidaFirma: "F2", profiloFoto: "" }, 2, m);
  salvaPesantiLocali("anna", 1, { guidaFirma: "nuova", profiloFoto: "" }, 3, m);
  const voci = JSON.parse(m.dati.get("tritone-logbook-pesanti-anna") ?? "[]") as { id: number }[];
  assert.deepEqual(voci.map((v) => v.id), [1, 2]);
  assert.equal(leggiPesantiLocali("anna", 1, m)?.guidaFirma, "nuova");
});

test("telefono pieno: tiene le più recenti che ci stanno, senza errori", () => {
  const m = memoriaFinta(400);
  for (let i = 1; i <= 10; i += 1) salvaPesantiLocali("anna", i, { guidaFirma: "x".repeat(60), profiloFoto: "" }, i, m);
  assert.ok(leggiPesantiLocali("anna", 10, m), "l'ultima aperta c'è");
  assert.equal(leggiPesantiLocali("anna", 1, m), null);
  const strettissima = memoriaFinta(10);
  assert.doesNotThrow(() => salvaPesantiLocali("anna", 1, { guidaFirma: "x".repeat(60), profiloFoto: "" }, 1, strettissima));
  assert.equal(leggiPesantiLocali("anna", 1, strettissima), null);
});

test("senza firma e senza foto la copia si toglie", () => {
  const m = memoriaFinta();
  salvaPesantiLocali("anna", 3, { guidaFirma: "F3", profiloFoto: "" }, 1, m);
  salvaPesantiLocali("anna", 3, { guidaFirma: "", profiloFoto: "" }, 2, m);
  assert.equal(leggiPesantiLocali("anna", 3, m), null);
  salvaPesantiLocali("anna", 4, { guidaFirma: "F4", profiloFoto: "" }, 3, m);
  togliPesantiLocali("anna", 4, m);
  assert.equal(m.dati.has("tritone-logbook-pesanti-anna"), false);
});

test("dati rovinati nella memoria non rompono niente", () => {
  const m = memoriaFinta();
  m.dati.set("tritone-logbook-pesanti-anna", "{non è json");
  assert.equal(leggiPesantiLocali("anna", 1, m), null);
  salvaPesantiLocali("anna", 1, { guidaFirma: "F1", profiloFoto: "" }, 1, m);
  assert.equal(leggiPesantiLocali("anna", 1, m)?.guidaFirma, "F1");
});

test("haFirma: vale l'immagine oppure il segno dell'elenco leggero", () => {
  assert.equal(haFirma({ guidaFirma: "data:..." }), true);
  assert.equal(haFirma({ guidaFirma: "", firmata: true }), true);
  assert.equal(haFirma({ guidaFirma: "", firmata: false }), false);
  assert.equal(haFirma({ guidaFirma: "" }), false);
});

test("la riga senza immagini ricorda che firma e foto ci sono", () => {
    const piena = { id: 4, punto: "Trave", guidaFirma: "FIRMA", profiloFoto: "FOTO", profiloMini: "MINI" };
    assert.deepEqual(rigaSenzaImmagini(piena), { id: 4, punto: "Trave", guidaFirma: "", profiloFoto: "", profiloMini: "", firmata: true, profiloConFoto: true, leggera: true });
    const giaLeggera = { id: 5, guidaFirma: "", profiloFoto: "", profiloMini: "MINI", firmata: false, profiloConFoto: true, leggera: true };
    assert.deepEqual(rigaSenzaImmagini(giaLeggera), { ...giaLeggera, profiloMini: "" });
    const semplice = { id: 6, guidaFirma: "", profiloFoto: "" };
    assert.deepEqual(rigaSenzaImmagini(semplice), { id: 6, guidaFirma: "", profiloFoto: "", profiloMini: "", firmata: false, profiloConFoto: false, leggera: false });
});

const leggera = { id: 1, guidaFirma: "", profiloFoto: "", firmata: true, profiloConFoto: true, leggera: true };

test("i pezzi arrivati riempiono la riga leggera", () => {
  assert.deepEqual(unisciPesanti(leggera, { guidaFirma: "F", profiloFoto: "P" }), { ...leggera, guidaFirma: "F", profiloFoto: "P", leggera: false });
});

test("una foto nuova o una firma appena fatta non vengono sovrascritte", () => {
  const conFotoNuova = { ...leggera, profiloFoto: "NUOVA" };
  assert.equal(unisciPesanti(conFotoNuova, { guidaFirma: "F", profiloFoto: "VECCHIA" }).profiloFoto, "NUOVA");
  const appenaFirmata = { ...leggera, guidaFirma: "APPENA" };
  assert.equal(unisciPesanti(appenaFirmata, { guidaFirma: "ALTRA", profiloFoto: "P" }).guidaFirma, "APPENA");
});

test("una firma che l'elenco dice tolta non torna dalla copia", () => {
  const senzaFirma = { ...leggera, firmata: false };
  const esito = unisciPesanti(senzaFirma, { guidaFirma: "VECCHIA FIRMA", profiloFoto: "P" });
  assert.equal(esito.guidaFirma, "");
  assert.equal(esito.profiloFoto, "P");
  const senzaFoto = { ...leggera, profiloConFoto: false };
  assert.equal(unisciPesanti(senzaFoto, { guidaFirma: "F", profiloFoto: "FOTO VECCHIA" }).profiloFoto, "");
});

test("i pezzi veri sostituiscono quelli messi dalla copia sul telefono", () => {
  const copia = { guidaFirma: "COPIA", profiloFoto: "COPIA-P" };
  const daCopia = unisciPesanti(leggera, copia);
  assert.equal(daCopia.guidaFirma, "COPIA");
  const veri = unisciPesanti(daCopia, { guidaFirma: "VERA", profiloFoto: "VERA-P" }, copia);
  assert.equal(veri.guidaFirma, "VERA");
  assert.equal(veri.profiloFoto, "VERA-P");
  // senza sapere della copia, quello che c'è resta (potrebbe averlo messo la persona)
  assert.equal(unisciPesanti(daCopia, { guidaFirma: "VERA", profiloFoto: "VERA-P" }).guidaFirma, "COPIA");
});
