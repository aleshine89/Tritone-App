import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { FILE_DI_PRIMA, FILE_SPEZZATI, idFunzione } from "./id-funzioni.mjs";

test("una funzione spostata tiene l'identificativo che ha sui telefoni (listaSoci, letto dalla copia costruita prima dello spostamento)", () => {
  assert.equal(
    idFunzione({ filename: "src/lib/soci.functions.ts", functionName: "listaSoci_createServerFn_handler" }),
    "2027158b5c3d84d56ff3b23d29b63f755570b6a5f6860fdcd134c95325edb8e0",
  );
});

test("vale per ogni zona staccata (listLogbook, letto dalla copia costruita prima dello spostamento)", () => {
  assert.equal(
    idFunzione({ filename: "src/lib/logbook.functions.ts", functionName: "listLogbook_createServerFn_handler" }),
    "4cb38c71c064a7c81f57397c4b5468061c49f7b02732cdb888cd37ff231cfc14",
  );
});

test("vale anche per le uscite (listUscite, letto dalla copia costruita prima dello spostamento)", () => {
  assert.equal(
    idFunzione({ filename: "src/lib/uscite.functions.ts", functionName: "listUscite_createServerFn_handler" }),
    "a18aeae2dff93c66820a2029c025093168f552c853ef563e8b679b29fdb6bb8f",
  );
});

test("vale anche per il gestore (listScuole, letto dalla copia costruita prima dello spostamento)", () => {
  assert.equal(
    idFunzione({ filename: "src/lib/gestore.functions.ts", functionName: "listScuole_createServerFn_handler" }),
    "2f4da95c27d0bf4a3a3178e1e6f3247e8e7bd051b9d0b97a2b9762fbe634c327",
  );
});

test("è lo stesso conto che TanStack Start fa da solo per il file di prima", () => {
  const nome = "tesseraScheda_createServerFn_handler";
  for (const file of FILE_SPEZZATI) assert.equal(idFunzione({ filename: file, functionName: nome }), createHash("sha256").update(`${FILE_DI_PRIMA}--${nome}`).digest("hex"));
});

test("per tutti gli altri file non decide niente: resta il conto di sempre", () => {
  assert.equal(idFunzione({ filename: FILE_DI_PRIMA, functionName: "getSessionContext_createServerFn_handler" }), undefined);
  assert.equal(idFunzione({ filename: "src/lib/viaggi.functions.ts", functionName: "listaViaggi_createServerFn_handler" }), undefined);
});

test("il percorso vale anche scritto alla maniera di Windows o con «./» davanti", () => {
  const atteso = idFunzione({ filename: "src/lib/soci.functions.ts", functionName: "listaSoci_createServerFn_handler" });
  assert.equal(idFunzione({ filename: "src\\lib\\soci.functions.ts", functionName: "listaSoci_createServerFn_handler" }), atteso);
  assert.equal(idFunzione({ filename: "./src/lib/soci.functions.ts", functionName: "listaSoci_createServerFn_handler" }), atteso);
});

test("i file dell'elenco ci sono davvero (un nome sbagliato lascerebbe cambiare gli identificativi senza accorgersene)", () => {
  for (const file of [FILE_DI_PRIMA, ...FILE_SPEZZATI]) assert.ok(existsSync(new URL("../" + file, import.meta.url)), file);
});
