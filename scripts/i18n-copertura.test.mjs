// Ogni testo italiano che l'app passa a t(), e ogni errore del server mostrato all'utente, deve avere l'inglese.
// Legge il codice con il compilatore TypeScript (nessun avvio dell'app).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const ts = createRequire(import.meta.url)("typescript");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");

/** Messaggi tecnici che l'utente non vede (o non in italiano). */
const INTERNI = new Set([
  "COPIA_VECCHIA",
  "no gate identity key matches the token kid",
  "Pop-up blocked — allow pop-ups for sign-in",
  "Sign-in was cancelled or failed",
  "Invalid connection",
  "chunkSize must be a positive integer",
  "getPglite() is only available on the PGLite fallback (no DATABASE_URL)",
  "PGLite instance failed to initialize",
  "png",
  "file",
  "nota",
]);

function sorgenti(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (!(e.name === "i18n" && dir === join(SRC, "lib"))) sorgenti(p, out);
    } else if (/\.tsx?$/.test(e.name) && !e.name.endsWith(".test.ts") && !e.name.includes("routeTree")) out.push(p);
  }
  return out;
}

const letterale = (n) => (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : null);
const leggi = (file) => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

function chiaviInglesi() {
  const chiavi = new Set();
  const oggetto = (file, nome) => {
    const visita = (n) => {
      if (ts.isVariableDeclaration(n) && n.initializer && ts.isObjectLiteralExpression(n.initializer) && (!nome || n.name.getText() === nome)) {
        for (const p of n.initializer.properties) {
          if (!ts.isPropertyAssignment(p)) continue;
          const k = letterale(p.name) ?? (ts.isIdentifier(p.name) ? p.name.text : null);
          if (k != null) chiavi.add(k);
        }
      }
      ts.forEachChild(n, visita);
    };
    visita(leggi(file));
  };
  const cartella = join(SRC, "lib/i18n/en");
  for (const f of readdirSync(cartella)) oggetto(join(cartella, f));
  oggetto(join(SRC, "lib/i18n.tsx"), "EN");
  return chiavi;
}

function testiDaTradurre() {
  const testi = [];
  for (const file of sorgenti(SRC)) {
    const sf = leggi(file);
    const server = /functions\.ts$|\.server\.ts$|routes[\\/]api[\\/]/.test(file);
    const costanti = new Map();
    const raccogli = (n) => {
      if (ts.isVariableDeclaration(n) && n.initializer && ts.isIdentifier(n.name)) {
        const v = letterale(n.initializer);
        if (v != null) costanti.set(n.name.text, v);
      }
      ts.forEachChild(n, raccogli);
    };
    raccogli(sf);
    const dove = (n) => `${relative(ROOT, file)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
    const visita = (n) => {
      if (ts.isCallExpression(n)) {
        const nome = n.expression.getText(sf);
        const arg = /^(t|tOra|tScelta)$/.test(nome) ? n.arguments[0] : nome === "traduci" || nome === "messaggioErrore" ? n.arguments[1] : undefined;
        const s = arg ? letterale(arg) : null;
        if (s && /[a-zà-ù]/i.test(s)) testi.push({ s, dove: dove(n) });
      }
      if (ts.isNewExpression(n) && n.expression.getText(sf) === "Error" && n.arguments?.[0]) {
        const a = n.arguments[0];
        const s = letterale(a) ?? (ts.isIdentifier(a) ? costanti.get(a.text) : null);
        if (s && /[a-zà-ù]/i.test(s) && !INTERNI.has(s) && (server || /[àèéìòù]|\b(non|il|la|di|del|della|un|una)\b/i.test(s))) testi.push({ s, dove: dove(n) });
      }
      ts.forEachChild(n, visita);
    };
    visita(sf);
  }
  return testi;
}

test("ogni testo passato a t() e ogni errore mostrato ha l'inglese", () => {
  const en = chiaviInglesi();
  const mancano = testiDaTradurre().filter((x) => !en.has(x.s));
  assert.deepEqual(
    mancano.map((x) => `${x.dove}  ${x.s}`),
    [],
    "Aggiungi questi testi in src/lib/i18n/en/*.ts",
  );
});
