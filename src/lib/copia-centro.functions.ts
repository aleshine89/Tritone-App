import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { formByKey } from "@/lib/forms";
import { campo, giornoRoma, quandoRoma, sezione, type CopiaDati, type FileCopia, type Sezione } from "@/lib/copia-dati";

// «Scarica i dati del centro» (25/12/2026): i registri del centro, solo per il titolare e il cotitolare.
// Ogni persona sta una volta sola nell'elenco «Persone»; i registri la richiamano con il suo codice (P1, P2…).
// Le parti chiuse con la chiave del centro le apre il telefono del titolare.

type Riga = Record<string, unknown>;
const testo = (v: unknown): string => (v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v));
const giorno = (v: unknown): string => giornoRoma(v);
const quando = (v: unknown): string => quandoRoma(v);
const pulito = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).toLowerCase() || "file";
const estDa = (dato: string, nome = ""): string => {
  const n = /\.([a-z0-9]{2,5})$/i.exec(nome)?.[1];
  if (n) return n.toLowerCase();
  const tipo = /^data:([^;,]+)/.exec(dato)?.[1] ?? "";
  return tipo.includes("png") ? "png" : tipo.includes("pdf") ? "pdf" : tipo.includes("jpeg") || tipo.includes("jpg") ? "jpg" : tipo.includes("webp") ? "webp" : "bin";
};

async function prova<T>(fn: () => Promise<T>, vuoto: T): Promise<T> {
  try {
    return await fn();
  } catch (reason) {
    console.error("[copia-centro]", reason instanceof Error ? reason.message : reason);
    return vuoto;
  }
}

/** Il centro di cui sei titolare o cotitolare (anche con l'abbonamento scaduto: i dati restano tuoi). */
async function mioCentro(sql: Sql, io: string): Promise<Riga> {
  const r = (await sql<Riga>`
    select c.* from club c join profiles p on p.club_id = c.id
    where p.user_id = ${io} and (c.owner_user_id = ${io} or c.co_owner_user_id = ${io})
  `)[0];
  if (!r) throw new Error("Solo il titolare del centro scarica i dati del centro.");
  return r;
}

export const copiaDatiCentro = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<CopiaDati> => {
    const sql = await getSql();
    return raccogliCentro(sql, context.userId);
  });

export async function raccogliCentro(sql: Sql, io: string): Promise<CopiaDati> {
  const club = await mioCentro(sql, io);
  const cid = Number(club.id);
  const lingua = testo((await sql<Riga>`select lingua from profiles where user_id = ${io}`)[0]?.lingua) === "en" ? "en" : "it";
  const en = lingua === "en";
  const L = (it: string, eng: string) => (en ? eng : it);
  const sezioni: Sezione[] = [];
  const file: FileCopia[] = [];
  const usati = new Set<string>();
  const metti = (f: Omit<FileCopia, "percorso">, cartella: string, base: string, est: string): string => {
    let p = `${cartella}/${pulito(base)}.${est}`;
    for (let n = 2; usati.has(p); n++) p = `${cartella}/${pulito(base)}-${n}.${est}`;
    usati.add(p);
    file.push({ ...f, percorso: p });
    return p;
  };
  const etichetteDi = (formKey: string): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const f of formByKey(formKey)?.fields ?? []) if ("key" in f && "label" in f) out[f.key] = f.label;
    return out;
  };

  // Persone: una volta sola. Chiave: l'account, oppure cognome e nome.
  type Persona = { codice: string; nome: string; cognome: string; telefono: string; email: string; account: boolean; dove: Set<string> };
  const persone = new Map<string, Persona>();
  const profili = new Map<string, Riga>();
  const caricaProfili = async (ids: string[]) => {
    const mancano = [...new Set(ids.filter((id) => id && !profili.has(id)))];
    if (!mancano.length) return;
    for (const r of await prova(() => sql<Riga>`select p.user_id, p.nome, p.cognome, p.telefono, u.email from profiles p left join "user" u on u.id = p.user_id where p.user_id = any(${mancano}::text[])`, [])) profili.set(testo(r.user_id), r);
  };
  const persona = (userId: unknown, cognome: unknown, nome: unknown, dove: string, extra: { email?: unknown; telefono?: unknown } = {}): string => {
    const uid = testo(userId);
    const pr = uid ? profili.get(uid) : undefined;
    const c = testo(pr?.cognome ?? cognome).trim();
    const n = testo(pr?.nome ?? nome).trim();
    const chiave = uid ? `u:${uid}` : `n:${c.toLowerCase()}|${n.toLowerCase()}`;
    let p = persone.get(chiave);
    if (!p) {
      p = { codice: `P${persone.size + 1}`, nome: n, cognome: c, telefono: testo(pr?.telefono ?? extra.telefono), email: testo(pr?.email ?? extra.email), account: Boolean(uid), dove: new Set() };
      persone.set(chiave, p);
    }
    if (!p.telefono && extra.telefono) p.telefono = testo(extra.telefono);
    if (!p.email && extra.email) p.email = testo(extra.email);
    p.dove.add(dove);
    return `${p.codice} ${[p.cognome, p.nome].filter(Boolean).join(" ")}`.trim();
  };

  // Tutte le letture, poi i profili in una volta
  const staff = await prova(() => sql<Riga>`select user_id, ruolo from staff_membri where club_id = ${cid}`, []);
  const schede = await prova(() => sql<Riga>`select id, user_id, author_name, form_key, subject_name, status, dive_date::text as data, created_at, letto_il, payload from submissions where club_id = ${cid} order by created_at, id`, []);
  const aperture = await prova(() => sql<Riga>`select a.submission_id, a.user_id, a.nome, a.opened_at as quando, 'aperta' as cosa from scheda_aperture a join submissions s on s.id = a.submission_id where s.club_id = ${cid} union all select m.submission_id, m.user_id, m.nome, m.modified_at, 'modificata' from scheda_modifiche m join submissions s on s.id = m.submission_id where s.club_id = ${cid} order by 4`, []);
  const uscite = await prova(() => sql<Riga>`select id, data::text as data, localita, punto, imbarcazione, guida_nome, responsabile, orario_inizio, motivo_rapporto, chiusa_prima, chiusa_dopo, viaggio_id from uscite where club_id = ${cid} order by data, id`, []);
  const gruppi = await prova(() => sql<Riga>`select g.id, g.uscita_id, g.guida_user_id, g.guida_nome, g.passaggio, g.motivo_rapporto from uscita_gruppi g join uscite u on u.id = g.uscita_id where u.club_id = ${cid}`, []);
  const righe = await prova(() => sql<Riga>`select r.*, a.ora_su, a.non_immerso as appello_non_immerso, a.diverso from uscita_righe r join uscite u on u.id = r.uscita_id left join uscita_appello a on a.riga_id = r.id where u.club_id = ${cid} order by u.data, r.uscita_id, r.id`, []);
  const verbali = await prova(() => sql<Riga>`select v.id, v.uscita_id, u.data::text as data, v.cosa, v.racconto, v.chi, v.fatto, v.ora, (v.firma <> '') as firmato, v.created_at from verbali_uscita v join uscite u on u.id = v.uscita_id where v.club_id = ${cid} order by u.data`, []);
  const soci = await prova(() => sql<Riga>`select user_id, numero, anno, stato, accettato_il, rifiutato_il, rimosso_il, nota from soci where club_id = ${cid} order by anno, numero nulls last`, []);
  const docSoci = await prova(() => sql<Riga>`select d.id, d.user_id, d.kind, d.titolo, d.scadenza, d.file_name from soci_documenti d join submissions s on s.id = d.submission_id where s.club_id = ${cid} order by d.id`, []);
  const comunicazioni = await prova(() => sql<Riga>`select c.id, c.anno, c.titolo, c.testo, c.tutti, c.creato_il, (select count(*)::int from soci_comunicazioni_destinatari d where d.comunicazione_id = c.id) as destinatari from soci_comunicazioni c where c.club_id = ${cid} order by c.creato_il`, []);
  const allegati = await prova(() => sql<Riga>`select f.id, f.comunicazione_id, f.file_name from soci_comunicazioni_file f join soci_comunicazioni c on c.id = f.comunicazione_id where c.club_id = ${cid} order by f.id`, []);
  const attivita = await prova(() => sql<Riga>`select id, titolo, giorno::text as giorno, orario, descrizione, (immagine <> '') as ha_immagine, left(immagine, 40) as testa from soci_attivita where club_id = ${cid} order by giorno`, []);
  const iscrizioni = await prova(() => sql<Riga>`select i.attivita_id, i.user_id, i.creato_il from soci_attivita_iscrizioni i join soci_attivita a on a.id = i.attivita_id where a.club_id = ${cid}`, []);
  const viaggi = await prova(() => sql<Riga>`select id, titolo, dal::text as dal, al::text as al, ospite_nome, stato, inviato_il from viaggi where club_id = ${cid} order by dal`, []);
  const vPersone = await prova(() => sql<Riga>`select p.id, p.viaggio_id, p.user_id, p.nome, p.cognome, p.email, p.origine, p.consenso, p.adesione from viaggio_persone p join viaggi v on v.id = p.viaggio_id where v.club_id = ${cid} order by p.viaggio_id, p.id`, []);
  const vModuli = await prova(() => sql<Riga>`select m.persona_id, m.form_key, m.payload, m.origine, m.confermato, (m.foto <> '') as ha_foto from viaggio_moduli m join viaggio_persone p on p.id = m.persona_id join viaggi v on v.id = p.viaggio_id where v.club_id = ${cid}`, []);
  const vGruppi = await prova(() => sql<Riga>`select g.id, g.viaggio_id, g.giorno::text as giorno, g.guida_user_id, g.guida_nome, (g.firma <> '') as firmato, g.firmato_il, g.ora_inizio, g.ora_fine, g.profondita, g.miscela, (select string_agg(gp.persona_id::text, ',') from viaggio_gruppo_persone gp where gp.gruppo_id = g.id) as persone from viaggio_gruppi g join viaggi v on v.id = g.viaggio_id where v.club_id = ${cid} order by g.giorno`, []);
  await caricaProfili([
    ...staff.map((r) => testo(r.user_id)),
    ...schede.map((r) => testo(r.user_id)),
    ...righe.map((r) => testo(r.user_id)),
    ...gruppi.map((r) => testo(r.guida_user_id)),
    ...soci.map((r) => testo(r.user_id)),
    ...docSoci.map((r) => testo(r.user_id)),
    ...iscrizioni.map((r) => testo(r.user_id)),
    ...vPersone.map((r) => testo(r.user_id)),
    testo(club.owner_user_id),
    testo(club.co_owner_user_id),
  ]);

  // 1. Centro
  const pagamenti = await prova(() => sql<Riga>`select creato_il, tipo, metodo, importo_cent, stato, fattura, posti_extra from pagamenti where club_id = ${cid} order by creato_il`, []);
  const clausole = await prova(() => sql<Riga>`select id, versione, nome_file, caricato_il, impronta from approvazioni_clausole where club_id = ${cid} order by id`, []);
  const logo = testo(club.logo_data) ? metti({ tabella: "c_logo", id: String(cid), cifrato: false }, L("Centro", "Centre"), "logo", estDa(testo(club.logo_data))) : "";
  const titolari = [club.owner_user_id, club.co_owner_user_id].filter(Boolean).map((id) => persona(id, "", "", L("titolare", "owner")));
  sezioni.push(
    sezione(
      "centro",
      L("Centro", "Centre"),
      [
        campo("nome", L("Nome", "Name"), testo(club.nome)),
        campo("tipo", L("Tipo", "Type"), club.mezzo_nautico ? "Diving" : L("Club o scuola", "Club or school")),
        campo("codice_fiscale", L("Codice fiscale o partita IVA", "Tax code or VAT number"), testo(club.codice_fiscale)),
        campo("sede", L("Sede", "Address"), [testo(club.sede), testo(club.citta), testo(club.provincia)].filter(Boolean).join(", ")),
        campo("email", "Email", testo(club.email)),
        campo("telefono", L("Telefono", "Phone"), testo(club.telefono)),
        campo("sito", L("Sito", "Website"), testo(club.sito)),
        campo("titolari", L("Titolari", "Owners"), titolari.join(", ")),
        campo("creato", L("Su Tritone dal", "On Tritone since"), giorno(club.creato_il)),
        campo("piano", L("Abbonamento", "Subscription"), testo(club.piano)),
        campo("prova_fino", L("Prova gratuita fino al", "Free trial until"), giorno(club.prova_fino)),
        campo("attivo_fino", L("Attivo fino al", "Active until"), giorno(club.attivo_fino)),
        campo("tessera_soci", L("Tessera soci", "Membership card"), club.tessera_soci ? L("sì", "yes") : ""),
        campo("logo", "Logo", logo),
      ],
      {
        colonne: [campo("data", L("Pagamento", "Payment")), campo("cosa", L("Cosa", "What")), campo("metodo", L("Metodo", "Method")), campo("importo", L("Importo", "Amount")), campo("stato", L("Stato", "Status"))],
        righe: pagamenti.map((r) => ({ data: giorno(r.creato_il), cosa: `${testo(r.tipo)}${r.posti_extra ? ` (+${testo(r.posti_extra)} ${L("posti", "seats")})` : ""}`, metodo: testo(r.metodo), importo: `€ ${(Number(r.importo_cent) / 100).toFixed(2).replace(".", ",")}`, stato: testo(r.stato) })),
      },
    ),
  );
  if (clausole.length)
    sezioni.push(sezione("clausole", L("Clausole firmate", "Signed clauses"), [], { colonne: [campo("data", L("Caricate il", "Uploaded on")), campo("versione", L("Versione", "Version")), campo("impronta", L("Impronta", "Fingerprint")), campo("file", "File")], righe: clausole.map((r) => ({ data: giorno(r.caricato_il), versione: testo(r.versione), impronta: testo(r.impronta), file: metti({ tabella: "c_clausole", id: testo(r.id), cifrato: false }, L("Centro", "Centre"), `${L("clausole", "clauses")}-${testo(r.versione)}`, "pdf") })) }));

  // 2. Staff
  if (staff.length)
    sezioni.push(sezione("staff", "Staff", [], { colonne: [campo("persona", L("Persona", "Person")), campo("ruolo", L("Ruolo", "Role"))], righe: staff.map((r) => ({ persona: persona(r.user_id, "", "", "staff"), ruolo: testo(r.ruolo) === "terra" ? L("staff a terra", "shore staff") : L("guida", "guide") })) }));

  // 3. Schede ricevute (il noleggio va nel suo registro, una volta sola)
  const righeSchede = (elenco: Riga[], idSezione: string, cartella: string) =>
    elenco.map((r, i) => {
      const p = (r.payload && typeof r.payload === "object" ? r.payload : {}) as Record<string, unknown>;
      const fk = testo(r.form_key);
      const et = etichetteDi(fk);
      const dati: string[] = [];
      for (const [k, v] of Object.entries(p)) {
        if (["cifrato", "cifratoExtra", "sintesi", "ricomposto"].includes(k)) continue;
        const s = testo(v);
        if (!s.trim()) continue;
        if (s.startsWith("data:")) dati.push(`${et[k] ?? k}: ${metti({ tabella: "c_scheda", id: testo(r.id), campo: k, cifrato: false }, cartella, `${testo(r.id)}-${fk}-${k}`, estDa(s))}`);
        else dati.push(`${et[k] ?? k}: ${s}`);
      }
      for (const busta of ["cifrato", "cifratoExtra"]) if (testo(p[busta])) file.push({ percorso: `${cartella}/${testo(r.id)}-${fk}`, tabella: "c_scheda", id: testo(r.id), campo: busta, cifrato: true, unisci: { sezione: idSezione, riga: i, colonna: "riservata", etichette: et } });
      return {
        n: testo(r.id),
        ricevuta: quando(r.created_at),
        modulo: formByKey(fk)?.title ?? fk,
        persona: persona(r.user_id, "", testo(r.subject_name) || testo(r.author_name), L("schede", "forms")),
        stato: testo(r.status),
        letta: quando(r.letto_il),
        esito_sanitario: testo(p.sintesi),
        dati: dati.join(" | "),
        riservata: "",
      };
    });
  const colonneSchede = [campo("n", "#"), campo("ricevuta", L("Ricevuta", "Received")), campo("modulo", L("Modulo", "Form")), campo("persona", L("Persona", "Person")), campo("stato", L("Stato", "Status")), campo("letta", L("Letta il", "Read on")), campo("esito_sanitario", L("Esito sanitario", "Health outcome")), campo("dati", L("Dati", "Data")), campo("riservata", L("Parte riservata", "Confidential part"))];
  const noleggio = schede.filter((r) => testo(r.form_key) === "registro-attrezzatura");
  const altre = schede.filter((r) => testo(r.form_key) !== "registro-attrezzatura");
  if (altre.length) sezioni.push(sezione("schede", L("Schede ricevute", "Forms received"), [], { colonne: colonneSchede, righe: righeSchede(altre, "schede", L("Schede", "Forms")) }));
  if (aperture.length)
    sezioni.push(sezione("schede_accessi", L("Chi ha aperto o modificato le schede", "Who opened or edited the forms"), [], { colonne: [campo("quando", L("Quando", "When")), campo("scheda", L("Scheda", "Form") + " #"), campo("cosa", L("Cosa", "What")), campo("chi", L("Chi", "Who"))], righe: aperture.map((r) => ({ quando: quando(r.quando), scheda: testo(r.submission_id), cosa: testo(r.cosa) === "aperta" ? L("aperta", "opened") : L("modificata", "edited"), chi: testo(r.nome) })) }));

  // Versioni delle schede (26/12/2026): ogni invio e ogni correzione, e com'era il contenuto prima di una correzione.
  const versioni = await prova(() => sql<Riga>`select v.submission_id, v.numero, v.motivo, v.nome, v.user_agent, v.salvata_il, v.impronta, v.modulo_impronta, v.form_key, v.payload from scheda_versioni v join submissions s on s.id = v.submission_id where s.club_id = ${cid} order by v.submission_id, v.numero`, []);
  if (versioni.length)
    sezioni.push(
      sezione("schede_versioni", L("Versioni delle schede", "Form versions"), [], {
        colonne: [campo("scheda", L("Scheda", "Form") + " #"), campo("versione", L("Versione", "Version")), campo("quando", L("Quando", "When")), campo("cosa", L("Cosa", "What")), campo("chi", L("Chi", "Who")), campo("browser", "Browser"), campo("impronta", L("Impronta del contenuto", "Content fingerprint")), campo("modulo", L("Impronta del testo del modulo", "Form text fingerprint")), campo("prima", L("Com'era (solo i testi)", "As it was (text only)"))],
        righe: versioni.map((r) => {
          const motivo = testo(r.motivo);
          const p = (r.payload && typeof r.payload === "object" ? r.payload : null) as Record<string, unknown> | null;
          const et = etichetteDi(testo(r.form_key));
          const prima: string[] = [];
          let altro = false;
          for (const [k, v] of Object.entries(p ?? {})) {
            const s = testo(v);
            if (!s.trim()) continue;
            if (k.startsWith("cifrato") || s.startsWith("data:")) altro = true;
            else if (k !== "sintesi" && k !== "ricomposto") prima.push(`${et[k] ?? k}: ${s}`);
          }
          if (altro) prima.push(L("firme, foto e parti chiuse: si riaprono dall'app, nella scheda", "signatures, photos and locked parts: reopen them in the app, inside the form"));
          return {
            scheda: testo(r.submission_id),
            versione: testo(r.numero),
            quando: quando(r.salvata_il),
            cosa: motivo === "invio" ? L("inviata", "sent") : motivo === "correzione" ? L("corretta", "corrected") : L("com'era prima della prima correzione", "as it was before the first correction"),
            chi: testo(r.nome),
            browser: testo(r.user_agent),
            impronta: testo(r.impronta),
            modulo: testo(r.modulo_impronta),
            prima: p ? prima.join(" | ") : L("è la versione di adesso", "this is the current version"),
          };
        }),
      }),
    );

  // 4. Registro uscite
  const guidePer = new Map<string, string[]>();
  for (const g of gruppi) guidePer.set(testo(g.uscita_id), [...(guidePer.get(testo(g.uscita_id)) ?? []), persona(g.guida_user_id, "", testo(g.guida_nome), L("guida", "guide"))]);
  const contaPer = new Map<string, number>();
  for (const r of righe) contaPer.set(testo(r.uscita_id), (contaPer.get(testo(r.uscita_id)) ?? 0) + 1);
  if (uscite.length)
    sezioni.push(
      sezione("uscite", L("Registro uscite", "Outing register"), [], {
        colonne: [campo("n", "#"), campo("data", L("Data", "Date")), campo("ora", L("Partenza", "Departure")), campo("barca", L("Barca", "Boat")), campo("luogo", L("Luogo", "Place")), campo("guide", L("Guide", "Guides")), campo("responsabile", L("Responsabile", "In charge")), campo("persone", L("Persone", "People")), campo("chiusa", L("Chiusa", "Closed")), campo("note", L("Rapporto", "Report"))],
        righe: uscite.map((u) => ({ n: testo(u.id), data: testo(u.data), ora: testo(u.orario_inizio), barca: testo(u.imbarcazione), luogo: [testo(u.localita), testo(u.punto)].filter(Boolean).join(" · "), guide: (guidePer.get(testo(u.id)) ?? [testo(u.guida_nome)]).filter(Boolean).join(", "), responsabile: testo(u.responsabile), persone: String(contaPer.get(testo(u.id)) ?? 0), chiusa: quando(u.chiusa_dopo || u.chiusa_prima), note: testo(u.motivo_rapporto) })),
      }),
    );
  const guidaGruppo = new Map(gruppi.map((g) => [testo(g.id), testo(g.guida_nome)]));
  const dataUscita = new Map(uscite.map((u) => [testo(u.id), testo(u.data)]));
  if (righe.length)
    sezioni.push(
      sezione("uscite_persone", L("Persone nelle uscite", "People on the outings"), [], {
        colonne: [campo("uscita", L("Uscita", "Outing") + " #"), campo("data", L("Data", "Date")), campo("persona", L("Persona", "Person")), campo("gruppo", L("Guida del gruppo", "Group guide")), campo("brevetto", L("Brevetto", "Certification")), campo("allievo", L("Allievo", "Student")), campo("profondita", L("Profondità", "Depth")), campo("miscela", L("Miscela", "Gas")), campo("fine", L("Fine immersione", "Dive end")), campo("appello", L("Appello", "Roll call"))],
        righe: righe.map((r) => ({
          uscita: testo(r.uscita_id),
          data: dataUscita.get(testo(r.uscita_id)) ?? "",
          persona: persona(r.user_id, r.cognome, r.nome, L("uscite", "outings")),
          gruppo: guidaGruppo.get(testo(r.gruppo_id)) ?? "",
          brevetto: [testo(r.didattica), testo(r.livello), testo(r.numero_brevetto)].filter(Boolean).join(" · "),
          allievo: r.allievo ? L("sì", "yes") : "",
          profondita: testo(r.profondita),
          miscela: [testo(r.miscela), testo(r.percentuale_o2) && `${testo(r.percentuale_o2)}%`, testo(r.autorespiratore)].filter(Boolean).join(", "),
          fine: testo(r.orario_fine),
          appello: r.appello_non_immerso || r.non_immerso ? L("non immerso", "did not dive") : testo(r.ora_su) ? `${L("su alle", "up at")} ${testo(r.ora_su)}${r.diverso ? ` (${L("diverso", "different")})` : ""}` : "",
        })),
      }),
    );
  if (verbali.length)
    sezioni.push(sezione("verbali", L("Verbali delle uscite", "Outing incident reports"), [], { colonne: [campo("uscita", L("Uscita", "Outing") + " #"), campo("data", L("Data", "Date")), campo("cosa", L("Cosa", "What")), campo("ora", L("Ora", "Time")), campo("chi", L("Chi", "Who")), campo("racconto", L("Racconto", "Account")), campo("fatto", L("Cosa si è fatto", "Action taken")), campo("firma", L("Firma", "Signature"))], righe: verbali.map((r) => ({ uscita: testo(r.uscita_id), data: testo(r.data), cosa: testo(r.cosa), ora: testo(r.ora), chi: testo(r.chi), racconto: testo(r.racconto), fatto: testo(r.fatto), firma: r.firmato ? metti({ tabella: "c_verbale", id: testo(r.id), cifrato: false }, L("Verbali", "Reports"), `${testo(r.data)}-${testo(r.id)}`, "png") : "" })) }));

  // 5. Attrezzatura
  if (noleggio.length) sezioni.push(sezione("attrezzatura", L("Registro attrezzatura", "Equipment register"), [], { colonne: colonneSchede, righe: righeSchede(noleggio, "attrezzatura", L("Attrezzatura", "Equipment")) }));

  // 6. Soci
  if (soci.length)
    sezioni.push(sezione("soci", L("Soci", "Members"), [], { colonne: [campo("anno", L("Anno", "Year")), campo("numero", L("Tessera", "Card")), campo("persona", L("Persona", "Person")), campo("stato", L("Stato", "Status")), campo("data", L("Data", "Date")), campo("nota", L("Nota", "Note"))], righe: soci.map((r) => ({ anno: testo(r.anno), numero: testo(r.numero), persona: persona(r.user_id, "", "", L("soci", "members")), stato: r.rimosso_il ? L("tolto", "removed") : testo(r.stato), data: giorno(r.rimosso_il || r.accettato_il || r.rifiutato_il), nota: testo(r.nota) })) }));
  if (docSoci.length)
    sezioni.push(sezione("soci_documenti", L("Documenti dei soci", "Members' documents"), [], { colonne: [campo("persona", L("Persona", "Person")), campo("tipo", L("Tipo", "Type")), campo("titolo", L("Titolo", "Title")), campo("scadenza", L("Scadenza", "Expires")), campo("file", "File")], righe: docSoci.map((r) => { const chi = persona(r.user_id, "", "", L("soci", "members")); return { persona: chi, tipo: testo(r.kind) === "medico" ? L("Certificato medico", "Medical certificate") : L("Assicurazione", "Insurance"), titolo: testo(r.titolo), scadenza: testo(r.scadenza), file: metti({ tabella: "c_doc_socio", id: testo(r.id), cifrato: true }, L("Documenti soci", "Member documents"), `${chi}-${testo(r.kind)}`, estDa("", testo(r.file_name))) }; }) }));
  const allegatiPer = new Map<string, string[]>();
  for (const a of allegati) allegatiPer.set(testo(a.comunicazione_id), [...(allegatiPer.get(testo(a.comunicazione_id)) ?? []), metti({ tabella: "c_allegato", id: testo(a.id), cifrato: false }, L("Comunicazioni", "Messages"), `${testo(a.comunicazione_id)}-${testo(a.file_name).replace(/\.[a-z0-9]+$/i, "")}`, estDa("", testo(a.file_name)))]);
  if (comunicazioni.length)
    sezioni.push(sezione("comunicazioni", L("Comunicazioni ai soci", "Messages to members"), [], { colonne: [campo("data", L("Data", "Date")), campo("anno", L("Soci dell'anno", "Members of year")), campo("titolo", L("Titolo", "Title")), campo("testo", L("Testo", "Text")), campo("destinatari", L("Destinatari", "Recipients")), campo("allegati", L("Allegati", "Attachments"))], righe: comunicazioni.map((r) => ({ data: giorno(r.creato_il), anno: testo(r.anno), titolo: testo(r.titolo), testo: testo(r.testo), destinatari: r.tutti ? L("tutti", "all") : testo(r.destinatari), allegati: (allegatiPer.get(testo(r.id)) ?? []).join(", ") })) }));
  const iscrittiPer = new Map<string, string[]>();
  for (const i of iscrizioni) iscrittiPer.set(testo(i.attivita_id), [...(iscrittiPer.get(testo(i.attivita_id)) ?? []), persona(i.user_id, "", "", L("attività", "activities"))]);
  if (attivita.length)
    sezioni.push(sezione("attivita", L("Attività dei soci", "Member activities"), [], { colonne: [campo("giorno", L("Giorno", "Day")), campo("orario", L("Orario", "Time")), campo("titolo", L("Titolo", "Title")), campo("descrizione", L("Descrizione", "Description")), campo("iscritti", L("Iscritti", "Signed up")), campo("immagine", L("Immagine", "Image"))], righe: attivita.map((r) => ({ giorno: testo(r.giorno), orario: testo(r.orario), titolo: testo(r.titolo), descrizione: testo(r.descrizione), iscritti: (iscrittiPer.get(testo(r.id)) ?? []).join(", "), immagine: r.ha_immagine ? metti({ tabella: "c_attivita", id: testo(r.id), cifrato: false }, L("Attività", "Activities"), `${testo(r.giorno)}-${testo(r.titolo)}`, estDa(testo(r.testa))) : "" })) }));

  // 7. Viaggi
  const personaViaggio = new Map<string, string>();
  for (const p of vPersone) personaViaggio.set(testo(p.id), persona(p.user_id, p.cognome, p.nome, L("viaggi", "trips"), { email: p.email }));
  if (viaggi.length) {
    sezioni.push(sezione("viaggi", L("Viaggi", "Trips"), [], { colonne: [campo("n", "#"), campo("titolo", L("Viaggio", "Trip")), campo("dal", L("Dal", "From")), campo("al", L("Al", "To")), campo("ospite", L("Diving ospite", "Host centre")), campo("stato", L("Stato", "Status"))], righe: viaggi.map((r) => ({ n: testo(r.id), titolo: testo(r.titolo), dal: testo(r.dal), al: testo(r.al), ospite: testo(r.ospite_nome), stato: testo(r.stato) })) }));
    const moduliPer = new Map<string, Riga[]>();
    for (const m of vModuli) moduliPer.set(testo(m.persona_id), [...(moduliPer.get(testo(m.persona_id)) ?? []), m]);
    const righeVp: Array<Record<string, string>> = [];
    for (const p of vPersone)
      for (const m of moduliPer.get(testo(p.id)) ?? [{ form_key: "", payload: "{}" }]) {
        let carico: Record<string, unknown> = {};
        try {
          carico = JSON.parse(testo(m.payload) || "{}") as Record<string, unknown>;
        } catch {
          carico = {};
        }
        const fk = testo(m.form_key);
        const et = etichetteDi(fk);
        const dati = Object.entries(carico).filter(([k, v]) => !["cifrato", "cifratoOspite", "cifratoMio", "completo", "sintesi"].includes(k) && testo(v).trim() && !testo(v).startsWith("data:")).map(([k, v]) => `${et[k] ?? k}: ${testo(v)}`);
        const indice = righeVp.length;
        if (testo(carico.cifrato)) file.push({ percorso: `${L("Viaggi", "Trips")}/${testo(p.viaggio_id)}-${testo(p.id)}-${fk}`, tabella: "c_viaggio_modulo", id: testo(p.id), campo: fk, cifrato: true, unisci: { sezione: "viaggi_persone", riga: indice, colonna: "riservata", etichette: et } });
        const foto = m.ha_foto ? metti({ tabella: "c_viaggio_foto", id: testo(p.id), campo: fk, cifrato: true }, L("Viaggi", "Trips"), `${testo(p.viaggio_id)}-${testo(p.id)}-${fk}-foto`, "jpg") : "";
        righeVp.push({ viaggio: testo(p.viaggio_id), persona: personaViaggio.get(testo(p.id)) ?? "", adesione: testo(p.adesione), consenso: p.consenso ? L("sì", "yes") : "", modulo: fk ? (formByKey(fk)?.title ?? fk) : "", confermato: m.confermato ? L("sì", "yes") : "", dati: [...dati, foto && `${L("foto del modulo", "form photo")}: ${foto}`].filter(Boolean).join(" | "), riservata: "" });
      }
    if (righeVp.length)
      sezioni.push(sezione("viaggi_persone", L("Persone e moduli dei viaggi", "Trip people and forms"), [], { colonne: [campo("viaggio", L("Viaggio", "Trip") + " #"), campo("persona", L("Persona", "Person")), campo("adesione", L("Adesione", "Response")), campo("consenso", L("Consenso", "Consent")), campo("modulo", L("Modulo", "Form")), campo("confermato", L("Confermato", "Confirmed")), campo("dati", L("Dati", "Data")), campo("riservata", L("Parte riservata", "Confidential part"))], righe: righeVp }));
    if (vGruppi.length)
      sezioni.push(sezione("viaggi_gruppi", L("Gruppi dei viaggi", "Trip groups"), [], { colonne: [campo("viaggio", L("Viaggio", "Trip") + " #"), campo("giorno", L("Giorno", "Day")), campo("guida", L("Guida", "Guide")), campo("orario", L("Orario", "Time")), campo("profondita", L("Profondità", "Depth")), campo("miscela", L("Miscela", "Gas")), campo("persone", L("Persone", "People")), campo("firma", L("Firma", "Signature"))], righe: vGruppi.map((g) => ({ viaggio: testo(g.viaggio_id), giorno: testo(g.giorno), guida: persona(g.guida_user_id, "", testo(g.guida_nome), L("guida", "guide")), orario: [testo(g.ora_inizio), testo(g.ora_fine)].filter(Boolean).join("–"), profondita: testo(g.profondita), miscela: testo(g.miscela), persone: testo(g.persone).split(",").filter(Boolean).map((id) => personaViaggio.get(id) ?? id).join(", "), firma: g.firmato ? `${quando(g.firmato_il)} (${metti({ tabella: "c_viaggio_firma", id: testo(g.id), cifrato: false }, L("Viaggi", "Trips"), `${testo(g.viaggio_id)}-${testo(g.giorno)}-${L("firma", "signature")}-${testo(g.id)}`, "png")})` : "" })) }));
  }

  // 8. Barche, luoghi e punti
  const barche = await prova(() => sql<Riga>`select nome from imbarcazioni where club_id = ${cid} order by nome`, []);
  const luoghi = await prova(() => sql<Riga>`select tipo, nome from luoghi_diving where club_id = ${cid} order by tipo, nome`, []);
  const punti = await prova(() => sql<Riga>`select p.nome from punti_diving d join punti_immersione p on p.id = d.punto_id where d.club_id = ${cid} order by p.nome`, []);
  const posti = [...barche.map((r) => ({ tipo: L("Barca", "Boat"), nome: testo(r.nome) })), ...luoghi.map((r) => ({ tipo: testo(r.tipo) === "partenza" ? L("Partenza", "Departure point") : L("Punto fisso", "Saved site"), nome: testo(r.nome) })), ...punti.map((r) => ({ tipo: L("Punto d'immersione del centro", "Centre dive site"), nome: testo(r.nome) }))];
  if (posti.length) sezioni.push(sezione("posti", L("Barche, luoghi e punti", "Boats, places and sites"), [], { colonne: [campo("tipo", L("Tipo", "Type")), campo("nome", L("Nome", "Name"))], righe: posti }));

  // Persone in testa, dopo il centro: tutte le altre sezioni le richiamano con il codice
  const elenco = [...persone.values()];
  sezioni.splice(1, 0, sezione("persone", L("Persone", "People"), [], {
    colonne: [campo("codice", L("Codice", "Code")), campo("cognome", L("Cognome", "Last name")), campo("nome", L("Nome", "First name")), campo("telefono", L("Telefono", "Phone")), campo("email", "Email"), campo("account", L("Account Tritone", "Tritone account")), campo("dove", L("Dove compare", "Appears in"))],
    righe: elenco.map((p) => ({ codice: p.codice, cognome: p.cognome, nome: p.nome, telefono: p.telefono, email: p.email, account: p.account ? L("sì", "yes") : "", dove: [...p.dove].join(", ") })),
  }));

  return { versione: 1, creato: new Date().toISOString(), lingua, persona: testo(club.nome), titolo: L(`Dati del centro ${testo(club.nome)} su Tritone`, `${testo(club.nome)} centre data on Tritone`), sezioni: sezioni.filter((s) => s.campi.some((c) => c.valore) || (s.tabella?.righe.length ?? 0) > 0), file };
}

/** Un file del centro, uno alla volta, solo per il titolare. */
export const fileDatiCentro = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .inputValidator((data: { tabella: string; id: string; campo?: string }) => ({ tabella: String(data.tabella), id: String(data.id), campo: data.campo ? String(data.campo) : "" }))
  .handler(async ({ data, context }): Promise<{ dato: string }> => {
    const sql = await getSql();
    const club = await mioCentro(sql, context.userId);
    const cid = Number(club.id);
    const n = Number(data.id);
    const uno = (righe: Riga[]): { dato: string } => {
      const v = righe[0]?.dato;
      if (v == null || v === "") throw new Error("File non trovato.");
      return { dato: testo(v) };
    };
    switch (data.tabella) {
      case "c_logo":
        return { dato: testo(club.logo_data) };
      case "c_clausole":
        return uno(await sql<Riga>`select file_data as dato from approvazioni_clausole where id = ${n} and club_id = ${cid}`);
      case "c_scheda": {
        const r = (await sql<Riga>`select payload from submissions where id = ${n} and club_id = ${cid}`)[0];
        const p = (r?.payload && typeof r.payload === "object" ? r.payload : {}) as Record<string, unknown>;
        return uno([{ dato: data.campo ? p[data.campo] : null }]);
      }
      case "c_verbale":
        return uno(await sql<Riga>`select firma as dato from verbali_uscita where id = ${n} and club_id = ${cid}`);
      case "c_doc_socio":
        return uno(await sql<Riga>`select d.file_data as dato from soci_documenti d join submissions s on s.id = d.submission_id where d.id = ${n} and s.club_id = ${cid}`);
      case "c_allegato":
        return uno(await sql<Riga>`select f.file_data as dato from soci_comunicazioni_file f join soci_comunicazioni c on c.id = f.comunicazione_id where f.id = ${n} and c.club_id = ${cid}`);
      case "c_attivita":
        return uno(await sql<Riga>`select immagine as dato from soci_attivita where id = ${n} and club_id = ${cid}`);
      case "c_viaggio_modulo": {
        const r = (await sql<Riga>`select m.payload from viaggio_moduli m join viaggio_persone p on p.id = m.persona_id join viaggi v on v.id = p.viaggio_id where m.persona_id = ${n} and m.form_key = ${data.campo} and v.club_id = ${cid}`)[0];
        let carico: Record<string, unknown> = {};
        try {
          carico = JSON.parse(testo(r?.payload) || "{}") as Record<string, unknown>;
        } catch {
          carico = {};
        }
        return uno([{ dato: carico.cifrato }]);
      }
      case "c_viaggio_foto": {
        const r = (await sql<Riga>`select m.foto from viaggio_moduli m join viaggio_persone p on p.id = m.persona_id join viaggi v on v.id = p.viaggio_id where m.persona_id = ${n} and m.form_key = ${data.campo} and v.club_id = ${cid}`)[0];
        // la foto è {o: busta per l'organizzatore, h: per l'ospite}: il titolare apre la sua
        let foto: Record<string, unknown> = {};
        try {
          foto = JSON.parse(testo(r?.foto) || "{}") as Record<string, unknown>;
        } catch {
          return uno([{ dato: r?.foto }]);
        }
        return uno([{ dato: foto.o ?? r?.foto }]);
      }
      case "c_viaggio_firma":
        return uno(await sql<Riga>`select g.firma as dato from viaggio_gruppi g join viaggi v on v.id = g.viaggio_id where g.id = ${n} and v.club_id = ${cid}`);
      default:
        throw new Error("File non trovato.");
    }
  });
