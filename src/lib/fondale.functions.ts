import { createServerFn } from "@tanstack/react-start";
import { aGruppi } from "@/lib/a-gruppi";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { ensureVapid, pushSchoolPhone, pushUsers } from "@/lib/push.server";
import { formByKey, campiMancanti, condizioneVera, spunteMaiViste, haCampiChiusi, campoInBusta, CAMPI_CHIUSI, chiaveSanitaria, isStaff, keysForGroup, medicalAlert, subjectOf, tieniDecompressive, type FormDef, type Role } from "@/lib/forms";
import { INFORMATIVA_VERSION } from "@/lib/informativa";
import { PARTECIPANTE, attivitaValida } from "@/lib/attivita-moduli";
import { RESPONSABILITA_VERSION } from "@/lib/responsabilita";
import { ACCORDO_VERSION } from "@/lib/accordo";
import { LEGALI_PACCHETTO, copreLegali, dichiarazioniDi, testoDi, versioneDi, type TipoLegale } from "@/lib/legali";
import { SCARICO_CHECKBOX, SCARICO_PACCHETTO, SCARICO_VERSIONE_LOG } from "@/lib/scarico-pianificatore";
import { calcolaAbbonamento, entroProva, FINE_PROVA, fineScuola, GIORNI_TOLLERANZA, piuGiorni, nascitaDiving, nascitaSub, type Abbonamento, type PianoDiving, type PianoSub, type RuoloAbb } from "@/lib/abbonamento";
import { tettoStaff } from "@/lib/prezzi";
import { giaTroppi, segnaTentativo } from "@/lib/tentativi.server";
import { leggiNotaAnagrafica, notaAnagrafica, testoNotaAnagrafica, type NotaAnagrafica } from "@/lib/anagrafica";
import { conservaVersione, contenutoVersione, registraVersione, versioniPrima } from "@/lib/scheda-versioni.server";
import { testoDaImprontare, type VersionePrima } from "@/lib/scheda-versioni";
import { mettiNelCestino } from "@/lib/cestino.server";

export type Profile = {
  userId: string;
  role: Role;
  nome: string;
  cognome: string;
  telefono: string;
  clubId: number | null;
  privacyOk: boolean;
  responsabilitaOk: boolean;
  guidaOk: boolean;
  hasFoto: boolean;
  ruoloAbb: RuoloAbb;
  pianoAbb: PianoSub;
  provaFino: string;
  proFino: string;
  lingua: "it" | "en";
};

export type ClubPublic = {
  id: number | null;
  nome: string;
  codiceFiscale: string;
  sede: string;
  email: string;
  telefono: string;
  codiceStaff: string | null;
  codiceProprietario: string | null;
  codiceAllievi: string | null;
  stato: "attiva" | "sospesa";
  hasLogo: boolean;
  accettaModuli: boolean;
  accordoOk: boolean;
  hasChiave: boolean;
  mezzoNautico: boolean;
  mezzoRichiesto: boolean;
  /** il diving tessera i soci: i sub vedono la scheda socio */
  tesseraSoci: boolean;
  citta: string;
  provincia: string;
  sito: string;
  /** la camera iperbarica più vicina, scelta dal titolare nella pagina Emergenze: esce sul cartello da appendere */
  iperbaricaNome: string;
  iperbaricaTelefono: string;
  piano: "" | "trial" | "active" | "sospeso";
  provaFino: string;
  attivoFino: string;
  postiStaff: number;
  postiTetto: number;
  /** Posti staff extra pagati e ancora validi. */
  postiExtra: number;
  /** Posti extra dell'ultimo periodo del piano, anche se scaduti: si propongono al rinnovo. */
  postiRinnovo: number;
  /** Posti staff inclusi nel piano (5 scuola/club, 10 diving, o il limite del gestore). */
  postiBase: number;
  /** In prova gratuita i posti staff extra sono gratis e senza limite. */
  inProva: boolean;
};

export type SessionContext = {
  profile: Profile | null;
  club: ClubPublic;
  clubReady: boolean;
  hasInstructor: boolean;
  owner: boolean;
  /** nello staff di questo diving come «staff a terra»: non fa da guida, niente scheda istruttore/guida */
  staffTerra: boolean;
  platform: boolean;
  sospesa: boolean;
  allievi: number;
  unread: number;
  avviso: string;
  unreadGestore: number;
  avvisoGestore: string;
  unreadSub: number;
  avvisoSub: string;
  oggi: string;
  privacyOk: boolean;
  responsabilitaOk: boolean;
  guidaOk: boolean;
  legaliOk: boolean;
  tipoLegale: TipoLegale;
  wizardOk: boolean;
  abbonamento: Abbonamento;
  lingua: "it" | "en";
};

export type SubmissionDetail = {
  id: number;
  userId: string;
  authorName: string;
  formKey: string;
  subjectName: string;
  diveDate: string | null;
  status: "bozza" | "inviato";
  payload: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
  clubId: number | null;
  riservato: boolean;
  aperture: { nome: string; openedAt: string }[];
  modifiche: { nome: string; modifiedAt: string }[];
  /** le versioni di prima, conservate quando un modulo inviato è stato corretto (26/12/2026) */
  versioni: VersionePrima[];
  /** c'è solo quando si sta leggendo una versione di prima, non il modulo di adesso */
  versione?: VersionePrima;
};

export type SubmissionListItem = {
  id: number;
  userId: string;
  authorName: string;
  formKey: string;
  subjectName: string;
  diveDate: string | null;
  status: "bozza" | "inviato";
  createdAt: string;
  mine: boolean;
  extra: string;
  scadenza: string | null;
  esito: string | null;
  clubNome: string;
  clubId: number | null;
  letto?: boolean;
  /** giorni dell'uscita scelti nel modulo (AAAA-MM-GG), vuoti se il modulo non li ha */
  periodoDal?: string;
  periodoAl?: string;
  /** «Cosa vieni a fare?» scritto nel modulo (immersione, refresh, prova, corso); vuoto nei moduli di prima */
  attivita?: string;
  /** il corso scritto nella Scheda partecipante («Open Water») */
  corsoNome?: string;
};

export type Notice = {
  id: number;
  submissionId: number;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: "scheda" | "affiliazione" | "esito" | "iscrizione" | "abbandono" | "condivisione" | "convalida";
  nota: NotaAnagrafica | null;
  divingNome: string;
  persona: string;
  shareId?: number;
  shareStato?: string;
  convalidaId?: number;
  /** Dove porta l'avviso; vuoto = decide la pagina dal titolo. */
  link?: string;
};

const EMPTY_CLUB: ClubPublic = {
  id: null,
  nome: "",
  codiceFiscale: "",
  sede: "",
  email: "",
  telefono: "",
  codiceStaff: null,
  codiceProprietario: null,
  codiceAllievi: null,
  stato: "attiva",
  hasLogo: false,
  accettaModuli: true,
  accordoOk: false,
  hasChiave: false,
  mezzoNautico: true,
  mezzoRichiesto: false,
  tesseraSoci: true,
  citta: "",
  provincia: "",
  sito: "",
  iperbaricaNome: "",
  iperbaricaTelefono: "",
  piano: "",
  provaFino: "",
  attivoFino: "",
  postiStaff: 0,
  postiTetto: 0,
  postiExtra: 0,
  postiRinnovo: 0,
  postiBase: 0,
  inProva: false,
};

export function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

export function asText(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function asPayload(value: unknown): Record<string, string> {
  let source: unknown = value;
  if (typeof value === "string") {
    try {
      source = JSON.parse(value);
    } catch {
      source = {};
    }
  }
  if (!source || typeof source !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(source as Record<string, unknown>)) {
    if (typeof item === "string") out[key] = item;
  }
  return out;
}

export function todayRome(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function countAllievi(sql: Sql, clubId: number): Promise<number> {
  const rows = await sql<{ n: number }>`
    select count(distinct s.user_id)::int as n
    from submissions s
    join profiles p on p.user_id = s.user_id
    where s.club_id = ${clubId} and s.status = 'inviato' and p.role = 'subacqueo'
  `;
  return Number(rows[0]?.n ?? 0);
}

type ClubRow = {
  id: number;
  nome: string;
  codice_fiscale: string;
  sede: string;
  email: string;
  telefono: string;
  codice_staff: string;
  codice_proprietario: string;
  codice_allievi: string;
  owner_user_id: string | null;
  co_owner_user_id: string | null;
  stato: string;
  has_logo: boolean | string | null;
  accetta_moduli: boolean | string | null;
  accordo_version: string;
  chiave_pubblica: string;
  piano: string | null;
  prova_fino: string | null;
  mezzo_nautico: boolean | string | null;
  mezzo_richiesto: boolean | string | null;
  tessera_soci?: boolean | string | null;
  citta: string;
  provincia: string;
  sito: string;
  iperbarica_nome?: string | null;
  iperbarica_telefono?: string | null;
  attivo_fino: string | null;
  posti_extra: number | null;
  posti_rinnovo?: number | null;
  posti_limite: number | null;
  /** Pagamento del piano fatto (carta) o bonifico dichiarato da meno di 30 giorni, non ancora attivato dal gestore. */
  pagamento_in_corso?: boolean | string | null;
};

const CLUB_FIELDS = `id, nome, codice_fiscale, sede, email, telefono, codice_staff, codice_proprietario, codice_allievi, owner_user_id, co_owner_user_id, stato, (logo_data is not null and logo_data <> '') as has_logo, accetta_moduli, accordo_version, chiave_pubblica, piano, prova_fino::text as prova_fino, mezzo_nautico, mezzo_richiesto, tessera_soci, citta, provincia, sito, iperbarica_nome, iperbarica_telefono, attivo_fino::text as attivo_fino, (select count(*)::int from club_posti_extra x where x.club_id = club.id and x.fino >= current_date) as posti_extra, (select count(*)::int from club_posti_extra x where x.club_id = club.id and x.fino >= coalesce(club.attivo_fino, current_date)) as posti_rinnovo, posti_limite, exists (select 1 from pagamenti pg where pg.club_id = club.id and pg.tipo in ('scuola', 'diving') and not pg.applicato and (pg.stato = 'pagato' or (pg.metodo = 'bonifico' and pg.creato_il > now() - interval '30 days'))) as pagamento_in_corso`;

async function assertPostoStaff(sql: Sql, clubId: number, gia?: string): Promise<void> {
  if (gia) {
    const stesso = await sql<{ user_id: string }>`select user_id from profiles where user_id = ${gia} and ruolo = 'staff' and club_id = ${clubId}`;
    if (stesso[0]) return;
  }
  const club = await loadClubById(sql, clubId);
  if (!club) throw new Error("Diving non trovato.");
  const conta = await sql<{ n: number }>`select count(*)::int as n from profiles where club_id = ${clubId} and ruolo = 'staff'`;
  const tetto = tettoClub(club, todayRome());
  if (Number(conta[0]?.n ?? 0) >= tetto) throw new Error("Posti Pro staff esauriti. Il titolare può aggiungerne uno a 10 €.");
}

export async function loadClubById(sql: Sql, clubId: number): Promise<ClubRow | null> {
  const rows = await sql.query<ClubRow>(`select ${CLUB_FIELDS} from club where id = $1`, [clubId]);
  return rows[0] ?? null;
}

export function eTitolare(club: { owner_user_id: string | null; co_owner_user_id: string | null }, userId: string): boolean {
  return club.owner_user_id === userId || club.co_owner_user_id === userId;
}

function tipoLegaleDi(profile: Profile, club: ClubRow | null, userId: string): TipoLegale {
  if (profile.role === "scuola" || profile.role === "istruttore") return "diving";
  if (club && eTitolare(club, userId)) return "diving";
  if (profile.role === "piattaforma") return "gestore";
  return "subacqueo";
}

async function legaliAccettati(sql: Sql, userId: string): Promise<string[]> {
  const rows = await sql<{ tipo: string }>`
    select tipo from accettazioni_legali
    where user_id = ${userId} and pacchetto = ${LEGALI_PACCHETTO}
  `;
  return rows.map((row) => row.tipo);
}

function deskOf(profile: Profile, club: ClubRow | null): boolean {
  if (!club || profile.clubId !== Number(club.id)) return false;
  if (isStaff(profile.role)) return true;
  return profile.role === "piattaforma" && eTitolare(club, profile.userId);
}

function sameCode(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export async function canDesk(sql: Sql, profile: Profile, recordClubId: number | null): Promise<boolean> {
  const clubId = profile.clubId;
  if (recordClubId == null || clubId == null || clubId !== Number(recordClubId)) return false;
  if (isStaff(profile.role)) return true;
  if (profile.role !== "piattaforma") return false;
  const club = await loadClubById(sql, clubId);
  return deskOf(profile, club);
}

function toClub(row: ClubRow | null, mode: "owner" | "staff" | "diver" | "none"): ClubPublic {
  if (!row || mode === "none") return EMPTY_CLUB;
  return {
    id: Number(row.id),
    nome: row.nome,
    codiceFiscale: mode === "owner" ? row.codice_fiscale : "",
    sede: row.sede,
    email: row.email,
    telefono: row.telefono,
    codiceStaff: mode === "owner" ? row.codice_staff : null,
    codiceProprietario: mode === "owner" ? row.codice_proprietario : null,
    codiceAllievi: mode === "owner" || mode === "staff" ? row.codice_allievi : null,
    stato: row.stato === "sospesa" ? "sospesa" : "attiva",
    hasLogo: asBool(row.has_logo),
    accettaModuli: row.accetta_moduli == null ? true : asBool(row.accetta_moduli),
    accordoOk: row.accordo_version === ACCORDO_VERSION,
    hasChiave: Boolean(row.chiave_pubblica),
    mezzoNautico: row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico),
    mezzoRichiesto: asBool(row.mezzo_richiesto),
    tesseraSoci: row.tessera_soci == null ? true : asBool(row.tessera_soci),
    citta: row.citta ?? "",
    provincia: row.provincia ?? "",
    sito: row.sito ?? "",
    iperbaricaNome: row.iperbarica_nome ?? "",
    iperbaricaTelefono: row.iperbarica_telefono ?? "",
    piano: row.piano === "trial" || row.piano === "active" || row.piano === "sospeso" ? row.piano : "",
    provaFino: (row.prova_fino ?? "").slice(0, 10),
    attivoFino: (row.attivo_fino ?? "").slice(0, 10),
    postiStaff: 0,
    postiTetto: tettoClub(row, todayRome()),
    postiExtra: Number(row.posti_extra ?? 0),
    postiRinnovo: Number(row.posti_rinnovo ?? 0),
    postiBase: tettoStaff(row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico), row.posti_limite == null ? null : Number(row.posti_limite), 0),
    inProva: provaClubAperta(row, todayRome()),
  };
}

/** Prova gratuita del diving ancora valida (stessa regola dei moduli). */
function provaClubAperta(club: { piano: string | null; prova_fino: string | null }, oggi: string): boolean {
  return club.piano === "trial" && oggi <= FINE_PROVA && entroProva(oggi, club.prova_fino ?? "");
}

/** Quanti account staff può avere il diving. In prova i posti extra sono gratis: nessun limite. */
function tettoClub(club: ClubRow, oggi: string): number {
  if (provaClubAperta(club, oggi)) return 9999;
  return tettoStaff(club.mezzo_nautico == null ? true : asBool(club.mezzo_nautico), club.posti_limite == null ? null : Number(club.posti_limite), Number(club.posti_extra ?? 0));
}

export async function loadProfile(sql: Sql, userId: string): Promise<Profile | null> {
  const rows = await sql<{
    user_id: string;
    role: Role;
    nome: string;
    cognome: string;
    telefono: string;
    club_id: number | null;
    privacy_version: string | null;
    responsabilita_version: string | null;
    guida_ok: boolean;
    has_foto: boolean;
    ruolo: string | null;
    piano: string | null;
    prova_fino: string | null;
    pro_fino: string | null;
    lingua: string | null;
  }>`select p.user_id, p.role, p.nome, p.cognome, p.telefono, p.club_id, a.version as privacy_version,
      r.version as responsabilita_version,
      (g.user_id is not null) as guida_ok,
      (p.foto_data is not null and p.foto_data <> '') as has_foto,
      p.ruolo, p.piano, p.prova_fino::text as prova_fino, p.pro_fino::text as pro_fino, p.lingua
      from profiles p
      left join privacy_accettazioni a on a.user_id = p.user_id
      left join responsabilita_accettazioni r on r.user_id = p.user_id
      left join guida_accettazioni g on g.user_id = p.user_id
      where p.user_id = ${userId}`;
  const row = rows[0];
  if (!row) return null;
  return {
    userId: row.user_id,
    role: row.role,
    nome: row.nome,
    cognome: row.cognome,
    telefono: row.telefono,
    clubId: row.club_id == null ? null : Number(row.club_id),
    privacyOk: row.privacy_version === INFORMATIVA_VERSION,
    responsabilitaOk: row.responsabilita_version === RESPONSABILITA_VERSION,
    guidaOk: asBool(row.guida_ok),
    hasFoto: asBool(row.has_foto),
    ruoloAbb: ruoloAbb(row.ruolo),
    pianoAbb: pianoSub(row.piano),
    provaFino: row.prova_fino ?? "",
    proFino: (row.pro_fino ?? "").slice(0, 10),
    lingua: row.lingua === "en" ? "en" : "it",
  };
}

function ruoloAbb(value: string | null): RuoloAbb {
  return value === "sub" || value === "staff" || value === "titolare" ? value : "";
}

function pianoSub(value: string | null): PianoSub {
  return value === "trial" || value === "free" || value === "pro" ? value : "";
}

function pianoDiving(value: string | null | undefined): PianoDiving {
  return value === "trial" || value === "active" || value === "sospeso" ? value : "";
}

export function abbonamentoDi(profile: Profile | null, club: ClubRow | null, oggi: string): Abbonamento {
  const stato = calcolaAbbonamento({
    ruolo: profile?.ruoloAbb ?? "",
    piano: profile?.pianoAbb ?? "",
    provaFino: profile?.provaFino ?? "",
    scuolaPiano: pianoDiving(club?.piano),
    scuolaProvaFino: club?.prova_fino ?? "",
    haScuola: Boolean(club),
    oggi,
    esente: profile?.role === "piattaforma",
  });
  const proScaduto = profile?.pianoAbb === "pro" && Boolean(profile.proFino) && profile.proFino < oggi;
  const scuolaScaduta = Boolean(club?.piano === "active" && club.attivo_fino && club.attivo_fino.slice(0, 10) < oggi);
  let scuolaAperta = scuolaScaduta ? false : stato.scuolaAperta;
  let proAperto = proScaduto && stato.ruolo === "sub" ? false : scuolaScaduta && stato.ruolo !== "sub" ? false : stato.proAperto;
  const scadenzaScuola = club ? fineScuola(club.piano, club.prova_fino, club.attivo_fino) : "";
  let tolleranzaFino = "";
  let pagamentoInCorso = false;
  // 25/12/2026: chi ha pagato resta aperto finché il gestore attiva; dopo la scadenza 14 giorni di tolleranza.
  if (club && profile?.role !== "piattaforma" && !scuolaAperta && club.piano !== "sospeso") {
    if (asBool(club.pagamento_in_corso ?? false)) {
      scuolaAperta = true;
      pagamentoInCorso = true;
    } else if (scadenzaScuola) {
      const fino = piuGiorni(scadenzaScuola, GIORNI_TOLLERANZA);
      if (oggi <= fino) {
        scuolaAperta = true;
        tolleranzaFino = fino;
      }
    }
    if (scuolaAperta && stato.ruolo !== "sub") proAperto = true;
  }
  return { ...stato, scuolaAperta, proAperto, scadenzaScuola, tolleranzaFino, pagamentoInCorso };
}

export async function requirePro(sql: Sql, userId: string) {
  const profile = await loadProfile(sql, userId);
  if (!profile) throw new Error("Completa prima il profilo.");
  const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
  const stato = abbonamentoDi(profile, club, todayRome());
  if (!stato.proAperto) throw new Error("Questa funzione è chiusa.");
}

/** Pro aperto adesso? Per i lavori del server senza utente collegato (es. «Giornata perfetta» del giovedì). */
export async function proApertoDi(sql: Sql, userId: string): Promise<boolean> {
  const profile = await loadProfile(sql, userId);
  if (!profile) return false;
  const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
  return abbonamentoDi(profile, club, todayRome()).proAperto;
}

export async function requireSpeciePro(sql: Sql, userId: string) {
  const profile = await loadProfile(sql, userId);
  if (!profile) throw new Error("Completa prima il profilo.");
  if (profile.ruoloAbb === "staff" || profile.ruoloAbb === "titolare") return;
  const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
  const stato = abbonamentoDi(profile, club, todayRome());
  if (!stato.proAperto) throw new Error("Disponibile con Pro");
}

export async function requireScuolaAperta(sql: Sql, profile: Profile) {
  const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
  const stato = abbonamentoDi(profile, club, todayRome());
  if (!stato.scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
}

/** Uscite nuove: chiuse nei giorni di tolleranza dopo la scadenza (25/12/2026). */
export async function requireScuolaPiena(sql: Sql, profile: Profile) {
  const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
  const stato = abbonamentoDi(profile, club, todayRome());
  if (!stato.scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
  if (stato.tolleranzaFino) throw new Error("Il piano del diving è scaduto: vedi tutto e ricevi i moduli, ma per creare uscite nuove il titolare deve rinnovarlo dal Profilo.");
}

async function destinatarioAperto(sql: Sql, club: ClubRow, oggi: string): Promise<boolean> {
  if (club.stato !== "attiva") return false;
  if (club.accetta_moduli != null && !asBool(club.accetta_moduli)) return false;
  const ids = [club.owner_user_id, club.co_owner_user_id].filter((id): id is string => Boolean(id));
  if (ids.length) {
    const gestori = await sql.query<{ n: number }>(
      `select count(*)::int as n from profiles where role = 'piattaforma' and user_id = any($1::text[])`,
      [ids],
    );
    if (Number(gestori[0]?.n ?? 0) > 0) return true;
  }
  if (asBool(club.pagamento_in_corso ?? false)) return true;
  if (club.piano === "active" && !club.attivo_fino) return true;
  // Nei 14 giorni di tolleranza il diving riceve ancora le schede.
  const fine = fineScuola(club.piano, club.prova_fino, club.attivo_fino);
  return Boolean(fine) && oggi <= piuGiorni(fine, GIORNI_TOLLERANZA);
}

type RigaAvviso = {
  id: number;
  user_id: string;
  nome: string;
  cognome: string;
  diving_nome: string;
  anagrafica_nota: string | null;
  stato: string;
};

function testoEsito(stato: string): { title: string; body: string } {
  if (stato === "accettata") return { title: "Diving aperto", body: "Il diving è aperto." };
  if (stato === "codice-inviato") return { title: "Codice pronto", body: "Il gestore ha preparato il codice. Inseriscilo dal Profilo." };
  return { title: "Richiesta in attesa", body: "Richiesta inviata. Il gestore la sta leggendo." };
}

async function inserisciAvvisoPiattaforma(sql: Sql, row: RigaAvviso) {
  if (row.stato === "accettata") return;
  const nota = leggiNotaAnagrafica(row.anagrafica_nota);
  const dettaglio = nota ? testoNotaAnagrafica(nota) : "Anagrafica non indicata.";
  const body = `${row.nome} ${row.cognome} vuole aprire ${row.diving_nome}. ${dettaglio}`;
  try {
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id, created_at)
      select null, ${"Nuova richiesta di affiliazione"}, ${body}, 'piattaforma', null, null, id, creato_il
      from affiliazioni
      where id = ${row.id}
        and stato <> 'accettata'
        and not exists (
          select 1 from notifications n
          where n.affiliazione_id = affiliazioni.id and n.audience = 'piattaforma'
        )
    `;
  } catch {
    /* già presente */
  }
}

async function inserisciAvvisoEsito(sql: Sql, row: RigaAvviso, fresco: boolean) {
  const { title, body } = testoEsito(row.stato);
  try {
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id, created_at)
      select null, ${title}, ${body}, 'sub', null, user_id, id, case when ${fresco} then now() else creato_il end
      from affiliazioni
      where id = ${row.id}
        and user_id = ${row.user_id}
        and not exists (
          select 1 from notifications n
          where n.affiliazione_id = affiliazioni.id and n.audience = 'sub' and n.title = ${title}
        )
    `;
  } catch {
    /* già presente */
  }
}

async function assicuraPiattaforma(sql: Sql) {
  const rows = await sql<RigaAvviso>`
    select id, user_id, nome, cognome, diving_nome, anagrafica_nota, stato
    from affiliazioni
    where stato <> 'accettata'
  `;
  for (const row of rows) await inserisciAvvisoPiattaforma(sql, row);
}

async function assicuraEsiti(sql: Sql, userId: string) {
  const rows = await sql<RigaAvviso>`
    select id, user_id, nome, cognome, diving_nome, anagrafica_nota, stato
    from affiliazioni
    where user_id = ${userId}
  `;
  for (const row of rows) await inserisciAvvisoEsito(sql, row, false);
}

async function unreadFor(sql: Sql, userId: string, clubId: number, owner: boolean): Promise<{ n: number; avviso: string }> {
  const rows = await sql<{ n: number; avviso: string }>`
    select count(*)::int as n,
      coalesce((
        select n2.body
        from notifications n2
        where n2.club_id = ${clubId}
          and (n2.audience = 'staff' or (${owner} and n2.audience = 'owner'))
          and not exists (
            select 1 from notification_reads r
            where r.notification_id = n2.id and r.user_id = ${userId}
          )
        order by n2.created_at desc
        limit 1
      ), '') as avviso
    from notifications n
    where n.club_id = ${clubId}
      and (n.audience = 'staff' or (${owner} and n.audience = 'owner'))
      and not exists (
        select 1 from notification_reads r
        where r.notification_id = n.id and r.user_id = ${userId}
      )
  `;
  return { n: Number(rows[0]?.n ?? 0), avviso: rows[0]?.avviso ?? "" };
}

async function unreadPiattaforma(sql: Sql, userId: string): Promise<{ n: number; avviso: string }> {
  await assicuraPiattaforma(sql);
  const rows = await sql<{ n: number; avviso: string }>`
    select count(*)::int as n,
      coalesce((
        select n2.body
        from notifications n2
        left join affiliazioni a2 on a2.id = n2.affiliazione_id
        where n2.audience = 'piattaforma'
          and (
            (a2.id is not null and a2.stato <> 'accettata')
            or (n2.affiliazione_id is null and n2.title in ('Nuova iscrizione', 'Titolare ha abbandonato', 'Richiesta di chiusura', 'Richiesta mezzo nautico', 'Punto da controllare', 'Foto candidata per il catalogo', 'Bonifico da controllare', 'Pagamento con carta riuscito', 'Errore in Tritone', 'Resoconto della settimana'))
          )
          and not exists (
            select 1 from notification_reads r
            where r.notification_id = n2.id and r.user_id = ${userId}
          )
        order by n2.created_at desc
        limit 1
      ), '') as avviso
    from notifications n
    left join affiliazioni a on a.id = n.affiliazione_id
    where n.audience = 'piattaforma'
      and (
        (a.id is not null and a.stato <> 'accettata')
        or (n.affiliazione_id is null and n.title in ('Nuova iscrizione', 'Titolare ha abbandonato', 'Richiesta di chiusura', 'Richiesta mezzo nautico', 'Punto da controllare', 'Foto candidata per il catalogo', 'Bonifico da controllare', 'Pagamento con carta riuscito', 'Errore in Tritone', 'Resoconto della settimana'))
      )
      and not exists (
        select 1 from notification_reads r
        where r.notification_id = n.id and r.user_id = ${userId}
      )
  `;
  return { n: Number(rows[0]?.n ?? 0), avviso: rows[0]?.avviso ?? "" };
}

async function contaConvalide(sql: Sql, userId: string): Promise<{ n: number; avviso: string }> {
  const rows = await sql<{ n: number; avviso: string }>`
    select count(*)::int as n,
      coalesce((
        select n2.body
        from notifications n2
        where n2.audience = 'sub' and n2.user_id = ${userId} and n2.title = 'Convalida immersione'
          and not exists (select 1 from notification_reads r where r.notification_id = n2.id and r.user_id = ${userId})
        order by n2.created_at desc
        limit 1
      ), '') as avviso
    from notifications n
    where n.audience = 'sub' and n.user_id = ${userId} and n.title = 'Convalida immersione'
      and not exists (select 1 from notification_reads r where r.notification_id = n.id and r.user_id = ${userId})
  `;
  return { n: Number(rows[0]?.n ?? 0), avviso: rows[0]?.avviso ?? "" };
}

async function unreadEsito(sql: Sql, userId: string): Promise<{ n: number; avviso: string }> {
  await assicuraEsiti(sql, userId);
  const rows = await sql<{ n: number; avviso: string }>`
    select count(*)::int as n,
      coalesce((
        select n2.body
        from notifications n2
        where n2.audience = 'sub'
          and n2.user_id = ${userId}
          and not exists (
            select 1 from notification_reads r
            where r.notification_id = n2.id and r.user_id = ${userId}
          )
        order by n2.created_at desc
        limit 1
      ), '') as avviso
    from notifications n
    where n.audience = 'sub'
      and n.user_id = ${userId}
      and not exists (
        select 1 from notification_reads r
        where r.notification_id = n.id and r.user_id = ${userId}
      )
  `;
  return { n: Number(rows[0]?.n ?? 0), avviso: rows[0]?.avviso ?? "" };
}

async function pack(sql: Sql, userId: string): Promise<SessionContext> {
  const profile = await loadProfile(sql, userId);
  if (profile?.role === "subacqueo" && profile.clubId != null && profile.ruoloAbb !== "staff" && profile.ruoloAbb !== "titolare") {
    await sql`update profiles set club_id = null where user_id = ${userId}`;
    profile.clubId = null;
  }
  const platform = profile?.role === "piattaforma";
  const clubRow = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
  const owns = Boolean(profile && clubRow && deskOf(profile, clubRow) && eTitolare(clubRow, profile.userId));
  const staff = isStaff(profile?.role) || owns;
  const owner = owns;
  const mode = !clubRow || (platform && !owns) ? "none" : owner ? "owner" : staff ? "staff" : "diver";
  const tipoLegale = profile ? tipoLegaleDi(profile, clubRow, userId) : "subacqueo";
  // Una copia: senza diving toClub dà l'oggetto vuoto comune a tutti, e scrivendoci sopra i posti staff
  // di un diving restavano attaccati anche a chi apriva l'app dopo (27/12/2026).
  const club = { ...toClub(clubRow, mode) };
  // 27/12/2026 (pacchetto B): queste letture non dipendono l'una dall'altra. Prima andavano in fila, una dopo l'altra;
  // ora partono insieme, al massimo 4 per volta. Le risposte sono le stesse di prima.
  const nessuno = { n: 0, avviso: "" };
  const [unread, convalide, gestore, esito, accettati, posti, staffTerra, allievi, wizardOk] = await aGruppi(
    [
      async () => (staff && clubRow ? unreadFor(sql, userId, Number(clubRow.id), owner) : { ...nessuno }),
      async () => (staff ? contaConvalide(sql, userId) : null),
      async () => (platform ? unreadPiattaforma(sql, userId) : { ...nessuno }),
      async () => unreadEsito(sql, userId),
      async () => (profile ? legaliAccettati(sql, userId) : []),
      async () => (clubRow ? sql<{ n: number }>`select count(*)::int as n from profiles where club_id = ${clubRow.id} and ruolo = 'staff'` : null),
      async () => (clubRow && profile && staff && !owner ? eStaffTerra(sql, Number(clubRow.id), userId) : false),
      async () => (clubRow ? countAllievi(sql, Number(clubRow.id)) : 0),
      async () => (profile?.role === "subacqueo" ? subHaWizard(sql, userId) : true),
    ],
    4,
  );
  if (convalide) {
    unread.n += convalide.n;
    if (convalide.n > 0 && convalide.avviso) unread.avviso = convalide.avviso;
  }
  if (posti) club.postiStaff = Number(posti[0]?.n ?? 0);
  return {
    profile,
    club,
    clubReady: platform || Boolean(clubRow),
    hasInstructor: staff,
    owner,
    staffTerra,
    platform,
    sospesa: Boolean(clubRow && clubRow.stato === "sospesa" && !platform),
    allievi,
    unread: unread.n,
    avviso: unread.avviso,
    unreadGestore: gestore.n,
    avvisoGestore: gestore.avviso,
    unreadSub: esito.n,
    avvisoSub: esito.avviso,
    oggi: todayRome(),
    privacyOk: profile?.privacyOk === true,
    responsabilitaOk: profile?.responsabilitaOk === true,
    guidaOk: profile?.guidaOk === true,
    legaliOk: profile ? copreLegali(accettati, tipoLegale) : false,
    tipoLegale,
    wizardOk,
    abbonamento: abbonamentoDi(profile, clubRow, todayRome()),
    lingua: profile?.lingua === "en" ? "en" : "it",
  };
}

function segretoMedico(key: string): boolean {
  return chiaveSanitaria(key);
}

function campoDaChiudere(key: string): boolean {
  return segretoMedico(key) || (CAMPI_CHIUSI as readonly string[]).includes(key);
}

function cleanPayload(form: FormDef, raw: unknown): Record<string, string> {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const data: Record<string, string> = {};
  for (const field of form.fields) {
    if (field.type === "section" || field.type === "note") continue;
    const value = source[field.key];
    const text = typeof value === "string" ? value.trim() : "";
    if (form.key === "questionario-medico" && segretoMedico(field.key)) continue;
    if (haCampiChiusi(form) && (CAMPI_CHIUSI as readonly string[]).includes(field.key)) continue;
    const max = field.type === "textarea" ? 4000 : field.type === "sign" ? 250000 : field.type === "photo" ? 200000 : field.type === "checks" ? 2000 : 400;
    data[field.key] = field.type === "photo" && !text.startsWith("data:image/") ? "" : text.slice(0, max);
    if (field.type === "photo") {
      const nome = source[`${field.key}_nome`];
      if (typeof nome === "string" && nome.trim()) data[`${field.key}_nome`] = nome.trim().slice(0, 160);
    }
  }
  // «Cosa vieni a fare?»: solo una delle scelte previste dal modulo; il resto non si salva
  if ("attivita" in data) {
    const campo = form.fields.find((field) => field.type === "select" && field.key === "attivita");
    if (!campo || campo.type !== "select" || !campo.options.some((option) => option.value === data.attivita)) data.attivita = "";
  }
  if (form.key === PARTECIPANTE && data.attivita !== "corso") data.corso_nome = "";
  // una spunta che per questa scelta non si vede non resta firmata per sbaglio (es. «nei limiti del mio brevetto» in una prova)
  for (const field of form.fields) {
    if (field.type === "check" && !condizioneVera(field.showWhen, data)) data[field.key] = "";
  }
  if (form.key === "registro-immersione" && data.didattica !== "Altro" && data.didattica !== "Altra") data.didattica_specifica = "";
  if (form.key === "registro-immersione" && data.tipo_attivita !== "Tecnica") data.decompressiva = "";
  if (form.key === "registro-immersione" && data.miscela !== "Altra") data.miscela_specifica = "";
  if (form.key === "registro-immersione") tieniDecompressive(source, data);
  if (form.key === "registro-immersione") {
    const scelto = testoCampo(source, "brevetto_id");
    if (/^\d+$/.test(scelto)) data.brevetto_id = scelto;
    const metri = metriIndicati(testoCampo(source, "profondita_massima"));
    if (metri != null) data.profondita_massima = Number.isInteger(metri) ? String(metri) : String(metri);
  }
  // giorni dell'uscita (scheda subacqueo e moduli del giorno): un giorno o più giorni di fila
  if (form.fields.some((field) => field.type === "periodo")) {
    const inizio = giornoIso(typeof source.data_inizio === "string" ? source.data_inizio : "");
    const fine = giornoIso(typeof source.data_fine === "string" ? source.data_fine : "");
    if (inizio && fine && fine >= inizio) {
      data.data_inizio = inizio;
      data.data_fine = fine;
      data.data_immersione = inizio;
    }
  }
  if (form.key === "questionario-medico") {
    const cifrato = typeof source.cifrato === "string" ? source.cifrato.trim() : "";
    if (cifrato.startsWith("{")) data.cifrato = cifrato.slice(0, 400000);
    // risposte richiuse dal passaggio sul server: restano finché il titolare non risalva la scheda con tutto dentro
    const extra = typeof source.cifratoExtra === "string" ? source.cifratoExtra.trim() : "";
    if (extra.startsWith("{") && source.ricomposto !== "si") data.cifratoExtra = extra.slice(0, 400000);
    // bozza per un diving senza chiave: risposte chiuse con la chiave personale di chi compila (25/12/2026)
    const mio = typeof source.cifratoMio === "string" ? source.cifratoMio.trim() : "";
    // 25/12/2026: anche dopo l'invio il sub tiene una copia chiusa con la sua chiave personale.
    if (mio.startsWith("{")) data.cifratoMio = mio.slice(0, 400000);
    if (source.sintesi === "positiva" || source.sintesi === "nessuna" || source.sintesi === "approvato" || source.sintesi === "non-approvato") {
      data.sintesi = source.sintesi;
    }
  }
  if (haCampiChiusi(form)) {
    const cifrato = typeof source.cifrato === "string" ? source.cifrato.trim() : "";
    if (cifrato.startsWith("{")) data.cifrato = cifrato.slice(0, 400000);
    if (source.documento === "presente") data.documento = "presente";
  }
  return data;
}

function missingFields(form: FormDef, data: Record<string, string>, esenti?: Set<string>): string[] {
  return campiMancanti(form, data, undefined, esenti);
}

function referenceDate(form: FormDef, data: Record<string, string>): string | null {
  if (!form.dateKey) return null;
  const value = data[form.dateKey] ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function extraOf(formKey: string, data: Record<string, string>): { extra: string; scadenza: string | null; esito: string | null } {
  if (formKey === "registro-immersione") {
    const bits = [data.didattica, data.livello || data.livello_brevetto, data.miscela].filter(Boolean);
    return { extra: bits.join(" · "), scadenza: null, esito: null };
  }
  if (formKey === "registro-attrezzatura") {
    return {
      extra: [data.tipo_intervento, data.esito].filter(Boolean).join(" · "),
      scadenza: /^\d{4}-\d{2}-\d{2}$/.test(data.prossima_scadenza ?? "") ? data.prossima_scadenza : null,
      esito: data.esito || null,
    };
  }
  if (formKey === "questionario-medico") {
    if (data.sintesi === "approvato") return { extra: "Medico: approvato", scadenza: null, esito: "ok" };
    if (data.sintesi === "non-approvato") return { extra: "Medico: non approvato", scadenza: null, esito: "attenzione" };
    // «allerta_medica» è il segno che il database tiene nel riassunto della scheda (migrazione 0104) al posto delle risposte.
    const alert = data.sintesi === "positiva" || data.allerta_medica === "si" || medicalAlert(data);
    return {
      extra: alert ? "Serve la valutazione del medico" : "Nessuna risposta che richieda il medico",
      scadenza: null,
      esito: alert ? "attenzione" : "ok",
    };
  }
  if (formKey === "scheda-istruttore") {
    const scadenza = /^\d{4}-\d{2}-\d{2}$/.test(data.scadenza_medico ?? "")
      ? data.scadenza_medico
      : /^\d{4}-\d{2}-\d{2}$/.test(data.scadenza_polizza ?? "")
        ? data.scadenza_polizza
        : null;
    return { extra: [data.ruolo, data.didattica].filter(Boolean).join(" · "), scadenza, esito: null };
  }
  if (formKey === "brevetto-esperienza") {
    return { extra: [data.didattica, data.livello].filter(Boolean).join(" · "), scadenza: null, esito: null };
  }
  return { extra: data.tipo_attivita || "", scadenza: null, esito: null };
}

type JoinInput = {
  nome: string;
  cognome: string;
  telefono: string;
  role: Role;
  nomeScuola: string;
  sede: string;
  codice: string;
};

function freshCode(prefix: string): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let body = "";
  for (const byte of bytes) body += alphabet[byte % alphabet.length];
  return `${prefix}-${body}`;
}

async function uniqueCode(sql: Sql, prefix: string): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = freshCode(prefix);
    const rows = await sql<{ n: number }>`
      select count(*)::int as n from club
      where lower(codice_allievi) = lower(${code})
         or lower(codice_staff) = lower(${code})
         or lower(codice_proprietario) = lower(${code})
    `;
    if (Number(rows[0]?.n ?? 0) === 0) return code;
  }
  throw new Error("Non riesco a generare un codice. Riprova.");
}

/** Codici staff: dopo 5 sbagliati in 15 minuti si aspetta (sua scelta del 18/12/2026). */
async function codiceStaffConLimite(sql: Sql, userId: string, code: string): Promise<ClubRow> {
  const chiave = `codice-staff:${userId}`;
  if (await giaTroppi(chiave, 5, 15)) throw new Error("Troppi codici sbagliati. Aspetta 15 minuti e riprova.");
  try {
    return await matchAccessCode(sql, code);
  } catch (reason) {
    if (reason instanceof Error && reason.message.startsWith("Codice staff non corretto")) await segnaTentativo(chiave);
    throw reason;
  }
}

async function matchAccessCode(sql: Sql, code: string): Promise<ClubRow> {
  const given = code.trim();
  if (given.length < 4) throw new Error("Inserisci il codice di accesso.");
  const rows = await sql.query<ClubRow>(
    `select ${CLUB_FIELDS} from club
     where lower(codice_staff) = lower($1)
     limit 1`,
    [given],
  );
  const club = rows[0];
  if (!club) throw new Error("Codice staff non corretto. Lo consegna il titolare del diving.");
  if (club.stato === "sospesa") throw new Error("Questo diving è sospeso.");
  return club;
}

async function openSchool(sql: Sql, userId: string, nomeScuola: string, sede: string): Promise<number> {
  const nome = nomeScuola.trim().slice(0, 120);
  if (nome.length < 2) throw new Error("Indica il nome della scuola, del club o del diving.");
  const allievi = await uniqueCode(sql, "allievi");
  const staff = await uniqueCode(sql, "staff");
  const owner = await uniqueCode(sql, "owner");
  const nato = nascitaDiving(todayRome());
  const rows = await sql<{ id: number }>`
    insert into club (
      nome, codice_fiscale, sede, email, telefono, codice_staff, codice_proprietario, codice_allievi, owner_user_id, stato, piano, prova_fino
    ) values (
      ${nome}, '', ${sede.trim().slice(0, 160)}, '', '', ${staff}, ${owner}, ${allievi}, ${userId}, 'attiva',
      ${nato.piano || null}, ${nato.provaFino || null}
    )
    returning id
  `;
  const id = Number(rows[0]?.id);
  if (!id) throw new Error("Non riesco ad aprire il diving.");
  return id;
}

async function notifySchool(
  sql: Sql,
  clubId: number,
  title: string,
  body: string,
  exceptUserId: string,
  submissionId: number | null = null,
  link: string | null = null,
) {
  const club = await loadClubById(sql, clubId);
  if (club && eTitolare(club, exceptUserId)) return;
  await sql`
    insert into notifications (submission_id, title, body, audience, club_id, link)
    values (${submissionId}, ${title}, ${body}, 'staff', ${clubId}, ${link})
  `;
  await pushSchoolPhone(sql, clubId, title, body);
}

export async function requireOwner(sql: Sql, userId: string): Promise<ClubRow> {
  const profile = await loadProfile(sql, userId);
  const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
  if (!profile || !club || !eTitolare(club, userId)) {
    throw new Error("Solo il titolare può modificare questi dati.");
  }
  if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) {
    throw new Error("Il diving non è in prova valida né attivo.");
  }
  return club;
}

export async function requirePlatform(sql: Sql, userId: string): Promise<void> {
  const profile = await loadProfile(sql, userId);
  if (!profile || profile.role !== "piattaforma") throw new Error("Solo il gestore della piattaforma può farlo.");
}

export const segnaPresenza = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`
      insert into presenze (user_id, visto) values (${context.userId}, now())
      on conflict (user_id) do update set visto = now()
    `;
    return { ok: true };
  });

/**
 * «C'è qualcosa di nuovo?» (gruppo 4): una sola domanda leggera al posto di rileggere tutto il profilo.
 * Il telefono la fa ogni minuto e rilegge tutto (getSessionContext) solo se il segno cambia:
 * avvisi nuovi o cancellati per me, per il mio diving o per il gestore; profilo e diving cambiati;
 * documenti accettati; posti staff; moduli del diving; giorno nuovo.
 */
export const segnaleNovita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<string> => {
    const sql = await getSql();
    const firma = await firmeLeggere(sql);
    const rows = await sql.query<{ segno: string }>(
      `
      with io as (select p.club_id, p.role = 'piattaforma' as gestore, md5(${firma.profilo}) as firma from profiles p where p.user_id = $1)
      select concat_ws('|',
        (select firma from io),
        (select md5(${firma.club}) from club c where c.id = (select club_id from io)),
        (select coalesce(max(n.id), 0)::text || '.' || count(*)::text from notifications n
          where n.user_id = $1
             or (n.club_id is not null and n.club_id = (select club_id from io))
             or (n.audience = 'piattaforma' and coalesce((select gestore from io), false))),
        (select count(*)::text from accettazioni_legali a where a.user_id = $1),
        (select count(*)::text from profiles s where s.club_id is not null and s.club_id = (select club_id from io) and s.ruolo = 'staff'),
        (select coalesce(max(m.id), 0)::text from submissions m where m.club_id is not null and m.club_id = (select club_id from io)),
        ((now() at time zone 'Europe/Rome')::date)::text
      ) as segno
    `,
      [context.userId],
    );
    return rows[0]?.segno ?? "";
  });

/**
 * Il segno del profilo e del diving senza aprire i file: la foto profilo e il logo (fino a 160.000 caratteri l'uno) prima
 * venivano riletti e impastati ogni minuto da ogni telefono. Ora di quelle due colonne entrano solo la lunghezza e un pezzetto
 * preso a metà, che il database legge senza aprire tutto il file; le altre colonne entrano intere, come prima.
 * L'elenco delle colonne si legge dal database una volta per avvio: una colonna aggiunta domani entra nel segno da sola.
 */
const COLONNE_FILE: Record<string, string[]> = { profiles: ["foto_data"], club: ["logo_data"] };
let firmeLeggereFatte: Promise<{ profilo: string; club: string }> | null = null;

function firmeLeggere(sql: Sql): Promise<{ profilo: string; club: string }> {
  if (!firmeLeggereFatte) {
    firmeLeggereFatte = (async () => {
      const rows = await sql<{ table_name: string; column_name: string }>`
        select table_name, column_name from information_schema.columns
        where table_schema = current_schema() and table_name in ('profiles', 'club')
        order by table_name, ordinal_position
      `;
      const di = (tabella: string, alias: string) => {
        const colonne = rows.filter((riga) => riga.table_name === tabella).map((riga) => riga.column_name).filter((nome) => /^[a-z_][a-z0-9_]*$/.test(nome));
        // elenco non letto (non deve succedere): si torna al modo di prima, tutta la riga
        if (!colonne.length) return `${alias}::text`;
        const pezzi = colonne.flatMap((nome) =>
          COLONNE_FILE[tabella]?.includes(nome) ? [`octet_length(${alias}.${nome})`, `substr(${alias}.${nome}, 2001, 48)`] : [`${alias}.${nome}`],
        );
        return `row(${pezzi.join(", ")})::text`;
      };
      return { profilo: di("profiles", "p"), club: di("club", "c") };
    })();
    firmeLeggereFatte.catch(() => {
      firmeLeggereFatte = null;
    });
  }
  return firmeLeggereFatte;
}

/**
 * Chi ha l'app aperta: il telefono si fa vivo ogni 5 minuti (gruppo 4), ogni 10 quando è al passo calmo (ritmo-controlli),
 * quindi conta chi si è visto negli ultimi 11.
 */
export const contaCollegati = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<number> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ n: number }>`
      select count(*)::int as n from presenze where visto > now() - interval '11 minutes'
    `;
    return Number(rows[0]?.n ?? 0);
  });

export const leggiDownloadManuale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<number> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ n: number }>`select n::int as n from manuale_download where id = 1`;
    return Number(rows[0]?.n ?? 0);
  });
/** Conta un'apertura di pagina, in forma anonima: solo giorno, pagina e tipo (subacquei o diving). Nessun utente viene salvato. */
export const contaPagina = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const dati = (input ?? {}) as { pagina?: unknown; tipo?: unknown };
    const pagina = asText(dati.pagina);
    const tipo = asText(dati.tipo);
    if (!/^[a-z0-9:/_.-]{1,60}$/.test(pagina)) throw new Error("Pagina non valida.");
    if (tipo !== "subacqueo" && tipo !== "diving") throw new Error("Tipo non valido.");
    return { pagina, tipo };
  })
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`
      insert into uso_pagine (giorno, pagina, tipo, aperture)
      values ((now() at time zone 'Europe/Rome')::date, ${data.pagina}, ${data.tipo}, 1)
      on conflict (giorno, pagina, tipo) do update set aperture = uso_pagine.aperture + 1
    `;
    return { ok: true };
  });

export type UsoPagina = { pagina: string; tipo: "subacqueo" | "diving"; aperture: number };

/** Statistiche d'uso per il gestore: totali per pagina negli ultimi N giorni. */
export const leggiUsoPagine = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const giorni = Number((input as { giorni?: unknown } | null)?.giorni);
    return { giorni: [7, 30, 90, 365].includes(giorni) ? giorni : 30 };
  })
  .handler(async ({ context, data }): Promise<{ righe: UsoPagina[]; dal: string | null }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const righe = await sql<UsoPagina>`
      select pagina, tipo, sum(aperture)::int as aperture
      from uso_pagine
      where giorno > (now() at time zone 'Europe/Rome')::date - ${data.giorni}::int
      group by pagina, tipo
      order by aperture desc
    `;
    const primo = await sql<{ dal: string | null }>`select min(giorno)::text as dal from uso_pagine`;
    return { righe: righe.map((r) => ({ ...r, aperture: Number(r.aperture) })), dal: primo[0]?.dal ?? null };
  });


export const registraDownloadManuale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<number | null> => {
    const sql = await getSql();
    const rows = await sql<{ n: number }>`
      update manuale_download set n = n + 1 where id = 1 returning n::int as n
    `;
    const n = Number(rows[0]?.n ?? 0);
    const profile = await loadProfile(sql, context.userId);
    return profile?.role === "piattaforma" ? n : null;
  });

function readJoin(input: unknown): JoinInput {
  if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
  const raw = input as Record<string, unknown>;
  const nome = asText(raw.nome).trim().slice(0, 80);
  const cognome = asText(raw.cognome).trim().slice(0, 80);
  const telefono = asText(raw.telefono).trim().slice(0, 40);
  const role = asText(raw.role) as Role;
  if (!nome || !cognome) throw new Error("Nome e cognome sono obbligatori.");
  if (role === "scuola") throw new Error("Il diving si chiede dal profilo del subacqueo, non in registrazione.");
  if (role !== "subacqueo" && role !== "istruttore" && role !== "piattaforma") {
    throw new Error("Scegli la versione scuola o la versione subacqueo.");
  }
  return {
    nome,
    cognome,
    telefono,
    role,
    nomeScuola: asText(raw.nomeScuola).trim().slice(0, 120),
    sede: asText(raw.sede).trim().slice(0, 160),
    codice: asText(raw.codice || raw.codiceStaff).trim().slice(0, 40),
  };
}

export async function requireStaff(sql: Sql, userId: string): Promise<Profile> {
  const profile = await loadProfile(sql, userId);
  if (!profile) throw new Error("Completa prima il profilo.");
  if (!profile.clubId) throw new Error("Questo account non è collegato a un diving.");
  const club = await loadClubById(sql, profile.clubId);
  if (!deskOf(profile, club)) throw new Error("Solo il diving può farlo.");
  if (club?.stato === "sospesa") throw new Error("Questo diving è sospeso.");
  if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) {
    throw new Error("Il diving non è in prova valida né attivo.");
  }
  return profile;
}

async function assertCodesFree(
  sql: Sql,
  clubId: number,
  codes: { allievi: string; staff: string; owner: string },
): Promise<void> {
  const folded = [codes.allievi, codes.staff, codes.owner].map((item) => item.toLowerCase());
  if (new Set(folded).size < 3) throw new Error("I tre codici devono essere diversi.");
  const rows = await sql<{ id: number }>`
    select id from club
    where id <> ${clubId}
      and (
        lower(codice_allievi) in (${folded[0]}, ${folded[1]}, ${folded[2]})
        or lower(codice_staff) in (${folded[0]}, ${folded[1]}, ${folded[2]})
        or lower(codice_proprietario) in (${folded[0]}, ${folded[1]}, ${folded[2]})
      )
    limit 1
  `;
  if (rows[0]) throw new Error("Uno di questi codici è già usato da un altro diving.");
}

export const publicPushKey = createServerFn({ method: "GET" }).handler(async (): Promise<{ publicKey: string }> => {
  const sql = await getSql();
  const keys = await ensureVapid(sql);
  return { publicKey: keys.publicKey };
});

export const savePushDevice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const endpoint = asText(raw.endpoint).trim();
    const p256dh = asText(raw.p256dh).trim();
    const auth = asText(raw.auth).trim();
    if (!endpoint.startsWith("https://") || !p256dh || !auth) throw new Error("Iscrizione non valida.");
    return { endpoint: endpoint.slice(0, 2000), p256dh: p256dh.slice(0, 400), auth: auth.slice(0, 400) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`
      insert into push_devices (user_id, endpoint, p256dh, auth)
      values (${context.userId}, ${data.endpoint}, ${data.p256dh}, ${data.auth})
      on conflict (endpoint) do update
      set user_id = ${context.userId}, p256dh = ${data.p256dh}, auth = ${data.auth}
    `;
    return { ok: true };
  });

export const deletePushDevice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const endpoint = asText((input as Record<string, unknown>).endpoint).trim();
    if (!endpoint.startsWith("https://")) throw new Error("Iscrizione non valida.");
    return { endpoint: endpoint.slice(0, 2000) };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`delete from push_devices where endpoint = ${data.endpoint} and user_id = ${context.userId}`;
    return { ok: true };
  });

export const getSessionContext = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    return pack(sql, context.userId);
  });

export const createProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => readJoin(input))
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const existing = await loadProfile(sql, context.userId);
    if (existing) throw new Error("Il profilo esiste già.");
    if (data.role === "scuola") throw new Error("Il diving si chiede dal profilo del subacqueo, non in registrazione.");
    let clubId: number | null = null;
    // 25/12/2026: chi si iscrive con il codice staff nasce subacqueo e il titolare decide se farlo entrare.
    let clubRichiesto: number | null = null;
    if (data.role === "subacqueo") {
      clubId = null;
    } else if (data.role === "istruttore") {
      const club = await codiceStaffConLimite(sql, context.userId, data.codice);
      await assertPostoStaff(sql, Number(club.id));
      clubRichiesto = Number(club.id);
      data = { ...data, role: "subacqueo" };
    } else {
      const rows = await sql<{ codice: string; owner_user_id: string | null }>`
        select codice, owner_user_id from platform where id = 1
      `;
      const gate = rows[0];
      if (!gate || !sameCode(gate.codice, data.codice)) throw new Error("Codice gestore non corretto.");
      if (gate.owner_user_id && gate.owner_user_id !== context.userId) {
        throw new Error("Il gestore della piattaforma è già stato indicato.");
      }
      await sql`update platform set owner_user_id = ${context.userId} where id = 1`;
    }
    const oggi = todayRome();
    const sub = nascitaSub(oggi);
    const nato =
      data.role === "subacqueo"
        ? { ruolo: "sub", piano: sub.piano, provaFino: sub.provaFino }
        : data.role === "istruttore"
          ? { ruolo: "staff", piano: "", provaFino: "" }
          : { ruolo: "", piano: "", provaFino: "" };
    await sql`
      insert into profiles (user_id, role, nome, cognome, telefono, club_id, ruolo, piano, prova_fino)
      values (
        ${context.userId}, ${data.role}, ${data.nome}, ${data.cognome}, ${data.telefono}, ${clubId},
        ${nato.ruolo || null}, ${nato.piano || null}, ${nato.provaFino || null}
      )
    `;
    if (data.role !== "piattaforma") {
      const etichetta = data.role === "istruttore" ? "Staff" : "Subacqueo";
      const corpo = `${data.nome} ${data.cognome} · ${etichetta}`;
      try {
        await sql`
          insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id)
          select null, ${"Nuova iscrizione"}, ${corpo}, 'piattaforma', null, ${context.userId}, null
          where not exists (
            select 1 from notifications n
            where n.audience = 'piattaforma'
              and n.user_id = ${context.userId}
              and n.title = ${"Nuova iscrizione"}
          )
        `;
      } catch {
        /* già presente */
      }
      const gestori = await sql<{ user_id: string }>`
        select user_id from profiles where role = 'piattaforma' and user_id <> ${context.userId}
      `;
      await pushUsers(sql, gestori.map((row) => row.user_id), "Nuova iscrizione", corpo, "/notifiche");
    }
    if (clubRichiesto) await chiediStaff(sql, clubRichiesto, context.userId);
    return pack(sql, context.userId);
  });

/** Richiesta di entrare nello staff (25/12/2026): il titolare la vede nel Profilo con «Accetta» e «Rifiuta». */
async function chiediStaff(sql: Sql, clubId: number, userId: string): Promise<void> {
  const nuova = await sql<{ club_id: number }>`
    insert into staff_richieste (club_id, user_id) values (${clubId}, ${userId})
    on conflict do nothing returning club_id
  `;
  if (!nuova[0]) return;
  const profilo = await loadProfile(sql, userId);
  const club = await loadClubById(sql, clubId);
  if (!club) return;
  const chi = `${profilo?.nome ?? ""} ${profilo?.cognome ?? ""}`.trim() || "Una persona";
  const telefono = profilo?.telefono.trim() || "non indicato";
  const titolo = "Richiesta per lo staff";
  const corpo = `${chi} ha usato il codice staff e chiede di entrare nello staff. Telefono: ${telefono}. Accetta o rifiuta dal Profilo, Dati del diving.`;
  const link = `/profilo?scuola=1&staff=${encodeURIComponent(userId)}`;
  await sql`
    insert into notifications (submission_id, title, body, audience, club_id, link)
    values (null, ${titolo}, ${corpo}, 'owner', ${clubId}, ${link})
  `;
  const titolari = [club.owner_user_id, club.co_owner_user_id].filter((id): id is string => Boolean(id));
  await pushUsers(sql, titolari, titolo, corpo, link);
}

/** Il titolare ha accettato: la persona entra nello staff come guida (com'era prima del 25/12/2026 al codice). */
async function entraNelloStaff(sql: Sql, clubId: number, userId: string): Promise<void> {
  const profile = await loadProfile(sql, userId);
  if (!profile) throw new Error("Questa persona non ha più un profilo.");
  if (profile.role === "piattaforma") throw new Error("Il gestore non entra nello staff di un diving.");
  const club = await loadClubById(sql, clubId);
  if (!club) throw new Error("Diving non trovato.");
  if ((profile.role === "subacqueo" || profile.role === "istruttore") && !eTitolare(club, userId)) {
    await assertPostoStaff(sql, clubId, userId);
  }
  await sql`insert into staff_membri (user_id, club_id) values (${userId}, ${clubId}) on conflict do nothing`;
  if (profile.role === "subacqueo" || profile.role === "istruttore") {
    await sql`
      update profiles
      set role = 'istruttore', club_id = ${clubId},
          ruolo = case when ruolo = 'titolare' then ruolo else 'staff' end,
          piano = case when ruolo = 'titolare' then piano else null end,
          prova_fino = case when ruolo = 'titolare' then prova_fino else null end
      where user_id = ${userId}
    `;
  } else if (!profile.clubId) {
    await sql`
      update profiles
      set club_id = ${clubId},
          ruolo = case when ruolo = 'titolare' then ruolo else coalesce(ruolo, 'staff') end
      where user_id = ${userId}
    `;
  }
  const titolo = `Sei nello staff di ${club.nome}`;
  const corpo = "Il titolare ha accettato la tua richiesta. Apri Tritone e passa all'area Staff.";
  await sql`
    insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
    values (null, ${titolo}, ${corpo}, 'sub', null, ${userId}, '/')
  `;
  await pushUsers(sql, [userId], titolo, corpo, "/");
}

export type RichiestaStaff = { userId: string; nome: string; cognome: string; telefono: string; email: string; quando: string };

export const richiesteStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<RichiestaStaff[]> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    const rows = await sql<{ user_id: string; nome: string | null; cognome: string | null; telefono: string | null; email: string | null; quando: string }>`
      select r.user_id, p.nome, p.cognome, p.telefono, u.email, to_char(r.creata_il at time zone 'Europe/Rome', 'YYYY-MM-DD') as quando
      from staff_richieste r
      left join profiles p on p.user_id = r.user_id
      left join "user" u on u.id = r.user_id
      where r.club_id = ${club.id}
      order by r.creata_il
    `;
    return rows.map((row) => ({ userId: row.user_id, nome: row.nome ?? "", cognome: row.cognome ?? "", telefono: row.telefono ?? "", email: row.email ?? "", quando: row.quando }));
  });

export const rispondiRichiestaStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const userId = asText(raw.userId).trim();
    if (!userId) throw new Error("Persona non valida.");
    return { userId, accetta: raw.accetta === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    const presa = await sql<{ user_id: string }>`
      delete from staff_richieste where club_id = ${club.id} and user_id = ${data.userId} returning user_id
    `;
    if (!presa[0]) throw new Error("Questa richiesta non c'è più.");
    if (data.accetta) {
      try {
        await entraNelloStaff(sql, Number(club.id), data.userId);
      } catch (reason) {
        await sql`insert into staff_richieste (club_id, user_id) values (${club.id}, ${data.userId}) on conflict do nothing`;
        throw reason;
      }
      return { ok: true };
    }
    const titolo = `Richiesta per lo staff di ${club.nome}`;
    const corpo = "Il titolare non ha accettato la richiesta. Se è un errore, chiedigli di nuovo il codice.";
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, link)
      values (null, ${titolo}, ${corpo}, 'sub', null, ${data.userId}, '/profilo')
    `;
    return { ok: true };
  });

/** Le richieste di chi aspetta il titolare: per scriverlo nel suo Profilo. */
export const mieRichiesteStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ clubId: number; nome: string }[]> => {
    const sql = await getSql();
    const rows = await sql<{ club_id: number; nome: string }>`
      select r.club_id, c.nome from staff_richieste r join club c on c.id = r.club_id where r.user_id = ${context.userId} order by r.creata_il
    `;
    return rows.map((row) => ({ clubId: Number(row.club_id), nome: row.nome }));
  });

export const impostaLingua = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const lingua = (input as { lingua?: unknown } | null)?.lingua;
    if (lingua !== "it" && lingua !== "en") throw new Error("Lingua non valida.");
    return { lingua };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    await sql`update profiles set lingua = ${data.lingua} where user_id = ${context.userId}`;
    return pack(sql, context.userId);
  });

export const contiIscritti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ subacquei: number; staff: number; titolari: number }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ role: string; n: number }>`
      select role, count(*)::int as n from profiles group by role
    `;
    const n = (role: string) => Number(rows.find((row) => row.role === role)?.n ?? 0);
    return { subacquei: n("subacqueo"), staff: n("istruttore"), titolari: n("scuola") };
  });

export const elencoIscritti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const ruolo = asText((input as { ruolo?: unknown } | null)?.ruolo);
    if (ruolo !== "subacqueo" && ruolo !== "istruttore" && ruolo !== "scuola") throw new Error("Elenco non valido.");
    return { ruolo };
  })
  .handler(async ({ context, data }): Promise<{ nome: string; cognome: string }[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ nome: string; cognome: string }>`
      select nome, cognome from profiles
      where role = ${data.ruolo}
      order by cognome, nome
    `;
    return rows.map((row) => ({ nome: row.nome, cognome: row.cognome }));
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const nome = asText(raw.nome).trim().slice(0, 80);
    const cognome = asText(raw.cognome).trim().slice(0, 80);
    const telefono = asText(raw.telefono).trim().slice(0, 40);
    if (!nome || !cognome) throw new Error("Nome e cognome sono obbligatori.");
    return { nome, cognome, telefono };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    await sql`
      update profiles
      set nome = ${data.nome}, cognome = ${data.cognome}, telefono = ${data.telefono}
      where user_id = ${context.userId}
    `;
    return pack(sql, context.userId);
  });

export const getAnagrafica = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<string> => {
    const sql = await getSql();
    const rows = await sql<{ anagrafica: string | null }>`
      select anagrafica from profiles where user_id = ${context.userId} limit 1
    `;
    const value = rows[0]?.anagrafica ?? "";
    return value.startsWith("{") ? value : "";
  });

async function subHaWizard(sql: Sql, userId: string): Promise<boolean> {
  const rows = await sql<{ fatto: boolean | string | null; brevetto: boolean | string | null; medico: boolean | string | null; polizza: boolean | string | null }>`
    select
      (p.wizard_completo is not null) as fatto,
      exists(select 1 from brevetti b where b.user_id = p.user_id) as brevetto,
      exists(select 1 from documenti_personali d where d.user_id = p.user_id and d.kind = 'medico') as medico,
      exists(select 1 from documenti_personali d where d.user_id = p.user_id and d.kind = 'assicurazione') as polizza
    from profiles p
    where p.user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) return false;
  if (asBool(row.fatto)) return true;
  return asBool(row.brevetto) && asBool(row.medico) && asBool(row.polizza);
}

export const completaWizard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile || profile.role !== "subacqueo") throw new Error("Il wizard è solo per il subacqueo.");
    await sql`update profiles set wizard_completo = coalesce(wizard_completo, now()) where user_id = ${context.userId}`;
    return pack(sql, context.userId);
  });

export const salvaAnagrafica = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const busta = asText((input as { busta?: unknown } | null)?.busta).trim();
    if (!busta.startsWith("{") || busta.length > 20000) throw new Error("Anagrafica non valida.");
    return { busta };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await sql`update profiles set anagrafica = ${data.busta} where user_id = ${context.userId}`;
    return { ok: true };
  });

export const getFotoProfilo = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<string | null> => {
    const sql = await getSql();
    const rows = await sql<{ foto_data: string | null }>`
      select foto_data from profiles where user_id = ${context.userId} limit 1
    `;
    const dataUrl = rows[0]?.foto_data ?? "";
    return dataUrl.startsWith("data:image/") ? dataUrl : null;
  });

export const setFotoProfilo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const foto = asText((input as { foto?: unknown }).foto).trim();
    if (foto && (!foto.startsWith("data:image/jpeg;base64,") || foto.length > 160_000)) {
      throw new Error("La foto è troppo grande. Riprova con un'immagine più piccola.");
    }
    return { foto };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    await sql`update profiles set foto_data = ${data.foto || null} where user_id = ${context.userId}`;
    return { ok: true };
  });

export const getTitolare = createServerFn({ method: "GET" }).handler(async (): Promise<{ nome: string; sede: string; email: string }> => {
  const sql = await getSql();
  await sql`insert into titolare_trattamento (id) values (1) on conflict (id) do nothing`;
  const rows = await sql<{ nome: string; sede: string; email: string }>`
    select nome, sede, email from titolare_trattamento where id = 1
  `;
  const row = rows[0];
  return { nome: row?.nome ?? "", sede: row?.sede ?? "", email: row?.email ?? "" };
});

export const salvaTitolare = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const nome = asText(raw.nome).trim().slice(0, 160);
    const sede = asText(raw.sede).trim().slice(0, 200);
    const email = asText(raw.email).trim().slice(0, 120);
    if (!nome || !sede) throw new Error("Scrivi nome e sede del titolare.");
    return { nome, sede, email };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile || profile.role !== "piattaforma") throw new Error("Solo il gestore scrive chi è il titolare del trattamento.");
    await sql`
      insert into titolare_trattamento (id, nome, sede, email)
      values (1, ${data.nome}, ${data.sede}, ${data.email})
      on conflict (id) do update set nome = ${data.nome}, sede = ${data.sede}, email = ${data.email}
    `;
    return { ok: true };
  });

export const accettaLegali = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input as { accetto?: unknown; voci?: unknown } | null;
    if (raw?.accetto !== true) throw new Error("Spunta la dichiarazione per continuare.");
    const voci = Array.isArray(raw.voci) ? raw.voci.filter((voce): voce is string => typeof voce === "string").slice(0, 8) : [];
    return { accetto: true as const, voci };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
    const tipo = tipoLegaleDi(profile, club, context.userId);
    // Ogni dichiarazione è una casella a sé: tutte quelle del tipo di account devono essere spuntate.
    if (dichiarazioniDi(tipo).some((voce) => !data.voci.includes(voce.chiave))) throw new Error("Spunta ogni dichiarazione per continuare.");
    const emailRows = await sql<{ email: string }>`select email from "user" where id = ${context.userId}`;
    const email = (emailRows[0]?.email ?? "").trim().slice(0, 160);
    const { ipRichiesta } = await import("@/lib/legali.server");
    // Per l'Accordo sul trattamento (art. 28 GDPR) la prova identifica anche il centro titolare e chi lo rappresenta.
    const centro = tipo === "diving" && club
      ? `\nCentro titolare: ${club.nome || "?"}, C.F./P.IVA ${club.codice_fiscale || "?"}, sede ${club.sede || "?"}. Rappresentante: ${[profile.nome, profile.cognome].filter(Boolean).join(" ") || "?"} (${email}).`
      : "";
    await sql`
      insert into accettazioni_legali (user_id, email, tipo, ip, pacchetto, versione, testo)
      values (${context.userId}, ${email}, ${tipo}, ${ipRichiesta()}, ${LEGALI_PACCHETTO}, ${versioneDi(tipo)}, ${testoDi(tipo) + centro})
    `;
    return pack(sql, context.userId);
  });

export type AccettazioneLegale = {
  id: number;
  nome: string;
  cognome: string;
  email: string;
  tipo: TipoLegale | "pianificatore" | "acquisto" | "clausole";
  quando: string;
  giorno: string;
  ip: string;
  versione: string;
  testo: string;
};

export const listaAccettazioniLegali = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AccettazioneLegale[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{
      id: number;
      nome: string | null;
      cognome: string | null;
      email: string;
      tipo: string;
      quando: string;
      giorno: string;
      ip: string;
      versione: string;
      testo: string;
    }>`
      select a.id, p.nome, p.cognome, a.email, a.tipo,
             to_char(a.accepted_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI:SS') as quando,
             to_char(a.accepted_at at time zone 'Europe/Rome', 'YYYY-MM-DD') as giorno,
             a.ip, a.versione, a.testo
      from accettazioni_legali a
      left join profiles p on p.user_id = a.user_id
      order by a.accepted_at desc, a.id desc
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome ?? "",
      cognome: row.cognome ?? "",
      email: row.email,
      tipo: row.tipo === "diving" || row.tipo === "gestore" || row.tipo === "pianificatore" || row.tipo === "acquisto" || row.tipo === "clausole" ? row.tipo : "subacqueo",
      quando: row.quando,
      giorno: row.giorno,
      ip: row.ip,
      versione: row.versione,
      testo: row.testo,
    }));
  });

export const statoScaricoPianificatore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    const sql = await getSql();
    const rows = await sql<{ id: number }>`
      select id from accettazioni_legali
      where user_id = ${context.userId} and pacchetto = ${SCARICO_PACCHETTO}
      limit 1
    `;
    return { ok: rows.length > 0 };
  });

export const accettaScaricoPianificatore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if ((input as { accetto?: unknown } | null)?.accetto !== true) throw new Error("Spunta la dichiarazione per continuare.");
    return { accetto: true as const };
  })
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const gia = await sql<{ id: number }>`
      select id from accettazioni_legali
      where user_id = ${context.userId} and pacchetto = ${SCARICO_PACCHETTO}
      limit 1
    `;
    if (gia.length > 0) return { ok: true };
    const emailRows = await sql<{ email: string }>`select email from "user" where id = ${context.userId}`;
    const email = (emailRows[0]?.email ?? "").trim().slice(0, 160);
    const { ipRichiesta } = await import("@/lib/legali.server");
    await sql`
      insert into accettazioni_legali (user_id, email, tipo, ip, pacchetto, versione, testo)
      values (${context.userId}, ${email}, ${"pianificatore"}, ${ipRichiesta()}, ${SCARICO_PACCHETTO}, ${SCARICO_VERSIONE_LOG}, ${SCARICO_CHECKBOX})
    `;
    return { ok: true };
  });

export const accettaInformativa = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    await sql`
      insert into privacy_accettazioni (user_id, version)
      values (${context.userId}, ${INFORMATIVA_VERSION})
      on conflict (user_id) do update set version = ${INFORMATIVA_VERSION}, accepted_at = now()
    `;
    return pack(sql, context.userId);
  });

export const accettaResponsabilita = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    await sql`
      insert into responsabilita_accettazioni (user_id, version)
      values (${context.userId}, ${RESPONSABILITA_VERSION})
      on conflict (user_id) do update set version = ${RESPONSABILITA_VERSION}, accepted_at = now()
    `;
    return pack(sql, context.userId);
  });

// 25/12/2026: «Elimina account» elimina davvero l'account. Un titolare prima chiude o cede il diving.
export const eliminaAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const conferma = asText((input as { conferma?: unknown } | null)?.conferma).trim().toUpperCase();
    if (conferma !== "ELIMINA") throw new Error("Per confermare scrivi ELIMINA.");
    return { conferma };
  })
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (profile.role === "piattaforma") throw new Error("Il gestore non può chiudere l'account da qui.");
    const owned = await sql<{ id: number; nome: string }>`
      select id, nome from club
      where owner_user_id = ${context.userId} or co_owner_user_id = ${context.userId}
      limit 1
    `;
    if (owned[0]) {
      const attesa = await sql<{ n: number }>`
        select count(*)::int as n from chiusure_scuola where club_id = ${owned[0].id} and stato = 'in-attesa'
      `;
      throw new Error(
        Number(attesa[0]?.n ?? 0) > 0
          ? `Il gestore deve ancora chiudere ${owned[0].nome}. Appena è chiuso puoi eliminare l'account.`
          : `Sei titolare di ${owned[0].nome}: prima chiudi il diving o passalo a qualcuno dello staff. Poi puoi eliminare l'account.`,
      );
    }
    await cancellaUtente(sql, context.userId);
    return { ok: true };
  });

/** 25/12/2026: un percorso solo per chiudere il diving. Si chiede al gestore, il titolare resta finché il gestore non chiude. */
export const chiudiDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const conferma = asText((input as { conferma?: unknown } | null)?.conferma).trim().toUpperCase();
    if (conferma !== "CHIUDI") throw new Error("Per confermare scrivi CHIUDI.");
    return { conferma };
  })
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || club.owner_user_id !== context.userId) throw new Error("Solo il titolare può chiudere il diving.");
    if (club.co_owner_user_id && club.co_owner_user_id !== context.userId) {
      throw new Error("C'è un secondo titolare: toglilo prima, oppure lascia a lui il diving.");
    }
    const staff = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri
      where club_id = ${club.id} and user_id is distinct from ${club.owner_user_id}
    `;
    if (Number(staff[0]?.n ?? 0) > 0) throw new Error("Hai ancora dello staff: togli prima tutte le persone dallo staff, poi puoi chiudere il diving.");
    const mail = await sql<{ email: string }>`select email from "user" where id = ${context.userId} limit 1`;
    const nuova = await sql<{ id: number }>`
      insert into chiusure_scuola (club_id, user_id, nome, cognome, telefono, email, scuola)
      select ${club.id}, ${context.userId}, ${profile.nome}, ${profile.cognome}, ${profile.telefono}, ${mail[0]?.email ?? ""}, ${club.nome}
      where not exists (select 1 from chiusure_scuola where club_id = ${club.id} and stato = 'in-attesa')
      returning id
    `;
    if (nuova[0]) {
      const titolo = "Richiesta di chiusura";
      const corpo = `${profile.nome} ${profile.cognome} vuole chiudere ${club.nome}. Non ha staff.`.replace(/\s+/g, " ").trim();
      try {
        await sql`
          insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id)
          values (null, ${titolo}, ${corpo}, 'piattaforma', null, ${context.userId}, null)
        `;
        const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
        await pushUsers(sql, gestori.map((row) => row.user_id), titolo, corpo, "/notifiche");
      } catch {
        /* la richiesta resta valida anche se l'avviso non parte */
      }
    }
    return { ok: true };
  });

/** Il titolare vede se la richiesta di chiusura è già partita. */
export const miaChiusura = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ inAttesa: boolean; primo: boolean; conSecondo: boolean }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!club || !eTitolare(club, context.userId)) return { inAttesa: false, primo: false, conSecondo: false };
    const rows = await sql<{ n: number }>`
      select count(*)::int as n from chiusure_scuola where club_id = ${club.id} and stato = 'in-attesa'
    `;
    return {
      inAttesa: Number(rows[0]?.n ?? 0) > 0,
      primo: club.owner_user_id === context.userId,
      conSecondo: Boolean(club.owner_user_id && club.co_owner_user_id && club.owner_user_id !== club.co_owner_user_id),
    };
  });

/** Il link d'invito dello staff: il nome del diving, per scrivere «Entra nello staff di …». */
export const nomeDaCodiceStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const codice = asText((input as { codice?: unknown } | null)?.codice).trim().slice(0, 40);
    if (codice.length < 4) throw new Error("Codice non valido.");
    return { codice };
  })
  .handler(async ({ context, data }): Promise<{ nome: string }> => {
    const sql = await getSql();
    const club = await codiceStaffConLimite(sql, context.userId, data.codice);
    return { nome: club.nome ?? "" };
  });

async function cancellaUtente(sql: Sql, id: string) {
  await sql`delete from staff_richieste where user_id = ${id}`;
  await sql`delete from submissions where user_id = ${id} and status = 'bozza'`;
  await sql`update submissions set user_id = 'account-chiuso' where user_id = ${id}`;
  await sql`delete from brevetti where user_id = ${id}`;
  await sql`delete from documenti_personali where user_id = ${id}`;
  await sql`delete from soci_documenti where user_id = ${id}`;
  await sql`delete from chiavi_copia where user_id = ${id}`;
  await sql`delete from chiavi_telefono where user_id = ${id}`;
  await sql`delete from chiavi_pubbliche where user_id = ${id}`;
  await sql`delete from chiavi_centro_staff where user_id = ${id}`;
  await sql`delete from kit_personale where user_id = ${id}`;
  await sql`delete from tool_files where user_id = ${id}`;
  await sql`delete from checklist_voci where user_id = ${id}`;
  await sql`delete from logbook_photos where user_id = ${id}`;
  await sql`delete from catalogo_foto where user_id = ${id}`;
  await sql`delete from logbook_specie where user_id = ${id}`;
  await sql`delete from scubadex_viste where user_id = ${id}`;
  await sql`delete from scubadex_proprie where user_id = ${id}`;
  await sql`delete from logbook_voice where user_id = ${id}`;
  await sql`delete from logbook_firme where sub_user_id = ${id}`;
  await sql`delete from logbook_entries where user_id = ${id}`;
  await sql`delete from push_devices where user_id = ${id}`;
  await sql`delete from avvisi_push where user_id = ${id}`;
  await sql`delete from giornata_perfetta where user_id = ${id}`;
  await sql`delete from punti_preferiti where user_id = ${id}`;
  await sql`delete from staff_membri where user_id = ${id}`;
  await sql`delete from affiliazioni where user_id = ${id}`;
  await sql`delete from notification_reads where user_id = ${id}`;
  await sql`delete from privacy_accettazioni where user_id = ${id}`;
  await sql`delete from chiusure_scuola where user_id = ${id}`;
  await sql`delete from profiles where user_id = ${id}`;
  await sql`delete from "user" where id = ${id}`;
}

export const becomeInstructor = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const codice = asText(raw.codiceStaff || raw.codice).trim().slice(0, 40);
    if (codice.length < 4) throw new Error("Inserisci il codice di accesso.");
    return { codice };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (profile.role === "piattaforma") throw new Error("Apri il tuo diving da Gestione, senza cambiare ruolo.");
    const club = await codiceStaffConLimite(sql, context.userId, data.codice);
    const clubId = Number(club.id);
    const already = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri where user_id = ${context.userId} and club_id = ${clubId}
    `;
    if (Number(already[0]?.n ?? 0) > 0) throw new Error(`Sei già nello staff di ${club.nome}.`);
    // Il titolare (o il co-titolare) che mette il proprio codice entra subito: il diving è suo.
    if (eTitolare(club, context.userId)) {
      await entraNelloStaff(sql, clubId, context.userId);
      return pack(sql, context.userId);
    }
    // 25/12/2026: il codice non basta più, decide il titolare. Il posto si controlla anche ora, per dirlo subito.
    if (profile.role === "subacqueo" || profile.role === "istruttore") await assertPostoStaff(sql, clubId, context.userId);
    await chiediStaff(sql, clubId, context.userId);
    return pack(sql, context.userId);
  });

export type StaffMio = { id: number; nome: string; sede: string; attivo: boolean };

export const mieiStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StaffMio[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) return [];
    const rows = await sql<{ id: number; nome: string; sede: string }>`
      select c.id, c.nome, c.sede
      from staff_membri m
      join club c on c.id = m.club_id
      where m.user_id = ${context.userId}
      order by c.nome, c.id
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      sede: row.sede,
      attivo: profile.clubId === Number(row.id),
    }));
  });

export const attivaStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (profile.role === "scuola" || profile.role === "piattaforma") {
      throw new Error("Questo account resta titolare. Il codice staff è per il subacqueo.");
    }
    const rows = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri where user_id = ${context.userId} and club_id = ${data.id}
    `;
    if (Number(rows[0]?.n ?? 0) === 0) throw new Error("Non sei nello staff di questo diving.");
    const club = await loadClubById(sql, data.id);
    if (!club || club.stato === "sospesa") throw new Error("Questo diving non è disponibile.");
    await sql`update profiles set role = 'istruttore', club_id = ${data.id} where user_id = ${context.userId}`;
    return pack(sql, context.userId);
  });

export const esciDalloStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (profile.role !== "istruttore" || profile.ruoloAbb !== "staff" || !profile.clubId) {
      throw new Error("Solo lo staff può uscire da un diving.");
    }
    const club = await loadClubById(sql, profile.clubId);
    if (club && (club.owner_user_id === context.userId || club.co_owner_user_id === context.userId)) {
      throw new Error("Il titolare non esce da qui.");
    }
    const clubId = profile.clubId;
    await sql`delete from staff_membri where user_id = ${context.userId} and club_id = ${clubId}`;
    await sql`delete from chiavi_centro_staff where user_id = ${context.userId} and club_id = ${clubId}`;
    // 25/12/2026: se è staff anche di un altro diving, si riapre quello.
    const altro = await sql<{ club_id: number }>`
      select club_id from staff_membri where user_id = ${context.userId} order by club_id limit 1
    `;
    if (altro[0]) {
      await sql`update profiles set club_id = ${altro[0].club_id} where user_id = ${context.userId}`;
      return pack(sql, context.userId);
    }
    const sub = nascitaSub(todayRome());
    await sql`
      update profiles
      set role = 'subacqueo', ruolo = 'sub', club_id = null, piano = ${sub.piano}, prova_fino = ${sub.provaFino || null}
      where user_id = ${context.userId}
    `;
    return pack(sql, context.userId);
  });

export const esciDalTitolare = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo un titolare può uscire da qui.");
    const altro = Boolean(club.owner_user_id && club.co_owner_user_id && club.owner_user_id !== club.co_owner_user_id);
    if (!altro) {
      // 25/12/2026: l'unico titolare non lascia un diving senza nessuno. Lo chiude o lo passa.
      throw new Error("Sei l'unico titolare: per lasciare il diving usa «Chiudi il diving», oppure passalo a qualcuno dello staff.");
    } else if (context.userId === club.owner_user_id) {
      // 25/12/2026: chi resta deve poter aprire le schede mediche.
      if (club.chiave_pubblica) {
        const suaChiave = await sql<{ n: number }>`
          select count(*)::int as n from chiavi_centro_staff
          where club_id = ${club.id} and user_id = ${club.co_owner_user_id} and pubblica_centro = ${club.chiave_pubblica}
        `;
        if (Number(suaChiave[0]?.n ?? 0) === 0) {
          throw new Error("Il secondo titolare non ha ancora la chiave del diving: deve salvare il suo codice di recupero e aprire Tritone mentre tu hai l'app aperta. Poi riprova.");
        }
      }
      await sql`
        update club
        set owner_user_id = ${club.co_owner_user_id}, co_owner_user_id = null
        where id = ${club.id} and owner_user_id = ${context.userId}
      `;
    } else {
      await sql`
        update club
        set co_owner_user_id = null
        where id = ${club.id} and co_owner_user_id = ${context.userId}
      `;
    }
    await sql`delete from staff_membri where user_id = ${context.userId} and club_id = ${club.id}`;
    const sub = nascitaSub(todayRome());
    await sql`
      update profiles
      set role = 'subacqueo', ruolo = 'sub', club_id = null, piano = ${sub.piano}, prova_fino = ${sub.provaFino || null}
      where user_id = ${context.userId}
    `;
    const titolo = "Titolare ha abbandonato";
    const corpo = `${club.nome} · ${profile.nome} ${profile.cognome}`.replace(/\s+/g, " ").trim();
    try {
      await sql`
        insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id)
        values (null, ${titolo}, ${corpo}, 'piattaforma', null, ${context.userId}, null)
      `;
      const gestori = await sql<{ user_id: string }>`
        select user_id from profiles where role = 'piattaforma'
      `;
      await pushUsers(sql, gestori.map((row) => row.user_id), titolo, corpo, "/notifiche");
    } catch {
      /* l'uscita resta valida anche se l'avviso non parte */
    }
    return pack(sql, context.userId);
  });

export const updateClub = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const nome = asText(raw.nome).trim().slice(0, 120);
    if (nome.length < 2) throw new Error("Il nome del diving è obbligatorio.");
    const codice = asText(raw.codiceStaff).trim().slice(0, 40);
    if (codice.length < 6) throw new Error("Il codice staff deve avere almeno 6 caratteri.");
    return {
      nome,
      codiceFiscale: asText(raw.codiceFiscale).trim().slice(0, 20),
      sede: asText(raw.sede).trim().slice(0, 160),
      email: asText(raw.email).trim().slice(0, 120),
      telefono: asText(raw.telefono).trim().slice(0, 40),
      codiceStaff: codice,
      citta: asText(raw.citta).trim().slice(0, 80),
      provincia: asText(raw.provincia).trim().slice(0, 80),
      sito: asText(raw.sito).trim().slice(0, 200),
    };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    // I codici staff nuovi hanno almeno 8 caratteri; quelli già dati restano validi.
    if (data.codiceStaff.toLowerCase() !== String(club.codice_staff ?? "").toLowerCase() && data.codiceStaff.length < 8) {
      throw new Error("Il codice staff nuovo deve avere almeno 8 caratteri.");
    }
    await assertCodesFree(sql, Number(club.id), {
      allievi: club.codice_allievi,
      staff: data.codiceStaff,
      owner: club.codice_proprietario,
    });
    await sql`
      update club
      set nome = ${data.nome},
          codice_fiscale = ${data.codiceFiscale},
          sede = ${data.sede},
          email = ${data.email},
          telefono = ${data.telefono},
          codice_staff = ${data.codiceStaff},
          citta = ${data.citta},
          provincia = ${data.provincia},
          sito = ${data.sito}
      where id = ${club.id}
    `;
    return pack(sql, context.userId);
  });

type SaveInput = {
  id?: number;
  formKey: string;
  status: "bozza" | "inviato";
  payload: Record<string, string>;
  clubId?: number;
  quando?: string;
  /** codice unico di questo invio, scelto dal telefono: lo stesso invio ripetuto non crea un secondo modulo */
  codice?: string;
};

function oraDispositivo(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

function readSave(input: unknown): SaveInput {
  if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
  const raw = input as Record<string, unknown>;
  const formKey = asText(raw.formKey);
  const status = asText(raw.status);
  if (status !== "bozza" && status !== "inviato") throw new Error("Stato non valido.");
  let id: number | undefined;
  if (raw.id != null && raw.id !== "") {
    const n = Number(raw.id);
    if (!Number.isInteger(n) || n <= 0) throw new Error("Modulo non valido.");
    id = n;
  }
  let clubId: number | undefined;
  if (raw.clubId != null && raw.clubId !== "") {
    const n = Number(raw.clubId);
    if (!Number.isInteger(n) || n <= 0) throw new Error("Diving non valido.");
    clubId = n;
  }
  const codice = asText(raw.codice).trim();
  return {
    id,
    formKey,
    status,
    payload: asPayload(raw.payload),
    clubId,
    quando: oraDispositivo(raw.quando),
    codice: /^[A-Za-z0-9-]{16,64}$/.test(codice) ? codice : undefined,
  };
}

const MODULI_SOLA_LETTURA = new Set([
  "registro-immersione",
  "scheda-cliente",
  "questionario-medico",
  "brevetto-esperienza",
  "informativa-consenso",
  PARTECIPANTE,
]);

export const saveSubmission = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => readSave(input))
  .handler(async ({ context, data }): Promise<{ id: number; modifica?: { nome: string; modifiedAt: string }; versioni?: VersionePrima[] }> => {
    const form = formByKey(data.formKey);
    if (!form) throw new Error("Modulo sconosciuto.");
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    let club: ClubRow | null;
    let desk = false;
    const home = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
    desk = deskOf(profile, home);
    // Un invio ripetuto (stesso codice): si lavora sul modulo già salvato, non se ne crea un altro.
    if (!data.id && data.codice) {
      const gia = await sql<{ id: number }>`
        select id from submissions where user_id = ${context.userId} and codice_invio = ${data.codice} limit 1
      `;
      if (gia[0]) data.id = Number(gia[0].id);
    }
    // Il diving di un modulo già inviato, o di un modulo scritto da un altro, non si cambia:
    // lo staff non può spostare un modulo a un altro diving (18/12/2026).
    // spunte obbligatorie arrivate dopo la firma di un modulo già inviato: non si chiedono e non si aggiungono (26/12/2026)
    let esenti: Set<string> | undefined;
    if (data.id) {
      const salvato = await sql<{ user_id: string; status: string; club_id: number | null; payload: unknown }>`
        select user_id, status, club_id, payload from submissions where id = ${data.id}
      `;
      const riga = salvato[0];
      if (riga?.status === "inviato") {
        const vecchio = typeof riga.payload === "string" ? (JSON.parse(riga.payload) as Record<string, string>) : ((riga.payload ?? {}) as Record<string, string>);
        esenti = spunteMaiViste(form, vecchio);
      }
      if (riga && riga.club_id != null && (riga.status === "inviato" || riga.user_id !== context.userId)) data.clubId = Number(riga.club_id);
      // un modulo inviato non torna bozza
      if (riga?.status === "inviato" && data.status === "bozza") throw new Error("Questo modulo è già inviato: usa «Aggiorna modulo».");
    }
    if (!data.clubId) throw new Error("Scegli il diving a cui inviare il modulo.");
    club = await loadClubById(sql, data.clubId);
    if (!club || club.stato !== "attiva") throw new Error("Questo diving non è disponibile.");
    if (club.accetta_moduli != null && !asBool(club.accetta_moduli) && !desk) throw new Error("Questo diving non accetta nuovi moduli.");
    const interno = Boolean(desk && profile.clubId === Number(club.id));
    if (!data.id && !interno && !(await destinatarioAperto(sql, club, todayRome()))) {
      throw new Error("Questo diving non è tra i destinatari.");
    }
    if (form.key === "scheda-socio" && !data.id && data.status === "inviato" && club.tessera_soci != null && !asBool(club.tessera_soci) && !interno) {
      throw new Error("Questo diving non tessera i soci: la scheda socio non serve.");
    }
    if (form.key === "scheda-istruttore" && !eTitolare(club, context.userId)) {
      // chi è staff manda la propria scheda, e solo al diving di cui fa parte
      if (!interno) throw new Error("La scheda istruttore o guida la mandi solo al diving di cui sei staff.");
      // lo staff a terra non fa la guida: niente scheda istruttore/guida (20/12/2026)
      if (await eStaffTerra(sql, Number(club.id), context.userId)) throw new Error("Lo staff a terra non compila la scheda istruttore o guida.");
      if (data.id) {
        const autore = await sql<{ user_id: string }>`select user_id from submissions where id = ${data.id}`;
        if (autore[0] && autore[0].user_id !== context.userId) throw new Error("Le schede degli altri istruttori e guide le modifica il titolare.");
      }
    }
    if (form.group === "attrezzatura" && !interno) {
      throw new Error("Il registro manutenzione è solo del tuo diving o della tua scuola.");
    }
    if (form.key === "questionario-medico" && data.id) {
      const current = await sql<{ user_id: string }>`select user_id from submissions where id = ${data.id}`;
      const authorId = current[0]?.user_id;
      if (authorId && authorId !== context.userId && !eTitolare(club, context.userId)) {
        throw new Error("Le risposte sanitarie le modifica solo chi le ha inviate o il titolare.");
      }
    }
    const destinationId = Number(club.id);
    const payload = cleanPayload(form, data.payload);
    if (esenti) for (const chiave of esenti) payload[chiave] = "";
    if (form.fields.some((field) => field.type === "periodo") && data.status === "inviato") controllaPeriodoScheda(payload);
    if (form.key === "questionario-medico" || haCampiChiusi(form)) {
      if (data.status === "inviato" && !payload.cifrato) {
        throw new Error("Chiudi i dati sul telefono prima di inviare.");
      }
      if (data.status === "inviato" && (!payload.nome || !payload.cognome)) {
        throw new Error("Scrivi nome e cognome.");
      }
      // dati sulla salute: servono al diving solo con il consenso esplicito di chi li scrive (26/12/2026)
      if (form.key === "questionario-medico" && data.status === "inviato" && payload.consenso_salute !== "si" && !esenti?.has("consenso_salute")) {
        throw new Error("Per inviare il questionario serve il consenso ai dati sulla salute.");
      }
      if (data.status === "inviato" && haCampiChiusi(form) && payload.letta_informativa !== "si" && form.fields.some((field) => "key" in field && field.key === "letta_informativa") && !esenti?.has("letta_informativa")) {
        throw new Error("Per inviare il modulo conferma di aver letto l'informativa del diving.");
      }
    } else if (data.status === "inviato") {
      const missing = missingFields(form, payload, esenti);
      if (missing.length) {
        throw new Error(`Compila i campi obbligatori: ${missing.slice(0, 3).join(", ")}`);
      }
    }
    if (form.key === "scheda-socio") {
      delete payload.numero_tessera;
      const oggi = todayRome();
      const corrente = Number(oggi.slice(0, 4));
      const scelto = Number(payload.anno_iscrizione);
      if (data.id) {
        const assegnato = await sql<{ numero: number | null; anno: number; stato: string }>`
          select numero, anno, stato from soci where submission_id = ${data.id} and stato = 'accettato' and numero is not null
        `;
        if (assegnato[0]?.numero) {
          payload.numero_tessera = String(assegnato[0].numero);
          payload.anno_iscrizione = String(assegnato[0].anno);
        }
      }
      if (!payload.numero_tessera && data.status === "inviato" && scelto !== corrente && scelto !== corrente + 1) {
        throw new Error("Scegli l'anno di iscrizione: quello in corso o il successivo.");
      }
    }
    const subject = subjectOf(form, payload);
    const dive = referenceDate(form, payload);
    // La data di invio la mette il server (18/12/2026): un modulo firmato non si può retrodatare dal telefono.
    // Se l'ora del telefono è diversa di più di 10 minuti (per esempio compilato senza rete), resta scritta a parte.
    if (data.quando && Math.abs(Date.parse(data.quando) - Date.now()) > 10 * 60_000) payload.ora_dispositivo = data.quando;
    const json = JSON.stringify(payload);
    let ownerId = context.userId;
    let previous: string | null = null;
    let stessoTesto = false;
    let id = data.id ?? 0;
    if (data.id) {
      const rows = await sql<{ user_id: string; status: string; club_id: number | null }>`
        select user_id, status, club_id from submissions where id = ${data.id}
      `;
      const row = rows[0];
      if (!row) throw new Error("Modulo non trovato.");
      if (row.user_id !== context.userId && (!desk || Number(row.club_id) !== profile.clubId)) {
        throw new Error("Non puoi modificare questo modulo.");
      }
      ownerId = row.user_id;
      previous = row.status;
      if (previous === "inviato" && MODULI_SOLA_LETTURA.has(form.key) && !desk) {
        throw new Error("Questo modulo è in sola lettura.");
      }
      // Un modulo già inviato è firmato: prima di riscriverlo il contenuto di prima resta conservato (26/12/2026).
      // Se il contenuto è lo stesso non nasce nessuna versione nuova.
      if (previous === "inviato") {
        const adesso = await sql<{ payload: unknown }>`select payload from submissions where id = ${data.id}`;
        stessoTesto = data.status === "inviato" && testoDaImprontare(asPayload(adesso[0]?.payload)) === testoDaImprontare(payload);
        if (!stessoTesto) await conservaVersione(sql, data.id);
      }
      await sql`
        update submissions
        set form_key = ${form.key},
            subject_name = ${subject},
            dive_date = ${dive},
            status = ${data.status},
            payload = ${json}::jsonb,
            club_id = ${destinationId},
            updated_at = now(),
            created_at = case
              when ${data.status} = 'inviato' and ${previous} is distinct from 'inviato'
                then now()
              else created_at
            end
        where id = ${data.id}
      `;
    } else {
      const author = `${profile.cognome} ${profile.nome}`.trim();
      const inserted = await sql<{ id: number }>`
        insert into submissions (user_id, author_name, form_key, subject_name, dive_date, status, payload, club_id, created_at, updated_at, codice_invio)
        values (${context.userId}, ${author}, ${form.key}, ${subject}, ${dive}, ${data.status}, ${json}::jsonb, ${destinationId}, now(), now(), ${data.codice ?? null})
        on conflict (user_id, codice_invio) where codice_invio is not null do nothing
        returning id
      `;
      if (inserted[0]) {
        id = Number(inserted[0].id);
      } else {
        // due invii uguali partiti insieme: vale il primo
        const gia = await sql<{ id: number }>`select id from submissions where user_id = ${context.userId} and codice_invio = ${data.codice ?? ""} limit 1`;
        return { id: Number(gia[0]?.id) };
      }
    }
    // Ogni invio e ogni correzione lasciano una versione: chi, quando, con quale browser, e l'impronta del contenuto.
    if (data.status === "inviato" && !stessoTesto) {
      try {
        await registraVersione(sql, {
          submissionId: id,
          motivo: previous === "inviato" ? "correzione" : "invio",
          userId: context.userId,
          nome: `${profile.cognome} ${profile.nome}`.trim(),
          form,
          payload,
        });
      } catch (reason) {
        // il modulo è già salvato: un intoppo del registro non deve farlo rifare a chi l'ha compilato
        const { segnalaErrore } = await import("@/lib/errori.server");
        await segnalaErrore(reason, "versioni dei moduli", true);
      }
    }
    if (data.status === "inviato" && previous !== "inviato") {
      const author = await loadProfile(sql, ownerId);
      if (form.key === "scheda-istruttore" && author) {
        const nome = (payload.nome || author.nome).trim();
        const cognome = (payload.cognome || author.cognome).trim();
        const ruolo = payload.ruolo || "istruttore o guida";
        const telefono = (payload.telefono || author.telefono).trim() || "non indicato";
        const brevetto = [payload.didattica, payload.livello].filter(Boolean).join(" ");
        await notifySchool(
          sql,
          destinationId,
          "Scheda staff",
          `${cognome} ${nome} ha registrato la scheda come ${ruolo}. Telefono: ${telefono}.${brevetto ? ` Brevetto: ${brevetto}.` : ""}`,
          context.userId,
          id,
        );
      } else if (author) {
        const who = `${author.cognome} ${author.nome}`.trim();
        const sanitario = form.key === "questionario-medico";
        const socio = form.key === "scheda-socio";
        const title = sanitario ? "È arrivato un modulo" : socio ? "Nuova scheda socio" : "Nuova scheda registrata";
        const body = sanitario
          ? "È arrivato un modulo."
          : socio
            ? `${who} ha inviato la Scheda socio. Accettala per assegnare il numero.`
            : `${who} ha inviato «${form.title}» — ${subject}.`;
        await sql`
          insert into notifications (submission_id, title, body, audience, club_id)
          values (
            ${id},
            ${title},
            ${body},
            ${"staff"},
            ${destinationId}
          )
        `;
        await pushSchoolPhone(sql, destinationId, title, body, context.userId);
      }
    }
    let modifica: { nome: string; modifiedAt: string } | undefined;
    if (data.id && previous === "inviato" && data.status === "inviato" && MODULI_SOLA_LETTURA.has(form.key) && desk) {
      const nome = `${profile.cognome} ${profile.nome}`.trim() || "Staff";
      const logged = await sql<{ modified_at: string }>`
        insert into scheda_modifiche (submission_id, user_id, nome)
        values (${id}, ${context.userId}, ${nome})
        returning to_char(modified_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as modified_at
      `;
      const modifiedAt = logged[0]?.modified_at;
      if (modifiedAt) modifica = { nome, modifiedAt };
    }
    const versioni = previous === "inviato" && !stessoTesto ? await versioniPrima(sql, id) : undefined;
    return { id, modifica, versioni };
  });

export const getSubmission = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Modulo non valido.");
    // «versione»: per rileggere il modulo com'era prima di una correzione
    const versione = Number((input as { versione?: unknown } | null)?.versione);
    return { id, versione: Number.isInteger(versione) && versione > 0 ? versione : null };
  })
  .handler(async ({ context, data }): Promise<SubmissionDetail> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{
      id: number;
      user_id: string;
      club_id: number | null;
      author_name: string;
      form_key: string;
      subject_name: string;
      dive_date: string | null;
      status: "bozza" | "inviato";
      payload: unknown;
      created_at: string;
      updated_at: string;
      letto_il: string | null;
    }>`
      select id, user_id, club_id, author_name, form_key, subject_name, dive_date::text as dive_date, status, payload,
             to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
             to_char(updated_at at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS') as updated_at,
             to_char(letto_il at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS') as letto_il
      from submissions where id = ${data.id}
    `;
    const row = rows[0];
    if (!row) throw new Error("Modulo non trovato.");
    if (row.user_id !== context.userId && !(await canDesk(sql, profile, row.club_id))) {
      throw new Error("Non puoi aprire questo modulo.");
    }
    const sulBanco = await canDesk(sql, profile, row.club_id);
    if (sulBanco && row.status === "inviato" && !row.letto_il) {
      await sql`update submissions set letto_il = now() where id = ${row.id} and letto_il is null`;
      if (row.user_id !== context.userId) {
        const form = formByKey(row.form_key);
        const sanitario = row.form_key === "questionario-medico";
        await pushUsers(
          sql,
          [row.user_id],
          "Modulo letto",
          sanitario
            ? "Il diving ha letto il modulo."
            : `${profile.nome} ${profile.cognome} ha letto «${form?.title ?? "il modulo"}».`,
          "/",
        );
      }
    }
    if (row.user_id !== context.userId) {
      const nome = `${profile.cognome} ${profile.nome}`.trim() || "Staff";
      await sql`
        insert into scheda_aperture (submission_id, user_id, nome)
        select ${row.id}, ${context.userId}, ${nome}
        where not exists (
          select 1 from scheda_aperture
          where submission_id = ${row.id} and user_id = ${context.userId} and opened_at > now() - interval '1 minute'
        )
      `;
    }
    const aperture = await sql<{ nome: string; opened_at: string }>`
      select nome, to_char(opened_at at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI') as opened_at
      from scheda_aperture
      where submission_id = ${row.id}
      order by opened_at desc
      limit 12
    `;
    const modifiche = await sql<{ nome: string; modified_at: string }>`
      select nome, to_char(modified_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as modified_at
      from scheda_modifiche
      where submission_id = ${row.id}
      order by modified_at desc
      limit 20
    `;
    const club = row.club_id == null ? null : await loadClubById(sql, Number(row.club_id));
    const ownerView = club ? eTitolare(club, context.userId) : false;
    const mine = row.user_id === context.userId;
    let payload = asPayload(row.payload);
    // Una versione di prima si apre con gli stessi permessi e le stesse chiusure del modulo di adesso: cambia solo il contenuto.
    let vecchia: VersionePrima | undefined;
    if (data.versione) {
      const prima = row.status === "inviato" ? await contenutoVersione(sql, Number(row.id), data.versione) : null;
      if (!prima) throw new Error("Questa versione non c'è.");
      payload = prima.payload;
      vecchia = { numero: data.versione, motivo: prima.motivo, salvataIl: prima.salvataIl };
    }
    // 25/12/2026: lo staff a terra non apre le risposte mediche, vede solo la sintesi.
    const aTerra = !ownerView && sulBanco && !mine && row.club_id != null ? await eStaffTerra(sql, Number(row.club_id), context.userId) : false;
    const apreChiusi = ownerView || (sulBanco && !mine && !aTerra);
    const riservato = row.form_key === "questionario-medico" && !mine && !apreChiusi;
    const positiva = payload.sintesi === "positiva" || medicalAlert(payload);
    if (!mine) delete payload.cifratoMio;
    if ((payload.cifrato || payload.cifratoExtra) && !apreChiusi) {
      delete payload.cifrato;
      delete payload.cifratoExtra;
      for (const key of Object.keys(payload)) if (campoDaChiudere(key)) delete payload[key];
    }
    // Chi apre la busta: via le copie in chiaro di quello che sta nella busta, e solo di quello.
    if (apreChiusi && payload.cifrato) {
      for (const key of Object.keys(payload)) if (campoInBusta(row.form_key, key)) delete payload[key];
    }
    if (riservato) {
      payload = {
        cognome: payload.cognome ?? "",
        nome: payload.nome ?? "",
        sintesi: positiva
          ? "Risposta positiva: prima di entrare in acqua serve un medico."
          : "Nessuna risposta positiva.",
      };
    }
    return {
      id: Number(row.id),
      userId: row.user_id,
      authorName: row.author_name,
      formKey: row.form_key,
      subjectName: row.subject_name,
      diveDate: row.dive_date,
      status: row.status,
      payload,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      mine,
      clubId: row.club_id == null ? null : Number(row.club_id),
      riservato,
      aperture: aperture.map((item) => ({ nome: item.nome, openedAt: item.opened_at })),
      modifiche: modifiche.map((item) => ({ nome: item.nome, modifiedAt: item.modified_at })),
      versioni: row.status === "inviato" ? await versioniPrima(sql, Number(row.id)) : [],
      versione: vecchia,
    };
  });

export type VerificaLogbook = {
  totale: number;
  ultimi12: number;
  profonditaMax: number | null;
  ultima: string;
  avvisi: { chiave: string; vars: Record<string, string | number> }[];
};

export const verificaLogbookBrevetto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Modulo non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<VerificaLogbook> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{ user_id: string; club_id: number | null; form_key: string; payload: unknown }>`
      select user_id, club_id, form_key, payload from submissions where id = ${data.id}
    `;
    const row = rows[0];
    if (!row || row.form_key !== "brevetto-esperienza") throw new Error("Modulo non trovato.");
    if (!(await canDesk(sql, profile, row.club_id))) throw new Error("Non puoi aprire questo modulo.");
    const righe = await sql<{ dive_date: string; depth_m: string }>`
      select dive_date::text as dive_date, depth_m
      from logbook_entries
      where user_id = ${row.user_id}
    `;
    const oggi = todayRome();
    const dal = mesiFa(oggi, 12);
    let totale = 0;
    let ultimi12 = 0;
    let profonditaMax: number | null = null;
    let ultima = "";
    for (const riga of righe) {
      const giorno = (riga.dive_date ?? "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) continue;
      totale += 1;
      if (giorno >= dal) ultimi12 += 1;
      if (!ultima || giorno > ultima) ultima = giorno;
      const metri = metriIndicati(riga.depth_m ?? "");
      if (metri != null && (profonditaMax == null || metri > profonditaMax)) profonditaMax = metri;
    }
    const stats = { totale, ultimi12, profonditaMax, ultima };
    return { ...stats, avvisi: coerenzaLogbook(asPayload(row.payload), stats) };
  });

function mesiFa(oggi: string, mesi: number): string {
  const [y, m, d] = oggi.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCMonth(date.getUTCMonth() - mesi);
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${mm}-${dd}`;
}

function piegaTesto(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function limiteLivello(didattica: string, livello: string): number | null {
  const text = piegaTesto(`${didattica} ${livello}`);
  if (!text.trim()) return null;
  if (/\b(divemaster|dive master|istruttore|instructor|owsi|msdt)\b/.test(text)) return 40;
  if (/(\*\*\*|3\s*stelle|tre stelle|3\s*°|3\s*º|terzo grado|3\s*grado|\bp3\b|three star)/.test(text)) return 40;
  if (/\b(advanced|aowd|aow|rescue|master scuba)\b/.test(text)) return 30;
  if (/(\*\*|2\s*stelle|due stelle|2\s*°|2\s*º|secondo grado|2\s*grado|\bp2\b|two star)/.test(text)) return 30;
  if (/\b(discover|try dive|battesimo|bapteme)\b/.test(text) || /\bscuba diver\b/.test(text)) return 12;
  if (/(\*|1\s*stella|una stella|1\s*°|1\s*º|primo grado|1\s*grado|\bp1\b|one star)/.test(text)) return 18;
  if (/\b(open water|owd|ow)\b/.test(text)) return 18;
  return null;
}

function limiteConSpecialita(base: number | null, specialita: string, altra: string): number | null {
  const spec = piegaTesto(`${specialita} ${altra}`);
  if (/trimix|rebreather|decompress|grotta|penetrazione|cave|tecnica|technical/.test(spec)) return null;
  if (/profonda|\bdeep\b/.test(spec)) return base == null || base < 40 ? 40 : base;
  return base;
}

function interoCampo(value: string): number | null {
  const text = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n);
}

function testoMetri(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function coerenzaLogbook(
  payload: Record<string, string>,
  stats: { totale: number; ultimi12: number; profonditaMax: number | null; ultima: string },
): { chiave: string; vars: Record<string, string | number> }[] {
  const avvisi: { chiave: string; vars: Record<string, string | number> }[] = [];
  const livello = (payload.livello ?? "").trim();
  const daLivello = limiteConSpecialita(limiteLivello(payload.didattica ?? "", livello), payload.specialita ?? "", payload.specialita_altra ?? "");
  const scritta = metriIndicati(payload.profondita_massima ?? "");
  if (stats.profonditaMax != null) {
    const candidati: { limite: number; fonte: "livello" | "modulo" }[] = [];
    if (daLivello != null && stats.profonditaMax > daLivello + 0.05) candidati.push({ limite: daLivello, fonte: "livello" });
    if (scritta != null && stats.profonditaMax > scritta + 0.05) candidati.push({ limite: scritta, fonte: "modulo" });
    candidati.sort((a, b) => a.limite - b.limite);
    const scelto = candidati[0];
    if (scelto) {
      const vars = { m: testoMetri(stats.profonditaMax), limite: testoMetri(scelto.limite) };
      if (scelto.fonte === "modulo") {
        avvisi.push({
          chiave: "Nel logbook la profondità massima è {m} m, oltre i {limite} m indicati come profondità massima consentita.",
          vars,
        });
      } else if (livello) {
        avvisi.push({
          chiave: "Nel logbook la profondità massima è {m} m, oltre i {limite} m del livello dichiarato ({livello}).",
          vars: { ...vars, livello },
        });
      } else {
        avvisi.push({
          chiave: "Nel logbook la profondità massima è {m} m, oltre i {limite} m del brevetto dichiarato.",
          vars,
        });
      }
    }
  }
  const totali = interoCampo(payload.immersioni_totali ?? "");
  const anno = interoCampo(payload.immersioni_12_mesi ?? "");
  const ultima = giornoIso(payload.ultima_immersione ?? "");
  const indica = (totali != null && totali > 0) || (anno != null && anno > 0) || Boolean(ultima);
  if (stats.totale === 0) {
    if (indica) avvisi.push({ chiave: "Nel logbook non ci sono immersioni, mentre il modulo ne indica.", vars: {} });
    return avvisi;
  }
  if (totali != null && totali !== stats.totale) {
    avvisi.push({
      chiave: "Il modulo dichiara {n} immersioni totali, il logbook ne ha {m}.",
      vars: { n: totali, m: stats.totale },
    });
  }
  if (anno != null && anno !== stats.ultimi12) {
    avvisi.push({
      chiave: "Il modulo dichiara {n} immersioni negli ultimi 12 mesi, il logbook ne ha {m}.",
      vars: { n: anno, m: stats.ultimi12 },
    });
  }
  if (ultima && stats.ultima && ultima !== stats.ultima) {
    avvisi.push({
      chiave: "Il modulo indica l'ultima immersione il {dichiarata}, il logbook il {logbook}.",
      vars: { dichiarata: ultima, logbook: stats.ultima },
    });
  }
  return avvisi;
}

export const deleteSubmission = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Modulo non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; cestino: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{ user_id: string; club_id: number | null; form_key: string; subject_name: string | null; author_name: string | null }>`
      select user_id, club_id, form_key, subject_name, author_name from submissions where id = ${data.id}
    `;
    const row = rows[0];
    if (!row) throw new Error("Modulo non trovato.");
    const mia = row.user_id === context.userId;
    if (!mia) {
      // Le schede ricevute le toglie solo il titolare (o il co-titolare), e finiscono nel cestino (25/12/2026).
      const club = row.club_id ? await loadClubById(sql, row.club_id) : null;
      if (!club || (club.owner_user_id !== context.userId && club.co_owner_user_id !== context.userId)) {
        throw new Error("Solo il titolare può eliminare un modulo ricevuto.");
      }
      await requireScuolaAperta(sql, profile);
    }
    const titolo = [formByKey(row.form_key)?.title ?? row.form_key, row.subject_name || row.author_name || ""].filter(Boolean).join(" · ");
    const voce = await mettiNelCestino(sql, {
      userId: context.userId,
      clubId: row.club_id,
      tipo: "scheda",
      titolo,
      eliminatoDa: [profile.nome, profile.cognome].filter(Boolean).join(" "),
      parti: [
        { tabella: "scheda_versioni", dove: (p) => `submission_id = ${p(data.id)}` },
        { tabella: "scheda_modifiche", dove: (p) => `submission_id = ${p(data.id)}` },
        { tabella: "scheda_aperture", dove: (p) => `submission_id = ${p(data.id)}` },
        { tabella: "submissions", dove: (p) => `id = ${p(data.id)}` },
      ],
    });
    await sql`delete from notifications where submission_id = ${data.id}`;
    return { ok: true, cestino: voce.id };
  });

type ListInput = {
  sort: "alpha" | "dive" | "created";
  group?: string;
  formKey?: string;
  q?: string;
  personali?: boolean;
  archivio?: boolean;
  creato?: string;
  immersione?: string;
};

function dataIso(value: unknown): string | undefined {
  const text = asText(value).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}

export const contaModuliDaLeggere = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<number> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile?.clubId) return 0;
    const club = await loadClubById(sql, profile.clubId);
    if (!club || !deskOf(profile, club)) return 0;
    const rows = await sql<{ n: number }>`
      select count(*)::int as n
      from submissions
      where club_id = ${Number(club.id)}
        and status = 'inviato'
        and letto_il is null
    `;
    return Number(rows[0]?.n ?? 0);
  });

export type ScadenzaDiving = { id: number; formKey: string; subjectName: string; scadenza: string };

/**
 * Scadenze per la home del diving (gruppo 4): le conta il database, senza scaricare i moduli.
 * Stesse regole di prima: attrezzatura = solo l'ultimo intervento inviato di ogni pezzo (prossima_scadenza);
 * staff = scheda istruttore inviata (scadenza del medico, se no della polizza), ma solo di chi è ancora nello staff
 * o è titolare. Conta ciò che è scaduto o scade entro 30 giorni.
 */
export const scadenzeDelDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ScadenzaDiving[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile?.clubId) return [];
    const club = await loadClubById(sql, profile.clubId);
    if (!club || !deskOf(profile, club)) return [];
    await requireScuolaAperta(sql, profile);
    const clubId = Number(club.id);
    const oggi = todayRome();
    const rows = await sql<{ id: number; form_key: string; subject_name: string; scadenza: string }>`
      with attrezzi as (
        select distinct on (s.subject_name) s.id, s.form_key, s.subject_name, s.payload->>'prossima_scadenza' as scadenza
        from submissions s
        where s.club_id = ${clubId} and s.form_key = 'registro-attrezzatura' and s.status = 'inviato'
        order by s.subject_name,
          coalesce(s.dive_date::text, to_char(s.created_at at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS')) desc,
          s.created_at desc, s.id desc
      ),
      staff as (
        select s.id, s.form_key, s.subject_name,
          case
            when coalesce(s.payload->>'scadenza_medico', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then s.payload->>'scadenza_medico'
            when coalesce(s.payload->>'scadenza_polizza', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then s.payload->>'scadenza_polizza'
          end as scadenza
        from submissions s
        where s.club_id = ${clubId} and s.form_key = 'scheda-istruttore' and s.status = 'inviato'
          and (
            exists (select 1 from staff_membri m where m.club_id = s.club_id and m.user_id = s.user_id)
            or s.user_id = ${club.owner_user_id ?? ""} or s.user_id = ${club.co_owner_user_id ?? ""}
          )
      )
      select id, form_key, subject_name, scadenza from (
        select * from attrezzi
        union all
        select * from staff
      ) tutte
      where coalesce(scadenza, '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        and scadenza <= to_char(${oggi}::date + 30, 'YYYY-MM-DD')
      order by scadenza, id
    `;
    return rows.map((row) => ({ id: Number(row.id), formKey: row.form_key, subjectName: row.subject_name, scadenza: row.scadenza }));
  });

export const listSubmissions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown): ListInput => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const sort = asText(raw.sort);
    return {
      sort: sort === "alpha" || sort === "dive" ? sort : "created",
      group: asText(raw.group) || undefined,
      formKey: asText(raw.formKey) || undefined,
      q: asText(raw.q).trim().slice(0, 80) || undefined,
      personali: raw.personali === true,
      archivio: raw.archivio === true,
      creato: dataIso(raw.creato),
      immersione: dataIso(raw.immersione),
    };
  })
  .handler(async ({ context, data }): Promise<SubmissionListItem[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
    const desk = deskOf(profile, club);
    const params: unknown[] = [];
    const where: string[] = [];
    if (profile.role === "subacqueo" || data.personali) {
      params.push(context.userId);
      where.push(`s.user_id = $${params.length}`);
    } else {
      if (profile.role === "piattaforma" && !desk) return [];
      if (!profile.clubId) throw new Error("Non sei collegato a un diving.");
      if (desk && !data.archivio) await requireScuolaAperta(sql, profile);
      params.push(profile.clubId);
      where.push(`s.club_id = $${params.length}`);
      if (!desk) {
        params.push(context.userId);
        where.push(`s.user_id = $${params.length}`);
      }
    }
    if (data.formKey && formByKey(data.formKey)) {
      const keys = data.formKey === "registro-immersione" ? ["registro-immersione", "scheda-cliente"] : [data.formKey];
      params.push(keys);
      where.push(`s.form_key = any($${params.length})`);
    } else {
      const keys = keysForGroup(data.group);
      if (keys) {
        params.push(keys);
        where.push(`s.form_key = any($${params.length})`);
      }
    }
    if (data.q) {
      params.push(`%${data.q.replace(/[%_]/g, "")}%`);
      where.push(`(s.subject_name ilike $${params.length} or s.author_name ilike $${params.length})`);
    }
    if (data.creato) {
      params.push(data.creato);
      where.push(`(s.created_at at time zone 'Europe/Rome')::date = $${params.length}::date`);
    }
    if (data.immersione) {
      params.push(data.immersione);
      where.push(`s.dive_date = $${params.length}::date`);
    }
    const limite = data.archivio ? 5000 : 1000;
    // Dell'intera scheda si legge solo il riassunto (migrazione 0104): niente firme, foto e buste cifrate nell'elenco.
    const text = `
      select s.id, s.user_id, s.author_name, s.form_key, s.subject_name, s.dive_date::text as dive_date, s.status, s.riassunto as payload,
             to_char(s.created_at at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS') as created_at, c.nome as club_nome, s.club_id,
             (s.letto_il is not null) as letto
      from submissions s
      left join club c on c.id = s.club_id
      ${where.length ? `where ${where.join(" and ")}` : ""}
      ${data.archivio ? "order by s.created_at desc, s.id desc" : "order by (s.letto_il is null) desc, s.created_at desc, s.id desc"}
      limit ${limite}
    `;
    const rows = await sql.query<{
      id: number;
      user_id: string;
      author_name: string;
      form_key: string;
      subject_name: string;
      dive_date: string | null;
      status: "bozza" | "inviato";
      payload: unknown;
      created_at: string;
      club_nome: string | null;
      club_id: number | null;
      letto: boolean | string | null;
    }>(text, params);
    const items = rows.map((row) => {
      const payload = asPayload(row.payload);
      const extra = extraOf(row.form_key, payload);
      const periodo = periodoIndicato(payload);
      const attivita = attivitaValida(payload.attivita) ?? "";
      return {
        attivita,
        corsoNome: row.form_key === PARTECIPANTE && attivita === "corso" ? (payload.corso_nome ?? "").trim() : "",
        periodoDal: periodo?.inizio ?? "",
        periodoAl: periodo?.fine ?? "",
        id: Number(row.id),
        userId: row.user_id,
        authorName: row.author_name,
        formKey: row.form_key,
        subjectName: row.subject_name,
        diveDate: row.dive_date,
        status: row.status,
        createdAt: row.created_at,
        mine: row.user_id === context.userId,
        extra: extra.extra,
        scadenza: extra.scadenza,
        esito: extra.esito,
        clubNome: row.club_nome ?? "",
        clubId: row.club_id == null ? null : Number(row.club_id),
        letto: row.letto === true || row.letto === "t" || row.letto === "true",
      } satisfies SubmissionListItem;
    });
    items.sort((a, b) => {
      if (data.sort === "alpha") {
        return a.subjectName.localeCompare(b.subjectName, "it", { sensitivity: "base" }) || b.id - a.id;
      }
      if (data.sort === "dive") {
        if (a.diveDate && b.diveDate && a.diveDate !== b.diveDate) return a.diveDate < b.diveDate ? 1 : -1;
        if (a.diveDate && !b.diveDate) return -1;
        if (!a.diveDate && b.diveDate) return 1;
        return b.id - a.id;
      }
      return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id;
    });
    return items;
  });

function vistaAvviso(input: unknown): "gestore" | "scuola" | "sub" {
  const vista = (input as { vista?: unknown } | null)?.vista;
  if (vista === "gestore" || vista === "scuola" || vista === "sub") return vista;
  throw new Error("Avviso non valido.");
}

function letto(value: boolean | string): boolean {
  return value === true || value === "t" || value === "true";
}

function corpoViaggio(title: string, body: string): { body: string; viaggioId: number } {
  if (title !== "Invia moduli viaggio") return { body, viaggioId: 0 };
  const taglio = body.indexOf("\n");
  const id = Number(taglio > 0 ? body.slice(0, taglio) : "");
  if (!Number.isInteger(id) || id <= 0) return { body, viaggioId: 0 };
  return { body: body.slice(taglio + 1), viaggioId: id };
}

async function vedeAvviso(sql: Sql, userId: string, id: number): Promise<boolean> {
  const rows = await sql<{ audience: string; club_id: number | null; user_id: string | null }>`
    select audience, club_id, user_id from notifications where id = ${id}
  `;
  const notice = rows[0];
  if (!notice) return false;
  const profile = await loadProfile(sql, userId);
  if (!profile) return false;
  if (notice.audience === "piattaforma") return profile.role === "piattaforma";
  if (notice.audience === "sub") return notice.user_id === userId;
  if (notice.audience !== "staff" && notice.audience !== "owner") return false;
  if (!profile.clubId || Number(notice.club_id) !== profile.clubId) return false;
  const club = await loadClubById(sql, profile.clubId);
  if (!club || !deskOf(profile, club)) return false;
  if (notice.audience === "owner" && !eTitolare(club, userId)) return false;
  return true;
}

export type InterventoAttrezzatura = {
  id: number;
  categoria: string;
  marca: string;
  modello: string;
  matricola: string;
  proprieta: string;
  dataAcquisto: string;
  dataIntervento: string;
  tipo: string;
  officina: string;
  esito: string;
  scadenza: string;
  note: string;
  registratoDa: string;
  createdAt: string;
};

/** Registro attrezzatura: tutti gli interventi inviati del proprio diving o scuola (sola lettura, solo staff). */
export const registroAttrezzatura = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ club: string; interventi: InterventoAttrezzatura[] }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!club || !deskOf(profile, club)) throw new Error("Il registro attrezzatura è riservato al titolare e allo staff.");
    const rows = await sql.query<{ id: number; payload: unknown; created_at: string }>(
      `select s.id, s.payload, to_char(s.created_at at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS') as created_at
       from submissions s
       where s.club_id = $1 and s.form_key = 'registro-attrezzatura' and s.status = 'inviato'
       order by s.created_at desc, s.id desc
       limit 5000`,
      [profile.clubId],
    );
    const giorno = (value: string | undefined) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? (value as string) : "");
    return {
      club: String(club.nome ?? ""),
      interventi: rows.map((row) => {
        const p = asPayload(row.payload);
        return {
          id: Number(row.id),
          categoria: p.categoria ?? "",
          marca: p.marca ?? "",
          modello: p.modello ?? "",
          matricola: p.matricola ?? "",
          proprieta: p.proprieta ?? "",
          dataAcquisto: giorno(p.data_acquisto),
          dataIntervento: giorno(p.data_intervento),
          tipo: p.tipo_intervento ?? "",
          officina: p.officina ?? "",
          esito: p.esito ?? "",
          scadenza: giorno(p.prossima_scadenza),
          note: p.note ?? "",
          registratoDa: p.firma ?? "",
          createdAt: row.created_at,
        };
      }),
    };
  });

/**
 * 26/12/2026: tanti pezzi in una volta (in serie o da Excel). Ogni pezzo diventa una scheda del registro come quella
 * compilata a mano, con gli stessi campi obbligatori. O entrano tutti o nessuno.
 */
export const registraAttrezzatureInBlocco = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const pezzi = (input as { pezzi?: unknown } | null)?.pezzi;
    if (!Array.isArray(pezzi) || pezzi.length === 0) throw new Error("Nessun pezzo da registrare.");
    if (pezzi.length > 500) throw new Error("Al massimo 500 pezzi alla volta.");
    return { pezzi: pezzi as unknown[] };
  })
  .handler(async ({ context, data }): Promise<{ registrati: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!club || !deskOf(profile, club)) throw new Error("Il registro attrezzatura è riservato al titolare e allo staff.");
    const form = formByKey("registro-attrezzatura");
    if (!form) throw new Error("Modulo non trovato.");
    const righe = data.pezzi.map((raw, i) => {
      const payload = cleanPayload(form, raw);
      const missing = missingFields(form, payload);
      if (missing.length) throw new Error(`Riga ${i + 1}: manca ${missing.slice(0, 3).join(", ")}.`);
      for (const chiave of ["data_acquisto", "data_intervento", "prossima_scadenza"]) {
        const d = payload[chiave];
        const vera = /^\d{4}-\d{2}-\d{2}$/.test(d ?? "") && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
        if (d && !vera) throw new Error(`Riga ${i + 1}: data non valida.`);
      }
      return { ...payload, _subject: subjectOf(form, payload), _dive: referenceDate(form, payload) ?? "" };
    });
    const author = `${profile.cognome} ${profile.nome}`.trim();
    const inseriti = await sql<{ id: number }>`
      insert into submissions (user_id, author_name, form_key, subject_name, dive_date, status, payload, club_id)
      select ${context.userId}, ${author}, 'registro-attrezzatura', r->>'_subject', nullif(r->>'_dive', '')::date, 'inviato',
             r - '_subject' - '_dive', ${Number(club.id)}
      from jsonb_array_elements(${JSON.stringify(righe)}::jsonb) as r
      returning id
    `;
    return { registrati: inseriti.length };
  });

export const listNotices = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ vista: vistaAvviso(input) }))
  .handler(async ({ context, data }): Promise<{ allowed: boolean; items: Notice[] }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) return { allowed: false, items: [] };
    if (data.vista === "gestore") {
      if (profile.role !== "piattaforma") return { allowed: false, items: [] };
      await assicuraPiattaforma(sql);
      const rows = await sql<{
        id: number;
        title: string;
        body: string;
        created_at: string;
        read: boolean | string;
        anagrafica_nota: string | null;
        diving_nome: string | null;
        nome: string | null;
        cognome: string | null;
        link: string;
      }>`
        select n.id, n.title, n.body, n.link,
               to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
               exists(
                 select 1 from notification_reads r
                 where r.notification_id = n.id and r.user_id = ${context.userId}
               ) as read,
               a.anagrafica_nota, a.diving_nome, a.nome, a.cognome
        from notifications n
        left join affiliazioni a on a.id = n.affiliazione_id
        where n.audience = 'piattaforma'
          and (
            (a.id is not null and a.stato <> 'accettata')
            or (n.affiliazione_id is null and n.title in ('Nuova iscrizione', 'Titolare ha abbandonato', 'Richiesta di chiusura', 'Richiesta mezzo nautico', 'Punto da controllare', 'Foto candidata per il catalogo', 'Bonifico da controllare', 'Pagamento con carta riuscito', 'Errore in Tritone', 'Resoconto della settimana'))
          )
          and not exists (select 1 from notification_reads h where h.notification_id = n.id and h.user_id = ${context.userId} and h.nascosto)
        order by n.created_at desc
        limit 80
      `;
      return {
        allowed: true,
        items: rows.map((row) => {
          const iscrizione = ["Nuova iscrizione", "Richiesta mezzo nautico", "Punto da controllare", "Foto candidata per il catalogo", "Bonifico da controllare", "Pagamento con carta riuscito", "Errore in Tritone", "Resoconto della settimana"].includes(row.title);
          const abbandono = row.title === "Titolare ha abbandonato" || row.title === "Richiesta di chiusura";
          return {
            id: Number(row.id),
            submissionId: 0,
            title: row.title,
            body: iscrizione || abbandono ? row.body : "",
            createdAt: row.created_at,
            read: letto(row.read),
            kind: abbandono ? ("abbandono" as const) : iscrizione ? ("iscrizione" as const) : ("affiliazione" as const),
            nota: iscrizione || abbandono ? null : leggiNotaAnagrafica(row.anagrafica_nota),
            divingNome: iscrizione || abbandono ? "" : (row.diving_nome ?? ""),
            persona: iscrizione || abbandono ? "" : `${row.cognome ?? ""} ${row.nome ?? ""}`.trim(),
            link: row.link ?? "",
          };
        }),
      };
    }
    if (data.vista === "sub") {
      await assicuraEsiti(sql, context.userId);
      await assicuraScadenzeSoci(sql, context.userId);
      const rows = await sql<{
        id: number;
        title: string;
        body: string;
        created_at: string;
        read: boolean | string;
        diving_nome: string | null;
        share_id: number | null;
        share_stato: string | null;
        share_from: string | null;
        convalida_id: number | null;
        convalida_stato: string | null;
        convalida_from: string | null;
        link: string;
      }>`
        select n.id, n.title, n.body, n.link,
               to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
               exists(
                 select 1 from notification_reads r
                 where r.notification_id = n.id and r.user_id = ${context.userId}
               ) as read,
               a.diving_nome,
               c.id as share_id,
               c.stato as share_stato,
               c.from_name as share_from,
               v.id as convalida_id,
               v.stato as convalida_stato,
               v.from_name as convalida_from
        from notifications n
        left join affiliazioni a on a.id = n.affiliazione_id
        left join logbook_condivisioni c on c.notification_id = n.id
        left join logbook_convalide v on v.notification_id = n.id
        where n.audience = 'sub'
          and n.user_id = ${context.userId}
          and not exists (select 1 from notification_reads h where h.notification_id = n.id and h.user_id = ${context.userId} and h.nascosto)
        order by n.created_at desc
        limit 80
      `;
      return {
        allowed: true,
        items: rows.map((row) => {
          const viaggio = corpoViaggio(row.title, row.body);
          const convalida = Boolean(row.convalida_id);
          return {
            id: Number(row.id),
            submissionId: 0,
            title: row.title,
            body: viaggio.body,
            createdAt: row.created_at,
            read: letto(row.read),
            kind: convalida ? ("convalida" as const) : row.share_id ? ("condivisione" as const) : ("esito" as const),
            nota: null,
            divingNome: row.diving_nome ?? "",
            persona: convalida ? (row.convalida_from ?? "") : (row.share_from ?? ""),
            shareId: row.share_id ? Number(row.share_id) : viaggio.viaggioId,
            shareStato: convalida ? (row.convalida_stato ?? "") : (row.share_stato ?? ""),
            convalidaId: convalida ? Number(row.convalida_id) : undefined,
            link: row.link ?? "",
          };
        }),
      };
    }
    const club = profile.clubId ? await loadClubById(sql, profile.clubId) : null;
    const mie = await avvisiConvalida(sql, context.userId);
    if (!club || !deskOf(profile, club)) return { allowed: mie.length > 0, items: mie };
    const clubId = Number(club.id);
    const owner = eTitolare(club, profile.userId);
    const rows = await sql<{
      id: number;
      submission_id: number | null;
      title: string;
      body: string;
      created_at: string;
      read: boolean | string;
      link: string;
    }>`
      select n.id, n.submission_id, n.title, n.body, n.link,
             to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
             exists(
               select 1 from notification_reads r
               where r.notification_id = n.id and r.user_id = ${context.userId}
             ) as read
      from notifications n
      where n.club_id = ${clubId}
        and (n.audience = 'staff' or (${owner} and n.audience = 'owner'))
          and not exists (select 1 from notification_reads h where h.notification_id = n.id and h.user_id = ${context.userId} and h.nascosto)
      order by n.created_at desc
      limit 80
    `;
    return {
      allowed: true,
      items: [...mie, ...rows.map((row) => ({
        id: Number(row.id),
        submissionId: Number(row.submission_id ?? 0),
        title: row.title,
        body: row.body,
        createdAt: row.created_at,
        read: letto(row.read),
        kind: "scheda" as const,
        nota: null,
        divingNome: "",
        persona: "",
        link: row.link ?? "",
      }))],
    };
  });

async function avvisiConvalida(sql: Sql, userId: string): Promise<Notice[]> {
  const rows = await sql<{
    id: number;
    title: string;
    body: string;
    created_at: string;
    read: boolean | string;
    convalida_id: number;
    stato: string;
    from_name: string;
  }>`
    select n.id, n.title, n.body,
           to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
           exists(
             select 1 from notification_reads r
             where r.notification_id = n.id and r.user_id = ${userId}
           ) as read,
           v.id as convalida_id, v.stato, v.from_name
    from notifications n
    join logbook_convalide v on v.notification_id = n.id
    where n.user_id = ${userId} and n.title = 'Convalida immersione'
      and not exists (select 1 from notification_reads h where h.notification_id = n.id and h.user_id = ${userId} and h.nascosto)
    order by n.created_at desc
    limit 20
  `;
  return rows.map((row) => ({
    id: Number(row.id),
    submissionId: 0,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    read: letto(row.read),
    kind: "convalida" as const,
    nota: null,
    divingNome: "",
    persona: row.from_name,
    shareStato: row.stato,
    convalidaId: Number(row.convalida_id),
  }));
}

export const markNoticeRead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Avviso non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    if (!(await vedeAvviso(sql, context.userId, data.id))) throw new Error("Avviso non valido.");
    await sql`
      insert into notification_reads (notification_id, user_id)
      values (${data.id}, ${context.userId})
      on conflict (notification_id, user_id) do nothing
    `;
    return { ok: true };
  });

/** Avvisi visti nella pagina Avvisi (sua scelta del 15/12/2026): si segnano letti da soli, tranne quelli «Da fare». */
export const markNoticesSeen = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = (input as { ids?: unknown } | null)?.ids;
    const ids = Array.isArray(raw) ? [...new Set(raw.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 300) : [];
    return { ids };
  })
  .handler(async ({ context, data }): Promise<{ segnati: number }> => {
    const sql = await getSql();
    let segnati = 0;
    for (const id of data.ids) {
      if (!(await vedeAvviso(sql, context.userId, id))) continue;
      await sql`
        insert into notification_reads (notification_id, user_id)
        values (${id}, ${context.userId})
        on conflict (notification_id, user_id) do nothing
      `;
      segnati += 1;
    }
    return { segnati };
  });

// Il logbook (immersioni, condivisioni e convalide, importa ed esporta, foto e note a voce) stava qui:
// ora sta in logbook.functions.ts (2/1/2027, pacchetto F).

export type Brevetto = {
  id: number;
  titolo: string;
  ente: string;
  livello: string;
  numero: string;
  rilascio: string;
  scadenza: string;
  note: string;
  profondita: string;
  fileName: string;
  fileType: string;
  hasFile: boolean;
};

export type Pezzo = {
  id: number;
  nome: string;
  marca: string;
  matricola: string;
  collaudo: string;
  scadenza: string;
  note: string;
};

export type ScadenzaPersonale = {
  kind: "brevetto" | "attrezzo" | "medico" | "assicurazione" | "socio";
  id: number;
  titolo: string;
  scadenza: string;
};

type StoredFile = { name: string; type: string; data: string };
type FileAction = "keep" | "clear" | "replace";

export function asFlag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1 || value === "1";
}

function readDay(value: unknown, label: string): string {
  const day = asText(value).slice(0, 10);
  if (!day) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Controlla la data: ${label}.`);
  return day;
}

export function readStoredFile(value: unknown): StoredFile {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const type = asText(raw.type);
  const data = asText(raw.data);
  const allowed = type === "image/jpeg" || type === "image/png" || type === "image/webp" || type === "application/pdf";
  if (!allowed || !data.startsWith(`data:${type}`) || data.length > 2_200_000) {
    throw new Error("Usa una foto o un PDF, entro 1,5 MB.");
  }
  return { name: asText(raw.name).trim().slice(0, 80) || "documento", type, data };
}

export function readClosedFile(value: unknown): StoredFile {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const type = asText(raw.type);
  const data = asText(raw.data);
  const allowed = type === "image/jpeg" || type === "image/png" || type === "image/webp" || type === "application/pdf";
  if (!allowed || !data.startsWith("{") || data.length > 3_200_000) {
    throw new Error("Il file va chiuso sul telefono prima di salvarlo.");
  }
  return { name: asText(raw.name).trim().slice(0, 80) || "documento", type, data };
}

function metriBrevetto(value: unknown): string {
  const text = asText(value).trim();
  if (!text) return "";
  const n = metriIndicati(text);
  if (n == null) throw new Error("Indica la profondità in metri.");
  return Number.isInteger(n) ? String(n) : String(n);
}

function readBrevetto(input: unknown): {
  id: number | null;
  titolo: string;
  ente: string;
  livello: string;
  numero: string;
  rilascio: string;
  scadenza: string;
  note: string;
  profondita: string;
  fileAction: FileAction;
  file: StoredFile | null;
} {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const titolo = asText(raw.titolo).trim();
  if (!titolo) throw new Error("Indica il nome del brevetto.");
  const action = asText(raw.fileAction);
  const fileAction: FileAction = action === "clear" || action === "replace" ? action : "keep";
  return {
    id: Number.isInteger(Number(raw.id)) && Number(raw.id) > 0 ? Number(raw.id) : null,
    titolo: titolo.slice(0, 120),
    ente: asText(raw.ente).trim().slice(0, 80),
    livello: asText(raw.livello).trim().slice(0, 80),
    numero: asText(raw.numero).trim().slice(0, 80),
    ...dateDiBuonSenso(readDay(raw.rilascio, "rilascio"), readDay(raw.scadenza, "scadenza")),
    note: asText(raw.note).trim().slice(0, 1000),
    profondita: metriBrevetto(raw.profondita),
    fileAction,
    file: fileAction === "replace" ? readClosedFile(raw.file) : null,
  };
}

function readPezzo(input: unknown): {
  id: number | null;
  nome: string;
  marca: string;
  matricola: string;
  collaudo: string;
  scadenza: string;
  note: string;
} {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const nome = asText(raw.nome).trim();
  if (!nome) throw new Error("Indica il nome del pezzo.");
  return {
    id: Number.isInteger(Number(raw.id)) && Number(raw.id) > 0 ? Number(raw.id) : null,
    nome: nome.slice(0, 120),
    marca: asText(raw.marca).trim().slice(0, 80),
    matricola: asText(raw.matricola).trim().slice(0, 80),
    collaudo: readDay(raw.collaudo, "collaudo"),
    scadenza: readDay(raw.scadenza, "scadenza"),
    note: asText(raw.note).trim().slice(0, 1000),
  };
}

function dayOrEmpty(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

export const listBrevetti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Brevetto[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{
      id: number;
      titolo: string;
      ente: string;
      livello: string;
      numero: string;
      rilascio: string | null;
      scadenza: string | null;
      note: string;
      profondita_m: string;
      file_name: string;
      file_type: string;
      has_file: boolean | string;
    }>`
      select id, titolo, ente, livello, numero, rilascio::text as rilascio, scadenza::text as scadenza,
             note, profondita_m, file_name, file_type, (file_data <> '') as has_file
      from brevetti
      where user_id = ${context.userId}
      order by scadenza nulls last, titolo
      limit 200
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      titolo: row.titolo,
      ente: row.ente,
      livello: row.livello,
      numero: row.numero,
      rilascio: dayOrEmpty(row.rilascio),
      scadenza: dayOrEmpty(row.scadenza),
      note: row.note,
      profondita: row.profondita_m ?? "",
      fileName: row.file_name,
      fileType: row.file_type,
      hasFile: asFlag(row.has_file),
    }));
  });

export const getBrevettoFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Brevetto non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<StoredFile> => {
    const sql = await getSql();
    const rows = await sql<{ file_name: string; file_type: string; file_data: string }>`
      select file_name, file_type, file_data
      from brevetti
      where id = ${data.id} and user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row?.file_data) throw new Error("Nessun documento allegato.");
    return { name: row.file_name, type: row.file_type, data: row.file_data };
  });

export const saveBrevetto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => readBrevetto(input))
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rilascio = data.rilascio || null;
    const scadenza = data.scadenza || null;
    if (data.id) {
      const owned = await sql<{ id: number }>`
        select id from brevetti where id = ${data.id} and user_id = ${context.userId}
      `;
      if (!owned[0]) throw new Error("Questo brevetto non è tuo.");
      await sql`
        update brevetti
        set titolo = ${data.titolo}, ente = ${data.ente}, livello = ${data.livello}, numero = ${data.numero},
            rilascio = ${rilascio}, scadenza = ${scadenza}, note = ${data.note}, profondita_m = ${data.profondita}, updated_at = now()
        where id = ${data.id} and user_id = ${context.userId}
      `;
      if (data.fileAction === "clear") {
        await sql`
          update brevetti set file_name = '', file_type = '', file_data = ''
          where id = ${data.id} and user_id = ${context.userId}
        `;
      } else if (data.fileAction === "replace" && data.file) {
        await sql`
          update brevetti
          set file_name = ${data.file.name}, file_type = ${data.file.type}, file_data = ${data.file.data}
          where id = ${data.id} and user_id = ${context.userId}
        `;
      }
      return { id: data.id };
    }
    const file = data.fileAction === "replace" && data.file ? data.file : { name: "", type: "", data: "" };
    const inserted = await sql<{ id: number }>`
      insert into brevetti (
        user_id, titolo, ente, livello, numero, rilascio, scadenza, note, profondita_m, file_name, file_type, file_data
      ) values (
        ${context.userId}, ${data.titolo}, ${data.ente}, ${data.livello}, ${data.numero},
        ${rilascio}, ${scadenza}, ${data.note}, ${data.profondita}, ${file.name}, ${file.type}, ${file.data}
      )
      returning id
    `;
    return { id: Number(inserted[0]?.id) };
  });

export const deleteBrevetto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Brevetto non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; cestino: number }> => {
    const sql = await getSql();
    const righe = await sql<{ titolo: string | null }>`
      select concat_ws(' · ', nullif(titolo, ''), nullif(numero, '')) as titolo from brevetti where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!righe[0]) throw new Error("Questo brevetto non è tuo.");
    const voce = await mettiNelCestino(sql, {
      userId: context.userId,
      tipo: "brevetto",
      titolo: righe[0].titolo ?? "",
      eliminatoDa: "",
      parti: [{ tabella: "brevetti", dove: (p) => `id = ${p(data.id)} and user_id = ${p(context.userId)}` }],
    });
    return { ok: true, cestino: voce.id };
  });

export const listKit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Pezzo[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{
      id: number;
      nome: string;
      marca: string;
      matricola: string;
      collaudo: string | null;
      scadenza: string | null;
      note: string;
    }>`
      select id, nome, marca, matricola, collaudo::text as collaudo, scadenza::text as scadenza, note
      from kit_personale
      where user_id = ${context.userId}
      order by scadenza nulls last, nome
      limit 200
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      marca: row.marca,
      matricola: row.matricola,
      collaudo: dayOrEmpty(row.collaudo),
      scadenza: dayOrEmpty(row.scadenza),
      note: row.note,
    }));
  });

export const saveKit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => readPezzo(input))
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const collaudo = data.collaudo || null;
    const scadenza = data.scadenza || null;
    if (data.id) {
      const owned = await sql<{ id: number }>`
        select id from kit_personale where id = ${data.id} and user_id = ${context.userId}
      `;
      if (!owned[0]) throw new Error("Questo pezzo non è tuo.");
      await sql`
        update kit_personale
        set nome = ${data.nome}, marca = ${data.marca}, matricola = ${data.matricola},
            collaudo = ${collaudo}, scadenza = ${scadenza}, note = ${data.note}, updated_at = now()
        where id = ${data.id} and user_id = ${context.userId}
      `;
      return { id: data.id };
    }
    const inserted = await sql<{ id: number }>`
      insert into kit_personale (user_id, nome, marca, matricola, collaudo, scadenza, note)
      values (${context.userId}, ${data.nome}, ${data.marca}, ${data.matricola}, ${collaudo}, ${scadenza}, ${data.note})
      returning id
    `;
    return { id: Number(inserted[0]?.id) };
  });

export const deleteKit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Pezzo non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; cestino: number }> => {
    const sql = await getSql();
    const righe = await sql<{ titolo: string | null }>`
      select concat_ws(' · ', nullif(nome, ''), nullif(marca, '')) as titolo from kit_personale where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!righe[0]) throw new Error("Questo pezzo non è tuo.");
    const voce = await mettiNelCestino(sql, {
      userId: context.userId,
      tipo: "pezzo",
      titolo: righe[0].titolo ?? "",
      eliminatoDa: "",
      parti: [{ tabella: "kit_personale", dove: (p) => `id = ${p(data.id)} and user_id = ${p(context.userId)}` }],
    });
    return { ok: true, cestino: voce.id };
  });

export type DocumentoKind = "medico" | "assicurazione";

export type Documento = {
  id: number;
  kind: DocumentoKind;
  titolo: string;
  soggetto: string;
  numero: string;
  rilascio: string;
  scadenza: string;
  note: string;
  fileName: string;
  fileType: string;
  hasFile: boolean;
};

function readDocumento(input: unknown): {
  id: number | null;
  kind: DocumentoKind;
  titolo: string;
  soggetto: string;
  numero: string;
  rilascio: string;
  scadenza: string;
  note: string;
  fileAction: FileAction;
  file: StoredFile | null;
} {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const kind = asText(raw.kind);
  if (kind !== "medico" && kind !== "assicurazione") throw new Error("Documento non valido.");
  const titolo = asText(raw.titolo).trim();
  if (!titolo) throw new Error(kind === "medico" ? "Indica il tipo di certificato." : "Indica la polizza.");
  const action = asText(raw.fileAction);
  const fileAction: FileAction = action === "clear" || action === "replace" ? action : "keep";
  return {
    id: Number.isInteger(Number(raw.id)) && Number(raw.id) > 0 ? Number(raw.id) : null,
    kind,
    titolo: titolo.slice(0, 120),
    soggetto: asText(raw.soggetto).trim().slice(0, 120),
    numero: asText(raw.numero).trim().slice(0, 80),
    ...dateDiBuonSenso(readDay(raw.rilascio, "rilascio"), readDay(raw.scadenza, "scadenza")),
    note: asText(raw.note).trim().slice(0, 1000),
    fileAction,
    file: fileAction === "replace" ? readClosedFile(raw.file) : null,
  };
}

/** Rilascio e scadenza di brevetti e documenti (25/12/2026): niente rilascio nel futuro né scadenza prima del rilascio. */
function dateDiBuonSenso(rilascio: string, scadenza: string): { rilascio: string; scadenza: string } {
  if (rilascio && rilascio.slice(0, 10) > todayRome()) throw new Error("La data di rilascio è nel futuro: controlla l'anno.");
  if (rilascio && scadenza && scadenza.slice(0, 10) < rilascio.slice(0, 10)) throw new Error("La scadenza viene prima del rilascio: controlla le date.");
  return { rilascio, scadenza };
}

export const listDocumenti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Documento[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{
      id: number;
      kind: string;
      titolo: string;
      soggetto: string;
      numero: string;
      rilascio: string | null;
      scadenza: string | null;
      note: string;
      file_name: string;
      file_type: string;
      has_file: boolean | string;
    }>`
      select id, kind, titolo, soggetto, numero, rilascio::text as rilascio, scadenza::text as scadenza,
             note, file_name, file_type, (file_data <> '') as has_file
      from documenti_personali
      where user_id = ${context.userId}
      order by scadenza nulls last, titolo
      limit 100
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      kind: row.kind === "assicurazione" ? "assicurazione" : "medico",
      titolo: row.titolo,
      soggetto: row.soggetto,
      numero: row.numero,
      rilascio: dayOrEmpty(row.rilascio),
      scadenza: dayOrEmpty(row.scadenza),
      note: row.note,
      fileName: row.file_name,
      fileType: row.file_type,
      hasFile: asFlag(row.has_file),
    }));
  });

export const getDocumentoFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Documento non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<StoredFile> => {
    const sql = await getSql();
    const rows = await sql<{ file_name: string; file_type: string; file_data: string }>`
      select file_name, file_type, file_data
      from documenti_personali
      where id = ${data.id} and user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row?.file_data) throw new Error("Nessun documento allegato.");
    return { name: row.file_name, type: row.file_type, data: row.file_data };
  });

export const saveDocumento = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => readDocumento(input))
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rilascio = data.rilascio || null;
    const scadenza = data.scadenza || null;
    if (data.id) {
      const owned = await sql<{ id: number }>`
        select id from documenti_personali where id = ${data.id} and user_id = ${context.userId} and kind = ${data.kind}
      `;
      if (!owned[0]) throw new Error("Questo documento non è tuo.");
      await sql`
        update documenti_personali
        set titolo = ${data.titolo}, soggetto = ${data.soggetto}, numero = ${data.numero},
            rilascio = ${rilascio}, scadenza = ${scadenza}, note = ${data.note}, updated_at = now()
        where id = ${data.id} and user_id = ${context.userId}
      `;
      if (data.fileAction === "clear") {
        await sql`
          update documenti_personali set file_name = '', file_type = '', file_data = ''
          where id = ${data.id} and user_id = ${context.userId}
        `;
      } else if (data.fileAction === "replace" && data.file) {
        await sql`
          update documenti_personali
          set file_name = ${data.file.name}, file_type = ${data.file.type}, file_data = ${data.file.data}
          where id = ${data.id} and user_id = ${context.userId}
        `;
      }
      return { id: data.id };
    }
    const file = data.fileAction === "replace" && data.file ? data.file : { name: "", type: "", data: "" };
    const inserted = await sql<{ id: number }>`
      insert into documenti_personali (
        user_id, kind, titolo, soggetto, numero, rilascio, scadenza, note, file_name, file_type, file_data
      ) values (
        ${context.userId}, ${data.kind}, ${data.titolo}, ${data.soggetto}, ${data.numero},
        ${rilascio}, ${scadenza}, ${data.note}, ${file.name}, ${file.type}, ${file.data}
      )
      returning id
    `;
    return { id: Number(inserted[0]?.id) };
  });

export const deleteDocumento = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Documento non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; cestino: number }> => {
    const sql = await getSql();
    const righe = await sql<{ titolo: string | null }>`
      select concat_ws(' · ', nullif(titolo, ''), nullif(soggetto, '')) as titolo from documenti_personali where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!righe[0]) throw new Error("Questo documento non è tuo.");
    const voce = await mettiNelCestino(sql, {
      userId: context.userId,
      tipo: "documento",
      titolo: righe[0].titolo ?? "",
      eliminatoDa: "",
      parti: [{ tabella: "documenti_personali", dove: (p) => `id = ${p(data.id)} and user_id = ${p(context.userId)}` }],
    });
    return { ok: true, cestino: voce.id };
  });

export type ToolFile = {
  id: number;
  titolo: string;
  fileName: string;
  fileType: string;
};

export type CheckVoce = {
  id: number;
  label: string;
  done: boolean;
};

const CHECKLIST_BASE = [
  "Maschera",
  "Boccaglio",
  "Pinne",
  "Muta",
  "Sottomuta",
  "Cappuccio",
  "Guanti",
  "Calzari",
  "GAV",
  "Erogatore",
  "Octopus",
  "Manometro",
  "Fruste",
  "Computer",
  "Zavorra",
  "Bombola",
  "Torcia",
  "Boa segnasub",
  "Mulinello e cima",
  "Coltello o cutter",
  "Lavagnetta",
  "Borsa attrezzatura",
  "Documento e brevetto",
];

async function ensureChecklist(sql: Sql, userId: string): Promise<void> {
  const existing = await sql<{ id: number }>`select id from checklist_voci where user_id = ${userId} limit 1`;
  if (existing[0]) return;
  // due richieste insieme non duplicano più la lista: il nome è unico per subacqueo (migrazione 0068)
  let position = 1;
  for (const label of CHECKLIST_BASE) {
    await sql`
      insert into checklist_voci (user_id, label, position)
      values (${userId}, ${label}, ${position})
      on conflict (user_id, lower(label)) do nothing
    `;
    position += 1;
  }
}

function vocePresente(reason: unknown): never {
  const text = reason instanceof Error ? reason.message : String(reason);
  if (/duplicate|unique|23505/i.test(text)) throw new Error("Questa voce c'è già.");
  throw reason;
}

function mapChecks(
  rows: { id: number; label: string; done: boolean | string }[],
): CheckVoce[] {
  return rows.map((row) => ({
    id: Number(row.id),
    label: row.label,
    done: asFlag(row.done),
  }));
}

export const listTools = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ToolFile[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const rows = await sql<{ id: number; titolo: string; file_name: string; file_type: string }>`
      select id, titolo, file_name, file_type
      from tool_files
      where user_id = ${context.userId}
      order by created_at desc, id desc
      limit 100
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      titolo: row.titolo,
      fileName: row.file_name,
      fileType: row.file_type,
    }));
  });

export const getToolFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("File non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<StoredFile> => {
    const sql = await getSql();
    const rows = await sql<{ file_name: string; file_type: string; file_data: string }>`
      select file_name, file_type, file_data
      from tool_files
      where id = ${data.id} and user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row?.file_data) throw new Error("File non trovato.");
    return { name: row.file_name, type: row.file_type, data: row.file_data };
  });

export const saveTool = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const file = readStoredFile(raw.file);
    const titolo = asText(raw.titolo).trim().slice(0, 120) || file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Documento";
    return { titolo, file };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    const inserted = await sql<{ id: number }>`
      insert into tool_files (user_id, titolo, file_name, file_type, file_data)
      values (${context.userId}, ${data.titolo}, ${data.file.name}, ${data.file.type}, ${data.file.data})
      returning id
    `;
    return { id: Number(inserted[0]?.id) };
  });

export const deleteTool = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("File non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true; cestino: number }> => {
    const sql = await getSql();
    const righe = await sql<{ titolo: string | null }>`
      select coalesce(nullif(titolo, ''), file_name) as titolo from tool_files where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!righe[0]) throw new Error("Questo file non è tuo.");
    const voce = await mettiNelCestino(sql, {
      userId: context.userId,
      tipo: "file",
      titolo: righe[0].titolo ?? "",
      eliminatoDa: "",
      parti: [{ tabella: "tool_files", dove: (p) => `id = ${p(data.id)} and user_id = ${p(context.userId)}` }],
    });
    return { ok: true, cestino: voce.id };
  });

export const listChecklist = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<CheckVoce[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    // Base (gratis): checklist ed esportazione del logbook sono di tutti.
    await ensureChecklist(sql, context.userId);
    const rows = await sql<{ id: number; label: string; done: boolean | string }>`
      select id, label, done
      from checklist_voci
      where user_id = ${context.userId}
      order by position, id
    `;
    return mapChecks(rows);
  });

export const saveChecklist = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const label = asText(raw.label).trim().slice(0, 80);
    if (!label) throw new Error("Scrivi la voce.");
    const id = Number(raw.id);
    return { id: Number.isInteger(id) && id > 0 ? id : null, label };
  })
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    // Base (gratis): checklist ed esportazione del logbook sono di tutti.
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (data.id) {
      const rows = await sql<{ id: number }>`
        update checklist_voci set label = ${data.label}
        where id = ${data.id} and user_id = ${context.userId}
        returning id
      `.catch(vocePresente);
      if (!rows[0]) throw new Error("Voce non trovata.");
      return { id: data.id };
    }
    const max = await sql<{ n: number }>`
      select coalesce(max(position), 0)::int as n from checklist_voci where user_id = ${context.userId}
    `;
    const inserted = await sql<{ id: number }>`
      insert into checklist_voci (user_id, label, position)
      values (${context.userId}, ${data.label}, ${Number(max[0]?.n ?? 0) + 1})
      returning id
    `.catch(vocePresente);
    return { id: Number(inserted[0]?.id) };
  });

export const toggleChecklist = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Voce non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    // Base (gratis): checklist ed esportazione del logbook sono di tutti.
    const rows = await sql<{ id: number }>`
      update checklist_voci set done = not done
      where id = ${data.id} and user_id = ${context.userId}
      returning id
    `;
    if (!rows[0]) throw new Error("Voce non trovata.");
    return { ok: true };
  });

export const deleteChecklist = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Voce non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    // Base (gratis): checklist ed esportazione del logbook sono di tutti.
    const rows = await sql<{ id: number }>`
      delete from checklist_voci where id = ${data.id} and user_id = ${context.userId} returning id
    `;
    if (!rows[0]) throw new Error("Voce non trovata.");
    return { ok: true };
  });

export const clearChecklist = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    // Base (gratis): checklist ed esportazione del logbook sono di tutti.
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    await sql`update checklist_voci set done = false where user_id = ${context.userId}`;
    return { ok: true };
  });

export const listScadenze = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ScadenzaPersonale[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile) return [];
    const cards = await sql<{ id: number; titolo: string; scadenza: string }>`
      select id, titolo, scadenza::text as scadenza
      from brevetti
      where user_id = ${context.userId} and scadenza is not null
    `;
    const gear = await sql<{ id: number; nome: string; scadenza: string }>`
      select id, nome, scadenza::text as scadenza
      from kit_personale
      where user_id = ${context.userId} and scadenza is not null
    `;
    const papers = await sql<{ id: number; kind: string; titolo: string; scadenza: string }>`
      select id, kind, titolo, scadenza::text as scadenza
      from documenti_personali
      where user_id = ${context.userId} and scadenza is not null
    `;
    const items: ScadenzaPersonale[] = [
      ...cards.map((row) => ({
        kind: "brevetto" as const,
        id: Number(row.id),
        titolo: row.titolo,
        scadenza: row.scadenza.slice(0, 10),
      })),
      ...gear.map((row) => ({
        kind: "attrezzo" as const,
        id: Number(row.id),
        titolo: row.nome,
        scadenza: row.scadenza.slice(0, 10),
      })),
      ...papers.map((row) => ({
        kind: row.kind === "assicurazione" ? ("assicurazione" as const) : ("medico" as const),
        id: Number(row.id),
        titolo: row.titolo,
        scadenza: row.scadenza.slice(0, 10),
      })),
      ...(await scadenzeSoci(sql, context.userId)),
    ];
    const oggi = new Date();
    const entro = items.filter((item) => {
      const end = new Date(`${item.scadenza}T12:00:00`).getTime();
      const days = Math.round((end - oggi.getTime()) / 86400000);
      return days <= 30;
    });
    // 26/12/2026: il promemoria parte dal server ogni mattina (avvisi-scadenze.server.ts); qui resta solo per i soci.
    const soloSoci = entro.filter((item) => item.kind === "socio");
    if (soloSoci.length) {
      const chiave = soloSoci
        .map((item) => `${item.kind}:${item.id}:${item.scadenza}`)
        .sort()
        .join("|");
      const seen = await sql<{ n: number }>`
        select count(*)::int as n from avvisi_push where user_id = ${context.userId} and chiave = ${chiave}
      `;
      if (Number(seen[0]?.n ?? 0) === 0) {
        const primo = soloSoci[0];
        const body =
          soloSoci.length === 1
            ? `${primo.titolo} scade il ${primo.scadenza.split("-").reverse().join("/")}.`
            : `${soloSoci.length} scadenze, tra cui ${primo.titolo}.`;
        await pushUsers(sql, [context.userId], "Scadenza", body, "/personale");
        await sql`
          insert into avvisi_push (user_id, chiave) values (${context.userId}, ${chiave})
          on conflict do nothing
        `;
      }
    }
    return items;
  });

export type Allievo = {
  userId: string;
  nome: string;
  cognome: string;
  telefono: string;
};

export type ScuolaAffiliata = {
  id: number;
  nome: string;
  sede: string;
  email: string;
  telefono: string;
  stato: "attiva" | "sospesa";
  allievi: number;
  schede: number;
  staff: number;
  creato: string;
  hasLogo: boolean;
  senzaTitolare: boolean;
  mezzoNautico: boolean;
  postiExtra: number;
  postiLimite: number | null;
  inProva: boolean;
};

export type DivingScelta = {
  id: number;
  nome: string;
  sede: string;
  citta: string;
  provincia: string;
  hasLogo: boolean;
  chiavePubblica: string;
  /** se tessera i soci, il sub vede la scheda socio */
  tesseraSoci: boolean;
  /** 27/12/2026: la scelta del diving in Moduli fa anche da elenco dei diving: filtro «con barca» e contatti. */
  mezzoNautico: boolean;
  email: string;
  telefono: string;
  sito: string;
};

/** I diving che un subacqueo può scegliere: attivi, che accettano i moduli, con l'abbonamento o la prova in corso. */
const DIVING_SCEGLIBILI = `c.stato = 'attiva'
         and c.accetta_moduli
         and (
           exists (
             select 1 from profiles g
             where g.role = 'piattaforma'
               and (g.user_id = c.owner_user_id or g.user_id = c.co_owner_user_id)
           )
           or (c.piano = 'active' and (c.attivo_fino is null or c.attivo_fino + $3::int >= $1::date))
           or (c.piano = 'trial' and c.prova_fino is not null and least(c.prova_fino, $2::date) + $3::int >= $1::date)
           or exists (select 1 from pagamenti pg where pg.club_id = c.id and pg.tipo in ('scuola', 'diving') and not pg.applicato and (pg.stato = 'pagato' or (pg.metodo = 'bonifico' and pg.creato_il > now() - interval '30 days')))
         )`;

/** Dove stanno i diving dell'elenco (gli stessi di `listDivingScelte`): solo quello che serve alla mappa. */
export async function luoghiDivingScelte(sql: Sql): Promise<{ id: number; citta: string; provincia: string; sede: string }[]> {
  const rows = await sql.query<{ id: number; sede: string | null; citta: string | null; provincia: string | null }>(
    `select c.id, c.sede, c.citta, c.provincia from club c where ${DIVING_SCEGLIBILI} order by c.nome, c.id`,
    [todayRome(), FINE_PROVA, GIORNI_TOLLERANZA],
  );
  return rows.map((row) => ({ id: Number(row.id), citta: row.citta ?? "", provincia: row.provincia ?? "", sede: row.sede ?? "" }));
}

export const listDivingScelte = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async (): Promise<DivingScelta[]> => {
    const sql = await getSql();
    const oggi = todayRome();
    const rows = await sql.query<{
      id: number;
      nome: string;
      sede: string;
      citta: string | null;
      provincia: string | null;
      has_logo: boolean | string | null;
      chiave_pubblica: string;
      tessera_soci: boolean | string | null;
      mezzo_nautico: boolean | string | null;
      email: string | null;
      telefono: string | null;
      sito: string | null;
    }>(
      `select c.id, c.nome, c.sede, c.citta, c.provincia, (c.logo_data is not null and c.logo_data <> '') as has_logo, c.chiave_pubblica, c.tessera_soci,
              c.mezzo_nautico, c.email, c.telefono, c.sito
       from club c
       where ${DIVING_SCEGLIBILI}
       order by c.nome, c.id`,
      [oggi, FINE_PROVA, GIORNI_TOLLERANZA],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      sede: row.sede ?? "",
      citta: row.citta ?? "",
      provincia: row.provincia ?? "",
      hasLogo: asBool(row.has_logo),
      chiavePubblica: row.chiave_pubblica ?? "",
      tesseraSoci: row.tessera_soci == null ? true : asBool(row.tessera_soci),
      mezzoNautico: asBool(row.mezzo_nautico),
      email: row.email ?? "",
      telefono: row.telefono ?? "",
      sito: row.sito ?? "",
    }));
  });

export type DivingTrovato = {
  id: number;
  nome: string;
  sede: string;
  citta: string;
  provincia: string;
  email: string;
  telefono: string;
  sito: string;
  hasLogo: boolean;
  /** 26/12/2026: Cerca diving mostra tutti, con il filtro «con barca». */
  mezzoNautico: boolean;
};

// Dal 27/12/2026 nessuna pagina la chiama più: «Cerca Diving» è entrata in Moduli (listDivingScelte).
// Resta per i telefoni che hanno ancora aperta la versione di prima; si toglie al prossimo giro di pulizia.
export const listaDivingNautici = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async (): Promise<DivingTrovato[]> => {
    const sql = await getSql();
    const oggi = todayRome();
    const rows = await sql.query<{
      id: number;
      nome: string;
      sede: string;
      citta: string;
      provincia: string;
      email: string;
      telefono: string;
      sito: string;
      has_logo: boolean | string | null;
      mezzo_nautico: boolean | string | null;
    }>(
      `select c.id, c.nome, c.sede, c.citta, c.provincia, c.email, c.telefono, c.sito,
              (c.logo_data is not null and c.logo_data <> '') as has_logo, c.mezzo_nautico
       from club c
       where ${DIVING_SCEGLIBILI}
       order by c.nome, c.id`,
      [oggi, FINE_PROVA, GIORNI_TOLLERANZA],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      sede: row.sede ?? "",
      citta: row.citta ?? "",
      provincia: row.provincia ?? "",
      email: row.email ?? "",
      telefono: row.telefono ?? "",
      sito: row.sito ?? "",
      hasLogo: asBool(row.has_logo),
      mezzoNautico: asBool(row.mezzo_nautico),
    }));
  });

export const getClubLogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const id = Number((input as { id?: unknown }).id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ data }): Promise<string | null> => {
    const sql = await getSql();
    const rows = await sql<{ logo_data: string | null }>`
      select logo_data from club where id = ${data.id} limit 1
    `;
    const dataUrl = rows[0]?.logo_data ?? "";
    return dataUrl.startsWith("data:image/") ? dataUrl : null;
  });

export const setClubLogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const logo = asText((input as { logo?: unknown }).logo).trim();
    const jpeg = logo.startsWith("data:image/jpeg;base64,");
    const png = logo.startsWith("data:image/png;base64,");
    if (logo && ((!jpeg && !png) || logo.length > 160_000)) {
      throw new Error("Il logo è troppo grande. Riprova con un'immagine più piccola.");
    }
    return { logo };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    await sql`update club set logo_data = ${data.logo || null} where id = ${club.id}`;
    return pack(sql, context.userId);
  });

export type ReportSub = {
  cognome: string;
  nome: string;
  allievo: boolean;
  didattica: string;
  livello: string;
  numero: string;
  profonditaBrevetto: string;
  autorespiratore: string;
  miscela: string;
  profondita: string;
  orarioFine: string;
};

export type ReportUscita = {
  data: string;
  localita: string;
  punto: string;
  orarioInizio: string;
  gruppi: { guida: string; passaggio: boolean; logistico?: boolean; persone: ReportSub[] }[];
};

export type ReportStaff = {
  cognome: string;
  nome: string;
  titolare: boolean;
  brevetto: "ok" | "assente" | "scaduto";
  medico: "ok" | "assente" | "scaduto";
  assicurazione: "ok" | "assente" | "scaduto";
  brevettoScadenza: string;
  medicoScadenza: string;
  assicurazioneScadenza: string;
};

export type ReportControlli = {
  centro: string;
  dal: string;
  al: string;
  oggi: string;
  uscite: ReportUscita[];
  staff: ReportStaff[];
};

function ultimaScadenza(rows: { scadenza: string | null }[]): string {
  const dates = rows.map((row) => (row.scadenza ?? "").slice(0, 10)).filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
  return dates.sort().at(-1) ?? "";
}

function oraCorta(value: string): string {
  const ora = value.slice(0, 5);
  return /^\d{2}:\d{2}$/.test(ora) ? ora : "";
}

export const reportControlli = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const dal = String(raw.dal ?? "").slice(0, 10);
    const al = String(raw.al ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dal) || !/^\d{4}-\d{2}-\d{2}$/.test(al) || al < dal) {
      throw new Error("Periodo non valido.");
    }
    return { dal, al };
  })
  .handler(async ({ context, data }): Promise<ReportControlli> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    const oggi = todayRome();
    const uscite = await sql<{
      id: number;
      data: string;
      localita: string;
      punto: string;
      orario_inizio: string;
      guida_nome: string;
      imbarcazione_id: number | null;
      responsabile: string | null;
    }>`
      select id, data::text as data, localita, punto, orario_inizio, guida_nome, imbarcazione_id, responsabile
      from uscite
      where club_id = ${club.id} and data >= ${data.dal}::date and data <= ${data.al}::date
      order by data, id
    `;
    const ids = uscite.map((row) => Number(row.id));
    const gruppiRows = ids.length
      ? await sql.query<{
          id: number;
          uscita_id: number;
          guida_nome: string;
          passaggio: boolean;
        }>(
          `select id, uscita_id, guida_nome, passaggio
           from uscita_gruppi where uscita_id = any($1::int[]) order by id`,
          [ids],
        )
      : [];
    const righeRows = ids.length
      ? await sql.query<{
          id: number;
          uscita_id: number;
          gruppo_id: number | null;
          user_id: string | null;
          cognome: string;
          nome: string;
          didattica: string;
          livello: string;
          numero_brevetto: string;
          allievo: boolean;
          orario_fine: string;
          profondita: string;
          autorespiratore: string;
          miscela: string;
          percentuale_o2: string;
          non_immerso: boolean;
        }>(
          `select id, uscita_id, gruppo_id, user_id, cognome, nome, didattica, livello, numero_brevetto, allievo,
                  orario_fine, profondita, autorespiratore, miscela, percentuale_o2, non_immerso
           from uscita_righe where uscita_id = any($1::int[]) order by cognome, nome, id`,
          [ids],
        )
      : [];
    const userIds = [...new Set(righeRows.flatMap((row) => (row.user_id ? [row.user_id] : [])))];
    const schede = userIds.length
      ? await sql.query<{ user_id: string; payload: unknown; dive_date: string | null }>(
          `select user_id, payload, dive_date::text as dive_date
           from submissions
           where club_id = $1 and status = 'inviato' and form_key = 'registro-immersione' and user_id = any($2::text[])
           order by user_id, created_at desc, id desc`,
          [club.id, userIds],
        )
      : [];
    const schedeDi = new Map<string, { payload: unknown; dive_date: string | null }[]>();
    for (const scheda of schede) {
      const lista = schedeDi.get(scheda.user_id);
      if (lista) lista.push(scheda);
      else schedeDi.set(scheda.user_id, [scheda]);
    }
    const profonditaDi = (userId: string | null, giorno: string) => {
      if (!userId) return "";
      const scheda = (schedeDi.get(userId) ?? []).find((item) => schedaCopreGiorno(item.payload, item.dive_date, giorno));
      if (!scheda) return "";
      const metri = metriIndicati(testoCampo(oggettoPayload(scheda.payload), "profondita_massima"));
      if (metri == null) return "";
      return Number.isInteger(metri) ? String(metri) : String(metri);
    };
    const persona = (row: (typeof righeRows)[number], giorno: string): ReportSub => {
      // Il Trimix porta già O2/He nel nome («Trimix 18/45»): niente O2 ripetuto.
      const trimix = /^trimix\b/i.test(row.miscela ?? "");
      const miscela = [row.miscela, row.percentuale_o2 && !trimix ? `O2 ${row.percentuale_o2}%` : ""].filter(Boolean).join(" · ");
      return {
        cognome: row.cognome,
        nome: row.nome,
        allievo: Boolean(row.allievo),
        didattica: row.didattica,
        livello: row.livello,
        numero: row.numero_brevetto,
        profonditaBrevetto: profonditaDi(row.user_id, giorno),
        autorespiratore: row.autorespiratore,
        // era a bordo ma non è entrato in acqua (gruppo 2, 18/12/2026)
        miscela: row.non_immerso ? "Non si è immerso" : miscela,
        profondita: row.profondita,
        orarioFine: oraCorta(row.orario_fine),
      };
    };
    const reportUscite: ReportUscita[] = uscite.map((uscita) => {
      const giorno = uscita.data.slice(0, 10);
      const gruppi = gruppiRows.filter((gruppo) => Number(gruppo.uscita_id) === Number(uscita.id));
      const righe = righeRows.filter((riga) => Number(riga.uscita_id) === Number(uscita.id));
      const assegnate = new Set<number>();
      const voci: ReportUscita["gruppi"] = gruppi.map((gruppo) => {
        const sue = righe.filter((riga) => Number(riga.gruppo_id) === Number(gruppo.id));
        for (const riga of sue) assegnate.add(Number(riga.id));
        return {
          // senza guida in acqua: nel report va il responsabile dell'uscita (legge 70, art. 12 c.3)
          guida: gruppo.passaggio && uscita.responsabile ? `Responsabile: ${uscita.responsabile}` : gruppo.guida_nome || (gruppo.passaggio ? "" : uscita.guida_nome),
          passaggio: Boolean(gruppo.passaggio),
          logistico: Boolean(gruppo.passaggio) && uscita.imbarcazione_id != null,
          persone: sue.map((riga) => persona(riga, giorno)),
        };
      });
      const orfane = righe.filter((riga) => !assegnate.has(Number(riga.id))).map((riga) => persona(riga, giorno));
      if (orfane.length) {
        if (voci[0]) voci[0].persone.push(...orfane);
        else voci.push({ guida: uscita.guida_nome, passaggio: !uscita.guida_nome, persone: orfane });
      } else if (!voci.length) {
        voci.push({ guida: uscita.guida_nome, passaggio: !uscita.guida_nome, persone: [] });
      }
      return {
        data: giorno,
        localita: uscita.localita,
        punto: uscita.punto,
        orarioInizio: oraCorta(uscita.orario_inizio),
        gruppi: voci,
      };
    });
    const persone = await sql<{ user_id: string; nome: string; cognome: string; titolare: boolean | string | null }>`
      select p.user_id, p.nome, p.cognome,
        (p.user_id = c.owner_user_id or p.user_id = c.co_owner_user_id) as titolare
      from profiles p
      join club c on c.id = ${club.id}
      where p.user_id = c.owner_user_id
         or p.user_id = c.co_owner_user_id
         -- lo staff a terra non va in acqua: niente brevetto, medico e polizza nel report
         or exists (select 1 from staff_membri m where m.club_id = c.id and m.user_id = p.user_id and m.ruolo <> 'terra')
      order by titolare desc, p.cognome, p.nome
    `;
    const staffIds = persone.map((person) => person.user_id).filter(Boolean);
    const docs = staffIds.length
      ? await sql.query<DocRow>(
          `select user_id, kind, scadenza::text as scadenza
           from documenti_personali
           where kind in ('medico', 'assicurazione') and user_id = any($1::text[])`,
          [staffIds],
        )
      : [];
    const brevetti = staffIds.length
      ? await sql.query<{ user_id: string; scadenza: string | null }>(
          `select user_id, scadenza::text as scadenza from brevetti where user_id = any($1::text[])`,
          [staffIds],
        )
      : [];
    const staff: ReportStaff[] = persone.map((person) => {
      const suoiDoc = (kind: string) => docs.filter((row) => row.user_id === person.user_id && row.kind === kind);
      const sueCarte = brevetti.filter((row) => row.user_id === person.user_id);
      const medico = suoiDoc("medico");
      const polizza = suoiDoc("assicurazione");
      return {
        cognome: person.cognome,
        nome: person.nome,
        titolare: asBool(person.titolare),
        brevetto: statoCaricato(sueCarte, oggi),
        medico: statoCaricato(medico, oggi),
        assicurazione: statoCaricato(polizza, oggi),
        brevettoScadenza: ultimaScadenza(sueCarte),
        medicoScadenza: ultimaScadenza(medico),
        assicurazioneScadenza: ultimaScadenza(polizza),
      };
    });
    return { centro: club.nome, dal: data.dal, al: data.al, oggi, uscite: reportUscite, staff };
  });

export const listStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MembroStaff[]> => {
    const sql = await getSql();
    const profile = await requireStaff(sql, context.userId);
    if (!profile.clubId) throw new Error("Questo account non è collegato a un diving.");
    const club = await loadClubById(sql, profile.clubId);
    const rows = await sql<{ user_id: string; nome: string; cognome: string; telefono: string; ruolo: string | null }>`
      select p.user_id, p.nome, p.cognome, p.telefono, m.ruolo
      from staff_membri m
      join profiles p on p.user_id = m.user_id
      where m.club_id = ${profile.clubId}
      order by p.cognome, p.nome
    `;
    return rows.map((row) => {
      const titolare = club ? eTitolare(club, row.user_id) : false;
      return {
        userId: row.user_id,
        nome: row.nome,
        cognome: row.cognome,
        telefono: row.telefono,
        // il titolare e il secondo titolare possono sempre fare da guida
        ruolo: !titolare && row.ruolo === "terra" ? "terra" : "guida",
        titolare,
      };
    });
  });

export type RuoloStaff = "guida" | "terra";

export type MembroStaff = Allievo & { ruolo: RuoloStaff; titolare: boolean };

/** Uscite dal giorno di oggi in poi in cui questa persona guida un gruppo. */
async function usciteFutureDaGuida(sql: Sql, clubId: number, userId: string): Promise<number> {
  const rows = await sql<{ n: number }>`
    select count(distinct u.id)::int as n
    from uscite u
    join uscita_gruppi g on g.uscita_id = u.id
    where u.club_id = ${clubId}
      and g.guida_user_id = ${userId}
      and u.data >= ${todayRome()}
  `;
  return Number(rows[0]?.n ?? 0);
}

/** Vero se nello staff di questo diving la persona è «staff a terra» (e non titolare). */
export async function eStaffTerra(sql: Sql, clubId: number, userId: string): Promise<boolean> {
  const rows = await sql<{ n: number }>`
    select count(*)::int as n
    from staff_membri m
    where m.club_id = ${clubId} and m.user_id = ${userId} and m.ruolo = 'terra'
      and not exists (
        select 1 from club c
        where c.id = ${clubId} and (c.owner_user_id = ${userId} or c.co_owner_user_id = ${userId})
      )
  `;
  return Number(rows[0]?.n ?? 0) > 0;
}

// il titolare sceglie se una persona dello staff fa la guida o è staff a terra (sua richiesta del 20/12/2026)
export const impostaRuoloStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const userId = asText(raw.userId).trim();
    const ruolo = asText(raw.ruolo).trim();
    if (!userId) throw new Error("Persona non valida.");
    if (ruolo !== "guida" && ruolo !== "terra") throw new Error("Ruolo non valido.");
    // soloConta: prima di spostarla, il titolare vede quante uscite in programma guida
    return { userId, ruolo: ruolo as RuoloStaff, soloConta: raw.soloConta === true };
  })
  .handler(async ({ context, data }): Promise<{ ruolo: RuoloStaff; usciteFuture: number }> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    if (data.ruolo === "terra" && eTitolare(club, data.userId)) throw new Error("Il titolare può sempre fare da guida.");
    if (data.soloConta) {
      return { ruolo: data.ruolo, usciteFuture: await usciteFutureDaGuida(sql, Number(club.id), data.userId) };
    }
    const fatti = await sql<{ user_id: string }>`
      update staff_membri set ruolo = ${data.ruolo}
      where club_id = ${club.id} and user_id = ${data.userId}
      returning user_id
    `;
    if (!fatti.length) throw new Error("Questa persona non è nello staff.");
    // Lo staff a terra non tiene la chiave delle schede mediche (25/12/2026).
    if (data.ruolo === "terra") await sql`delete from chiavi_centro_staff where club_id = ${club.id} and user_id = ${data.userId}`;
    const usciteFuture = data.ruolo === "terra" ? await usciteFutureDaGuida(sql, Number(club.id), data.userId) : 0;
    return { ruolo: data.ruolo, usciteFuture };
  });

// il titolare toglie una guida dal suo staff (sua richiesta del 15/12/2026)
export const togliDalloStaff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const userId = String((input as { userId?: unknown } | null)?.userId ?? "").trim();
    if (!userId) throw new Error("Guida non valida.");
    return { userId };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    if (data.userId === context.userId || eTitolare(club, data.userId)) throw new Error("Un titolare non si toglie da qui.");
    const tolti = await sql<{ user_id: string }>`
      delete from staff_membri where club_id = ${club.id} and user_id = ${data.userId}
      returning user_id
    `;
    if (!tolti.length) throw new Error("Questa persona non è nello staff.");
    await sql`delete from chiavi_centro_staff where club_id = ${club.id} and user_id = ${data.userId}`;
    const profilo = await loadProfile(sql, data.userId);
    if (profilo && profilo.role === "istruttore" && profilo.clubId === Number(club.id)) {
      // se è staff anche di un altro diving resta lì, altrimenti torna subacqueo
      const altro = await sql<{ club_id: number }>`
        select club_id from staff_membri where user_id = ${data.userId} order by club_id limit 1
      `;
      if (altro[0]) {
        await sql`update profiles set club_id = ${altro[0].club_id} where user_id = ${data.userId}`;
      } else {
        const sub = nascitaSub(todayRome());
        await sql`
          update profiles
          set role = 'subacqueo', ruolo = 'sub', club_id = null, piano = ${sub.piano}, prova_fino = ${sub.provaFino || null}
          where user_id = ${data.userId}
        `;
      }
    }
    return { ok: true };
  });

const NASCONDI_COPIA = new Set(["password", "token", "accessToken", "refreshToken", "idToken"]);

function citaTabella(table: string) {
  if (!/^[a-z_]+$/.test(table)) throw new Error("Tabella non prevista.");
  return `"${table}"`;
}

async function leggiTabella(
  sql: Sql,
  table: string,
  nascondi: Set<string> = NASCONDI_COPIA,
  da = 0,
  limite: number | null = null,
): Promise<{ [key: string]: string | number | boolean | null }[]> {
  const nome = `public.${citaTabella(table)}`;
  const found = await sql<{ ok: string | null }>`select to_regclass(${nome}) as ok`;
  if (!found[0]?.ok) return [];
  const pagina = limite == null ? "" : ` order by t.ctid offset ${Math.max(0, Math.floor(da))} limit ${Math.max(1, Math.floor(limite))}`;
  const rows = await sql.query<{ r: { [key: string]: unknown } | null }>(`select to_jsonb(t) as r from ${citaTabella(table)} t${pagina}`);
  return rows.map((row) => {
    const value = { ...(row.r ?? {}) };
    for (const key of nascondi) delete value[key];
    const piano: { [key: string]: string | number | boolean | null } = {};
    for (const [key, item] of Object.entries(value)) {
      if (item == null) piano[key] = null;
      else if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") piano[key] = item;
      else piano[key] = JSON.stringify(item);
    }
    return piano;
  });
}

function testoCopia(value: unknown) {
  return value == null ? "" : String(value);
}

const TABELLE_DATABASE = [
  "user",
  "account",
  "profiles",
  "club",
  "submissions",
  "notifications",
  "notification_reads",
  "brevetti",
  "kit_personale",
  "documenti_personali",
  "logbook_entries",
  "logbook_photos",
  "logbook_voice",
  "logbook_specie",
  "logbook_condivisioni",
  "scubadex_viste",
  "scubadex_proprie",
  "catalogo_foto",
  "platform",
  "staff_membri",
  "affiliazioni",
  "uscite",
  "uscita_righe",
  "uscita_gruppi",
  "imbarcazioni",
  "privacy_accettazioni",
  "scheda_aperture",
  "scheda_modifiche",
  "scheda_versioni",
  // le dichiarazioni di recesso mandate dall’app (migrations/0102)
  "recessi",
  "guida_accettazioni",
  "responsabilita_accettazioni",
  "accettazioni_legali",
  "titolare_trattamento",
  "chiusure_scuola",
  "avvisi_push",
  "soci",
  "soci_attivita",
  "soci_attivita_iscrizioni",
  "soci_documenti",
  "soci_comunicazioni",
  "soci_comunicazioni_destinatari",
  "soci_comunicazioni_file",
  "tool_files",
  "checklist_voci",
] as const;

// Le password (anche cifrate) non escono mai nel backup del gestore (18/12/2026).
const NASCONDI_DATABASE = new Set(["accessToken", "refreshToken", "idToken", "token", "password"]);

export type DatabaseGestore = {
  esportatoIl: string;
  conteggi: { [tabella: string]: number };
  tabelle: { [tabella: string]: { [key: string]: string | number | boolean | null }[] };
};

// Vercel non lascia passare risposte oltre 4,5 MB: ogni pezzo resta ben sotto (27/12/2026, prima era 6.000.000).
// Una riga sola più grande di così parte comunque da sola.
const PEZZO_DATABASE = 3_000_000;

export const scaricaDatabaseGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as { tabella?: unknown; da?: unknown }) : {};
    const tabella = asText(raw.tabella).trim();
    const da = Number(raw.da ?? 0);
    if (tabella && !TABELLE_DATABASE.includes(tabella as (typeof TABELLE_DATABASE)[number])) throw new Error("Tabella non prevista.");
    if (!Number.isInteger(da) || da < 0) throw new Error("Punto non valido.");
    return { tabella, da };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    if (!data.tabella) {
      return { tipo: "indice" as const, esportatoIl: new Date().toISOString(), tabelle: [...TABELLE_DATABASE] };
    }
    let limite = 40;
    for (;;) {
      const righe = await leggiTabella(sql, data.tabella, NASCONDI_DATABASE, data.da, limite);
      const peso = JSON.stringify(righe).length;
      if (righe.length <= 1 || peso <= PEZZO_DATABASE) {
        return {
          tipo: "pezzo" as const,
          righe,
          prossimo: data.da + righe.length,
          finito: righe.length < limite,
        };
      }
      limite = Math.floor(limite / 2);
    }
  });

function citaColonna(name: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error("Colonna non prevista.");
  return `"${name}"`;
}

type ColonnaDatabase = { name: string; dataType: string; udt: string };
type RigaDatabase = { [key: string]: string | number | boolean | null };

function rimappaTesto(value: string, mappa: Map<string, string>): string {
  const diretto = mappa.get(value);
  if (diretto) return diretto;
  const pezzo = value.trim();
  if ((pezzo.startsWith("{") || pezzo.startsWith("[")) && pezzo.length > 2) {
    try {
      return JSON.stringify(rimappaJson(JSON.parse(pezzo), mappa));
    } catch {
      return value;
    }
  }
  return value;
}

function rimappaJson(value: unknown, mappa: Map<string, string>): unknown {
  if (typeof value === "string") return rimappaTesto(value, mappa);
  if (Array.isArray(value)) return value.map((item) => rimappaJson(item, mappa));
  if (value && typeof value === "object") {
    const out: { [key: string]: unknown } = {};
    for (const [key, item] of Object.entries(value)) out[key] = rimappaJson(item, mappa);
    return out;
  }
  return value;
}

function rimappaRiga(row: RigaDatabase, mappa: Map<string, string>): RigaDatabase {
  const out: RigaDatabase = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = typeof value === "string" ? rimappaTesto(value, mappa) : value;
  }
  return out;
}

async function colonneDatabase(sql: Sql, table: string): Promise<ColonnaDatabase[]> {
  const rows = await sql.query<{ column_name: string; data_type: string; udt_name: string }>(
    "select column_name, data_type, udt_name from information_schema.columns where table_schema = 'public' and table_name = $1 order by ordinal_position",
    [table],
  );
  return rows.map((row) => ({ name: row.column_name, dataType: row.data_type, udt: row.udt_name }));
}

async function chiaveDatabase(sql: Sql, table: string): Promise<string[]> {
  const rows = await sql.query<{ name: string }>(
    `select a.attname as name
     from pg_index i
     join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
     where i.indrelid = $1::regclass and i.indisprimary
     order by array_position(i.indkey, a.attnum)`,
    [`public.${citaTabella(table)}`],
  );
  return rows.map((row) => row.name);
}

function castDatabase(col: ColonnaDatabase) {
  if (col.dataType === "jsonb") return "::jsonb";
  if (col.dataType === "json") return "::json";
  if (col.dataType === "date") return "::date";
  if (col.dataType === "timestamp with time zone") return "::timestamptz";
  if (col.dataType === "timestamp without time zone") return "::timestamp";
  if (col.udt === "_text") return "::text[]";
  return "";
}

function valoreDatabase(col: ColonnaDatabase, raw: string | number | boolean | null) {
  if (typeof raw === "string" && raw.trim() === "" && castDatabase(col)) return null;
  if ((col.dataType === "jsonb" || col.dataType === "json") && raw != null && typeof raw !== "string") return JSON.stringify(raw);
  if (col.udt === "_text" && typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : raw;
    } catch {
      return raw;
    }
  }
  return raw;
}

async function importaTabella(sql: Sql, table: string, righe: RigaDatabase[]) {
  if (!righe.length) return 0;
  const colonne = await colonneDatabase(sql, table);
  if (!colonne.length) return 0;
  const chiave = await chiaveDatabase(sql, table);
  const note = new Set(colonne.map((col) => col.name));
  // Gli account già presenti non si toccano mai da un backup (18/12/2026): utenti esistenti non si sovrascrivono
  // e a chi ha già un accesso non si aggiunge un altro modo di entrare. Serve solo a rimettere chi non c'è più.
  const soloNuovi = table === "user" || table === "account";
  const conAccesso = table === "account"
    ? new Set((await sql.query<{ userId: string }>(`select distinct "userId" from "account"`)).map((row) => String(row.userId)))
    : new Set<string>();
  let scritte = 0;
  for (const row of righe) {
    if (table === "account" && conAccesso.has(testoCopia(row.userId))) continue;
    const usate = colonne.filter((col) => col.name in row && note.has(col.name) && !(table === "account" && col.name === "password"));
    if (!usate.length) continue;
    const params = usate.map((col) => valoreDatabase(col, row[col.name] ?? null));
    const values = usate.map((col, index) => `$${index + 1}${castDatabase(col)}`).join(", ");
    const presenti = new Set(usate.map((col) => col.name));
    const pk = chiave.filter((nome) => presenti.has(nome));
    const aggiornabili = usate.filter((col) => !pk.includes(col.name));
    const conflict = pk.length
      ? aggiornabili.length && !soloNuovi
        ? ` on conflict (${pk.map(citaColonna).join(", ")}) do update set ${aggiornabili.map((col) => `${citaColonna(col.name)} = excluded.${citaColonna(col.name)}`).join(", ")}`
        : ` on conflict (${pk.map(citaColonna).join(", ")}) do nothing`
      : "";
    await sql.query(
      `insert into ${citaTabella(table)} (${usate.map((col) => citaColonna(col.name)).join(", ")}) values (${values})${conflict}`,
      params,
    );
    scritte += 1;
  }
  const seriali = await sql.query<{ column_name: string }>(
    "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and column_default like 'nextval%'",
    [table],
  );
  for (const col of seriali) {
    await sql.query(
      `select setval(pg_get_serial_sequence($1, $2), greatest(coalesce((select max(${citaColonna(col.column_name)}) from ${citaTabella(table)}), 1), 1), true)`,
      [`public.${table}`, col.column_name],
    );
  }
  return scritte;
}

export const caricaDatabaseGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const body = oggettoCopia(input);
    const tabella = testoCopia(body?.tabella);
    const ammesse = new Set<string>(TABELLE_DATABASE);
    if (!body || !ammesse.has(tabella) || !Array.isArray(body.righe)) throw new Error("Questo non è il file del database completo.");
    const righe = body.righe.filter((row): row is RigaDatabase => Boolean(oggettoCopia(row)));
    const utenti = Array.isArray(body.utenti)
      ? body.utenti.filter((row): row is RigaDatabase => Boolean(oggettoCopia(row))).map((row) => ({ id: testoCopia(row.id), email: testoCopia(row.email) }))
      : [];
    return { tabella, righe, utenti };
  })
  .handler(async ({ context, data }): Promise<{ scritte: number }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const esistenti = await sql.query<{ id: string; email: string }>(`select "id", "email" from "user"`);
    const perMail = new Map(esistenti.map((row) => [row.email.trim().toLowerCase(), row.id]));
    const mappa = new Map<string, string>();
    for (const row of data.utenti) {
      const email = row.email.trim().toLowerCase();
      const gia = email ? perMail.get(email) : undefined;
      if (row.id && gia && gia !== row.id) mappa.set(row.id, gia);
    }
    const righe = data.righe
      .filter((row) => !(data.tabella === "user" && mappa.has(testoCopia(row.id))))
      .filter((row) => !(data.tabella === "account" && mappa.has(testoCopia(row.userId))))
      .map((row) => rimappaRiga(row, mappa));
    try {
      const scritte = await importaTabella(sql, data.tabella, righe);
      return { scritte };
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Caricamento non riuscito.";
      throw new Error(`Caricamento fermo su ${data.tabella}. ${message}`);
    }
  });

export type ModuloMancante = {
  chiave: string;
  formKey: string;
  data: string;
  autore: string;
  soggetto: string;
};

function oggettoCopia(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function giornoCopia(value: unknown): string {
  const text = testoCopia(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function secondoCopia(value: unknown): string {
  const text = testoCopia(value).trim();
  if (!text) return "";
  const time = Date.parse(text);
  if (Number.isNaN(time)) return text.slice(0, 19);
  return new Date(time).toISOString().slice(0, 19);
}

function istanteCopia(value: unknown): string {
  const text = testoCopia(value).trim();
  if (!text) return "";
  const time = Date.parse(text);
  if (Number.isNaN(time)) return "";
  return new Date(time).toISOString();
}

function payloadJson(value: unknown): string {
  const text = payloadCopia(value);
  if (!text) return "{}";
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return "{}";
    return text;
  } catch {
    return "{}";
  }
}

function ordinaCopia(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordinaCopia);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    out[key] = ordinaCopia((value as Record<string, unknown>)[key]);
  }
  return out;
}

function payloadCopia(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "string") {
    try {
      return JSON.stringify(ordinaCopia(JSON.parse(value)));
    } catch {
      return value;
    }
  }
  return JSON.stringify(ordinaCopia(value));
}

function firmaModulo(row: Record<string, unknown>, clubOk?: Set<number>): string {
  const club = Number(row.club_id);
  const clubNelFile = !clubOk || (Number.isInteger(club) && club > 0 && clubOk.has(club));
  return [
    testoCopia(row.form_key),
    testoCopia(row.subject_name).trim(),
    giornoCopia(row.dive_date),
    testoCopia(row.status),
    clubNelFile ? testoCopia(row.club_id) : "",
    secondoCopia(row.created_at),
    payloadCopia(row.payload),
  ].join("\u0001");
}

function leggiModuloCopia(value: unknown): Record<string, unknown> | null {
  const row = oggettoCopia(value);
  if (!row) return null;
  const formKey = testoCopia(row.form_key).trim();
  const status = testoCopia(row.status).trim();
  if (!formKey || (status !== "bozza" && status !== "inviato")) return null;
  return row;
}

async function clubPresenti(sql: Sql, moduli: unknown[]): Promise<Set<number>> {
  const ids = [...new Set(moduli.flatMap((item) => {
    const row = leggiModuloCopia(item);
    const id = Number(row?.club_id);
    return Number.isInteger(id) && id > 0 ? [id] : [];
  }))];
  if (!ids.length) return new Set();
  const trovati = await sql.query<{ id: number }>(`select id from club where id = any($1::int[])`, [ids]);
  return new Set(trovati.map((row) => Number(row.id)));
}

export const confrontaModuliUtente = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = oggettoCopia(input);
    const userId = testoCopia(raw?.userId).trim();
    const origineId = testoCopia(raw?.origineId).trim();
    const moduli = Array.isArray(raw?.moduli) ? raw.moduli : null;
    if (!userId || !moduli) throw new Error("Dati mancanti.");
    if (moduli.length > 2000) throw new Error("Il file ha troppi moduli.");
    return { userId, origineId, moduli };
  })
  .handler(async ({ context, data }): Promise<ModuloMancante[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const profilo = await loadProfile(sql, data.userId);
    if (!profilo) throw new Error("Account non trovato.");
    const presenti = await sql<{
      id: number;
      user_id: string;
      form_key: string;
      subject_name: string;
      dive_date: string | null;
      status: string;
      club_id: number | null;
      created_at: string;
      payload: unknown;
    }>`
      select id, user_id, form_key, subject_name, dive_date::text as dive_date, status, club_id,
             to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at, payload
      from submissions
      where user_id = ${data.userId}
    `;
    const firme = new Set(presenti.map((row) => firmaModulo(row)));
    const idPresenti = new Set(presenti.map((row) => Number(row.id)));
    const clubOk = await clubPresenti(sql, data.moduli);
    const mancanti: ModuloMancante[] = [];
    data.moduli.forEach((item, index) => {
      const row = leggiModuloCopia(item);
      if (!row) return;
      const origine = testoCopia(row.user_id);
      if (data.origineId && origine && origine !== data.origineId) return;
      const id = Number(row.id);
      if (Number.isInteger(id) && id > 0 && idPresenti.has(id)) return;
      if (firme.has(firmaModulo(row, clubOk))) return;
      const giorno = giornoCopia(row.dive_date) || giornoCopia(row.created_at);
      mancanti.push({
        chiave: String(index),
        formKey: testoCopia(row.form_key),
        data: giorno,
        autore: testoCopia(row.author_name),
        soggetto: testoCopia(row.subject_name),
      });
    });
    return mancanti;
  });

export const ripristinaModuliUtente = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = oggettoCopia(input);
    const userId = testoCopia(raw?.userId).trim();
    const moduli = Array.isArray(raw?.moduli) ? raw.moduli : null;
    if (!userId || !moduli || !moduli.length) throw new Error("Seleziona almeno un modulo.");
    if (moduli.length > 200) throw new Error("Ripristina al massimo 200 moduli per volta.");
    return { userId, moduli };
  })
  .handler(async ({ context, data }): Promise<{ ripristinati: number }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const profilo = await loadProfile(sql, data.userId);
    if (!profilo) throw new Error("Account non trovato.");
    const presenti = await sql<{
      id: number;
      form_key: string;
      subject_name: string;
      dive_date: string | null;
      status: string;
      club_id: number | null;
      created_at: string;
      payload: unknown;
    }>`
      select id, form_key, subject_name, dive_date::text as dive_date, status, club_id,
             to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at, payload
      from submissions
      where user_id = ${data.userId}
    `;
    const firme = new Set(presenti.map((row) => firmaModulo(row)));
    const idPresenti = new Set(presenti.map((row) => Number(row.id)));
    const clubOk = await clubPresenti(sql, data.moduli);
    let ripristinati = 0;
    for (const item of data.moduli) {
      const row = leggiModuloCopia(item);
      if (!row) continue;
      const id = Number(row.id);
      if (Number.isInteger(id) && id > 0 && idPresenti.has(id)) continue;
      const firma = firmaModulo(row, clubOk);
      if (firme.has(firma)) continue;
      const clubId = Number(row.club_id);
      const destinazione = Number.isInteger(clubId) && clubOk.has(clubId) ? clubId : null;
      const autore = testoCopia(row.author_name).trim() || `${profilo.cognome} ${profilo.nome}`.trim() || "Modulo";
      const soggetto = testoCopia(row.subject_name).trim() || "Modulo";
      const creato = istanteCopia(row.created_at);
      const aggiornato = istanteCopia(row.updated_at) || creato;
      const letto = istanteCopia(row.letto_il);
      const payload = payloadJson(row.payload);
      await sql`
        insert into submissions (user_id, author_name, form_key, subject_name, dive_date, status, payload, club_id, created_at, updated_at, letto_il)
        values (
          ${data.userId},
          ${autore.slice(0, 160)},
          ${testoCopia(row.form_key).slice(0, 80)},
          ${soggetto.slice(0, 160)},
          ${giornoCopia(row.dive_date) || null},
          ${testoCopia(row.status)},
          ${payload}::jsonb,
          ${destinazione},
          coalesce(${creato || null}::timestamptz, now()),
          coalesce(${aggiornato || null}::timestamptz, now()),
          ${letto || null}::timestamptz
        )
      `;
      firme.add(firma);
      ripristinati += 1;
    }
    return { ripristinati };
  });

export type AccountGestore = {
  id: string;
  email: string;
  nome: string;
  cognome: string;
  ruoloApp: string;
  ruolo: string;
  piano: string;
  provaFino: string;
  scuolaId: number | null;
  scuola: string;
  senzaProfilo: boolean;
};

export type DivingPiano = {
  id: number;
  nome: string;
  piano: string;
  provaFino: string;
  stato: string;
  mezzoNautico: boolean;
  /** Data in cui il diving ha caricato il PDF firmato delle clausole, vuota se manca. */
  clausoleFirmate: string;
  attivoFino: string;
};

export const elencoAbbonamenti = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ account: AccountGestore[]; diving: DivingPiano[] }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const account = await sql<{
      id: string;
      email: string;
      nome: string | null;
      cognome: string | null;
      ruolo_app: string | null;
      ruolo: string | null;
      piano: string | null;
      prova_fino: string | null;
      scuola_id: number | null;
      scuola: string | null;
    }>`
      select u.id, u.email, p.nome, p.cognome, p.role as ruolo_app, p.ruolo, p.piano,
             p.prova_fino::text as prova_fino, p.club_id as scuola_id, c.nome as scuola
      from "user" u
      left join profiles p on p.user_id = u.id
      left join club c on c.id = p.club_id
      order by (p.ruolo is null) desc, p.cognome nulls last, u.email
    `;
    const diving = await sql<{ id: number; nome: string; piano: string | null; prova_fino: string | null; attivo_fino: string | null; stato: string; mezzo_nautico: boolean | string | null; clausole: string | null }>`
      select id, nome, piano, prova_fino::text as prova_fino, attivo_fino::text as attivo_fino, stato, mezzo_nautico,
             (select to_char(max(a.caricato_il) at time zone 'Europe/Rome', 'DD/MM/YYYY') from approvazioni_clausole a where a.club_id = club.id) as clausole
      from club
      order by nome, id
    `;
    return {
      account: account.map((row) => ({
        id: row.id,
        email: row.email,
        nome: row.nome ?? "",
        cognome: row.cognome ?? "",
        ruoloApp: row.ruolo_app ?? "",
        ruolo: row.ruolo ?? "",
        piano: row.piano ?? "",
        provaFino: row.prova_fino ?? "",
        scuolaId: row.scuola_id == null ? null : Number(row.scuola_id),
        scuola: row.scuola ?? "",
        senzaProfilo: row.ruolo_app == null,
      })),
      diving: diving.map((row) => ({
        id: Number(row.id),
        nome: row.nome,
        piano: row.piano ?? "",
        provaFino: row.prova_fino ?? "",
        stato: row.stato,
        mezzoNautico: row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico),
        clausoleFirmate: row.clausole ?? "",
        attivoFino: (row.attivo_fino ?? "").slice(0, 10),
      })),
    };
  });

export const scaricaDatiAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ nome: string; cognome: string; email: string; ruolo: string; registrato: string; stato: "attivo" | "trial" | "scaduto" }[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const oggi = todayRome();
    const rows = await sql<{
      email: string;
      nome: string | null;
      cognome: string | null;
      ruolo_app: string | null;
      ruolo: string | null;
      piano: string | null;
      prova_fino: string | null;
      creato: string;
      scuola_piano: string | null;
      scuola_prova: string | null;
    }>`
      select u.email, p.nome, p.cognome, p.role as ruolo_app, p.ruolo, p.piano,
             p.prova_fino::text as prova_fino,
             to_char(u."createdAt", 'YYYY-MM-DD') as creato,
             c.piano as scuola_piano, c.prova_fino::text as scuola_prova
      from "user" u
      left join profiles p on p.user_id = u.id
      left join club c on c.id = p.club_id
      order by u."createdAt", u.email
    `;
    return rows.map((row) => ({
      nome: row.nome ?? "",
      cognome: row.cognome ?? "",
      email: row.email,
      ruolo: etichettaRuoloAccount(row.ruolo_app, row.ruolo),
      registrato: (row.creato ?? "").slice(0, 10),
      stato: statoAccount({
        oggi,
        ruoloApp: row.ruolo_app ?? "",
        ruolo: row.ruolo ?? "",
        piano: row.piano ?? "",
        provaFino: (row.prova_fino ?? "").slice(0, 10),
        scuolaPiano: row.scuola_piano ?? "",
        scuolaProva: (row.scuola_prova ?? "").slice(0, 10),
      }),
    }));
  });

function etichettaRuoloAccount(ruoloApp: string | null, ruolo: string | null): string {
  if (ruoloApp === "piattaforma") return "Gestore";
  if (ruolo === "sub") return "Subacqueo";
  if (ruolo === "staff") return "Staff";
  if (ruolo === "titolare") return "Titolare";
  return "";
}

function statoAccount(input: {
  oggi: string;
  ruoloApp: string;
  ruolo: string;
  piano: string;
  provaFino: string;
  scuolaPiano: string;
  scuolaProva: string;
}): "attivo" | "trial" | "scaduto" {
  if (input.ruoloApp === "piattaforma") return "attivo";
  if (input.ruolo === "sub") {
    if (input.piano === "pro") return "attivo";
    if (input.piano === "trial" && entroProva(input.oggi, input.provaFino)) return "trial";
    return "scaduto";
  }
  if (input.ruolo === "staff" || input.ruolo === "titolare") {
    if (input.scuolaPiano === "active") return "attivo";
    if (input.scuolaPiano === "trial" && entroProva(input.oggi, input.scuolaProva)) return "trial";
    return "scaduto";
  }
  return "scaduto";
}

export const impostaAccountAbbonamento = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = asText(raw.id).trim();
    const ruolo = asText(raw.ruolo);
    const piano = asText(raw.piano);
    const provaFino = asText(raw.provaFino).slice(0, 10);
    const scuolaId = Number(raw.scuolaId);
    if (!id) throw new Error("Account mancante.");
    if (ruolo !== "sub" && ruolo !== "staff" && ruolo !== "titolare") throw new Error("Scegli sub, staff o titolare.");
    if (provaFino && !/^\d{4}-\d{2}-\d{2}$/.test(provaFino)) throw new Error("Data non valida.");
    if (ruolo === "staff" && piano) throw new Error("Lo staff non ha un piano proprio.");
    if (ruolo === "sub" && piano !== "trial" && piano !== "free" && piano !== "pro") throw new Error("Scegli trial, free o pro.");
    if (ruolo === "staff" && (!Number.isInteger(scuolaId) || scuolaId <= 0)) throw new Error("Scegli il diving dello staff.");
    return { id, ruolo, piano, provaFino, scuolaId: Number.isInteger(scuolaId) && scuolaId > 0 ? scuolaId : 0 };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const presenti = await sql<{ user_id: string; role: string }>`select user_id, role from profiles where user_id = ${data.id}`;
    if (!presenti[0]) throw new Error("Questo account non ha un profilo. Non ne creo uno nuovo.");
    if (presenti[0].role === "piattaforma") throw new Error("Il gestore è esente. Non ha una scadenza.");
    if (data.ruolo === "sub") {
      const rows = await sql<{ user_id: string }>`
        update profiles
        set ruolo = 'sub', piano = ${data.piano}, prova_fino = ${data.provaFino || null}
        where user_id = ${data.id}
        returning user_id
      `;
      if (!rows[0]) throw new Error("Account non aggiornato.");
      return { ok: true };
    }
    if (data.ruolo === "staff") {
      await assertPostoStaff(sql, data.scuolaId, data.id);
      const rows = await sql<{ user_id: string }>`
        with scelto as (
          select id from club where id = ${data.scuolaId}
        ),
        upd as (
          update profiles
          set ruolo = 'staff', piano = null, prova_fino = null, club_id = (select id from scelto)
          where user_id = ${data.id}
            and exists (select 1 from scelto)
          returning user_id, club_id
        )
        insert into staff_membri (user_id, club_id)
        select user_id, club_id from upd
        on conflict do nothing
        returning user_id
      `;
      if (!rows[0]) {
        const gia = await sql<{ user_id: string }>`
          select user_id from profiles where user_id = ${data.id} and ruolo = 'staff' and club_id = ${data.scuolaId}
        `;
        if (!gia[0]) throw new Error("Account non aggiornato. La scuola non c'è, non ho cambiato nulla.");
      }
      return { ok: true };
    }
    if (data.scuolaId) {
      const scuole = await sql<{ id: number }>`select id from club where id = ${data.scuolaId}`;
      if (!scuole[0]) throw new Error("Scuola non trovata. Non ho cambiato l'account.");
    }
    const rows = await sql<{ user_id: string }>`
      update profiles
      set ruolo = 'titolare',
          piano = null,
          prova_fino = null,
          club_id = coalesce(${data.scuolaId || null}, club_id)
      where user_id = ${data.id}
      returning user_id
    `;
    if (!rows[0]) throw new Error("Account non aggiornato.");
    return { ok: true };
  });

export const impostaPianoDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    const piano = asText(raw.piano);
    const provaFino = asText(raw.provaFino).slice(0, 10);
    const attivoFino = asText(raw.attivoFino).slice(0, 10);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    if (piano !== "trial" && piano !== "active" && piano !== "sospeso") throw new Error("Scegli trial, active o sospeso.");
    if (provaFino && !/^\d{4}-\d{2}-\d{2}$/.test(provaFino)) throw new Error("Data non valida.");
    // 25/12/2026: un piano attivo senza data non scadrebbe mai.
    if (piano === "active" && !/^\d{4}-\d{2}-\d{2}$/.test(attivoFino)) throw new Error("Per il piano attivo scrivi fino a quando vale.");
    return { id, piano, provaFino, attivoFino };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    if (data.piano === "active") {
      // Termini 18.3: un diving passa ad «active» solo con il PDF firmato delle clausole.
      const prima = await sql<{ piano: string | null }>`select piano from club where id = ${data.id}`;
      const firmate = await sql<{ id: number }>`select id from approvazioni_clausole where club_id = ${data.id} limit 1`;
      if (prima[0]?.piano !== "active" && firmate.length === 0) {
        throw new Error("Prima il diving deve caricare il PDF firmato delle clausole (Profilo, Dati del diving).");
      }
    }
    const rows = await sql<{ id: number }>`
      update club
      set piano = ${data.piano}, prova_fino = ${data.provaFino || null},
          attivo_fino = case when ${data.piano} = 'active' then ${data.attivoFino || null}::date else attivo_fino end
      where id = ${data.id}
      returning id
    `;
    if (!rows[0]) throw new Error("Diving non aggiornato.");
    return { ok: true };
  });

export const listScuole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ScuolaAffiliata[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{
      id: number;
      nome: string;
      sede: string;
      email: string;
      telefono: string;
      stato: string;
      allievi: number;
      schede: number;
      staff: number;
      creato: string;
      has_logo: boolean | string | null;
      senza_titolare: boolean | string | null;
      mezzo_nautico: boolean | string | null;
      posti_extra: number | null;
      posti_limite: number | null;
      piano: string | null;
      prova_fino: string | null;
    }>`
      select c.id, c.nome, c.sede, c.piano, c.prova_fino::text as prova_fino, c.email, c.telefono, c.stato,
             to_char(c.creato_il, 'YYYY-MM-DD') as creato,
             (c.logo_data is not null and c.logo_data <> '') as has_logo,
             (c.owner_user_id is null and c.co_owner_user_id is null) as senza_titolare,
             c.mezzo_nautico, (select count(*)::int from club_posti_extra x where x.club_id = c.id and x.fino >= current_date) as posti_extra, c.posti_limite,
             (select count(distinct s.user_id)::int from submissions s join profiles p on p.user_id = s.user_id where s.club_id = c.id and s.status = 'inviato' and p.role = 'subacqueo') as allievi,
             (select count(*)::int from submissions s where s.club_id = c.id and s.status = 'inviato') as schede,
             (select count(*)::int from staff_membri m where m.club_id = c.id and m.user_id is distinct from c.owner_user_id and m.user_id is distinct from c.co_owner_user_id) as staff
      from club c
      order by c.creato_il desc, c.id desc
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      sede: row.sede,
      email: row.email,
      telefono: row.telefono,
      stato: row.stato === "sospesa" ? "sospesa" : "attiva",
      allievi: Number(row.allievi ?? 0),
      schede: Number(row.schede ?? 0),
      staff: Number(row.staff ?? 0),
      creato: row.creato,
      hasLogo: asBool(row.has_logo),
      senzaTitolare: asBool(row.senza_titolare),
      mezzoNautico: row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico),
      postiExtra: Number(row.posti_extra ?? 0),
      postiLimite: row.posti_limite == null ? null : Number(row.posti_limite),
      inProva: provaClubAperta({ piano: row.piano, prova_fino: row.prova_fino }, todayRome()),
    }));
  });

export const openOwnDiving = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const nome = asText(raw.nome).trim().slice(0, 120);
    const sede = asText(raw.sede).trim().slice(0, 160);
    if (nome.length < 2) throw new Error("Indica il nome del diving.");
    return { nome, sede };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const profile = await loadProfile(sql, context.userId);
    if (!profile) throw new Error("Completa prima il profilo.");
    if (!profile.clubId) {
      const id = await openSchool(sql, context.userId, data.nome, data.sede);
      await sql`update profiles set club_id = ${id} where user_id = ${context.userId}`;
    }
    return pack(sql, context.userId);
  });

export const setScuolaStato = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const raw = input as Record<string, unknown>;
    const id = Number(raw.id);
    const stato = asText(raw.stato);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    if (stato !== "attiva" && stato !== "sospesa") throw new Error("Stato non valido.");
    return { id, stato };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const club = await loadClubById(sql, data.id);
    if (!club) throw new Error("Diving non trovato.");
    await sql`update club set stato = ${data.stato} where id = ${data.id}`;
    return { ok: true };
  });

export const eliminaScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const club = await loadClubById(sql, data.id);
    if (!club) throw new Error("Diving non trovato.");
    const staff = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri
      where club_id = ${data.id}
        and user_id is distinct from ${club.owner_user_id}
        and user_id is distinct from ${club.co_owner_user_id}
    `;
    if (Number(staff[0]?.n ?? 0) > 0) throw new Error("Questa scuola ha dello staff. Non si cancella finché ci sono guide.");
    const orfana = !club.owner_user_id && !club.co_owner_user_id;
    const richieste = await sql<{ id: number }>`
      select id from chiusure_scuola where club_id = ${data.id} and stato = 'in-attesa' limit 1
    `;
    if (!richieste[0] && !orfana) throw new Error("Nessuna richiesta di chiusura da questa scuola.");
    // Tutto in una sola istruzione e nel cestino per 30 giorni (25/12/2026): o si toglie tutto o niente,
    // e il gestore può rimettere il diving com'era. I profili tornano subacquei come prima.
    const c = data.id;
    const io = await loadProfile(sql, context.userId);
    const uscite = (p: (v: unknown) => string) => `uscita_id in (select id from uscite where club_id = ${p(c)})`;
    const schede = (p: (v: unknown) => string) => `submission_id in (select id from submissions where club_id = ${p(c)})`;
    const chi = (p: (v: unknown) => string) =>
      `p.club_id = ${p(c)} or p.user_id = ${p(club.owner_user_id ?? "")} or p.user_id = ${p(club.co_owner_user_id ?? "")}`;
    await mettiNelCestino(sql, {
      userId: context.userId,
      clubId: c,
      tipo: "diving",
      titolo: club.nome ?? "",
      eliminatoDa: [io?.nome, io?.cognome].filter(Boolean).join(" "),
      parti: [
        { tabella: "notification_reads", dove: (p) => `notification_id in (select id from notifications where club_id = ${p(c)})` },
        { tabella: "notifications", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "scheda_aperture", dove: schede },
        { tabella: "scheda_modifiche", dove: schede },
        { tabella: "scheda_versioni", dove: schede },
        { tabella: "submissions", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "uscita_appello", dove: uscite },
        { tabella: "uscita_righe", dove: uscite },
        { tabella: "uscita_gruppi", dove: uscite },
        { tabella: "verbali_uscita_versioni", dove: uscite },
        { tabella: "verbali_uscita", dove: uscite },
        { tabella: "uscite", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "imbarcazioni", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "staff_membri", dove: (p) => `club_id = ${p(c)}` },
        { tabella: "club", dove: (p) => `id = ${p(c)}` },
        { tabella: "chiusure_scuola", dove: (p) => `club_id = ${p(c)}` },
      ],
      foto: [{ chiave: "_profili", select: (p) => `select p.user_id, p.role, p.club_id from profiles p where ${chi(p)}` }],
      extra: [
        (p) => `update profiles p
          set role = case
                when p.role = 'piattaforma' then 'piattaforma'
                when exists (select 1 from staff_membri m where m.user_id = p.user_id and m.club_id <> ${p(c)}) then 'istruttore'
                else 'subacqueo'
              end,
              club_id = (
                select m.club_id from staff_membri m
                where m.user_id = p.user_id and m.club_id <> ${p(c)}
                order by m.club_id
                limit 1
              )
          where ${chi(p)}
          returning 1`,
      ],
    });
    return { ok: true };
  });

export const tieniScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number }>`
      update chiusure_scuola set stato = 'tenuta'
      where club_id = ${data.id} and stato = 'in-attesa'
      returning id
    `;
    if (!rows[0]) throw new Error("Nessuna richiesta di chiusura da questa scuola.");
    return { ok: true };
  });

export type RichiestaMezzo = { id: number; nome: string; sede: string };

export const listRichiesteMezzo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<RichiestaMezzo[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number; nome: string; sede: string }>`
      select id, nome, sede from club
      where mezzo_richiesto = true and mezzo_nautico = false
      order by id desc
    `;
    return rows.map((row) => ({ id: Number(row.id), nome: row.nome, sede: row.sede }));
  });

export const chiediMezzoNautico = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare può chiedere il mezzo nautico.");
    if (club.mezzo_nautico == null ? true : asBool(club.mezzo_nautico)) throw new Error("Questo diving ha già il mezzo nautico.");
    if (asBool(club.mezzo_richiesto)) throw new Error("Richiesta già inviata.");
    await sql`update club set mezzo_richiesto = true where id = ${club.id}`;
    const titolo = "Richiesta mezzo nautico";
    const corpo = `${club.nome} · ${profile.nome} ${profile.cognome}`.replace(/\s+/g, " ").trim();
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id, affiliazione_id)
      values (null, ${titolo}, ${corpo}, 'piattaforma', null, ${context.userId}, null)
    `;
    const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
    await pushUsers(sql, gestori.map((row) => row.user_id), titolo, corpo, "/");
    return { ok: true };
  });

export const confermaMezzoNautico = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number }>`
      update club set mezzo_nautico = true, mezzo_richiesto = false
      where id = ${data.id} and mezzo_nautico = false
      returning id
    `;
    if (!rows[0]) throw new Error("Nessuna scuola da sbloccare.");
    return { ok: true };
  });

export const impostaMezzoNautico = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const id = Number(raw.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Diving non valido.");
    if (raw.attivo !== true && raw.attivo !== false) throw new Error("Scelta non valida.");
    return { id, attivo: raw.attivo === true };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number }>`
      update club set mezzo_nautico = ${data.attivo}, mezzo_richiesto = false
      where id = ${data.id}
      returning id
    `;
    if (!rows[0]) throw new Error("Diving non trovato.");
    return { ok: true };
  });

export type ChiusuraScuola = {
  id: number;
  clubId: number;
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  scuola: string;
  creato: string;
};

export const listChiusure = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ChiusuraScuola[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{
      id: number;
      club_id: number;
      nome: string;
      cognome: string;
      telefono: string;
      email: string;
      scuola: string;
      creato: string;
    }>`
      select id, club_id, nome, cognome, telefono, email, scuola, to_char(creato_il, 'YYYY-MM-DD') as creato
      from chiusure_scuola
      where stato = 'in-attesa'
      order by id desc
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      clubId: Number(row.club_id),
      nome: row.nome,
      cognome: row.cognome,
      telefono: row.telefono,
      email: row.email,
      scuola: row.scuola,
      creato: row.creato,
    }));
  });

export const updateCodiceGestore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
    const codice = asText((input as Record<string, unknown>).codice).trim().slice(0, 40);
    if (codice.length < 8) throw new Error("Il codice gestore deve avere almeno 8 caratteri.");
    return { codice };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    await sql`update platform set codice = ${data.codice} where id = 1`;
    return { ok: true };
  });

export type Affiliazione = {
  id: number;
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  divingNome: string;
  sede: string;
  codiceFiscale: string;
  divingEmail: string;
  divingTelefono: string;
  stato: "in-attesa" | "codice-inviato" | "accettata";
  codice: string | null;
  creato: string;
  anagraficaNota: NotaAnagrafica | null;
  mezzoNautico: boolean | null;
};

function mailValida(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readAffiliazione(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Dati mancanti.");
  const raw = input as Record<string, unknown>;
  const nome = asText(raw.nome).trim().slice(0, 80);
  const cognome = asText(raw.cognome).trim().slice(0, 80);
  const telefono = asText(raw.telefono).trim().slice(0, 40);
  const email = asText(raw.email).trim().slice(0, 120);
  const divingNome = asText(raw.divingNome).trim().slice(0, 120);
  const sede = asText(raw.sede).trim().slice(0, 160);
  const codiceFiscale = asText(raw.codiceFiscale).trim().slice(0, 20);
  const divingEmail = asText(raw.divingEmail).trim().slice(0, 120);
  const divingTelefono = asText(raw.divingTelefono).trim().slice(0, 40);
  if (!nome) throw new Error("Il nome è obbligatorio.");
  if (!cognome) throw new Error("Il cognome è obbligatorio.");
  if (telefono.replace(/\D/g, "").length < 8) throw new Error("Il cellulare è obbligatorio.");
  if (!mailValida(email)) throw new Error("La mail è obbligatoria.");
  if (divingNome.length < 2) throw new Error("Il nome del diving è obbligatorio.");
  if (sede.length < 5) throw new Error("L'indirizzo del diving è obbligatorio.");
  if (codiceFiscale.replace(/\s/g, "").length < 11) throw new Error("Il codice fiscale del diving è obbligatorio.");
  if (divingEmail && !mailValida(divingEmail)) throw new Error("La mail del diving non è valida.");
  if (raw.mezzoNautico !== true && raw.mezzoNautico !== false) throw new Error("Scegli se il centro ha un mezzo nautico.");
  return {
    nome,
    cognome,
    telefono,
    email,
    divingNome,
    sede,
    codiceFiscale,
    divingEmail,
    divingTelefono,
    anagrafica: notaAnagrafica(raw.anagrafica),
    mezzoNautico: raw.mezzoNautico === true,
  };
}

function mapAffiliazione(row: {
  id: number;
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  diving_nome: string;
  sede: string;
  codice_fiscale: string;
  diving_email: string;
  diving_telefono: string;
  stato: string;
  codice: string | null;
  creato: string;
  anagrafica_nota: string | null;
  mezzo_nautico: boolean | string | null;
}): Affiliazione {
  const stato = row.stato === "codice-inviato" || row.stato === "accettata" ? row.stato : "in-attesa";
  return {
    id: Number(row.id),
    nome: row.nome,
    cognome: row.cognome,
    telefono: row.telefono,
    email: row.email,
    divingNome: row.diving_nome,
    sede: row.sede,
    codiceFiscale: row.codice_fiscale,
    divingEmail: row.diving_email,
    divingTelefono: row.diving_telefono,
    stato,
    codice: row.codice,
    creato: row.creato,
    anagraficaNota: leggiNotaAnagrafica(row.anagrafica_nota),
    mezzoNautico: row.mezzo_nautico == null ? null : asBool(row.mezzo_nautico),
  };
}

const AFFILIA_FIELDS = `
  id, nome, cognome, telefono, email, diving_nome, sede, codice_fiscale, diving_email, diving_telefono, stato, codice,
  anagrafica_nota, mezzo_nautico,
  to_char(creato_il, 'YYYY-MM-DD') as creato
`;

export const chiediAffiliazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => readAffiliazione(input))
  .handler(async ({ context, data }): Promise<Affiliazione> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile || profile.role === "piattaforma") throw new Error("Il gestore apre il diving da Gestione.");
    if (profile.role === "scuola") throw new Error("Sei già titolare di un diving.");
    const open = await sql<{ id: number }>`
      select id from affiliazioni
      where user_id = ${context.userId} and stato <> 'accettata'
      limit 1
    `;
    if (open[0]) throw new Error("Hai già una richiesta in attesa.");
    const rows = await sql<{ id: number }>`
      insert into affiliazioni (
        user_id, nome, cognome, telefono, email, diving_nome, sede, codice_fiscale, diving_email, diving_telefono, anagrafica_nota, mezzo_nautico
      ) values (
        ${context.userId}, ${data.nome}, ${data.cognome}, ${data.telefono}, ${data.email},
        ${data.divingNome}, ${data.sede}, ${data.codiceFiscale}, ${data.divingEmail}, ${data.divingTelefono},
        ${JSON.stringify(data.anagrafica)}, ${data.mezzoNautico}
      )
      returning id
    `;
    await sql`
      update profiles
      set nome = ${data.nome}, cognome = ${data.cognome}, telefono = ${data.telefono}
      where user_id = ${context.userId}
    `;
    const saved = await sql.query<Parameters<typeof mapAffiliazione>[0]>(
      `select ${AFFILIA_FIELDS} from affiliazioni where id = $1`,
      [rows[0]?.id],
    );
    const item = saved[0] ? mapAffiliazione(saved[0]) : null;
    if (!item) throw new Error("Richiesta non salvata.");
    const avviso = await sql<RigaAvviso>`
      select id, user_id, nome, cognome, diving_nome, anagrafica_nota, stato
      from affiliazioni where id = ${item.id}
    `;
    if (avviso[0]) {
      await inserisciAvvisoPiattaforma(sql, avviso[0]);
      await inserisciAvvisoEsito(sql, avviso[0], false);
    }
    const gestori = await sql<{ user_id: string }>`select user_id from profiles where role = 'piattaforma'`;
    await pushUsers(
      sql,
      gestori.map((row) => row.user_id),
      "Nuova richiesta di affiliazione",
      `${data.nome} ${data.cognome} vuole aprire ${data.divingNome}. ${testoNotaAnagrafica(data.anagrafica)}`,
      "/",
    );
    return item;
  });

export const miaAffiliazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Affiliazione | null> => {
    const sql = await getSql();
    const rows = await sql.query<Parameters<typeof mapAffiliazione>[0]>(
      `select ${AFFILIA_FIELDS} from affiliazioni where user_id = $1 order by id desc limit 1`,
      [context.userId],
    );
    return rows[0] ? mapAffiliazione(rows[0]) : null;
  });

export const listAffiliazioni = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Affiliazione[]> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql.query<Parameters<typeof mapAffiliazione>[0]>(
      `select ${AFFILIA_FIELDS} from affiliazioni where stato <> 'accettata' order by id desc`,
    );
    return rows.map(mapAffiliazione);
  });

export const inviaCodiceAffiliazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = Number((input as { id?: unknown } | null)?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Richiesta non valida.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<Affiliazione> => {
    const sql = await getSql();
    await requirePlatform(sql, context.userId);
    const rows = await sql<{ id: number; stato: string; codice: string | null }>`
      select id, stato, codice from affiliazioni where id = ${data.id}
    `;
    const row = rows[0];
    if (!row || row.stato === "accettata") throw new Error("Richiesta non trovata.");
    let codice = row.codice ?? "";
    let appena = false;
    if (!codice) {
      codice = await uniqueCode(sql, "titolare");
      const clash = await sql<{ n: number }>`
        select count(*)::int as n from affiliazioni where lower(codice) = lower(${codice})
      `;
      if (Number(clash[0]?.n ?? 0) > 0) codice = await uniqueCode(sql, "titolare");
      await sql`
        update affiliazioni set codice = ${codice}, stato = 'codice-inviato' where id = ${data.id}
      `;
      appena = true;
    }
    const avviso = await sql<RigaAvviso>`
      select id, user_id, nome, cognome, diving_nome, anagrafica_nota, stato
      from affiliazioni where id = ${data.id}
    `;
    if (avviso[0]) {
      await inserisciAvvisoEsito(sql, avviso[0], true);
      if (appena) {
        await pushUsers(
          sql,
          [avviso[0].user_id],
          "Codice pronto",
          "Il gestore ha preparato il codice. Inseriscilo dal Profilo.",
          "/notifiche",
        );
      }
    }
    const saved = await sql.query<Parameters<typeof mapAffiliazione>[0]>(
      `select ${AFFILIA_FIELDS} from affiliazioni where id = $1`,
      [data.id],
    );
    if (!saved[0]) throw new Error("Richiesta non trovata.");
    return mapAffiliazione(saved[0]);
  });

export const riscattaAffiliazione = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const codice = asText((input as { codice?: unknown } | null)?.codice).trim().slice(0, 40);
    if (codice.length < 6) throw new Error("Inserisci il codice.");
    return { codice };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    if (!profile || profile.role === "piattaforma") throw new Error("Il gestore apre il diving da Gestione.");
    if (profile.role === "scuola") throw new Error("Sei già titolare di un diving.");
    const rows = await sql<{
      id: number;
      user_id: string;
      diving_nome: string;
      sede: string;
      codice_fiscale: string;
      diving_email: string;
      diving_telefono: string;
      nome: string;
      cognome: string;
      telefono: string;
      mezzo_nautico: boolean | string | null;
    }>`
      select id, user_id, diving_nome, sede, codice_fiscale, diving_email, diving_telefono, nome, cognome, telefono, mezzo_nautico
      from affiliazioni
      where lower(codice) = lower(${data.codice}) and stato = 'codice-inviato'
      limit 1
    `;
    const row = rows[0];
    if (!row || row.user_id !== context.userId) throw new Error("Codice non valido.");
    const staff = await uniqueCode(sql, "staff");
    const owner = await uniqueCode(sql, "owner");
    const allievi = await uniqueCode(sql, "allievi");
    const nato = nascitaDiving(todayRome());
    const created = await sql<{ id: number }>`
      insert into club (
        nome, codice_fiscale, sede, email, telefono, codice_staff, codice_proprietario, codice_allievi, owner_user_id, stato, piano, prova_fino, mezzo_nautico
      ) values (
        ${row.diving_nome}, ${row.codice_fiscale}, ${row.sede}, ${row.diving_email}, ${row.diving_telefono},
        ${staff}, ${owner}, ${allievi}, ${context.userId}, 'attiva', ${nato.piano || null}, ${nato.provaFino || null},
        ${row.mezzo_nautico == null ? true : asBool(row.mezzo_nautico)}
      )
      returning id
    `;
    const clubId = Number(created[0]?.id);
    if (!clubId) throw new Error("Non riesco ad aprire il diving.");
    await sql`
      update profiles
      set role = 'scuola', club_id = ${clubId}, nome = ${row.nome}, cognome = ${row.cognome}, telefono = ${row.telefono},
          ruolo = 'titolare', piano = null, prova_fino = null
      where user_id = ${context.userId}
    `;
    await sql`update affiliazioni set stato = 'accettata' where id = ${row.id}`;
    const avviso = await sql<RigaAvviso>`
      select id, user_id, nome, cognome, diving_nome, anagrafica_nota, stato
      from affiliazioni where id = ${row.id}
    `;
    if (avviso[0]) await inserisciAvvisoEsito(sql, avviso[0], true);
    return pack(sql, context.userId);
  });

export const accettaAccordo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare accetta l'accordo.");
    await sql`
      update club set accordo_version = ${ACCORDO_VERSION}, accordo_at = now() where id = ${club.id}
    `;
    return pack(sql, context.userId);
  });

export const salvaChiaveScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const pubblica = asText((input as { pubblica?: unknown } | null)?.pubblica).trim();
    if (pubblica.length < 40 || pubblica.length > 400) throw new Error("Chiave non valida.");
    return { pubblica };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare registra la chiave.");
    if (club.chiave_pubblica) throw new Error("La chiave c'è già. Sul telefono nuovo inserisci il codice di recupero.");
    await requireCodiceRecupero(sql, context.userId);
    await sql`update club set chiave_pubblica = ${data.pubblica} where id = ${club.id}`;
    return pack(sql, context.userId);
  });

/** 25/12/2026: chi tiene la chiave del diving deve avere il codice di recupero, sennò perdendo il telefono le schede non si aprono più. */
async function requireCodiceRecupero(sql: Sql, userId: string): Promise<void> {
  const copia = await sql<{ n: number }>`select count(*)::int as n from chiavi_copia where user_id = ${userId}`;
  if (Number(copia[0]?.n ?? 0) === 0) throw new Error("Prima salva il tuo codice di recupero (Profilo, Sicurezza e privacy). Senza, se perdi il telefono i moduli sanitari non si aprono più.");
}

type BustaScheda = { id: number; cifrato: string };

function leggiBuste(raw: Record<string, unknown>): { buste: BustaScheda[]; altre: BustaAltra[] } {
  const list = Array.isArray(raw.buste) ? raw.buste : [];
  if (list.length > 500) throw new Error("Troppi moduli da richiudere.");
  const buste = list.map((item) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const id = Number(row.id);
    const cifrato = asText(row.cifrato).trim();
    if (!Number.isInteger(id) || id <= 0 || !cifrato.startsWith("{") || cifrato.length > 400000) throw new Error("Un modulo non è stato richiuso.");
    return { id, cifrato };
  });
  const elenco = Array.isArray(raw.altre) ? raw.altre : [];
  if (elenco.length > 5000) throw new Error("Troppi moduli da richiudere.");
  const altre = elenco.map((item) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const chiave = asText(row.chiave).trim();
    const cifrato = asText(row.cifrato).trim();
    if (!/^(s|v):/.test(chiave) || chiave.length > 200 || !cifrato.startsWith("{") || cifrato.length > 1_500_000) throw new Error("Un modulo non è stato richiuso.");
    return { chiave, cifrato };
  });
  return { buste, altre };
}

/** Richiude tutte le schede del diving con una chiave nuova (passaggio di proprietà o cambio chiave). Le vecchie buste dello staff non valgono più. */
async function richiudiScuola(sql: Sql, clubId: number, pubblica: string, buste: BustaScheda[], altre: BustaAltra[]): Promise<void> {
  const attese = await sql<{ id: number; payload: unknown }>`
    select id, payload from submissions
    where club_id = ${clubId} and coalesce(payload->>'cifrato', '') <> ''
  `;
  const ids = new Set(attese.map((row) => Number(row.id)));
  if (ids.size !== buste.length || buste.some((busta) => !ids.has(busta.id))) {
    throw new Error("Manca un modulo da richiudere. Non ho cambiato niente.");
  }
  const altreAttese = new Set((await busteAltreScuola(sql, clubId)).map((busta) => busta.chiave));
  if (altreAttese.size !== altre.length || altre.some((busta) => !altreAttese.has(busta.chiave))) {
    throw new Error("Manca un modulo da richiudere. Non ho cambiato niente.");
  }
  await scriviBusteAltre(sql, altre);
  for (const busta of buste) {
    const row = attese.find((item) => Number(item.id) === busta.id);
    const payload = asPayload(row?.payload);
    payload.cifrato = busta.cifrato;
    await sql`update submissions set payload = ${JSON.stringify(payload)}::jsonb where id = ${busta.id} and club_id = ${clubId}`;
  }
  await sql`update club set chiave_pubblica = ${pubblica} where id = ${clubId}`;
  await sql`delete from chiavi_centro_staff where club_id = ${clubId}`;
}

/** Prima di passare il diving: la chiave personale della persona scelta, e se ha il codice di recupero. */
export const chiaveDiChiRiceve = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const userId = asText((input as { userId?: unknown } | null)?.userId).trim();
    if (!userId) throw new Error("Scegli una persona dello staff.");
    return { userId };
  })
  .handler(async ({ context, data }): Promise<{ pubblica: string; haCodice: boolean }> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    const staff = await sql<{ n: number }>`select count(*)::int as n from staff_membri where club_id = ${club.id} and user_id = ${data.userId}`;
    if (Number(staff[0]?.n ?? 0) === 0 && club.co_owner_user_id !== data.userId) throw new Error("Questa persona non è nello staff.");
    const k = await sql<{ pubblica: string }>`select pubblica from chiavi_pubbliche where user_id = ${data.userId}`;
    const c = await sql<{ n: number }>`select count(*)::int as n from chiavi_copia where user_id = ${data.userId}`;
    return { pubblica: k[0]?.pubblica ?? "", haCodice: Number(c[0]?.n ?? 0) > 0 };
  });

/**
 * Cambia la chiave del diving (25/12/2026): dopo aver tolto qualcuno dallo staff, richiude tutte le schede con una chiave nuova.
 * La chiave nuova la ricevono da sole le persone dello staff che restano, dal telefono del titolare.
 */
export const cambiaChiaveScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const pubblica = asText(raw.pubblica).trim();
    if (pubblica.length < 40 || pubblica.length > 400) throw new Error("Chiave nuova non valida.");
    return { pubblica, ...leggiBuste(raw) };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const club = await requireOwner(sql, context.userId);
    if (!club.chiave_pubblica) throw new Error("Il diving non ha ancora una chiave.");
    await requireCodiceRecupero(sql, context.userId);
    await richiudiScuola(sql, Number(club.id), data.pubblica, data.buste, data.altre);
    return pack(sql, context.userId);
  });

/**
 * Chiave del diving persa davvero (25/12/2026): solo il primo titolare ne crea una nuova.
 * Le schede chiuse con la chiave vecchia non si aprono più; quelle nuove sì.
 */
export const ricominciaChiaveScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const pubblica = asText(raw.pubblica).trim();
    if (pubblica.length < 40 || pubblica.length > 400) throw new Error("Chiave nuova non valida.");
    if (asText(raw.conferma).trim().toUpperCase() !== "RICOMINCIA") throw new Error("Per confermare scrivi RICOMINCIA.");
    return { pubblica };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || club.owner_user_id !== context.userId) throw new Error("Solo il primo titolare può ricominciare la chiave.");
    await requireCodiceRecupero(sql, context.userId);
    await sql`update club set chiave_pubblica = ${data.pubblica} where id = ${club.id}`;
    await sql`delete from chiavi_centro_staff where club_id = ${club.id}`;
    return pack(sql, context.userId);
  });

export const listaBusteScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ id: number; cifrato: string }[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare può leggere i moduli chiusi.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    const rows = await sql<{ id: number; cifrato: string }>`
      select id, payload->>'cifrato' as cifrato
      from submissions
      where club_id = ${club.id} and coalesce(payload->>'cifrato', '') <> ''
      order by id
    `;
    return rows.map((row) => ({ id: Number(row.id), cifrato: row.cifrato }));
  });

/**
 * Le altre buste chiuse con la chiave della scuola, oltre a payload.cifrato delle schede:
 * risposte richiuse dopo (cifratoExtra) e moduli dei viaggi (organizzati o ospitati). Al passaggio si richiudono tutte.
 */
type BustaAltra = { chiave: string; cifrato: string };

async function busteAltreScuola(sql: Sql, clubId: number): Promise<BustaAltra[]> {
  const out: BustaAltra[] = [];
  const schede = await sql<{ id: number; extra: string | null }>`
    select id, payload->>'cifratoExtra' as extra from submissions
    where club_id = ${clubId} and coalesce(payload->>'cifratoExtra', '') <> ''
  `;
  for (const row of schede) if (row.extra) out.push({ chiave: `s:${row.id}:cifratoExtra`, cifrato: row.extra });
  const moduli = await sql<{ persona_id: number; form_key: string; payload: string; foto: string; organizzo: boolean | string; ospito: boolean | string }>`
    select m.persona_id, m.form_key, m.payload, m.foto,
      (v.club_id = ${clubId}) as organizzo, (v.ospite_club_id = ${clubId}) as ospito
    from viaggio_moduli m
    join viaggio_persone p on p.id = m.persona_id
    join viaggi v on v.id = p.viaggio_id
    where v.club_id = ${clubId} or v.ospite_club_id = ${clubId}
  `;
  const vero = (value: boolean | string) => value === true || value === "t" || value === "true";
  for (const row of moduli) {
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(row.payload) as Record<string, unknown>;
    } catch {
      payload = {};
    }
    let foto: { o?: string; h?: string } = {};
    if (row.foto?.startsWith("{")) {
      try {
        foto = JSON.parse(row.foto) as { o?: string; h?: string };
      } catch {
        foto = {};
      }
    }
    const base = `v:${row.persona_id}:${row.form_key}`;
    if (vero(row.organizzo)) {
      if (typeof payload.cifrato === "string" && payload.cifrato) out.push({ chiave: `${base}:cifrato`, cifrato: payload.cifrato });
      if (foto.o) out.push({ chiave: `${base}:fotoO`, cifrato: foto.o });
    }
    if (vero(row.ospito)) {
      if (typeof payload.cifratoOspite === "string" && payload.cifratoOspite) out.push({ chiave: `${base}:cifratoOspite`, cifrato: payload.cifratoOspite });
      if (foto.h) out.push({ chiave: `${base}:fotoH`, cifrato: foto.h });
    }
  }
  return out;
}

async function scriviBusteAltre(sql: Sql, buste: BustaAltra[]) {
  for (const busta of buste) {
    const parti = busta.chiave.split(":");
    if (parti[0] === "s" && parti[2] === "cifratoExtra") {
      const id = Number(parti[1]);
      const righe = await sql<{ payload: unknown }>`select payload from submissions where id = ${id}`;
      const payload = asPayload(righe[0]?.payload);
      payload.cifratoExtra = busta.cifrato;
      await sql`update submissions set payload = ${JSON.stringify(payload)}::jsonb where id = ${id}`;
      continue;
    }
    if (parti[0] === "v") {
      const personaId = Number(parti[1]);
      const formKey = parti[2];
      const campo = parti[3];
      const righe = await sql<{ payload: string; foto: string }>`select payload, foto from viaggio_moduli where persona_id = ${personaId} and form_key = ${formKey}`;
      const riga = righe[0];
      if (!riga) continue;
      if (campo === "cifrato" || campo === "cifratoOspite") {
        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(riga.payload) as Record<string, unknown>;
        } catch {
          payload = {};
        }
        payload[campo] = busta.cifrato;
        await sql`update viaggio_moduli set payload = ${JSON.stringify(payload)} where persona_id = ${personaId} and form_key = ${formKey}`;
      } else if (campo === "fotoO" || campo === "fotoH") {
        let foto: Record<string, string> = {};
        try {
          foto = JSON.parse(riga.foto) as Record<string, string>;
        } catch {
          foto = {};
        }
        foto[campo === "fotoO" ? "o" : "h"] = busta.cifrato;
        await sql`update viaggio_moduli set foto = ${JSON.stringify(foto)} where persona_id = ${personaId} and form_key = ${formKey}`;
      }
    }
  }
}

export const listaBusteAltreScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<BustaAltra[]> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare può leggere i moduli chiusi.");
    return busteAltreScuola(sql, Number(club.id));
  });

export const passaScuola = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const userId = asText(raw.userId).trim();
    const pubblica = asText(raw.pubblica).trim();
    if (!userId) throw new Error("Scegli una persona dello staff.");
    if (pubblica.length < 40 || pubblica.length > 400) throw new Error("Chiave nuova non valida.");
    // 25/12/2026: la chiave nuova arriva da sola al nuovo titolare, chiusa con la sua chiave personale.
    const pubblicaPersona = asText(raw.pubblicaPersona).trim();
    const bustaNuovo = asText(raw.bustaNuovo).trim();
    if (pubblicaPersona.length < 40 || pubblicaPersona.length > 400 || !bustaNuovo || bustaNuovo.length > 2000) throw new Error("Manca la chiave per il nuovo titolare.");
    return { userId, pubblica, pubblicaPersona, bustaNuovo, ...leggiBuste(raw) };
  })
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || club.owner_user_id !== context.userId) throw new Error("Solo il primo titolare può passare il diving.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    if (data.userId === context.userId) throw new Error("Scegli un'altra persona.");
    const staff = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri where club_id = ${club.id} and user_id = ${data.userId}
    `;
    if (Number(staff[0]?.n ?? 0) === 0) throw new Error("Questa persona non è nello staff.");
    const suaChiave = await sql<{ pubblica: string }>`select pubblica from chiavi_pubbliche where user_id = ${data.userId}`;
    if (suaChiave[0]?.pubblica !== data.pubblicaPersona) throw new Error("La chiave personale della persona scelta è cambiata. Riprova.");
    const suaCopia = await sql<{ n: number }>`select count(*)::int as n from chiavi_copia where user_id = ${data.userId}`;
    if (Number(suaCopia[0]?.n ?? 0) === 0) throw new Error("La persona scelta deve prima salvare il suo codice di recupero. Poi riprova.");
    await richiudiScuola(sql, Number(club.id), data.pubblica, data.buste, data.altre);
    await sql`
      insert into chiavi_centro_staff (club_id, user_id, pubblica_centro, pubblica_persona, busta, da_user_id)
      values (${club.id}, ${data.userId}, ${data.pubblica}, ${data.pubblicaPersona}, ${data.bustaNuovo}, ${context.userId})
      on conflict (club_id, user_id) do update set pubblica_centro = excluded.pubblica_centro, pubblica_persona = excluded.pubblica_persona,
        busta = excluded.busta, da_user_id = excluded.da_user_id, creata_il = now()
    `;
    await sql`
      update club
      set owner_user_id = ${data.userId},
          co_owner_user_id = case when co_owner_user_id = ${data.userId} then null else co_owner_user_id end
      where id = ${club.id}
    `;
    await sql`update profiles set role = 'scuola', club_id = ${club.id} where user_id = ${data.userId}`;
    await sql`delete from staff_membri where club_id = ${club.id} and user_id = ${data.userId}`;
    await sql`update profiles set role = 'subacqueo', club_id = null where user_id = ${context.userId}`;
    await sql`delete from staff_membri where club_id = ${club.id} and user_id = ${context.userId}`;
    return pack(sql, context.userId);
  });

export const secondoTitolare = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ userId: string; nome: string; cognome: string } | null> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId) || !club.co_owner_user_id) return null;
    const rows = await sql<{ user_id: string; nome: string; cognome: string }>`
      select user_id, nome, cognome from profiles where user_id = ${club.co_owner_user_id} limit 1
    `;
    const row = rows[0];
    return row ? { userId: row.user_id, nome: row.nome, cognome: row.cognome } : null;
  });

export const aggiungiSecondoTitolare = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const userId = asText((input as { userId?: unknown } | null)?.userId).trim();
    if (!userId) throw new Error("Scegli una persona dello staff.");
    return { userId };
  })
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo un titolare può aggiungere l'altro.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    if (data.userId === club.owner_user_id || data.userId === context.userId) throw new Error("Scegli un'altra persona.");
    const staff = await sql<{ n: number }>`
      select count(*)::int as n from staff_membri where club_id = ${club.id} and user_id = ${data.userId}
    `;
    if (Number(staff[0]?.n ?? 0) === 0) throw new Error("Questa persona non è nello staff.");
    const altro = await sql<{ id: number }>`
      select id from club
      where id <> ${club.id} and (owner_user_id = ${data.userId} or co_owner_user_id = ${data.userId})
      limit 1
    `;
    if (altro.length) throw new Error("Questa persona è già titolare di un altro diving.");
    const updated = await sql<{ id: number }>`
      update club set co_owner_user_id = ${data.userId}
      where id = ${club.id} and co_owner_user_id is null
      returning id
    `;
    if (!updated[0]) throw new Error("I titolari sono già due.");
    await sql`update profiles set role = 'scuola', club_id = ${club.id} where user_id = ${data.userId}`;
    await sql`delete from staff_membri where club_id = ${club.id} and user_id = ${data.userId}`;
    return { ok: true };
  });

export const togliSecondoTitolare = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo un titolare può togliere l'altro.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    const secondo = club.co_owner_user_id;
    if (!secondo) throw new Error("Non c'è un secondo titolare.");
    await sql`update club set co_owner_user_id = null where id = ${club.id}`;
    await sql`update profiles set role = 'istruttore', club_id = ${club.id} where user_id = ${secondo}`;
    await sql`
      insert into staff_membri (user_id, club_id)
      values (${secondo}, ${club.id})
      on conflict do nothing
    `;
    return { ok: true };
  });

export const impostaTesseraSoci = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ tessera: (input as { tessera?: unknown } | null)?.tessera !== false }))
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare decide se il diving tessera i soci.");
    await sql`update club set tessera_soci = ${data.tessera} where id = ${club.id}`;
    return pack(sql, context.userId);
  });

export const sospendiModuli = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ accetta: (input as { accetta?: unknown } | null)?.accetta !== false }))
  .handler(async ({ context, data }): Promise<SessionContext> => {
    const sql = await getSql();
    const profile = await loadProfile(sql, context.userId);
    const club = profile?.clubId ? await loadClubById(sql, profile.clubId) : null;
    if (!profile || !club || !eTitolare(club, context.userId)) throw new Error("Solo il titolare può chiudere i moduli.");
    if (!abbonamentoDi(profile, club, todayRome()).scuolaAperta) throw new Error("Il diving non è in prova valida né attivo.");
    await sql`update club set accetta_moduli = ${data.accetta} where id = ${club.id}`;
    return pack(sql, context.userId);
  });

// Le uscite (guide, candidati, foglio barca, registro e verbale, appello, luoghi, imbarcazioni, gruppi, moduli
// dell'uscita e di oggi, «Prepara il diving», grafici) stavano qui: ora stanno in uscite.functions.ts (2/1/2027,
// pacchetto F). Qui restano gli aiuti che usa anche il resto di questo file (moduli, controlli, logbook).
export type DocRow = { user_id: string; kind: string; scadenza: string | null };

function documentoAncoraValido(scadenza: string | null, oggi: string): boolean {
  const day = (scadenza ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return true;
  return day >= oggi;
}

function statoCaricato(
  rows: { scadenza: string | null }[],
  oggi: string,
): "ok" | "assente" | "scaduto" {
  if (!rows.length) return "assente";
  return rows.some((row) => documentoAncoraValido(row.scadenza, oggi)) ? "ok" : "scaduto";
}

export function metriIndicati(value: string): number | null {
  const text = value.trim().replace(",", ".");
  const match = text.match(/^(\d+(?:\.\d+)?)(?:\s*(?:m|metri))?$/i);
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isFinite(n) || n <= 0 || n > 400) return null;
  return n;
}

export function oggettoPayload(value: unknown): Record<string, unknown> {
  let source: unknown = value;
  if (typeof value === "string") {
    try {
      source = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  return source as Record<string, unknown>;
}

export function testoCampo(source: Record<string, unknown>, key: string): string {
  const item = source[key];
  if (typeof item === "string") return item.trim();
  if (typeof item === "number" && Number.isFinite(item)) return String(item);
  return "";
}

export function periodoIndicato(payload: unknown): { inizio: string; fine: string } | null {
  const source = oggettoPayload(payload);
  const inizio = giornoIso(testoCampo(source, "data_inizio"));
  const fine = giornoIso(testoCampo(source, "data_fine"));
  if (!inizio || !fine || fine < inizio) return null;
  return { inizio, fine };
}

export function schedaCopreGiorno(payload: unknown, diveDate: string | null, giorno: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) return false;
  const periodo = periodoIndicato(payload);
  if (periodo) return periodo.inizio <= giorno && giorno <= periodo.fine;
  const singolo = giornoIso(diveDate) || giornoIso(testoCampo(oggettoPayload(payload), "data_immersione"));
  return singolo === giorno;
}

function giornoIso(value: string | null | undefined): string {
  const day = (value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
}

function controllaPeriodoScheda(payload: Record<string, string>) {
  const inizio = giornoIso(payload.data_inizio);
  const fine = giornoIso(payload.data_fine);
  if (!payload.data_inizio?.trim() && !payload.data_fine?.trim()) return;
  if (!inizio || !fine) throw new Error("Indica sia l'inizio sia la fine del periodo.");
  if (fine < inizio) throw new Error("La data di fine periodo è prima dell'inizio.");
}

// Le scadenze delle tessere dei soci restano qui: le usano gli avvisi (listNotices) e le scadenze (listScadenze)
// di questo file. Tutto il resto dell'area soci sta in soci.functions.ts (2/1/2027, pacchetto F).
function giorniFra(oggi: string, fine: string): number {
  const a = Date.parse(`${oggi}T12:00:00Z`);
  const b = Date.parse(`${fine}T12:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export async function scadenzeSoci(sql: Sql, userId: string): Promise<ScadenzaPersonale[]> {
  await assicuraScadenzeSoci(sql, userId);
  const oggi = todayRome();
  const righe = await sql<{ id: number; anno: number; nome: string }>`
    select s.id, s.anno, c.nome
    from soci s
    join club c on c.id = s.club_id
    where s.user_id = ${userId} and s.stato = 'accettato' and s.rimosso_il is null and s.numero is not null
      -- chi ha già rinnovato (o ha mandato il rinnovo) per l'anno dopo non riceve «in scadenza»
      and not exists (
        select 1 from soci r
        where r.club_id = s.club_id and r.user_id = s.user_id and r.anno = s.anno + 1 and r.stato = 'accettato' and r.rimosso_il is null
      )
      and not exists (
        select 1 from submissions x
        where x.form_key = 'scheda-socio' and x.club_id = s.club_id and x.user_id = s.user_id and x.status = 'inviato'
          and x.payload->>'anno_iscrizione' = (s.anno + 1)::text
          and not exists (select 1 from soci d where d.submission_id = x.id)
      )
  `;
  return righe.flatMap((row) => {
    const scadenza = `${row.anno}-12-31`;
    const giorni = giorniFra(oggi, scadenza);
    if (giorni < 0 || giorni > 30) return [];
    return [{ kind: "socio" as const, id: Number(row.id), titolo: row.nome, scadenza }];
  });
}

async function assicuraScadenzeSoci(sql: Sql, userId: string) {
  const oggi = todayRome();
  const righe = await sql<{ id: number; anno: number; nome: string; submission_id: number; club_id: number }>`
    select s.id, s.anno, c.nome, s.submission_id, s.club_id
    from soci s
    join club c on c.id = s.club_id
    where s.user_id = ${userId} and s.stato = 'accettato' and s.rimosso_il is null and s.numero is not null
      -- chi ha già rinnovato (o ha mandato il rinnovo) per l'anno dopo non riceve «in scadenza»
      and not exists (
        select 1 from soci r
        where r.club_id = s.club_id and r.user_id = s.user_id and r.anno = s.anno + 1 and r.stato = 'accettato' and r.rimosso_il is null
      )
      and not exists (
        select 1 from submissions x
        where x.form_key = 'scheda-socio' and x.club_id = s.club_id and x.user_id = s.user_id and x.status = 'inviato'
          and x.payload->>'anno_iscrizione' = (s.anno + 1)::text
          and not exists (select 1 from soci d where d.submission_id = x.id)
      )
  `;
  for (const row of righe) {
    const scadenza = `${row.anno}-12-31`;
    const giorni = giorniFra(oggi, scadenza);
    if (giorni < 0 || giorni > 30) continue;
    const title = "Iscrizione socio in scadenza";
    const body = `${row.nome} · anno ${row.anno}. La tessera scade il 31/12/${row.anno}. Puoi rinnovare con una nuova Scheda socio.`;
    const gia = await sql<{ id: number }>`
      select id from notifications
      where user_id = ${userId} and audience = 'sub' and title = ${title} and body = ${body}
      limit 1
    `;
    if (gia[0]) continue;
    await sql`
      insert into notifications (submission_id, title, body, audience, club_id, user_id)
      values (${row.submission_id}, ${title}, ${body}, ${"sub"}, ${row.club_id}, ${userId})
    `;
  }
}
