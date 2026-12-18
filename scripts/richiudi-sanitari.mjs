#!/usr/bin/env node
/**
 * Passaggio unico (sicuro da ripetere): chiude con la chiave pubblica del centro i dati sanitari e riservati
 * rimasti in chiaro nel database, poi cancella la copia in chiaro.
 *  - questionari medici normali (submissions): le risposte q1…q10 e qa1…qg6 → payload.cifratoExtra;
 *  - moduli dei viaggi (viaggio_moduli): questionario medico e campi riservati del registro → payload.cifrato
 *    (club che organizza) e payload.cifratoOspite (diving che ospita, se ha la chiave); foto del modulo → busta.
 * Per chiudere basta la chiave pubblica: aprire resta possibile solo al titolare, con la chiave privata.
 * Gira dopo le migrazioni a ogni deploy; senza DATABASE_URL non fa niente. Un errore non blocca il deploy.
 */
import pg from "pg";
import { webcrypto } from "node:crypto";
import { pathToFileURL } from "node:url";

const subtle = webcrypto.subtle;

const b64 = (buf) => Buffer.from(new Uint8Array(buf)).toString("base64");
const daB64 = (text) => new Uint8Array(Buffer.from(text, "base64"));

// stessa busta di src/lib/cifrario.ts → cifra()
async function cifra(pubblica, testo) {
  const eph = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const scuola = await subtle.importKey("spki", daB64(pubblica), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const bits = await subtle.deriveBits({ name: "ECDH", public: scuola }, eph.privateKey, 256);
  const aes = await subtle.importKey("raw", bits, "AES-GCM", false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const chiuso = await subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(testo));
  const ephPub = await subtle.exportKey("spki", eph.publicKey);
  return JSON.stringify({ e: b64(ephPub), i: b64(iv.buffer), c: b64(chiuso) });
}

// stessa busta di src/lib/cifrario.ts → cifraPerChiavi() (file chiuso una volta, chiave chiusa per ognuno)
async function cifraPerChiavi(pubbliche, testo) {
  const grezza = webcrypto.getRandomValues(new Uint8Array(32));
  const aes = await subtle.importKey("raw", grezza, "AES-GCM", false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const chiuso = await subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(testo));
  const k = [];
  for (const pubblica of pubbliche.filter(Boolean)) k.push(await cifra(pubblica, b64(grezza.buffer)));
  return JSON.stringify({ v: 2, k, i: b64(iv.buffer), c: b64(chiuso) });
}

const DOMANDA = /^q[a-g]?\d+$/;
const CAMPI_CHIUSI = ["codice_fiscale", "numero_documento", "tipo_documento", "emergenza_nome", "emergenza_telefono", "emergenza_rapporto", "assicurazione_numero", "numero_rc"];
function sanitaria(key) {
  return key.startsWith("q_") || DOMANDA.test(key) || key.startsWith("med_") || key === "firma" || key === "dichiarazione_veritiera" || key === "data_nascita" || key === "foto_certificato" || key === "foto_certificato_nome";
}
function chiusaViaggio(formKey, key) {
  if (formKey === "questionario-medico") return sanitaria(key);
  if (formKey === "registro-immersione") return CAMPI_CHIUSI.includes(key) || key === "firma";
  return false;
}
function oggetto(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return { ...raw };
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** `db` è un client con query(testo, parametri) → { rows } (pg o PGLite). */
export async function richiudi(db) {
  const conti = { schede: 0, schedeSenzaChiave: 0, moduli: 0, moduliSenzaChiave: 0, foto: 0, sociDoc: 0, sociDocSenzaChiave: 0 };
  {
    const esiste = async (tabella) => (await db.query("select to_regclass($1) as t", [tabella])).rows[0]?.t != null;

    if (await esiste("public.submissions")) {
      const righe = (await db.query(
        `select s.id, s.payload, c.chiave_pubblica from submissions s left join club c on c.id = s.club_id where s.form_key = 'questionario-medico'`,
      )).rows;
      for (const riga of righe) {
        const payload = oggetto(riga.payload);
        const aperte = Object.keys(payload).filter((key) => DOMANDA.test(key) && payload[key]);
        if (!aperte.length) continue;
        if (!riga.chiave_pubblica) {
          conti.schedeSenzaChiave += 1;
          continue;
        }
        const extra = {};
        for (const key of aperte) extra[key] = payload[key];
        payload.cifratoExtra = await cifra(riga.chiave_pubblica, JSON.stringify(extra));
        for (const key of Object.keys(payload)) if (DOMANDA.test(key)) delete payload[key];
        await db.query("update submissions set payload = $1::jsonb where id = $2", [JSON.stringify(payload), riga.id]);
        conti.schede += 1;
      }
    }

    if (await esiste("public.viaggio_moduli")) {
      const righe = (await db.query(
        `select m.persona_id, m.form_key, m.payload, m.foto, m.confermato, c.chiave_pubblica as organizzatore, o.chiave_pubblica as ospite
         from viaggio_moduli m
         join viaggio_persone p on p.id = m.persona_id
         join viaggi v on v.id = p.viaggio_id
         join club c on c.id = v.club_id
         left join club o on o.id = v.ospite_club_id`,
      )).rows;
      for (const riga of righe) {
        const payload = oggetto(riga.payload);
        const chiusi = {};
        for (const [key, value] of Object.entries(payload)) if (value && chiusaViaggio(riga.form_key, key)) chiusi[key] = value;
        const fotoInChiaro = typeof riga.foto === "string" && riga.foto.startsWith("data:image/");
        if (!Object.keys(chiusi).length && !fotoInChiaro) continue;
        if (!riga.organizzatore) {
          conti.moduliSenzaChiave += 1;
          continue;
        }
        let foto = riga.foto ?? "";
        if (Object.keys(chiusi).length && !payload.cifrato) {
          const testo = JSON.stringify(chiusi);
          payload.cifrato = await cifra(riga.organizzatore, testo);
          if (riga.ospite) payload.cifratoOspite = await cifra(riga.ospite, testo);
          if (riga.form_key === "questionario-medico" && !payload.sintesi) {
            const si = Object.entries(chiusi).some(([key, value]) => (key === "q3" || key === "q5" || key === "q10" || /^q[a-g]\d/.test(key)) && value === "si");
            payload.sintesi = chiusi.med_esito === "approvato" ? "approvato" : chiusi.med_esito === "non-approvato" ? "non-approvato" : si ? "positiva" : "nessuna";
          }
          const fatto = riga.confermato === true || riga.confermato === "t" || riga.confermato === "true";
          payload.completo = fatto ? "si" : "";
          for (const key of Object.keys(chiusi)) delete payload[key];
          conti.moduli += 1;
        }
        if (fotoInChiaro) {
          const o = await cifra(riga.organizzatore, foto);
          const h = riga.ospite ? await cifra(riga.ospite, foto) : "";
          foto = JSON.stringify(h ? { o, h } : { o });
          conti.foto += 1;
        }
        await db.query("update viaggio_moduli set payload = $1, foto = $2 where persona_id = $3 and form_key = $4", [
          JSON.stringify(payload),
          foto,
          riga.persona_id,
          riga.form_key,
        ]);
      }
    }

    // Documenti dei soci (certificato medico e assicurazione, 18/12/2026): chiusi con la chiave del centro.
    // Uno alla volta, perché i file sono grandi.
    if (await esiste("public.soci_documenti")) {
      const ids = (await db.query(
        `select d.id from soci_documenti d where d.file_data like 'data:%' order by d.id`,
      )).rows;
      for (const { id } of ids) {
        const riga = (await db.query(
          `select d.file_data, c.chiave_pubblica
           from soci_documenti d
           left join submissions s on s.id = d.submission_id
           left join club c on c.id = s.club_id
           where d.id = $1`,
          [id],
        )).rows[0];
        if (!riga || typeof riga.file_data !== "string" || !riga.file_data.startsWith("data:")) continue;
        if (!riga.chiave_pubblica) {
          conti.sociDocSenzaChiave += 1;
          continue;
        }
        const chiuso = await cifraPerChiavi([riga.chiave_pubblica], riga.file_data);
        await db.query("update soci_documenti set file_data = $1 where id = $2 and file_data like 'data:%'", [chiuso, id]);
        conti.sociDoc += 1;
      }
    }
  }
  return conti;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.log("[richiudi] DATABASE_URL non c'è: salto.");
    return;
  }
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const db = await pool.connect();
  try {
    const conti = await richiudi(db);
    console.log(`[richiudi] questionari chiusi: ${conti.schede} (senza chiave del centro: ${conti.schedeSenzaChiave}); moduli dei viaggi chiusi: ${conti.moduli}, foto: ${conti.foto} (senza chiave: ${conti.moduliSenzaChiave}); documenti dei soci chiusi: ${conti.sociDoc} (senza chiave: ${conti.sociDocSenzaChiave}).`);
  } finally {
    db.release();
    await pool.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((err) => {
  // non blocca il deploy: al prossimo giro riprova
  console.error("[richiudi] non riuscito:", err?.message || err);
  process.exit(0);
});
