import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { CATALOGO_SCUBADEX } from "@/lib/scubadex-catalogo";
import { formByKey } from "@/lib/forms";
import { leggiParti, parteInRiga } from "@/lib/parti-pezzo";
import { campo, giornoRoma, quandoRoma, sezione, type Campo, type CopiaDati, type FileCopia, type Sezione } from "@/lib/copia-dati";

// «Scarica i miei dati» (25/12/2026): tutti i dati della persona, in sezioni ordinate, una volta sola.
// I file non viaggiano qui (una risposta sola sarebbe troppo grande): l'elenco dice dove sono e il telefono li chiede uno alla volta.

type Riga = Record<string, unknown>;

const testo = (v: unknown): string => (v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v));
const giorno = (v: unknown): string => giornoRoma(v);
const sino = (v: unknown, en: boolean): string => (v === true || v === "t" || v === "true" ? (en ? "yes" : "sì") : v === false || v === "f" || v === "false" ? "no" : "");
const nomeSpecie = (id: string): string => {
  const s = CATALOGO_SCUBADEX.find((item) => item.id === id);
  return s ? `${s.nomeComune} (${s.nomeScientifico})` : id;
};
const estensione = (tipo: string, nome = ""): string => {
  const dalNome = /\.([a-z0-9]{2,5})$/i.exec(nome)?.[1];
  if (dalNome) return dalNome.toLowerCase();
  const parte = tipo.split("/")[1]?.split(/[;+]/)[0] ?? "";
  return ({ jpeg: "jpg", "svg": "svg", webm: "webm", mpeg: "mp3", "x-m4a": "m4a", mp4: "m4a", pdf: "pdf", png: "png", webp: "webp", gif: "gif", heic: "heic", ogg: "ogg" } as Record<string, string>)[parte] ?? (parte || "bin");
};
/** L'estensione dall'inizio del data URL (data:image/png;base64,…). */
const estDaTesta = (testa: unknown): string => estensione(/^data:([^;,]+)/.exec(testo(testa))?.[1] ?? "image/jpeg");
const pulito = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).toLowerCase() || "file";

/** Una sezione che non si riesce a leggere non ferma la copia: lo dice e si va avanti. */
async function prova<T>(fn: () => Promise<T>, vuoto: T): Promise<T> {
  try {
    return await fn();
  } catch (reason) {
    console.error("[copia-dati]", reason instanceof Error ? reason.message : reason);
    return vuoto;
  }
}

export const copiaMieiDati = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<CopiaDati> => {
    const sql = await getSql();
    return raccogli(sql, context.userId);
  });

export async function raccogli(sql: Sql, io: string): Promise<CopiaDati> {
  const profilo = (await sql<Riga>`
    select user_id, role, nome, cognome, telefono, club_id, ruolo, piano, prova_fino::text as prova_fino, pro_fino::text as pro_fino, lingua,
           created_at, anagrafica, (foto_data is not null and foto_data <> '') as ha_foto, left(foto_data, 40) as foto_testa
    from profiles where user_id = ${io}
  `)[0];
  if (!profilo) throw new Error("Completa prima il profilo.");
  const en = profilo.lingua === "en";
  const L = (it: string, eng: string) => (en ? eng : it);
  const ruolo = testo(profilo.role);
  const file: FileCopia[] = [];
  const sezioni: Sezione[] = [];
  const usati = new Set<string>();
  const percorso = (cartella: string, base: string, est: string): string => {
    let nome = `${cartella}/${base}.${est}`;
    for (let n = 2; usati.has(nome); n++) nome = `${cartella}/${base}-${n}.${est}`;
    usati.add(nome);
    return nome;
  };
  const aggiungiFile = (f: Omit<FileCopia, "percorso">, cartella: string, base: string, est: string): string => {
    const p = percorso(cartella, pulito(base), est);
    file.push({ ...f, percorso: p });
    return p;
  };
  const C = {
    foto: L("Foto", "Photos"),
    voce: L("Note vocali", "Voice notes"),
    doc: L("Documenti", "Documents"),
    file: L("File", "Files"),
  };

  // 1. Account
  const utente = await prova(async () => (await sql<Riga>`select email, name, "createdAt" as creato from "user" where id = ${io}`)[0] ?? null, null);
  const accessoCon = await prova(async () => (await sql<Riga>`select "providerId" as provider from "account" where "userId" = ${io}`).map((r) => testo(r.provider)), []);
  const fotoProfilo = profilo.ha_foto ? aggiungiFile({ tabella: "profilo", id: "0", cifrato: false }, C.foto, L("foto-profilo", "profile-photo"), estDaTesta(profilo.foto_testa)) : "";
  sezioni.push(
    sezione("account", L("Account", "Account"), [
      campo("nome", L("Nome", "First name"), testo(profilo.nome)),
      campo("cognome", L("Cognome", "Last name"), testo(profilo.cognome)),
      campo("email", "Email", testo(utente?.email)),
      campo("telefono", L("Telefono", "Phone"), testo(profilo.telefono)),
      campo("ruolo", L("Tipo di account", "Account type"), nomeRuolo(ruolo, testo(profilo.ruolo), en)),
      campo("lingua", L("Lingua", "Language"), en ? "English" : "Italiano"),
      campo("iscritto_il", L("Iscritto il", "Joined on"), giorno(utente?.creato ?? profilo.created_at)),
      campo("accesso_con", L("Accesso con", "Sign-in method"), accessoCon.map((p) => (p === "credential" ? L("email e password", "email and password") : p)).join(", ")),
      campo("piano", L("Piano", "Plan"), testo(profilo.piano)),
      campo("prova_fino", L("Prova gratuita fino al", "Free trial until"), giorno(profilo.prova_fino)),
      campo("pro_fino", L("Pro fino al", "Pro until"), giorno(profilo.pro_fino)),
      campo("foto", L("Foto del profilo", "Profile photo"), fotoProfilo),
    ]),
  );
  const accessi = await prova(() => sql<Riga>`select "createdAt" as creato, "expiresAt" as scade, "ipAddress" as ip, "userAgent" as browser from "session" where "userId" = ${io} and "expiresAt" > now() order by "createdAt"`, []);
  if (accessi.length)
    sezioni.push(
      sezione("accessi", L("Accessi aperti", "Open sign-ins"), [], {
        colonne: [campo("dal", L("Dal", "Since")), campo("scade", L("Scade", "Expires")), campo("ip", L("Indirizzo IP", "IP address")), campo("browser", L("Browser e dispositivo", "Browser and device"))],
        righe: accessi.map((r) => ({ dal: giorno(r.creato), scade: giorno(r.scade), ip: testo(r.ip), browser: testo(r.browser) })),
      }),
    );

  // 2. Documenti accettati: le tre tabelle vecchie e quella nuova diventano un elenco solo, in ordine di data.
  const accettati: Array<{ quando: string; documento: string; versione: string; ip: string; testo: string }> = [];
  for (const r of await prova(() => sql<Riga>`select tipo, accepted_at, ip, versione, testo from accettazioni_legali where user_id = ${io}`, []))
    accettati.push({ quando: testo(r.accepted_at), documento: nomeDocumento(testo(r.testo), en) || testo(r.tipo), versione: testo(r.versione), ip: testo(r.ip), testo: testo(r.testo) });
  for (const [tabella, nome] of [["privacy_accettazioni", L("Informativa privacy dell'app", "App privacy notice")], ["responsabilita_accettazioni", L("Responsabilità", "Responsibility")], ["guida_accettazioni", L("Regole per le guide", "Rules for guides")]] as const) {
    const righe = await prova(() => sql.query(`select ${tabella === "guida_accettazioni" ? "''" : "version"} as versione, accepted_at from ${tabella} where user_id = $1`, [io]) as Promise<Riga[]>, []);
    for (const r of righe) accettati.push({ quando: testo(r.accepted_at), documento: nome, versione: testo(r.versione), ip: "", testo: "" });
  }
  accettati.sort((a, b) => (a.quando < b.quando ? -1 : 1));
  sezioni.push(
    sezione("documenti_accettati", L("Documenti accettati", "Accepted documents"), [], {
      colonne: [campo("quando", L("Quando", "When")), campo("documento", L("Documento", "Document")), campo("versione", L("Versione", "Version")), campo("ip", L("Indirizzo IP", "IP address")), campo("testo", L("Testo accettato", "Accepted text"))],
      righe: accettati.map((r) => ({ ...r, quando: quandoRoma(r.quando) })),
    }),
  );

  // 3. Pagamenti e fatturazione
  const pagamenti = await prova(() => sql<Riga>`select creato_il, tipo, metodo, importo_cent, stato, fattura, mese from pagamenti where user_id = ${io} order by creato_il`, []);
  const fatturazione = await prova(async () => (await sql<Riga>`select dati from fatture_anagrafica where user_id = ${io}`)[0]?.dati ?? null, null);
  if (pagamenti.length || fatturazione) {
    const dati = (fatturazione && typeof fatturazione === "object" ? fatturazione : {}) as Record<string, unknown>;
    sezioni.push(
      sezione(
        "pagamenti",
        L("Pagamenti e fatturazione", "Payments and billing"),
        Object.entries(dati).filter(([, v]) => testo(v).trim()).map(([k, v]) => campo(`fattura_${k}`, etichettaFattura(k, en), testo(v))),
        {
          colonne: [campo("data", L("Data", "Date")), campo("cosa", L("Cosa", "What")), campo("metodo", L("Metodo", "Method")), campo("importo", L("Importo", "Amount")), campo("stato", L("Stato", "Status")), campo("fattura", L("Fattura", "Invoice"))],
          righe: pagamenti.map((r) => ({ data: giorno(r.creato_il), cosa: testo(r.tipo), metodo: testo(r.metodo), importo: `€ ${(Number(r.importo_cent) / 100).toFixed(2).replace(".", ",")}`, stato: testo(r.stato), fattura: sino(r.fattura, en) })),
        },
      ),
    );
  }

  // Recessi mandati dall'app (26/12/2026)
  const recessi = await prova(() => sql<Riga>`select pagamento_id, nome, email, dichiarazione, inviato_il, rimborsato_il from recessi where user_id = ${io} order by inviato_il`, []);
  if (recessi.length)
    sezioni.push(
      sezione("recessi", L("Recessi", "Withdrawals"), [], {
        colonne: [campo("inviato", L("Inviato il", "Sent on")), campo("ordine", L("Ordine n.", "Order no.")), campo("dichiarazione", L("Dichiarazione", "Statement")), campo("rimborso", L("Rimborsato il", "Refunded on"))],
        righe: recessi.map((r) => ({ inviato: giorno(r.inviato_il), ordine: testo(r.pagamento_id), dichiarazione: testo(r.dichiarazione).replace(/\n/g, " | "), rimborso: r.rimborsato_il ? giorno(r.rimborsato_il) : "" })),
      }),
    );

  // 4. Avvisi
  const pref = await prova(async () => (await sql<Riga>`select spenti, silenzio, silenzio_da, silenzio_a from avvisi_preferenze where user_id = ${io}`)[0] ?? null, null);
  const giornata = await prova(async () => (await sql<Riga>`select acceso, voto_min from giornata_perfetta where user_id = ${io}`)[0] ?? null, null);
  const dispositivi = await prova(async () => Number((await sql<Riga>`select count(*)::int as n from push_devices where user_id = ${io}`)[0]?.n ?? 0), 0);
  sezioni.push(
    sezione("avvisi", L("Avvisi", "Notifications"), [
      campo("telefoni", L("Telefoni con le notifiche attive", "Phones with notifications on"), String(dispositivi)),
      campo("spenti", L("Avvisi spenti", "Notifications turned off"), testo(pref?.spenti)),
      campo("silenzio", L("Silenzio di notte", "Quiet at night"), pref ? `${sino(pref.silenzio, en)}${pref.silenzio ? ` (${testo(pref.silenzio_da)}–${testo(pref.silenzio_a)})` : ""}` : ""),
      campo("giornata_perfetta", L("Giornata perfetta", "Perfect day"), giornata ? `${sino(giornata.acceso, en)}, ${L("voto minimo", "minimum score")} ${testo(giornata.voto_min)}` : ""),
    ]),
  );
  const avvisiRicevuti = await prova(() => sql<Riga>`select created_at, title, body from notifications where user_id = ${io} order by created_at`, []);
  if (avvisiRicevuti.length)
    sezioni.push(
      sezione("avvisi_ricevuti", L("Avvisi ricevuti nell'app", "Notices received in the app"), [], {
        colonne: [campo("data", L("Data", "Date")), campo("titolo", L("Titolo", "Title")), campo("testo", L("Testo", "Text"))],
        righe: avvisiRicevuti.map((r) => ({ data: giorno(r.created_at), titolo: testo(r.title), testo: testo(r.body) })),
      }),
    );

  // 5. Richieste al gestore
  const richieste: Array<Record<string, string>> = [];
  for (const r of await prova(() => sql<Riga>`select creato_il, diving_nome, stato from affiliazioni where user_id = ${io}`, [])) richieste.push({ data: giorno(r.creato_il), cosa: L(`Apertura del centro «${testo(r.diving_nome)}»`, `Opening the centre «${testo(r.diving_nome)}»`), stato: testo(r.stato) });
  for (const r of await prova(() => sql<Riga>`select creato_il, scuola, stato from chiusure_scuola where user_id = ${io}`, [])) richieste.push({ data: giorno(r.creato_il), cosa: L(`Chiusura del centro «${testo(r.scuola)}»`, `Closing the centre «${testo(r.scuola)}»`), stato: testo(r.stato) });
  for (const r of await prova(() => sql<Riga>`select s.created_at, p.nome, s.tipo, s.nota, s.stato from punti_segnalazioni s left join punti_immersione p on p.id = s.punto_id where s.user_id = ${io}`, [])) richieste.push({ data: giorno(r.created_at), cosa: `${L("Segnalazione sul punto", "Report on the site")} «${testo(r.nome)}»: ${testo(r.tipo)}${testo(r.nota) ? `, ${testo(r.nota)}` : ""}`, stato: testo(r.stato) });
  for (const r of await prova(() => sql<Riga>`select s.created_at, p.nome, s.stato from punti_proposte s left join punti_immersione p on p.id = s.punto_id where s.user_id = ${io}`, [])) richieste.push({ data: giorno(r.created_at), cosa: `${L("Proposta di posizione per il punto", "Position proposed for the site")} «${testo(r.nome)}»`, stato: testo(r.stato) });
  for (const r of await prova(() => sql<Riga>`select id, specie_id, created_at, stato, left(file_data, 40) as testa from catalogo_foto where user_id = ${io} order by id`, [])) {
    const p = aggiungiFile({ tabella: "catalogo_foto", id: testo(r.id), cifrato: false }, `${C.foto}/${L("catalogo", "catalogue")}`, nomeSpecie(testo(r.specie_id)), estDaTesta(r.testa));
    richieste.push({ data: giorno(r.created_at), cosa: `${L("Foto candidata al catalogo", "Photo submitted to the catalogue")}: ${nomeSpecie(testo(r.specie_id))}`, stato: testo(r.stato), file: p });
  }
  richieste.sort((a, b) => (testo(a.data) < testo(b.data) ? -1 : 1));
  if (richieste.length)
    sezioni.push(
      sezione("richieste", L("Richieste e proposte al gestore", "Requests and proposals to the manager"), [], {
        colonne: [campo("data", L("Data", "Date")), campo("cosa", L("Cosa", "What")), campo("stato", L("Stato", "Status")), campo("file", "File")],
        righe: richieste,
      }),
    );

  // 6. Anagrafica: è chiusa con la chiave della persona, la apre il telefono.
  if (testo(profilo.anagrafica).trim()) sezioni.push(sezione("anagrafica", L("Anagrafica", "Personal details"), [], undefined, { busta: testo(profilo.anagrafica) }));

  // 7. Logbook, immersione per immersione
  const immersioni = await prova(() => sql<Riga>`
    select id, dive_date::text as data, dive_time as ora, ora_fine, site, point, centro, depth_m, profondita_prevista, avg_m, minutes, buddy, guida_nome,
           mix, oxygen, autorespiratore, brevetto, decompressione, temp_c, visibility_m, acqua, muta, sottomuta, pesi, lat, lng, notes, condivisa_da,
           (guida_firma is not null and guida_firma <> '') as firmata, firma_tipo, (dive_profile is not null and dive_profile::text not in ('', 'null', '[]')) as ha_profilo
    from logbook_entries where user_id = ${io} order by dive_date, id
  `, []);
  const foto = await prova(() => sql<Riga>`select id, entry_id, file_name, file_type from logbook_photos where user_id = ${io} order by id`, []);
  const voci = await prova(() => sql<Riga>`select entry_id, file_type from logbook_voice where user_id = ${io}`, []);
  const specie = await prova(() => sql<Riga>`select entry_id, specie_id from logbook_specie where user_id = ${io}`, []);
  const firme = await prova(() => sql<Riga>`select entry_id, tipo, guida_nome, firmato_il, user_agent, impronta, stato, superata_il, motivo from logbook_firme where sub_user_id = ${io} order by id`, []);
  const perEntry = <T extends Riga>(righe: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of righe) m.set(testo(r.entry_id), [...(m.get(testo(r.entry_id)) ?? []), r]);
    return m;
  };
  const fotoDi = perEntry(foto), voceDi = perEntry(voci), specieDi = perEntry(specie), firmeDi = perEntry(firme);
  const righeLog = immersioni.map((r, i) => {
    const id = testo(r.id);
    const n = i + 1;
    const base = `${n}-${giorno(r.data)}`;
    const fotoQui = (fotoDi.get(id) ?? []).map((f) => aggiungiFile({ tabella: "logbook_photos", id: testo(f.id), cifrato: false }, `${C.foto}/${L("logbook", "logbook")}`, base, estensione(testo(f.file_type), testo(f.file_name))));
    const voceQui = (voceDi.get(id) ?? []).map((v) => aggiungiFile({ tabella: "logbook_voice", id, cifrato: false }, C.voce, base, estensione(testo(v.file_type))));
    const profiloQui = r.ha_profilo ? aggiungiFile({ tabella: "logbook_profilo", id, cifrato: false }, L("Profili immersione", "Dive profiles"), base, "json") : "";
    const disegno = r.firmata ? aggiungiFile({ tabella: "logbook_firma", id, cifrato: false }, L("Firme delle guide", "Guide signatures"), base, "png") : "";
    const registro = (firmeDi.get(id) ?? []).map((f) => `${testo(f.stato) === "valida" ? "" : `[${testo(f.stato)}${testo(f.motivo) ? `: ${testo(f.motivo)}` : ""}] `}${testo(f.tipo) === "verificata" ? L("Firma verificata", "Verified signature") : testo(f.tipo) === "sul_posto" ? L("Firma sul posto", "On-the-spot signature") : testo(f.tipo)} · ${testo(f.guida_nome)} · ${quandoRoma(f.firmato_il)} · ${testo(f.user_agent)} · ${L("impronta", "fingerprint")} ${testo(f.impronta)}`);
    return {
      n: String(n),
      data: giorno(r.data),
      ora: [testo(r.ora), testo(r.ora_fine)].filter(Boolean).join("–"),
      luogo: [testo(r.site), testo(r.point)].filter(Boolean).join(" · "),
      centro: testo(r.centro),
      profondita: [testo(r.depth_m) && `max ${testo(r.depth_m)} m`, testo(r.avg_m) && `${L("media", "avg")} ${testo(r.avg_m)} m`, testo(r.profondita_prevista) && `${L("prevista", "planned")} ${testo(r.profondita_prevista)} m`].filter(Boolean).join(", "),
      minuti: testo(r.minutes),
      compagno: testo(r.buddy),
      guida: testo(r.guida_nome),
      miscela: [testo(r.mix), testo(r.oxygen) && `O₂ ${testo(r.oxygen)}%`, testo(r.autorespiratore)].filter(Boolean).join(", "),
      brevetto: testo(r.brevetto),
      decompressione: testo(r.decompressione),
      condizioni: [testo(r.temp_c) && `${testo(r.temp_c)} °C`, testo(r.visibility_m) && `${L("visibilità", "visibility")} ${testo(r.visibility_m)} m`, testo(r.acqua)].filter(Boolean).join(", "),
      attrezzatura: [testo(r.muta), testo(r.sottomuta), testo(r.pesi) && `${L("pesi", "weights")} ${testo(r.pesi)}`].filter(Boolean).join(", "),
      posizione: r.lat != null && r.lng != null && testo(r.lat) !== "" ? `${testo(r.lat)}, ${testo(r.lng)}` : "",
      note: testo(r.notes),
      specie: (specieDi.get(id) ?? []).map((s) => nomeSpecie(testo(s.specie_id))).join(", "),
      firma: r.firmata ? `${testo(r.firma_tipo) === "verificata" ? L("Firma verificata", "Verified signature") : testo(r.firma_tipo) === "sul_posto" ? L("Firma sul posto", "On-the-spot signature") : L("Firmata", "Signed")}${disegno ? ` (${disegno})` : ""}` : "",
      registro_firme: registro.join(" | "),
      condivisa_da: testo(r.condivisa_da),
      foto: fotoQui.join(", "),
      nota_vocale: voceQui.join(", "),
      profilo: profiloQui,
    };
  });
  if (righeLog.length || ruolo === "subacqueo" || ruolo === "istruttore")
    sezioni.push(
      sezione("logbook", L("Logbook", "Logbook"), [], {
        colonne: [
          campo("n", "#"), campo("data", L("Data", "Date")), campo("ora", L("Orario", "Time")), campo("luogo", L("Luogo", "Place")), campo("centro", L("Centro", "Centre")),
          campo("profondita", L("Profondità", "Depth")), campo("minuti", L("Minuti", "Minutes")), campo("compagno", L("Compagno", "Compagno")), campo("guida", L("Guida", "Guide")),
          campo("miscela", L("Miscela", "Gas")), campo("brevetto", L("Brevetto", "Certification")), campo("decompressione", L("Decompressione", "Decompression")),
          campo("condizioni", L("Condizioni", "Conditions")), campo("attrezzatura", L("Attrezzatura", "Equipment")), campo("posizione", L("Posizione", "Position")),
          campo("note", L("Note", "Notes")), campo("specie", L("Specie viste", "Species seen")), campo("firma", L("Firma della guida", "Guide signature")),
          campo("registro_firme", L("Registro delle firme", "Signature record")), campo("condivisa_da", L("Ricevuta da", "Received from")),
          campo("foto", L("Foto", "Photos")), campo("nota_vocale", L("Nota vocale", "Voice note")), campo("profilo", L("Profilo", "Profile")),
        ],
        righe: righeLog,
      }),
    );
  const scambi: Array<Record<string, string>> = [];
  for (const r of await prova(() => sql<Riga>`select created_at, from_user_id, to_user_id, from_name, stato from logbook_condivisioni where from_user_id = ${io} or to_user_id = ${io}`, []))
    scambi.push({ data: giorno(r.created_at), cosa: r.from_user_id === io ? L("Immersione condivisa con un compagno", "Dive shared with a buddy") : `${L("Immersione ricevuta da", "Dive received from")} ${testo(r.from_name)}`, stato: testo(r.stato) });
  for (const r of await prova(() => sql<Riga>`select created_at, from_user_id, from_name, stato from logbook_convalide where from_user_id = ${io} or to_user_id = ${io}`, []))
    scambi.push({ data: giorno(r.created_at), cosa: r.from_user_id === io ? L("Firma chiesta a una guida", "Signature asked of a guide") : `${L("Firma chiesta da", "Signature asked by")} ${testo(r.from_name)}`, stato: testo(r.stato) });
  scambi.sort((a, b) => (testo(a.data) < testo(b.data) ? -1 : 1));
  if (scambi.length)
    sezioni.push(sezione("condivisioni", L("Condivisioni e richieste di firma", "Shares and signature requests"), [], { colonne: [campo("data", L("Data", "Date")), campo("cosa", L("Cosa", "What")), campo("stato", L("Stato", "Status"))], righe: scambi }));

  // 8. Brevetti e documenti personali (i file sono chiusi con la chiave della persona)
  const brevetti = await prova(() => sql<Riga>`select id, titolo, ente, livello, numero, rilascio::text as rilascio, scadenza::text as scadenza, profondita_m, note, file_name, file_type, (file_data is not null and file_data <> '') as ha_file from brevetti where user_id = ${io} order by id`, []);
  if (brevetti.length)
    sezioni.push(
      sezione("brevetti", L("Brevetti", "Certifications"), [], {
        colonne: [campo("titolo", L("Brevetto", "Certification")), campo("ente", L("Didattica", "Agency")), campo("livello", L("Livello", "Level")), campo("numero", L("Numero", "Number")), campo("rilascio", L("Rilascio", "Issued")), campo("scadenza", L("Scadenza", "Expires")), campo("profondita", L("Profondità", "Depth")), campo("note", L("Note", "Notes")), campo("file", "File")],
        righe: brevetti.map((r) => ({ titolo: testo(r.titolo), ente: testo(r.ente), livello: testo(r.livello), numero: testo(r.numero), rilascio: testo(r.rilascio), scadenza: testo(r.scadenza), profondita: testo(r.profondita_m), note: testo(r.note), file: r.ha_file ? aggiungiFile({ tabella: "brevetti", id: testo(r.id), cifrato: true }, `${C.doc}/${L("brevetti", "certifications")}`, testo(r.titolo) || testo(r.file_name), estensione(testo(r.file_type), testo(r.file_name))) : "" })),
      }),
    );
  const documenti = await prova(() => sql<Riga>`select id, kind, titolo, soggetto, numero, rilascio::text as rilascio, scadenza::text as scadenza, note, file_name, file_type, (file_data is not null and file_data <> '') as ha_file from documenti_personali where user_id = ${io} order by id`, []);
  if (documenti.length)
    sezioni.push(
      sezione("documenti", L("Certificato medico e assicurazione", "Medical certificate and insurance"), [], {
        colonne: [campo("tipo", L("Tipo", "Type")), campo("titolo", L("Titolo", "Title")), campo("soggetto", L("Medico o compagnia", "Doctor or insurer")), campo("numero", L("Numero", "Number")), campo("rilascio", L("Rilascio", "Issued")), campo("scadenza", L("Scadenza", "Expires")), campo("note", L("Note", "Notes")), campo("file", "File")],
        righe: documenti.map((r) => ({ tipo: testo(r.kind) === "medico" ? L("Certificato medico", "Medical certificate") : L("Assicurazione", "Insurance"), titolo: testo(r.titolo), soggetto: testo(r.soggetto), numero: testo(r.numero), rilascio: testo(r.rilascio), scadenza: testo(r.scadenza), note: testo(r.note), file: r.ha_file ? aggiungiFile({ tabella: "documenti_personali", id: testo(r.id), cifrato: true }, C.doc, testo(r.titolo) || testo(r.kind), estensione(testo(r.file_type), testo(r.file_name))) : "" })),
      }),
    );

  // 9. Kit, checklist e file personali
  const kit = await prova(() => sql<Riga>`select id, nome, marca, matricola, collaudo::text as collaudo, scadenza::text as scadenza, note, parti, file_name, file_type, (file_data is not null and file_data <> '') as ha_file from kit_personale where user_id = ${io} order by id`, []);
  if (kit.length)
    sezioni.push(sezione("kit", L("Kit personale", "Personal kit"), [], { colonne: [campo("nome", L("Pezzo", "Item")), campo("marca", L("Marca", "Brand")), campo("matricola", L("Matricola", "Serial")), campo("collaudo", L("Collaudo", "Test")), campo("scadenza", L("Scadenza", "Expires")), campo("parti", L("Parti", "Parts")), campo("note", L("Note", "Notes")), campo("certificato", L("Certificato", "Certificate"))], righe: kit.map((r) => ({ nome: testo(r.nome), marca: testo(r.marca), matricola: testo(r.matricola), collaudo: testo(r.collaudo), scadenza: testo(r.scadenza), parti: leggiParti(r.parti).map(parteInRiga).join("; "), note: testo(r.note), certificato: r.ha_file ? aggiungiFile({ tabella: "kit_personale", id: testo(r.id), cifrato: true }, `${C.doc}/${L("attrezzatura", "equipment")}`, testo(r.nome) || testo(r.file_name), estensione(testo(r.file_type), testo(r.file_name))) : "" })) }));
  const check = await prova(() => sql<Riga>`select label, done from checklist_voci where user_id = ${io} order by position, id`, []);
  if (check.length)
    sezioni.push(sezione("checklist", "Checklist", [], { colonne: [campo("voce", L("Voce", "Item")), campo("fatto", L("Fatto", "Done"))], righe: check.map((r) => ({ voce: testo(r.label), fatto: sino(r.done, en) })) }));
  const tool = await prova(() => sql<Riga>`select id, titolo, file_name, file_type from tool_files where user_id = ${io} order by id`, []);
  if (tool.length)
    sezioni.push(sezione("file_personali", L("File personali", "Personal files"), [], { colonne: [campo("titolo", L("Titolo", "Title")), campo("file", "File")], righe: tool.map((r) => ({ titolo: testo(r.titolo), file: aggiungiFile({ tabella: "tool_files", id: testo(r.id), cifrato: false }, C.file, testo(r.titolo) || testo(r.file_name), estensione(testo(r.file_type), testo(r.file_name))) })) }));

  // 10. Scubadex
  const viste = await prova(() => sql<Riga>`select specie_id, vista_il::text as vista_il from scubadex_viste where user_id = ${io} order by vista_il nulls last, specie_id`, []);
  const proprie = await prova(() => sql<Riga>`select id, nome, note, giorno::text as giorno, luogo, (foto <> '') as ha_foto, left(foto, 40) as testa from scubadex_proprie where user_id = ${io} order by created_at`, []);
  if (viste.length || proprie.length)
    sezioni.push(
      sezione("scubadex", "Scubadex", [], {
        colonne: [campo("specie", L("Specie", "Species")), campo("giorno", L("Vista il", "Seen on")), campo("luogo", L("Luogo", "Place")), campo("note", L("Note", "Notes")), campo("foto", L("Foto", "Photo"))],
        righe: [
          ...viste.map((r) => ({ specie: nomeSpecie(testo(r.specie_id)), giorno: testo(r.vista_il), luogo: "", note: "", foto: "" })),
          ...proprie.map((r) => ({ specie: `${testo(r.nome)} (${L("tua", "yours")})`, giorno: testo(r.giorno), luogo: testo(r.luogo), note: testo(r.note), foto: r.ha_foto ? aggiungiFile({ tabella: "scubadex_proprie", id: testo(r.id), cifrato: false }, `${C.foto}/Scubadex`, testo(r.nome), estDaTesta(r.testa)) : "" })),
        ],
      }),
    );

  // 11. Punti preferiti
  const preferiti = await prova(() => sql<Riga>`select p.nome from punti_preferiti f join punti_immersione p on p.id = f.punto_id where f.user_id = ${io} order by p.nome`, []);
  if (preferiti.length) sezioni.push(sezione("preferiti", L("Punti preferiti", "Favourite dive sites"), [], { colonne: [campo("nome", L("Punto", "Site"))], righe: preferiti.map((r) => ({ nome: testo(r.nome) })) }));

  // 12. Dove compari nei centri
  const schede = await prova(() => sql<Riga>`select s.id, s.form_key, s.subject_name, s.status, s.dive_date::text as data, s.created_at, s.payload, c.nome as centro from submissions s left join club c on c.id = s.club_id where s.user_id = ${io} and s.form_key <> 'registro-attrezzatura' order by s.created_at`, []);
  if (schede.length)
    sezioni.push(
      sezione("schede", L("Moduli inviati ai diving", "Forms sent to centres"), [], {
        colonne: [campo("inviata", L("Inviata il", "Sent on")), campo("modulo", L("Modulo", "Form")), campo("centro", L("Centro", "Centre")), campo("stato", L("Stato", "Status")), campo("dati", L("Dati", "Data")), campo("riservata", L("Parte riservata", "Confidential part"))],
        righe: schede.map((r) => {
          const p = (r.payload && typeof r.payload === "object" ? r.payload : {}) as Record<string, unknown>;
          const form = formByKey(testo(r.form_key));
          const etichette = new Map<string, string>();
          for (const f of form?.fields ?? []) if ("key" in f && "label" in f) etichette.set(f.key, f.label);
          const dati: string[] = [];
          for (const [k, v] of Object.entries(p)) {
            if (k === "cifrato" || k === "cifratoExtra") continue;
            const s = testo(v);
            if (!s.trim()) continue;
            if (s.startsWith("data:")) {
              const per = aggiungiFile({ tabella: "submissions", id: testo(r.id), campo: k, cifrato: false }, `${C.doc}/${L("schede", "forms")}`, `${testo(r.form_key)}-${k}`, estensione(s.slice(5, s.indexOf(";"))));
              dati.push(`${etichette.get(k) ?? k}: ${per}`);
            } else dati.push(`${etichette.get(k) ?? k}: ${s}`);
          }
          const chiusa = Boolean(p.cifrato || p.cifratoExtra);
          return { inviata: giorno(r.created_at), modulo: form?.title ?? testo(r.form_key), centro: testo(r.centro), stato: testo(r.status), dati: dati.join(" | "), riservata: chiusa ? L("chiusa con la chiave del diving: va chiesta al diving", "locked with the dive centre key: ask the dive centre for it") : "" };
        }),
      }),
    );
  // Le schede corrette dopo l'invio: com'erano prima (26/12/2026)
  const schedePrima = await prova(() => sql<Riga>`select v.submission_id, v.numero, v.motivo, v.salvata_il, v.form_key, v.payload, c.nome as centro from scheda_versioni v join submissions s on s.id = v.submission_id left join club c on c.id = s.club_id where s.user_id = ${io} and v.payload is not null order by v.submission_id, v.numero`, []);
  if (schedePrima.length)
    sezioni.push(
      sezione("schede_prima", L("Moduli corretti dopo l'invio: com'erano prima", "Forms corrected after sending: how they were before"), [], {
        colonne: [campo("salvata", L("Salvata il", "Saved on")), campo("modulo", L("Modulo", "Form")), campo("centro", L("Centro", "Centre")), campo("dati", L("Dati", "Data"))],
        righe: schedePrima.map((r) => {
          const p = (r.payload && typeof r.payload === "object" ? r.payload : {}) as Record<string, unknown>;
          const form = formByKey(testo(r.form_key));
          const etichette = new Map<string, string>();
          for (const f of form?.fields ?? []) if ("key" in f && "label" in f) etichette.set(f.key, f.label);
          const dati: string[] = [];
          let altro = false;
          for (const [k, v] of Object.entries(p)) {
            const s = testo(v);
            if (!s.trim()) continue;
            if (k.startsWith("cifrato") || s.startsWith("data:")) altro = true;
            else dati.push(`${etichette.get(k) ?? k}: ${s}`);
          }
          if (altro) dati.push(L("firme, foto e parti chiuse: le rivedi nell'app, aprendo la scheda", "signatures, photos and locked parts: see them in the app, by opening the form"));
          return { salvata: giorno(r.salvata_il), modulo: form?.title ?? testo(r.form_key), centro: testo(r.centro), dati: dati.join(" | ") };
        }),
      }),
    );
  const centri: Array<Record<string, string>> = [];
  for (const r of await prova(() => sql<Riga>`select c.nome, m.ruolo from staff_membri m join club c on c.id = m.club_id where m.user_id = ${io}`, [])) centri.push({ centro: testo(r.nome), come: `${L("staff", "staff")}${testo(r.ruolo) ? ` (${testo(r.ruolo)})` : ""}`, anno: "", stato: "" });
  for (const r of await prova(() => sql<Riga>`select c.nome, s.anno, s.numero, s.stato, s.rimosso_il from soci s join club c on c.id = s.club_id where s.user_id = ${io} order by s.anno`, [])) centri.push({ centro: testo(r.nome), come: `${L("socio", "member")}${testo(r.numero) ? ` n. ${testo(r.numero)}` : ""}`, anno: testo(r.anno), stato: r.rimosso_il ? L("tolto", "removed") : testo(r.stato) });
  for (const r of await prova(() => sql<Riga>`select c.nome from club c where c.owner_user_id = ${io} or c.co_owner_user_id = ${io}`, [])) centri.push({ centro: testo(r.nome), come: L("titolare", "owner"), anno: "", stato: "" });
  if (centri.length)
    sezioni.push(sezione("centri", L("Diving di cui fai parte", "Centres you belong to"), [], { colonne: [campo("centro", L("Centro", "Centre")), campo("come", L("Come", "As")), campo("anno", L("Anno", "Year")), campo("stato", L("Stato", "Status"))], righe: centri }));
  const docSocio = await prova(() => sql<Riga>`select d.id, d.kind, d.titolo, d.scadenza, d.file_name, d.file_type, c.nome as centro from soci_documenti d left join submissions s on s.id = d.submission_id left join club c on c.id = s.club_id where d.user_id = ${io} order by d.id`, []);
  if (docSocio.length)
    sezioni.push(
      sezione("documenti_socio", L("Documenti dati ai club come socio", "Documents given to clubs as a member"), [], {
        colonne: [campo("centro", L("Club", "Club")), campo("tipo", L("Tipo", "Type")), campo("titolo", L("Titolo", "Title")), campo("scadenza", L("Scadenza", "Expires")), campo("file", "File")],
        righe: docSocio.map((r) => ({ centro: testo(r.centro), tipo: testo(r.kind) === "medico" ? L("Certificato medico", "Medical certificate") : L("Assicurazione", "Insurance"), titolo: testo(r.titolo), scadenza: testo(r.scadenza), file: aggiungiFile({ tabella: "soci_documenti", id: testo(r.id), cifrato: true }, `${C.doc}/${L("soci", "member")}`, `${testo(r.centro)}-${testo(r.titolo) || testo(r.kind)}`, estensione(testo(r.file_type), testo(r.file_name))) })),
      }),
    );
  const uscite = await prova(() => sql<Riga>`
    select u.data::text as data, u.localita, u.punto, u.imbarcazione, c.nome as centro, r.orario_fine, r.profondita, r.miscela, r.non_immerso, g.guida_nome
    from uscita_righe r join uscite u on u.id = r.uscita_id left join club c on c.id = u.club_id left join uscita_gruppi g on g.id = r.gruppo_id
    where r.user_id = ${io} order by u.data
  `, []);
  if (uscite.length)
    sezioni.push(
      sezione("uscite", L("Uscite in cui compari nel registro di un diving", "Outings where you appear in a centre's register"), [], {
        colonne: [campo("data", L("Data", "Date")), campo("centro", L("Centro", "Centre")), campo("luogo", L("Luogo", "Place")), campo("barca", L("Barca", "Boat")), campo("guida", L("Guida", "Guide")), campo("profondita", L("Profondità", "Depth")), campo("miscela", L("Miscela", "Gas")), campo("uscito", L("Uscito dall'acqua", "Out of the water")), campo("note", L("Note", "Notes"))],
        righe: uscite.map((r) => ({ data: testo(r.data), centro: testo(r.centro), luogo: [testo(r.localita), testo(r.punto)].filter(Boolean).join(" · "), barca: testo(r.imbarcazione), guida: testo(r.guida_nome), profondita: testo(r.profondita), miscela: testo(r.miscela), uscito: testo(r.orario_fine), note: r.non_immerso ? L("non si è immerso", "did not dive") : "" })),
      }),
    );
  const viaggi = await prova(() => sql<Riga>`select v.titolo, v.dal::text as dal, v.al::text as al, c.nome as centro, p.adesione from viaggio_persone p join viaggi v on v.id = p.viaggio_id left join club c on c.id = v.club_id where p.user_id = ${io} order by v.dal`, []);
  if (viaggi.length)
    sezioni.push(sezione("viaggi", L("Viaggi", "Trips"), [], { colonne: [campo("titolo", L("Viaggio", "Trip")), campo("dal", L("Dal", "From")), campo("al", L("Al", "To")), campo("centro", L("Centro", "Centre")), campo("adesione", L("Adesione", "Response"))], righe: viaggi.map((r) => mappa(r)) }));

  // Guida o staff: le uscite guidate e le firme messe.
  const guidate = await prova(() => sql<Riga>`
    select u.data::text as data, u.localita, u.punto, c.nome as centro, (select count(*)::int from uscita_righe r where r.gruppo_id = g.id) as persone
    from uscita_gruppi g join uscite u on u.id = g.uscita_id left join club c on c.id = u.club_id where g.guida_user_id = ${io} order by u.data
  `, []);
  if (guidate.length)
    sezioni.push(sezione("uscite_guidate", L("Uscite che hai guidato", "Outings you led"), [], { colonne: [campo("data", L("Data", "Date")), campo("centro", L("Centro", "Centre")), campo("luogo", L("Luogo", "Place")), campo("persone", L("Persone nel gruppo", "People in the group"))], righe: guidate.map((r) => ({ data: testo(r.data), centro: testo(r.centro), luogo: [testo(r.localita), testo(r.punto)].filter(Boolean).join(" · "), persone: testo(r.persone) })) }));
  const messe = await prova(() => sql<Riga>`select f.firmato_il, f.tipo, f.stato, f.dati, p.nome, p.cognome from logbook_firme f left join profiles p on p.user_id = f.sub_user_id where f.guida_user_id = ${io} order by f.firmato_il`, []);
  if (messe.length)
    sezioni.push(
      sezione("firme_messe", L("Firme che hai messo come guida", "Signatures you gave as a guide"), [], {
        colonne: [campo("quando", L("Quando", "When")), campo("subacqueo", L("Subacqueo", "Diver")), campo("immersione", L("Immersione", "Dive")), campo("tipo", L("Tipo", "Type")), campo("stato", L("Stato", "Status"))],
        righe: messe.map((r) => {
          const d = (r.dati && typeof r.dati === "object" ? r.dati : {}) as Record<string, unknown>;
          return { quando: quandoRoma(r.firmato_il), subacqueo: [testo(r.nome), testo(r.cognome)].filter(Boolean).join(" "), immersione: [testo(d.data), testo(d.localita)].filter(Boolean).join(" · "), tipo: testo(r.tipo) === "verificata" ? L("Firma verificata", "Verified signature") : testo(r.tipo) === "sul_posto" ? L("Firma sul posto", "On-the-spot signature") : testo(r.tipo), stato: testo(r.stato) === "valida" ? L("valida", "valid") : testo(r.stato) };
        }),
      }),
    );

  // Titolare: il proprio centro (i registri dei clienti sono in «Scarica i dati del centro»).
  const mioCentro = await prova(async () => (await sql<Riga>`select id, nome, codice_fiscale, sede, citta, provincia, email, telefono, sito, mezzo_nautico, piano, prova_fino::text as prova_fino, attivo_fino::text as attivo_fino, creato_il, (logo_data is not null and logo_data <> '') as ha_logo, left(logo_data, 40) as logo_testa from club where owner_user_id = ${io} or co_owner_user_id = ${io} order by id limit 1`)[0] ?? null, null);
  if (mioCentro) {
    const cid = Number(mioCentro.id);
    const staff = await prova(() => sql<Riga>`select p.nome, p.cognome, m.ruolo from staff_membri m left join profiles p on p.user_id = m.user_id where m.club_id = ${cid} order by p.cognome, p.nome`, []);
    const clausole = await prova(() => sql<Riga>`select id, versione, nome_file, caricato_il as created_at from approvazioni_clausole where club_id = ${cid} order by id`, []);
    const logo = mioCentro.ha_logo ? aggiungiFile({ tabella: "logo", id: String(cid), cifrato: false }, C.foto, L("logo-del-centro", "centre-logo"), estDaTesta(mioCentro.logo_testa)) : "";
    sezioni.push(
      sezione(
        "il_tuo_centro",
        L("Il tuo diving", "Your centre"),
        [
          campo("nome", L("Nome", "Name"), testo(mioCentro.nome)),
          campo("tipo", L("Tipo", "Type"), mioCentro.mezzo_nautico ? "Diving" : L("Club o scuola", "Club or school")),
          campo("codice_fiscale", L("Codice fiscale o partita IVA", "Tax code or VAT number"), testo(mioCentro.codice_fiscale)),
          campo("sede", L("Sede", "Address"), [testo(mioCentro.sede), testo(mioCentro.citta), testo(mioCentro.provincia)].filter(Boolean).join(", ")),
          campo("email", "Email", testo(mioCentro.email)),
          campo("telefono", L("Telefono", "Phone"), testo(mioCentro.telefono)),
          campo("sito", L("Sito", "Website"), testo(mioCentro.sito)),
          campo("piano", L("Abbonamento", "Subscription"), testo(mioCentro.piano)),
          campo("prova_fino", L("Prova gratuita fino al", "Free trial until"), testo(mioCentro.prova_fino)),
          campo("attivo_fino", L("Attivo fino al", "Active until"), testo(mioCentro.attivo_fino)),
          campo("logo", "Logo", logo),
        ],
        {
          colonne: [campo("persona", L("Staff", "Staff")), campo("ruolo", L("Ruolo", "Role"))],
          righe: staff.map((r) => ({ persona: [testo(r.nome), testo(r.cognome)].filter(Boolean).join(" "), ruolo: testo(r.ruolo) || L("guida", "guide") })),
        },
      ),
    );
    if (clausole.length)
      sezioni.push(sezione("clausole", L("Clausole firmate", "Signed clauses"), [], { colonne: [campo("data", L("Data", "Date")), campo("versione", L("Versione", "Version")), campo("file", "File")], righe: clausole.map((r) => ({ data: giorno(r.created_at), versione: testo(r.versione), file: aggiungiFile({ tabella: "approvazioni_clausole", id: testo(r.id), cifrato: false }, C.doc, `${L("clausole", "clauses")}-${testo(r.versione)}`, "pdf") })) }));
  }

  // Gestore: il titolare del trattamento che ha scritto (i dati degli altri sono nel backup della Gestione).
  if (ruolo === "piattaforma") {
    const tt = await prova(async () => (await sql<Riga>`select nome, sede, email from titolare_trattamento limit 1`)[0] ?? null, null);
    if (tt) sezioni.push(sezione("titolare_trattamento", L("Titolare del trattamento", "Data controller"), [campo("nome", L("Nome", "Name"), testo(tt.nome)), campo("sede", L("Sede", "Address"), testo(tt.sede)), campo("email", "Email", testo(tt.email))]));
  }

  return {
    versione: 1,
    creato: new Date().toISOString(),
    lingua: en ? "en" : "it",
    persona: [testo(profilo.nome), testo(profilo.cognome)].filter(Boolean).join(" "),
    sezioni: sezioni.filter((s) => s.campi.some((c) => c.valore) || (s.tabella?.righe.length ?? 0) > 0 || s.cifrata),
    file,
  };
}

function mappa(r: Riga): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(r)) out[k] = testo(v);
  return out;
}

/** Il nome del documento dal testo della dichiarazione accettata. */
function nomeDocumento(t: string, en: boolean): string {
  const nomi: Array<[RegExp, string, string]> = [
    [/condizioni economiche/i, "Condizioni economiche", "Pricing terms"],
    [/termini/i, "Termini e condizioni", "Terms and conditions"],
    [/informativa privacy/i, "Informativa privacy", "Privacy notice"],
    [/accordo/i, "Accordo sul trattamento dei dati", "Data processing agreement"],
    [/clausol/i, "Clausole", "Clauses"],
  ];
  const n = nomi.find(([re]) => re.test(t));
  return n ? n[en ? 2 : 1] : "";
}

function nomeRuolo(role: string, ruolo: string, en: boolean): string {
  if (role === "piattaforma") return en ? "Manager" : "Gestore";
  if (role === "scuola") return en ? "Centre owner" : "Titolare del diving";
  if (role === "istruttore") return ruolo === "terra" ? (en ? "Shore staff" : "Staff a terra") : en ? "Guide or instructor" : "Guida o istruttore";
  return en ? "Diver" : "Subacqueo";
}

function etichettaFattura(k: string, en: boolean): string {
  const it: Record<string, [string, string]> = {
    nome: ["Nome per la fattura", "Name on invoice"],
    cognome: ["Cognome per la fattura", "Surname on invoice"],
    ragione: ["Ragione sociale", "Company name"],
    cf: ["Codice fiscale", "Tax code"],
    piva: ["Partita IVA", "VAT number"],
    indirizzo: ["Indirizzo di fatturazione", "Billing address"],
  };
  const e = it[k];
  return e ? e[en ? 1 : 0] : k;
}

/** Un file della copia, uno alla volta. Solo i propri (o del proprio centro, per logo e clausole). */
export const fileCopiaDati = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .inputValidator((data: { tabella: string; id: string; campo?: string }) => ({ tabella: String(data.tabella), id: String(data.id), campo: data.campo ? String(data.campo) : "" }))
  .handler(async ({ data, context }): Promise<{ dato: string }> => {
    const sql = await getSql();
    const io = context.userId;
    const n = Number(data.id);
    const uno = async (righe: Riga[], col = "dato"): Promise<{ dato: string }> => {
      const v = righe[0]?.[col];
      if (v == null) throw new Error("File non trovato.");
      return { dato: typeof v === "string" ? v : JSON.stringify(v) };
    };
    switch (data.tabella) {
      case "profilo":
        return uno(await sql<Riga>`select foto_data as dato from profiles where user_id = ${io}`);
      case "logbook_photos":
        return uno(await sql<Riga>`select file_data as dato from logbook_photos where id = ${n} and user_id = ${io}`);
      case "logbook_voice":
        return uno(await sql<Riga>`select file_data as dato from logbook_voice where entry_id = ${n} and user_id = ${io}`);
      case "logbook_profilo":
        return uno(await sql<Riga>`select dive_profile as dato from logbook_entries where id = ${n} and user_id = ${io}`);
      case "logbook_firma":
        return uno(await sql<Riga>`select guida_firma as dato from logbook_entries where id = ${n} and user_id = ${io}`);
      case "brevetti":
        return uno(await sql<Riga>`select file_data as dato from brevetti where id = ${n} and user_id = ${io}`);
      case "documenti_personali":
        return uno(await sql<Riga>`select file_data as dato from documenti_personali where id = ${n} and user_id = ${io}`);
      case "kit_personale":
        return uno(await sql<Riga>`select file_data as dato from kit_personale where id = ${n} and user_id = ${io}`);
      case "soci_documenti":
        return uno(await sql<Riga>`select file_data as dato from soci_documenti where id = ${n} and user_id = ${io}`);
      case "tool_files":
        return uno(await sql<Riga>`select file_data as dato from tool_files where id = ${n} and user_id = ${io}`);
      case "scubadex_proprie":
        return uno(await sql<Riga>`select foto as dato from scubadex_proprie where id = ${data.id} and user_id = ${io}`);
      case "catalogo_foto":
        return uno(await sql<Riga>`select file_data as dato from catalogo_foto where id = ${n} and user_id = ${io}`);
      case "submissions": {
        const r = (await sql<Riga>`select payload from submissions where id = ${n} and user_id = ${io}`)[0];
        const p = (r?.payload && typeof r.payload === "object" ? r.payload : {}) as Record<string, unknown>;
        if (!data.campo || data.campo === "cifrato" || data.campo === "cifratoExtra") throw new Error("File non trovato.");
        return uno([{ dato: p[data.campo] }]);
      }
      case "logo":
        return uno(await sql<Riga>`select logo_data as dato from club where id = ${n} and (owner_user_id = ${io} or co_owner_user_id = ${io})`);
      case "approvazioni_clausole":
        return uno(await sql<Riga>`select a.file_data as dato from approvazioni_clausole a join club c on c.id = a.club_id where a.id = ${n} and (c.owner_user_id = ${io} or c.co_owner_user_id = ${io})`);
      default:
        throw new Error("File non trovato.");
    }
  });

export type { Campo };
