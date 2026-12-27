import assert from "node:assert/strict";
import { test } from "node:test";
import { miniFotoValida, miniaturaFoto } from "./foto-mini.ts";

const jpeg = (lunga: number) => "data:image/jpeg;base64," + "A".repeat(lunga);

test("una JPEG piccola in base64 passa così com'è", () => {
  assert.equal(miniFotoValida(jpeg(2000)), jpeg(2000));
  assert.equal(miniFotoValida("data:image/webp;base64,AAAA"), "data:image/webp;base64,AAAA");
});

test("una foto troppo grande non è una miniatura", () => {
  assert.equal(miniFotoValida(jpeg(60_000)), "");
  assert.notEqual(miniFotoValida(jpeg(59_000)), "");
});

test("tutto quello che non è una JPEG o WebP in base64 viene scartato", () => {
  assert.equal(miniFotoValida("data:image/png;base64,AAAA"), "");
  assert.equal(miniFotoValida("data:image/svg+xml;base64,AAAA"), "");
  assert.equal(miniFotoValida("data:text/html;base64,AAAA"), "");
  assert.equal(miniFotoValida("https://esempio.it/foto.jpg"), "");
  assert.equal(miniFotoValida('data:image/jpeg;base64,AAAA" onerror="x'), "");
  assert.equal(miniFotoValida("data:image/jpeg;base64,"), "");
  assert.equal(miniFotoValida(""), "");
  assert.equal(miniFotoValida(null), "");
  assert.equal(miniFotoValida(42), "");
  assert.equal(miniFotoValida({ data: jpeg(10) }), "");
});

test("fuori dal telefono (senza pagina) la miniatura non si prepara e non dà errore", async () => {
  assert.equal(await miniaturaFoto(jpeg(100)), "");
  assert.equal(await miniaturaFoto("non è una foto"), "");
});
