import { useEffect, useState, type ReactNode } from "react";
import { IndietroHome } from "@/components/indietro";
import { PannelloCestino } from "@/components/cestino";
import { Link, createFileRoute, useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { ImpostazioniAvvisi } from "@/components/avvisi-impostazioni";
import { AppFrame, clearFondaleCache, daRinnovare, useFondale } from "@/components/app-frame";
import { ClubLogo, rememberLogo } from "@/components/club-logo";
import { FotoPiena } from "@/components/foto-vista";
import { conferma } from "@/components/bello";
import { ScaricoDocumento } from "@/components/scarico-doc";
import { authEnabled } from "@/lib/auth/client";
import { esci as signOut } from "@/lib/esci";
import { dimenticaQuestoTelefono } from "@/lib/cassaforte";
import { apriChiavi } from "@/components/guardiano-chiavi";
import { statoChiavi, type StatoChiavi } from "@/lib/chiavi.functions";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { chiudiDiving, miaChiusura, nomeDaCodiceStaff } from "@/lib/fondale.functions";
import { dimenticaInvito, invitoSalvato, linkInvito } from "@/lib/invito-staff";
import { attivaStaff, aggiungiSecondoTitolare, becomeInstructor, chiediAffiliazione, eliminaAccount, esciDalTitolare, esciDalloStaff, getAnagrafica, impostaTesseraSoci, leggiDownloadManuale, listStaff, togliDalloStaff, impostaRuoloStaff, listaBusteScuola, listaBusteAltreScuola, chiaveDiChiRiceve, cambiaChiaveScuola, ricominciaChiaveScuola, richiesteStaff, rispondiRichiestaStaff, mieRichiesteStaff, type RichiestaStaff, miaAffiliazione, mieiStaff, passaScuola, registraDownloadManuale, riscattaAffiliazione, salvaAnagrafica, salvaChiaveScuola, secondoTitolare, setClubLogo, sospendiModuli, togliSecondoTitolare, updateClub, updateProfile, type Affiliazione, type Allievo, type MembroStaff, type StaffMio } from "@/lib/fondale.functions";
import { chiediMezzoNautico } from "@/lib/gestore.functions";
import { aggiungiImbarcazione, listImbarcazioni, togliImbarcazione } from "@/lib/uscite.functions";
import { apriConChiaviDelTelefono, creaCoppia, cifra, chiaveDaCopiare, chiaveSulTelefono, chiaviCentro, confermaChiaveCopiata, copiaLocale, cifraFile, decifraConCentro, decifraFile, EVENTO_CHIAVI, importaChiaveMia, normalizzaPrivata, salvaChiaveSulTelefono, tieniChiaveDaCopiare, togliChiaveDalTelefono, tutteLeChiavi } from "@/lib/cifrario";
import { istantaneaPersonale, leggiAnagraficaLocale, salvaAnagraficaLocale } from "@/lib/anagrafica";
import { ScadenzaField } from "@/components/scadenza-field";
import { TestoInformativa } from "@/components/informativa";
import { RecessoOnline } from "@/components/recesso";
import { impostaPopupCuriosita, popupCuriositaAccesi } from "@/lib/curiosita";
import { impostaTema, impostaTestoGrande, temaScelto, testoGrande, type Tema } from "@/lib/tema";
import { prepareLogo } from "@/lib/prepare-file";
import { LinguaAccount } from "@/components/lingua-account";
import { VideoTutorial } from "@/components/video-tutorial";
import { contaUso } from "@/lib/uso-pagine";
import { FoglioBasso } from "@/components/foglio-basso";
import { chiedi } from "@/components/chiedi";
import { ClausoleFirmate } from "@/components/clausole-firmate";
import { messaggioErrore, useT } from "@/lib/i18n";
import { copiaMieiDati, fileCopiaDati } from "@/lib/copia-dati.functions";
import { preparaCopia, scaricaZip } from "@/lib/copia-dati";
import { ScaricaDatiCentro } from "@/components/scarica-dati-centro";
import { CartelloModuli } from "@/components/cartello-moduli";
import { toDataURL } from "qrcode";
import { FINE_PROVA, entroProva } from "@/lib/abbonamento";
import { giornoPerEsteso } from "@/lib/format";
import { NotaSiae } from "@/components/copyright";
import { PREZZO_DIVING_CENT, PREZZO_POSTO_CENT, PREZZO_SCUOLA_CENT, euro } from "@/lib/prezzi";
import { SCARICO_DATA, SCARICO_TITOLO, SCARICO_VERSIONE } from "@/lib/scarico-pianificatore";

export const Route = createFileRoute("/profilo")({
  validateSearch: (search: Record<string, unknown>): { scuola: boolean; apri?: "dati" | "notifiche" | "diving"; staff?: string } => ({
    scuola: search.scuola === true || search.scuola === "1" || search.scuola === 1,
    // «Dati personali › Completa» dalla home: apre subito «I tuoi dati».
    ...(search.apri === "dati" ? { apri: "dati" as const } : {}),
    // la rotellina della pagina Avvisi: apre subito «Notifiche e aspetto»
    ...(search.apri === "notifiche" ? { apri: "notifiche" as const } : {}),
    // «Hai un codice?» dalla Home e il link d'invito dello staff: apre subito «Diving e staff» (25/12/2026)
    ...(search.apri === "diving" ? { apri: "diving" as const } : {}),
    // dalla notifica «Nuovo staff»: la lista dello staff con quella persona in evidenza
    ...(search.staff != null && String(search.staff).trim() ? { staff: String(search.staff).trim() } : {}),
  }),
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <ProfilePage />
    </AppFrame>
  );
}

/** «Dati del diving»: da quale ancora del link si apre quale porta. */
const PORTE_DIVING: Record<string, string> = {
  "dati-diving": "dati",
  imbarcazioni: "barche",
  staff: "staff",
  "chiave-diving": "chiave",
  clausole: "chiave",
};

function ProfilePage() {
  const t = useT();
  const frame = useFondale();
  const search = Route.useSearch();
  const [cestinoAperto, setCestinoAperto] = useState(false);
  const [chiediEsci, setChiediEsci] = useState(false);
  const profile = frame.profile;
  const [nome, setNome] = useState(profile?.nome ?? "");
  const [cognome, setCognome] = useState(profile?.cognome ?? "");
  const [telefono, setTelefono] = useState(profile?.telefono ?? "");
  const [ana, setAna] = useState<Record<string, string>>({});
  const [clubNome, setClubNome] = useState(frame.club.nome);
  const [sede, setSede] = useState(frame.club.sede);
  const [cf, setCf] = useState(frame.club.codiceFiscale);
  const [email, setEmail] = useState(frame.club.email);
  const [telClub, setTelClub] = useState(frame.club.telefono);
  const [cittaClub, setCittaClub] = useState(frame.club.citta ?? "");
  const [provinciaClub, setProvinciaClub] = useState(frame.club.provincia ?? "");
  const [sitoClub, setSitoClub] = useState(frame.club.sito ?? "");
  const [codice, setCodice] = useState(frame.club.codiceStaff ?? "");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const gate = typeof window !== "undefined" && hasGateSessionMarker();
  const owner = frame.owner;
  // «Dati del diving»: quale porta aprire (dal link) e in quale porta mostrare l'esito del salvataggio
  const hash = useLocation({ select: (location) => location.hash });
  const [notaPorta, setNotaPorta] = useState<"dati" | "staff">("dati");

  useEffect(() => {
    setClubNome(frame.club.nome);
    setSede(frame.club.sede);
    setCf(frame.club.codiceFiscale);
    setEmail(frame.club.email);
    setTelClub(frame.club.telefono);
    setCittaClub(frame.club.citta ?? "");
    setProvinciaClub(frame.club.provincia ?? "");
    setSitoClub(frame.club.sito ?? "");
    setCodice(frame.club.codiceStaff ?? "");
  }, [frame.club.id]);

  useEffect(() => {
    const locale = leggiAnagraficaLocale();
    setAna(locale);
    if (locale.nome) setNome((current) => current || locale.nome);
    if (locale.cognome) setCognome((current) => current || locale.cognome);
    if (locale.telefono) setTelefono((current) => current || locale.telefono);
    let live = true;
    void getAnagrafica()
      .then(async (busta) => {
        if (!live || !busta) return;
        const extra = JSON.parse(await decifraFile(busta)) as Record<string, string>;
        if (!live) return;
        const merged = salvaAnagraficaLocale(extra);
        setAna(merged);
        if (merged.nome) setNome((current) => current || merged.nome);
        if (merged.cognome) setCognome((current) => current || merged.cognome);
        if (merged.telefono) setTelefono((current) => current || merged.telefono);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [profile?.userId]);

  if (!profile) return null;

  // «Dati del diving» (solo titolare, da «Amministrazione»): quattro porte, una per argomento (27/12/2026).
  // Prima era un elenco unico, ed era anche una sezione del Profilo personale.
  const salvaClub = (porta: "dati" | "staff") => {
    setNotaPorta(porta);
    void run(
      () =>
        updateClub({
          data: {
            nome: clubNome,
            sede,
            codiceFiscale: cf,
            email,
            telefono: telClub,
            codiceStaff: codice,
            citta: cittaClub,
            provincia: provinciaClub,
            sito: sitoClub,
          },
        }),
      "Dati della scuola aggiornati.",
    );
  };

  if (search.scuola) {
    // i link vecchi (#imbarcazioni, #chiave-diving, #staff, ?staff=…) aprono la porta giusta
    const daAprire = search.staff ? "staff" : (PORTE_DIVING[hash] ?? "");
    const porta = (nome: string) => ({
      id: `porta-${nome}`,
      className: "porta scroll-mt-24",
      ref: (el: HTMLDetailsElement | null) => {
        if (!el || daAprire !== nome || el.dataset.visto) return;
        el.dataset.visto = "1";
        el.open = true;
        setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
      },
    });
    const esito = (nome: "dati" | "staff") =>
      note && notaPorta === nome ? (
        <p className="mt-3 text-sm text-warning" role="status">
          {t(note)}
        </p>
      ) : null;
    return (
      <div className="mx-auto max-w-xl">
        <IndietroHome />
        <h1 className="mt-2 text-3xl leading-none">{t(frame.club.mezzoNautico ? "Dati del diving" : "Dati della scuola")}</h1>
        {!owner ? null : !frame.abbonamento.scuolaAperta ? (
          <>
            <p className="mt-4 text-sm text-mist">
              {t("L'area del diving, le anagrafiche dei moduli ricevuti e la gestione si aprono solo se il diving è in prova valida oppure attivo. Il profilo resta consultabile.")}
            </p>
            <ClausoleFirmate />
            <ScaricaDatiCentro />
          </>
        ) : (
          <>
            <details {...porta("dati")}>
              <Titolo uso="diving-dati" testo="Dati e logo" sotto="Nome, indirizzo, contatti, tessera dei soci, cartello col QR" />
              <div className="porta-dentro">
                <form
                  id="dati-diving"
                  className="scroll-mt-24 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    salvaClub("dati");
                  }}
                >
                  <LogoField />
                  <Input label="Nome" value={clubNome} onChange={setClubNome} />
                  <Input label="Indirizzo" value={sede} onChange={setSede} hint="Via e numero civico." />
                  <Pair>
                    <Input label="Città" value={cittaClub} onChange={setCittaClub} />
                    <Input label="Provincia o regione" value={provinciaClub} onChange={setProvinciaClub} hint="Serve ai subacquei per trovarvi quando cercano il diving." />
                  </Pair>
                  <Input label="Sito web" value={sitoClub} onChange={setSitoClub} />
                  <Pair>
                    <Input label="Codice fiscale" value={cf} onChange={setCf} />
                    <Input label="Telefono" value={telClub} onChange={setTelClub} />
                  </Pair>
                  <Input label="Email" value={email} onChange={setEmail} />
                  <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium text-ink disabled:opacity-60">
                    {t("Salva")}
                  </button>
                </form>
                {esito("dati")}
                <TesseraSoci attiva={frame.club.tesseraSoci} onDone={() => frame.refresh()} />
                <CartelloModuli />
              </div>
            </details>

            <details {...porta("barche")}>
              <Titolo uso="diving-barche" testo="Barche" sotto={frame.club.mezzoNautico ? "Le barche che usi per le uscite" : "Il tuo club non ha un mezzo nautico"} />
              <div className="porta-dentro">
                {frame.club.mezzoNautico ? <Imbarcazioni /> : <PassaggioMezzo richiesto={frame.club.mezzoRichiesto} onDone={() => frame.refresh()} />}
              </div>
            </details>

            <details {...porta("staff")}>
              <Titolo uso="diving-staff" testo="Staff e codice" sotto="Codice per lo staff, guide e istruttori, secondo titolare" />
              <div className="porta-dentro">
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    salvaClub("staff");
                  }}
                >
                  <div id="staff" className="scroll-mt-24">
                    <Input label="Codice staff" value={codice} onChange={setCodice} hint="Da dare a istruttori e guide. Più semplice: manda il link d'invito, apre Tritone con il codice già messo." />
                  </div>
                  {frame.club.inProva ? (
                    <p className="text-sm text-mist">{t("Account Pro staff: {usati}. In prova i posti extra sono gratis fino alla fine della prova.", { usati: frame.club.postiStaff })}</p>
                  ) : (
                    <>
                      <p className="text-sm text-mist">{t("Account Pro staff: {usati}/{tetto}", { usati: frame.club.postiStaff, tetto: frame.club.postiTetto })}</p>
                      {frame.club.attivoFino && frame.club.attivoFino >= frame.oggi ? (
                        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "posto" }} className="inline-flex min-h-11 items-center text-sm text-brass">
                          {t("Aggiungi posto Pro — {prezzo}, fino al {data}", { prezzo: euro(PREZZO_POSTO_CENT), data: frame.club.attivoFino.split("-").reverse().join("/") })}
                        </Link>
                      ) : null}
                    </>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={busy} className="min-h-11 rounded-full border border-line px-5 text-sm disabled:opacity-60">
                      {t("Salva")}
                    </button>
                    <button
                      type="button"
                      className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink"
                      onClick={() => {
                        const text = codice.trim();
                        if (!text) return;
                        void navigator.clipboard.writeText(text);
                        setNotaPorta("staff");
                        setNote("Codice copiato.");
                      }}
                    >
                      {t("Copia codice")}
                    </button>
                    <button
                      type="button"
                      className="min-h-11 rounded-full border border-lagoon px-4 text-sm text-lagoon"
                      onClick={() => {
                        const text = codice.trim();
                        if (!text) return;
                        const link = linkInvito(text);
                        const testo = t("Entra nello staff di {diving} su Tritone: {link}", { diving: clubNome || frame.club.nome, link });
                        if (typeof navigator.share === "function") {
                          void navigator.share({ text: testo }).catch(() => undefined);
                        } else {
                          void navigator.clipboard.writeText(testo);
                          setNotaPorta("staff");
                          setNote("Link d'invito copiato: mandalo a chi deve entrare nello staff.");
                        }
                      }}
                    >
                      {t("Manda il link d'invito")}
                    </button>
                  </div>
                </form>
                {esito("staff")}
                <StaffScuola evidenzia={search.staff} />
                <SecondoTitolare />
              </div>
            </details>

            <details {...porta("chiave")}>
              <Titolo uso="diving-chiave" testo="Chiave e sicurezza" sotto="Chiave del diving, moduli in arrivo, cessione, clausole, scarica i dati" />
              <div className="porta-dentro">
                <ChiaveScuola hasChiave={frame.club.hasChiave} onDone={() => frame.refresh()} />
                <PassaggioScuola accetta={frame.club.accettaModuli} onDone={() => frame.refresh()} />
                <ClausoleFirmate />
                <ScaricaDatiCentro />
              </div>
            </details>
          </>
        )}
      </div>
    );
  }

  async function run(task: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setNote(null);
    try {
      await task();
      await frame.refresh();
      setNote(ok);
      conferma(t(ok));
    } catch (reason) {
      setNote(messaggioErrore(reason, "Non salvato."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{t("Profilo")}</h1>
      {/* In prova gratuita il Pro c'è già: il tasto compare solo quando la prova è finita (dal 1° aprile 2027). */}
      {frame.abbonamento.ruolo === "sub" && !(frame.profile?.pianoAbb === "trial" && frame.oggi <= FINE_PROVA && entroProva(frame.oggi, frame.profile.provaFino)) ? (
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-brass px-4 text-sm font-medium text-ink">
          {frame.profile?.pianoAbb === "pro" ? t("Rinnova Pro") : t("Attiva Pro")}
        </Link>
      ) : null}
      {/* Recesso online (art. 54-bis del Codice del consumo): compare da solo, e solo a chi ha comprato il Pro da meno di 14 giorni. */}
      <RecessoOnline />
      {frame.abbonamento.riga ? <p className="mt-3 text-sm text-brass">{t(frame.abbonamento.riga)}</p> : null}
      {/* 25/12/2026: il titolare rinnova dal Profilo quando la scadenza è vicina o passata. */}
      {frame.owner && !frame.comeCliente && frame.club.piano !== "sospeso" && (daRinnovare(frame) || !frame.abbonamento.scuolaAperta) ? (
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: "struttura" }} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-brass px-4 text-sm font-medium text-ink">
          {t(frame.club.piano === "active" ? "Rinnova il piano" : "Attiva il diving")}
        </Link>
      ) : null}
      <details className="porta" open={search.apri === "dati" ? true : undefined} ref={(el) => { if (el && el.open && search.apri === "dati" && !el.dataset.visto) { el.dataset.visto = "1"; setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 300); } }}>
        <Titolo uso="dati" testo="I tuoi dati" sotto="Nome, documento, contatto di emergenza" />
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await updateProfile({ data: { nome, cognome, telefono } });
            const ricordi = salvaAnagraficaLocale({
              ...ana,
              nome,
              cognome,
              telefono,
              email: frame.email ?? ana.email ?? "",
            });
            // Sempre anche nel proprio account, chiusi (25/12/2026): se la chiave personale non c'è ancora si crea ora.
            {
              const chiusa = await cifraFile(JSON.stringify(ricordi));
              await salvaAnagrafica({ data: { busta: chiusa.busta } });
            }
          }, "Profilo aggiornato.");
        }}
      >
        <Pair>
          <Input label="Nome" value={nome} onChange={setNome} />
          <Input label="Cognome" value={cognome} onChange={setCognome} />
        </Pair>
        <Input label="Telefono" value={telefono} onChange={setTelefono} />
        <Pair>
          <label className="block text-sm">
            <span className="mb-1 block text-mist">{t("Data di nascita")}</span>
            <ScadenzaField nascita value={ana.data_nascita ?? ""} onChange={(data_nascita) => setAna((current) => ({ ...current, data_nascita }))} />
          </label>
          <Input label="Luogo di nascita" value={ana.luogo_nascita ?? ""} onChange={(luogo_nascita) => setAna((current) => ({ ...current, luogo_nascita }))} />
        </Pair>
        <label className="block text-sm">
          <span className="mb-1 block text-mist">{t("Sesso")}</span>
          <select
            value={ana.sesso ?? ""}
            onChange={(event) => setAna((current) => ({ ...current, sesso: event.target.value }))}
            className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
          >
            <option value="">—</option>
            <option value="F">F</option>
            <option value="M">M</option>
            <option value="X">{t("Altro / non indicato")}</option>
          </select>
        </label>
        <Input label="Codice fiscale" value={ana.codice_fiscale ?? ""} onChange={(codice_fiscale) => setAna((current) => ({ ...current, codice_fiscale }))} />
        <Input label="Indirizzo" value={ana.indirizzo ?? ""} onChange={(indirizzo) => setAna((current) => ({ ...current, indirizzo }))} />
        <Pair>
          <Input label="CAP" value={ana.cap ?? ""} onChange={(cap) => setAna((current) => ({ ...current, cap }))} />
          <Input label="Città" value={ana.citta ?? ""} onChange={(citta) => setAna((current) => ({ ...current, citta }))} />
        </Pair>
        <Input label="Provincia" value={ana.provincia ?? ""} onChange={(provincia) => setAna((current) => ({ ...current, provincia }))} />
        <Pair>
          <label className="block text-sm">
            <span className="mb-1 block text-mist">{t("Documento")}</span>
            <select
              value={ana.tipo_documento ?? ""}
              onChange={(event) => setAna((current) => ({ ...current, tipo_documento: event.target.value }))}
              className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
            >
              <option value="">—</option>
              <option value="Carta di identità">{t("Carta di identità")}</option>
              <option value="Passaporto">{t("Passaporto")}</option>
              <option value="Patente">{t("Patente")}</option>
            </select>
          </label>
          <Input label="Numero documento" value={ana.numero_documento ?? ""} onChange={(numero_documento) => setAna((current) => ({ ...current, numero_documento }))} />
        </Pair>
        <Input label="Emergenza, nome" value={ana.emergenza_nome ?? ""} onChange={(emergenza_nome) => setAna((current) => ({ ...current, emergenza_nome }))} />
        <Pair>
          <Input label="Emergenza, telefono" value={ana.emergenza_telefono ?? ""} onChange={(emergenza_telefono) => setAna((current) => ({ ...current, emergenza_telefono }))} />
          <Input label="Emergenza, rapporto" value={ana.emergenza_rapporto ?? ""} onChange={(emergenza_rapporto) => setAna((current) => ({ ...current, emergenza_rapporto }))} />
        </Pair>
        <p className="text-xs text-mist">{t("Questi dati si compilano da soli nei moduli. Lì puoi cambiarli: al salvataggio restano aggiornati.")}</p>
        <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium disabled:opacity-60">
          {t("Salva anagrafica")}
        </button>
      </form>
      {profile?.role === "subacqueo" && !frame.owner && !frame.platform && frame.wizardOk === false ? (
        <Link to="/inizia" className="mt-4 inline-flex min-h-11 items-center text-sm text-lagoon">
          {t("Completa i tuoi documenti")}
        </Link>
      ) : null}
      </details>
      {note ? <p className="mt-4 text-sm text-warning">{t(note)}</p> : null}

      <details className="porta" open={search.apri === "notifiche" ? true : undefined} ref={(el) => { if (el && el.open && search.apri === "notifiche" && !el.dataset.visto) { el.dataset.visto = "1"; setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 300); } }}>
        <Titolo uso="notifiche" testo="Notifiche e aspetto" sotto="Cosa ti arriva, ore di silenzio, modalità chiara, testo grande, lingua" />
        <div className="porta-dentro">
          <ImpostazioniAvvisi />
          <ChiaraScura />
          <LinguaAccount semplice />
          <PopupCuriosita />
        </div>
      </details>

      <details className="porta" onToggle={(event) => setCestinoAperto((event.currentTarget as HTMLDetailsElement).open)}>
        <Titolo uso="privacy" testo="Sicurezza e privacy" sotto="Codice di recupero, termini e privacy, scarica o elimina l'account, cestino" />
        <div className="porta-dentro">
          <CodiceCrittografia />
          <DocumentiLegali diving={Boolean(frame.owner || profile?.role === "scuola")} />
          <DatiPersonali />
          {/* Il Cestino era una sezione a sé (27/12/2026): si carica quando questa porta si apre. */}
          <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-2xl">{t("Cestino")}</h2>
            <p className="mt-1 text-sm text-mist">{t("Quello che hai eliminato negli ultimi 30 giorni")}</p>
            <PannelloCestino aperto={cestinoAperto} />
          </section>
        </div>
      </details>

      <details className="porta">
        <Titolo uso="aiuto" testo="Aiuto" sotto="Video tutorial, manuale, segnala un problema, invita un amico" />
        <div className="porta-dentro">
          <section>
            <h2 className="text-2xl">{t("Video tutorial")}</h2>
            <VideoTutorial />
          </section>
          <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-2xl">{t("Manuale di istruzioni")}</h2>
            <ManualeIstruzioni />
          </section>
          <section className="mt-10 space-y-3 border-t border-line pt-6">
            <h2 className="text-2xl">{t("Segnala un problema")}</h2>
            <p className="text-sm text-mist">{t("Qualcosa non va o manca? Scrivici: leggiamo tutto.")}</p>
            <a href="mailto:Tritone.app@gmail.com?subject=Segnalazione%20Tritone" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm">
              {t("Segnala un problema o un'idea")}
            </a>
          </section>
          {/* «Invita un amico» era una sezione a sé (27/12/2026). */}
          <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-2xl">{t("Invita un amico")}</h2>
            <InvitaAmico />
          </section>
        </div>
      </details>

      {frame.platform ? null : (
        <details className="porta" open={search.apri === "diving" ? true : undefined} ref={(el) => { if (el && el.open && search.apri === "diving" && !el.dataset.visto) { el.dataset.visto = "1"; setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 300); } }}>
          <Titolo uso="staff"
            testo="Diving e staff"
            sotto={owner ? "Il tuo diving, lascialo o chiudilo" : "Entra nello staff, apri un diving o un club, abbandona il diving"}
          />
          <div className="porta-dentro">
            {/* I dati del diving non stanno più nel Profilo personale (27/12/2026): da qui si va alla loro pagina, la stessa di «Amministrazione». */}
            {owner ? (
              <div>
                <Link to="/profilo" search={{ scuola: true }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-abyss px-4 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium">{t(frame.club.mezzoNautico ? "Il tuo diving" : "La tua scuola")}</span>
                    <span className="block text-xs text-mist">{t("Dati e logo, barche, staff e codice, chiave")}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-mist" aria-hidden />
                </Link>
              </div>
            ) : null}
            {owner ? null : <CodiceStaff onDone={() => frame.refresh()} />}
            {profile?.role === "subacqueo" || owner ? (
              <AffiliaDiving
                nome={nome}
                cognome={cognome}
                telefono={telefono}
                email={frame.email ?? ""}
                anagrafica={ana}
                giaTitolare={Boolean(owner)}
                nomeAttivita={frame.club.nome}
                mezzoNautico={frame.club.mezzoNautico}
                onDone={async () => {
                  frame.setComeCliente(false);
                  await frame.refresh();
                }}
              />
            ) : null}
            {frame.hasInstructor && !frame.owner ? (
              <button
                type="button"
                className="mt-10 min-h-11 rounded-full border border-line px-4 text-sm"
                onClick={async () => {
                  const diving = frame.club.nome || t("questo diving");
                  if (!(await chiedi({ testo: t("Lasciare lo staff di {diving}? Non potrai più aprire il registro e i moduli di {diving}. Il tuo account resta attivo.", { diving }), si: t("Lascia lo staff"), grave: true }))) return;
                  void run(() => esciDalloStaff(), t("Sei uscito dallo staff di {diving}.", { diving }));
                }}
              >
                {frame.club.nome ? t("Lascia lo staff di {diving}", { diving: frame.club.nome }) : t("Abbandona Diving")}
              </button>
            ) : null}
            {frame.owner ? <UscitaTitolare onDone={() => frame.refresh()} /> : null}
            {note ? <p className="mt-3 text-sm text-warning">{t(note)}</p> : null}
          </div>
        </details>
      )}
      {frame.platform && !frame.comeCliente && frame.vista !== "club" ? (
        <Link to="/" search={{ sezione: "oggi" }} className="mt-3 flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-2">
          <span className="flex-1">
            <span className="block text-base font-medium">{t("Pannello gestore")}</span>
            <span className="block text-xs text-mist">{t("Iscritti, statistiche, Gemini, punti, foto, specie, codice gestore e titolare del trattamento ora stanno lì")}</span>
          </span>
          <span aria-hidden className="text-mist">›</span>
        </Link>
      ) : null}

      {authEnabled && !gate ? (
        <button
          type="button"
          className="mt-8 min-h-11 w-full rounded-full border border-line px-4 text-sm text-mist"
          onClick={() => setChiediEsci(true)}
        >
          {t("Esci dall'account")}
        </button>
      ) : null}
      {/* un tocco per sbaglio non deve far uscire: prima si chiede */}
      <FoglioBasso aperto={chiediEsci} onChiudi={() => setChiediEsci(false)} titolo={t("Vuoi uscire dall'account?")}>
        <p className="px-1 text-sm text-mist">{t("Per rientrare ti servirà di nuovo l'accesso, con Google o con mail e password.")}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="min-h-12 rounded-full border border-line px-4 text-sm" onClick={() => setChiediEsci(false)}>
            {t("Resta")}
          </button>
          <button
            type="button"
            className="min-h-12 rounded-full bg-lagoon px-4 text-sm font-medium"
            onClick={() => {
              setChiediEsci(false);
              clearFondaleCache();
              signOut().catch(() => undefined);
            }}
          >
            {t("Esci")}
          </button>
        </div>
      </FoglioBasso>
    </div>
  );
}

function InvitaAmico() {
  const t = useT();
  const link = "https://tritoneapp.it";
  const [src, setSrc] = useState("");
  const [nota, setNota] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void toDataURL(link, { margin: 1, width: 320, errorCorrectionLevel: "M", color: { dark: "#07141a", light: "#ffffff" } })
      .then((url) => {
        if (live) setSrc(url);
      })
      .catch(() => {
        if (live) setSrc("");
      });
    return () => {
      live = false;
    };
  }, []);

  async function condividi() {
    const testo = `${t("Ti invito su Tritone.")} ${link}`;
    setNota(null);
    try {
      if (src && typeof navigator.share === "function") {
        const blob = await (await fetch(src)).blob();
        const file = new File([blob], "tritone.png", { type: "image/png" });
        const conFile = typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
        if (conFile) {
          await navigator.share({ files: [file], title: "Tritone", text: testo });
          return;
        }
        await navigator.share({ title: "Tritone", text: testo, url: link });
        return;
      }
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setNota(t("Condivisione non riuscita."));
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(testo)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-mist">{t("L'amico inquadra il codice con la fotocamera e apre tritoneapp.it.")}</p>
      {src ? <img src={src} alt={t("QR code di Tritone")} className="mx-auto mt-4 w-56 rounded-2xl bg-white p-3" /> : <p className="mt-4 text-sm text-mist">{t("Preparo il codice…")}</p>}
      <button type="button" className="mt-4 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => void condividi()}>
        {t("Condividi")}
      </button>
      {nota ? <p className="mt-2 text-sm text-warning">{nota}</p> : null}
    </div>
  );
}

/** Il manuale in PDF; il gestore vede anche quante volte è stato scaricato. */
function ManualeIstruzioni() {
  const t = useT();
  const frame = useFondale();
  const [download, setDownload] = useState<number | null>(null);

  useEffect(() => {
    if (!frame.platform) return;
    let live = true;
    void leggiDownloadManuale()
      .then((n) => {
        if (live) setDownload(n);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [frame.platform]);

  async function scaricaManuale(event: { preventDefault: () => void }) {
    event.preventDefault();
    try {
      contaUso("manuale");
      const n = await registraDownloadManuale();
      if (frame.platform && n != null) setDownload(n);
    } catch {
      /* il file si scarica lo stesso */
    }
    const a = document.createElement("a");
    a.href = "/manuale-istruzioni-tritone.pdf";
    a.download = "Manuale-istruzioni-Tritone.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-mist">{t("Come si usa Tritone, passo per passo, in PDF.")}</p>
      <div className="mt-4 flex items-center gap-3">
        <a href="/manuale-istruzioni-tritone.pdf" download="Manuale-istruzioni-Tritone.pdf" className="inline-flex min-h-11 items-center rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={(event) => void scaricaManuale(event)}>
          {t("Scarica il manuale")}
        </a>
        {frame.platform && download != null ? <span className="text-sm text-mist">{t("{n} download", { n: download })}</span> : null}
      </div>
    </div>
  );
}


function ChiaveScuola({ hasChiave, onDone }: { hasChiave: boolean; onDone: () => Promise<void> }) {
  const t = useT();
  const frame = useFondale();
  const [codice, setCodice] = useState("");
  const [nuovo, setNuovo] = useState(() => chiaveDaCopiare());
  const [copiata, setCopiata] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const presente = Boolean(chiaveSulTelefono());

  async function crea() {
    // 25/12/2026: prima il codice di recupero, poi la chiave. Senza codice, perdendo il telefono le schede non si aprono più.
    if (!copiaLocale(frame.profile?.userId ?? "")) {
      setNote("Prima salva il tuo codice di recupero. Poi tocca di nuovo «Crea la chiave».");
      apriChiavi("crea");
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const pair = await creaCoppia();
      await salvaChiaveScuola({ data: { pubblica: pair.pubblica } });
      salvaChiaveSulTelefono(pair.privata, frame.club.id ?? undefined);
      tieniChiaveDaCopiare(pair.privata);
      // con il codice di recupero la chiave del diving è al sicuro anche se cambi telefono, e passa da sola allo staff
      if (!copiaLocale(frame.profile?.userId ?? "")) apriChiavi("crea");
      setNuovo(pair.privata);
      setCopiata(false);
    } catch (reason) {
      setNote(messaggioErrore(reason, "Chiave non creata."));
    } finally {
      setBusy(false);
    }
  }

  async function conferma() {
    if (!copiata) {
      setNote("Prima copia la chiave, poi conferma.");
      return;
    }
    confermaChiaveCopiata();
    setNuovo("");
    await onDone();
  }

  async function ricomincia() {
    // Azione grave: nel foglio dell'app si scrive la parola, e il bottone si accende solo quando è giusta (27/12/2026).
    if (!(await chiedi({ testo: t("Chiave persa davvero? Ne creo una nuova: i moduli sanitari ricevuti finora NON si apriranno più, quelli nuovi sì. Lo staff riceve la chiave nuova da solo."), scrivi: "RICOMINCIA", si: t("Crea una chiave nuova"), grave: true }))) return;
    if (!copiaLocale(frame.profile?.userId ?? "")) {
      setNote("Prima salva il tuo codice di recupero. Poi riprova.");
      apriChiavi("crea");
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const pair = await creaCoppia();
      await ricominciaChiaveScuola({ data: { pubblica: pair.pubblica, conferma: "RICOMINCIA" } });
      salvaChiaveSulTelefono(pair.privata, frame.club.id ?? undefined);
      setNote("Chiave nuova creata. I moduli nuovi si aprono con questa.");
      await onDone();
    } catch (reason) {
      setNote(messaggioErrore(reason, "Chiave non creata."));
    } finally {
      setBusy(false);
    }
  }

  function importa() {
    const text = normalizzaPrivata(codice);
    if (text.length < 40) {
      setNote("Incolla la chiave del diving, quella del primo titolare. Non il tuo codice di recupero.");
      return;
    }
    salvaChiaveSulTelefono(text);
    setNote("Chiave salvata su questo telefono.");
  }

  return (
    <section id="chiave-diving" className="mt-6 scroll-mt-24 space-y-3 border-t border-line pt-4">
      <h3 className="text-xl">{t("Chiave del diving")}</h3>
      <p className="text-sm text-mist">{t("Serve ad aprire le risposte sanitarie. Resta su questo telefono. Copiala e tienila anche su carta.")}</p>
      <p className="text-sm text-mist">{t("Lo staff la riceve da solo sul suo telefono, appena crea il suo codice di recupero. Copiarla a mano serve solo se qualcosa non va.")}</p>
      {presente && !nuovo ? <p className="text-sm">{t("Su questo telefono la chiave c'è.")}</p> : null}
      {presente && !copiaLocale(frame.profile?.userId ?? "") ? (
        <div className="rounded-2xl border border-warning bg-warning/10 p-3 text-sm">
          <p>{t("Non hai ancora salvato il tuo codice di recupero: se perdi questo telefono, i moduli sanitari non si aprono più.")}</p>
          <button type="button" className="mt-2 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => apriChiavi("crea")}>
            {t("Salva il codice di recupero")}
          </button>
        </div>
      ) : null}
      {nuovo ? (
        <>
          <p className="text-sm text-warning">{t("La chiave resta qui finché non confermi di averla copiata.")}</p>
          <textarea readOnly value={nuovo} className="min-h-28 w-full rounded-xl border border-line bg-abyss px-3 py-2 text-xs" />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium"
              onClick={() => {
                void navigator.clipboard.writeText(nuovo).then(
                  () => {
                    setCopiata(true);
                    setNote("Chiave copiata. Conferma solo quando l'hai messa al sicuro.");
                  },
                  () => setNote("Seleziona la chiave e copiala a mano. Poi conferma."),
                );
              }}
            >
              {t("Copia")}
            </button>
            <button type="button" disabled={!copiata} onClick={() => void conferma()} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-40">
              {t("Ho copiato la chiave")}
            </button>
          </div>
        </>
      ) : presente ? (
        <button
          type="button"
          className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium"
          onClick={() => {
            void navigator.clipboard.writeText(chiaveSulTelefono()).then(
              () => setNote("Chiave copiata. Tienila anche su carta."),
              () => setNote("Seleziona la chiave e copiala a mano."),
            );
          }}
        >
          {t("Copia")}
        </button>
      ) : null}
      {!hasChiave && !nuovo ? (
        <button type="button" disabled={busy} onClick={() => void crea()} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60">
          {busy ? t("Creo…") : t("Crea la chiave")}
        </button>
      ) : null}
      {hasChiave && !nuovo ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            importa();
          }}
        >
          <textarea value={codice} onChange={(event) => setCodice(event.target.value)} placeholder={t("Incolla qui la chiave del diving")} className="min-h-24 w-full rounded-xl border border-line bg-abyss px-3 py-2 text-xs" />
          <button type="submit" className="min-h-11 rounded-full border border-line px-4 text-sm">
            {t("Salva la chiave su questo telefono")}
          </button>
        </form>
      ) : null}
      {hasChiave && !presente && !nuovo && frame.owner ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-sm text-mist">{t("Chiave persa e nessuno dello staff ce l'ha? Solo il primo titolare può crearne una nuova.")}</p>
          <button type="button" disabled={busy} onClick={() => void ricomincia()} className="min-h-11 rounded-full border border-danger px-4 text-sm text-danger disabled:opacity-60">
            {t("Chiave persa, ricomincia")}
          </button>
        </div>
      ) : null}
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

/** 25/12/2026: il titolare lascia il diving all'altro titolare, oppure (se è solo) chiede di chiuderlo scrivendo CHIUDI. */
function UscitaTitolare({ onDone }: { onDone: () => Promise<void> }) {
  const t = useT();
  const frame = useFondale();
  const [stato, setStato] = useState<{ inAttesa: boolean; primo: boolean; conSecondo: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const diving = frame.club.nome || t("il diving");

  useEffect(() => {
    let live = true;
    miaChiusura()
      .then((value) => {
        if (live) setStato(value);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function lascia() {
    if (!(await chiedi({ testo: t("Lasciare {diving}? Resta all'altro titolare e tu torni subacqueo, con logbook e documenti. Da qui non si annulla.", { diving }), si: t("Lascia il diving"), grave: true }))) return;
    setBusy(true);
    setNote(null);
    try {
      await esciDalTitolare();
      await onDone();
    } catch (reason) {
      setNote(messaggioErrore(reason, "Non sono riuscito a farti uscire."));
    } finally {
      setBusy(false);
    }
  }

  async function chiudi() {
    if (!(await chiedi({ testo: t("Chiudere {diving}? Il gestore cancella il diving con moduli, uscite e avvisi; per 30 giorni può ancora rimetterlo com'era. Il piano del diving finisce con la chiusura. Tu resti subacqueo, con logbook e documenti.", { diving }), scrivi: "CHIUDI", si: t("Chiudi il diving"), grave: true }))) return;
    setBusy(true);
    setNote(null);
    try {
      await chiudiDiving({ data: { conferma: "CHIUDI" } });
      setStato((current) => (current ? { ...current, inAttesa: true } : current));
    } catch (reason) {
      setNote(messaggioErrore(reason, "Richiesta non inviata."));
    } finally {
      setBusy(false);
    }
  }

  if (!stato) return null;
  return (
    <section className="mt-10 space-y-3 border-t border-line pt-6">
      {stato.conSecondo ? (
        <>
          <h3 className="text-xl">{t("Lascia il diving")}</h3>
          <p className="text-sm text-mist">{t("{diving} resta all'altro titolare. Tu torni subacqueo.", { diving })}</p>
          <button type="button" disabled={busy} onClick={() => void lascia()} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60">
            {t("Lascia {diving}", { diving })}
          </button>
        </>
      ) : stato.primo ? (
        <>
          <h3 className="text-xl">{t("Chiudi il diving")}</h3>
          {stato.inAttesa ? (
            <p className="rounded-card border border-warning px-4 py-3 text-sm">{t("Richiesta di chiusura inviata. Il gestore chiude {diving}: fino ad allora tutto resta com'è.", { diving })}</p>
          ) : (
            <>
              <p className="text-sm text-mist">{t("Prima togli tutte le persone dallo staff. Se invece vuoi che il diving continui, passalo a qualcuno dello staff da «Dati del diving».")}</p>
              <button type="button" disabled={busy} onClick={() => void chiudi()} className="min-h-11 rounded-full border border-danger px-4 text-sm text-danger disabled:opacity-60">
                {busy ? t("Invio…") : t("Chiudi {diving}", { diving })}
              </button>
            </>
          )}
        </>
      ) : null}
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

function SecondoTitolare() {
  const t = useT();
  const [people, setPeople] = useState<Allievo[] | null>(null);
  const [secondo, setSecondo] = useState<{ nome: string; cognome: string } | null>(null);
  const [userId, setUserId] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function carica() {
    void listStaff().then(setPeople).catch(() => setPeople([]));
    void secondoTitolare().then(setSecondo).catch(() => setSecondo(null));
  }

  useEffect(() => {
    carica();
  }, []);

  return (
    <section className="mt-6 space-y-3 border-t border-line pt-4">
      <h3 className="text-xl">{t("Secondo titolare")}</h3>
      <p className="text-sm text-mist">
        {t("Un diving può avere due titolari. Il secondo ha gli stessi poteri. La chiave del diving gli arriva da sola sul telefono, appena salva il suo codice di recupero.")}
      </p>
      {secondo ? (
        <>
          <p className="text-sm">{secondo.cognome} {secondo.nome}</p>
          <button
            type="button"
            disabled={busy}
            className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
            onClick={() => {
              setBusy(true);
              setNote(null);
              void togliSecondoTitolare()
                .then(() => {
                  setSecondo(null);
                  setNote("Ora è di nuovo nello staff.");
                  carica();
                })
                .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non tolto.")))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? t("Tolgo…") : t("Togli il secondo titolare")}
          </button>
        </>
      ) : (
        <>
          <select value={userId} onChange={(event) => setUserId(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3">
            <option value="">{t("Scegli dallo staff")}</option>
            {(people ?? []).map((person) => (
              <option key={person.userId} value={person.userId}>
                {person.cognome} {person.nome}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !userId}
            className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60"
            onClick={() => {
              setBusy(true);
              setNote(null);
              void aggiungiSecondoTitolare({ data: { userId } })
                .then(() => {
                  setUserId("");
                  setNote("Ora i titolari sono due.");
                  carica();
                })
                .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non aggiunto.")))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? t("Aggiungo…") : t("Aggiungi come titolare")}
          </button>
        </>
      )}
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

/** Il diving tessera i soci? Se no, i subacquei non vedono la scheda socio quando scelgono questo diving. */
function TesseraSoci({ attiva, onDone }: { attiva: boolean; onDone: () => Promise<void> }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  return (
    <section className="mt-6 space-y-3 border-t border-line pt-4">
      <h3 className="text-xl">{t("Soci")}</h3>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>
          <span className="block font-medium">{t("Tesseriamo i soci (scheda socio)")}</span>
          <span className="block text-sm text-mist">
            {attiva ? t("I subacquei che scelgono il tuo diving vedono la scheda socio.") : t("La scheda socio non compare a chi sceglie il tuo diving.")}
          </span>
        </span>
        <input
          type="checkbox"
          className="size-6 shrink-0 accent-lagoon"
          checked={attiva}
          disabled={busy}
          onChange={() => {
            setBusy(true);
            setNote(null);
            void impostaTesseraSoci({ data: { tessera: !attiva } })
              .then(() => onDone())
              .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non salvato.")))
              .finally(() => setBusy(false));
          }}
        />
      </label>
      {note ? <p className="text-sm text-warning">{note}</p> : null}
    </section>
  );
}

/** Richiude tutte le schede del diving con una chiave nuova: serve la chiave vecchia su questo telefono. */
async function preparaRichiusura(): Promise<{ pubblica: string; privata: string; buste: { id: number; cifrato: string }[]; altre: { chiave: string; cifrato: string }[] }> {
  const buste = await listaBusteScuola();
  const altreBuste = await listaBusteAltreScuola();
  if ((buste.length > 0 || altreBuste.length > 0) && !chiaviCentro().length) {
    throw new Error("Su questo telefono non c'è la chiave del diving. Senza, i moduli già chiusi non si possono richiudere.");
  }
  const pair = await creaCoppia();
  const nuove: { id: number; cifrato: string }[] = [];
  for (const busta of buste) nuove.push({ id: busta.id, cifrato: await cifra(pair.pubblica, await decifraConCentro(busta.cifrato)) });
  // anche le risposte richiuse dopo e i moduli dei viaggi passano alla chiave nuova
  const altre: { chiave: string; cifrato: string }[] = [];
  for (const busta of altreBuste) altre.push({ chiave: busta.chiave, cifrato: await cifra(pair.pubblica, await decifraConCentro(busta.cifrato)) });
  return { pubblica: pair.pubblica, privata: pair.privata, buste: nuove, altre };
}

function PassaggioScuola({ accetta, onDone }: { accetta: boolean; onDone: () => Promise<void> }) {
  const t = useT();
  const [people, setPeople] = useState<Allievo[] | null>(null);
  const [userId, setUserId] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    listStaff()
      .then((items) => {
        if (live) setPeople(items);
      })
      .catch(() => {
        if (live) setPeople([]);
      });
    return () => {
      live = false;
    };
  }, []);

  // 25/12/2026: niente più codice da copiare a mano. La chiave nuova arriva da sola al nuovo titolare, chiusa con la sua chiave personale.
  async function passa() {
    const scelto = (people ?? []).find((person) => person.userId === userId);
    if (!scelto) return;
    if (!(await chiedi({ testo: t("Passare il diving a {nome}? Diventa titolare al posto tuo e tu torni subacqueo. Non si annulla da qui.", { nome: `${scelto.nome} ${scelto.cognome}`.trim() }), si: t("Passa il diving"), grave: true }))) return;
    setBusy(true);
    setNote(null);
    try {
      const chi = await chiaveDiChiRiceve({ data: { userId } });
      if (!chi.pubblica || !chi.haCodice) {
        throw new Error("La persona scelta deve prima creare e salvare il suo codice di recupero (dal suo Profilo, Sicurezza e privacy). Poi riprova.");
      }
      const pronto = await preparaRichiusura();
      const bustaNuovo = await cifra(chi.pubblica, pronto.privata);
      await passaScuola({ data: { userId, pubblica: pronto.pubblica, pubblicaPersona: chi.pubblica, bustaNuovo, buste: pronto.buste, altre: pronto.altre } });
      togliChiaveDalTelefono();
      await onDone();
    } catch (reason) {
      setNote(messaggioErrore(reason, "Passaggio non riuscito."));
      setBusy(false);
    }
  }

  return (
    <>
    <section className="mt-6 space-y-3 border-t border-line pt-4">
      <h3 className="text-xl">{t("Moduli in arrivo")}</h3>
      <p className="text-sm text-mist">
        {accetta
          ? t("Se li sospendi, i subacquei non possono mandarti moduli nuovi. Lo staff sì.")
          : t("Ora sono sospesi: i subacquei non possono mandarti moduli nuovi. Lo staff sì.")}
      </p>
      <button
        type="button"
        disabled={busy}
        className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
        onClick={() => {
          setBusy(true);
          setNote(null);
          void sospendiModuli({ data: { accetta: !accetta } })
            .then(() => onDone())
            .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non salvato.")))
            .finally(() => setBusy(false));
        }}
      >
        {accetta ? t("Sospendi i nuovi moduli") : t("Riapri i moduli")}
      </button>
    </section>
    <details className="group mt-6 border-t border-line pt-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-xl">
        {t("Cedi il diving a un altro titolare")}
        <span className="shrink-0 text-2xl leading-none text-mist transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="mt-2 space-y-3">
      <p className="text-sm text-mist">{t("Una persona dello staff diventa titolare al posto tuo. I moduli si richiudono con una chiave nuova, che arriva da sola sul telefono del nuovo titolare. Prima deve aver salvato il suo codice di recupero.")}</p>
      <select
        value={userId}
        onChange={(event) => setUserId(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3"
      >
        <option value="">{t("Scegli dallo staff")}</option>
        {(people ?? []).map((person) => (
          <option key={person.userId} value={person.userId}>
            {person.cognome} {person.nome}
          </option>
        ))}
      </select>
      <button type="button" disabled={busy || !userId} onClick={() => void passa()} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60">
        {busy ? t("Passo…") : t("Passa il diving")}
      </button>
      {people && people.length === 0 ? <p className="text-sm text-mist">{t("Prima qualcuno deve entrare nello staff, con il codice.")}</p> : null}
      </div>
    </details>
    {note ? <p className="mt-3 text-sm text-warning">{t(note)}</p> : null}
    </>
  );
}

function DatiPersonali() {
  const t = useT();
  const frame = useFondale();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const titolare = frame.owner && Boolean(frame.club.id);

  const [avanti, setAvanti] = useState<{ fatti: number; totale: number } | null>(null);

  async function scarica() {
    setBusy("scarica");
    setNote(null);
    try {
      const copia = await copiaMieiDati();
      const { zip, mancanti } = await preparaCopia(
        copia,
        async (f) => (await fileCopiaDati({ data: { tabella: f.tabella, id: f.id, campo: f.campo } })).dato,
        apriConChiaviDelTelefono,
        (fatti, totale) => setAvanti({ fatti, totale }),
      );
      scaricaZip(zip, `tritone-dati-${frame.oggi}.zip`);
      if (mancanti.length) setNote(t("Copia scaricata. {n} file chiusi con la tua chiave non sono inclusi: su questo telefono la chiave non c'è. L'elenco è nella pagina Leggimi.", { n: mancanti.length }));
    } catch (reason) {
      setNote(messaggioErrore(reason, "Download non riuscito."));
    } finally {
      setBusy(null);
      setAvanti(null);
    }
  }

  async function chiudi() {
    if (titolare) {
      setNote("Sei titolare di un diving: prima chiudilo o passalo a qualcuno dello staff (Profilo, Diving e staff). Poi puoi eliminare l'account.");
      return;
    }
    if (!(await chiedi({ testo: t("Eliminare l'account per sempre? Logbook, documenti e foto si cancellano e non si recuperano. I moduli già inviati restano ai diving, senza più il tuo accesso. Scarica prima i tuoi dati se ti servono."), scrivi: "ELIMINA", si: t("Elimina l'account"), grave: true }))) return;
    setBusy("chiudi");
    setNote(null);
    try {
      await eliminaAccount({ data: { conferma: "ELIMINA" } });
      clearFondaleCache();
      await signOut("/", { senzaDomanda: true, senzaCassaforte: true });
    } catch (reason) {
      setNote(messaggioErrore(reason, "Account non eliminato."));
      setBusy(null);
    }
  }

  return (
    <section className="mt-10 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Il tuo account")}</h2>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer text-sm text-lagoon">{t("Informativa")}</summary>
        <div className="mt-3">
          <TestoInformativa />
        </div>
      </details>
      <div className="mt-3 flex flex-col gap-2">
        <button type="button" disabled={busy !== null} onClick={() => void scarica()} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60">
          {busy === "scarica" ? (avanti && avanti.totale ? t("Preparo la copia… {fatti} di {totale} file", { fatti: avanti.fatti, totale: avanti.totale }) : t("Preparo la copia…")) : t("Scarica i miei dati")}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => void chiudi()} className="min-h-11 rounded-full border border-line px-4 text-sm text-danger disabled:opacity-60">
          {busy === "chiudi" ? t("Chiudo…") : <><span aria-hidden="true" className="inline-block align-middle text-3xl leading-none text-warning">⚠</span> {t("Elimina account")} <span aria-hidden="true" className="inline-block align-middle text-3xl leading-none text-warning">⚠</span></>}
        </button>
      </div>
      {note ? <p className="mt-3 text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

/** Chiara, scura o come il telefono; e il testo grande. Valgono su questo telefono, in tutta l'app. */
function ChiaraScura() {
  const t = useT();
  const [tema, setTema] = useState<Tema>("scura");
  const [grande, setGrande] = useState(false);

  useEffect(() => {
    setTema(temaScelto());
    setGrande(testoGrande());
  }, []);

  const voci: { valore: Tema; nome: string }[] = [
    { valore: "auto", nome: "Come il telefono" },
    { valore: "chiara", nome: "Chiara" },
    { valore: "scura", nome: "Scura" },
  ];

  return (
    <section className="mt-10 space-y-3 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Chiara o scura")}</h2>
      <p className="text-sm text-mist">{t("Al sole la chiara si legge meglio. Vale su tutta l'app, anche al prossimo accesso.")}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Chiara o scura")}>
        {voci.map((voce) => (
          <button
            key={voce.valore}
            type="button"
            aria-pressed={tema === voce.valore}
            className={`min-h-11 rounded-full border px-4 text-sm ${tema === voce.valore ? "border-lagoon bg-surface font-semibold text-foam" : "border-line"}`}
            onClick={() => {
              impostaTema(voce.valore);
              setTema(voce.valore);
            }}
          >
            {t(voce.nome)}
          </button>
        ))}
      </div>
      <h2 className="pt-4 text-2xl">{t("Testo grande")}</h2>
      <p className="text-sm text-mist">{t("Scritte più grandi in tutta l'app, per leggere senza occhiali.")}</p>
      <button
        type="button"
        aria-pressed={grande}
        className={`min-h-11 rounded-full px-5 text-sm font-medium ${grande ? "bg-lagoon text-ink" : "border border-line"}`}
        onClick={() => {
          const next = !grande;
          impostaTestoGrande(next);
          setGrande(next);
        }}
      >
        {grande ? t("Testo grande acceso") : t("Accendi il testo grande")}
      </button>
    </section>
  );
}

function DocumentiLegali({ diving }: { diving: boolean }) {
  const t = useT();
  const [pdf, setPdf] = useState<{ titolo: string; href: string } | null>(null);
  const [testo, setTesto] = useState(false);
  const voci = [
    { titolo: "Termini e Condizioni d'Uso", versione: "3.14", data: "16 dicembre 2026", href: "/legali/termini-condizioni.pdf" },
    { titolo: "Informativa Privacy", versione: "2.1", data: "25 dicembre 2026", href: "/legali/informativa-privacy.pdf" },
    { titolo: "Condizioni Economiche", versione: "1.6", data: "22 dicembre 2026", href: "/legali/condizioni-economiche.pdf" },
    ...(diving
      ? [{ titolo: "Accordo sul Trattamento dei Dati", versione: "1.6", data: "11 dicembre 2026", href: "/legali/accordo-trattamento.pdf" }]
      : []),
  ];

  return (
    <details className="mt-10 border-t border-line pt-6">
      <summary className="min-h-11 cursor-pointer text-2xl">{t("Termini e privacy")}</summary>
      <ul className="mt-4 space-y-3">
        {voci.map((voce) => (
          <li key={voce.href} className="rounded-2xl border border-line px-4 py-3">
            <p className="font-medium">{t(voce.titolo)}</p>
            <p className="mt-1 text-sm text-mist">v{voce.versione} · {t(voce.data)}</p>
            <button
              type="button"
              className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm"
              onClick={() => setPdf({ titolo: t(voce.titolo), href: voce.href })}
            >
              {t("Visualizza")}
            </button>
          </li>
        ))}
        <li className="rounded-2xl border border-line px-4 py-3">
          <p className="font-medium">{t(SCARICO_TITOLO)}</p>
          <p className="mt-1 text-sm text-mist">v{SCARICO_VERSIONE} · {t(SCARICO_DATA)}</p>
          <button type="button" className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setTesto(true)}>
            {t("Visualizza")}
          </button>
        </li>
      </ul>
      {/* chi gestisce l'app e i crediti: le stesse pagine pubbliche che si aprono dalla pagina di accesso */}
      <p className="mt-3 flex flex-wrap gap-x-5">
        <Link to="/note-legali" className="inline-flex min-h-11 items-center text-sm text-lagoon underline underline-offset-4">
          {t("Chi siamo e note legali")}
        </Link>
        <Link to="/crediti" className="inline-flex min-h-11 items-center text-sm text-lagoon underline underline-offset-4">
          {t("Crediti e licenze")}
        </Link>
      </p>
      <NotaSiae className="mt-2" />
      {pdf ? <FotoPiena src={pdf.href} alt={pdf.titolo} onClose={() => setPdf(null)} /> : null}
      {testo ? <ScaricoDocumento onClose={() => setTesto(false)} /> : null}
    </details>
  );
}

function PopupCuriosita() {
  const t = useT();
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(popupCuriositaAccesi());
  }, []);

  return (
    <section className="mt-10 space-y-3 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Curiosità all'avvio")}</h2>
      <p className="text-sm text-mist">{t("All'avvio, una nozione su immersione, biologia o fisiologia. Si possono spegnere solo questi.")}</p>
      <button
        type="button"
        className={`min-h-11 rounded-full px-5 text-sm font-medium ${on ? "bg-lagoon text-ink" : "border border-line"}`}
        onClick={() => {
          const next = !on;
          impostaPopupCuriosita(next);
          setOn(next);
        }}
      >
        {on ? t("Curiosità all'avvio: accese") : t("Curiosità all'avvio: spente")}
      </button>
    </section>
  );
}

function CodiceCrittografia() {
  const t = useT();
  const frame = useFondale();
  const [note, setNote] = useState<string | null>(null);
  const [aperto, setAperto] = useState(false);
  const [presa, setPresa] = useState("");
  const [stato, setStato] = useState<StatoChiavi | null>(null);
  const [chiavi, setChiavi] = useState(() => tutteLeChiavi().length);

  useEffect(() => {
    let vivo = true;
    const leggi = () => {
      setChiavi(tutteLeChiavi().length);
      void statoChiavi()
        .then((next) => {
          if (vivo) setStato(next);
        })
        .catch(() => undefined);
    };
    leggi();
    window.addEventListener(EVENTO_CHIAVI, leggi);
    return () => {
      vivo = false;
      window.removeEventListener(EVENTO_CHIAVI, leggi);
    };
  }, []);

  const locale = copiaLocale(frame.profile?.userId ?? "");

  function salvaVecchio() {
    try {
      const { diversa } = importaChiaveMia(presa.trim());
      setPresa("");
      setAperto(false);
      setChiavi(tutteLeChiavi().length);
      setNote(
        diversa
          ? "Questo codice è diverso da quello di questo telefono: li tengo tutti e due, e il telefono prova entrambi."
          : "Codice salvato su questo telefono. Da qui apri gli stessi documenti.",
      );
    } catch {
      setNote("Codice non valido. Incolla tutto il testo copiato, da { fino a }.");
    }
  }

  return (
    <section className="mt-10 space-y-3 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Codice di recupero")}</h2>
      <p className="text-sm text-mist">{t("Chiude brevetti, certificato medico e assicurazione. Se cambi telefono o installi l'app, con il codice di recupero li riapri.")}</p>
      {stato?.copia && locale ? (
        <>
          <p className="text-sm">{stato.copia.confermata ? t("Il tuo codice di recupero c'è ed è stato controllato.") : t("Il tuo codice di recupero c'è.")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => apriChiavi("controllo")}>
              {t("Controlla il codice")}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line px-4 text-sm"
              onClick={async () => {
                if (await chiedi({ testo: t("Fare un codice nuovo? Quello di prima smette di funzionare."), si: t("Fai un codice nuovo") })) apriChiavi("nuovo-codice");
              }}
            >
              {t("Fammi un codice nuovo")}
            </button>
          </div>
        </>
      ) : stato?.copia ? (
        <>
          <p className="text-sm">{t("Su questo telefono le chiavi non ci sono ancora: scrivi il tuo codice di recupero.")}</p>
          <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => apriChiavi("recupera")}>
            {t("Scrivi il codice di recupero")}
          </button>
        </>
      ) : chiavi ? (
        <>
          <p className="text-sm text-warning">{t("Non hai ancora un codice di recupero: se cambi telefono, i documenti chiusi non si riaprono.")}</p>
          <button type="button" className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink" onClick={() => apriChiavi("crea")}>
            {t("Crea il codice di recupero")}
          </button>
        </>
      ) : stato ? (
        <p className="text-sm text-mist">{t("La chiave nasce quando carichi il primo documento: in quel momento ti diamo il codice di recupero.")}</p>
      ) : null}
      <details className="text-sm" open={aperto} onToggle={(event) => setAperto((event.currentTarget as HTMLDetailsElement).open)}>
        <summary className="min-h-11 cursor-pointer py-2 text-mist">{t("Ho il codice lungo di prima")}</summary>
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            salvaVecchio();
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block text-mist">{t("Il codice lungo che avevi salvato")}</span>
            <textarea
              value={presa}
              onChange={(event) => setPresa(event.target.value)}
              placeholder={t("Incolla qui il codice copiato")}
              className="min-h-28 w-full rounded-xl border border-line bg-abyss px-3 py-2 text-xs"
            />
          </label>
          <button type="submit" className="min-h-11 rounded-full border border-line px-4 text-sm">
            {t("Salva su questo telefono")}
          </button>
        </form>
      </details>
      {chiavi ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 text-mist">{t("Uscendo, le chiavi restano su questo telefono")}</summary>
          <div className="space-y-2">
            <p className="text-mist">{t("Quando esci, le chiavi dei tuoi documenti restano su questo telefono chiuse a chiave: le riapri solo tu, rientrando con il tuo account, senza riscrivere il codice. Se il telefono non è tuo (o lo dai a qualcuno), toglile.")}</p>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line px-4 text-sm text-danger"
              onClick={async () => {
                if (!(await chiedi({ testo: t("Togliere le chiavi da questo telefono e uscire? Per riaprire qui i tuoi documenti servirà il codice di recupero."), si: t("Togli ed esci"), grave: true }))) return;
                const userId = frame.profile?.userId ?? "";
                void dimenticaQuestoTelefono(userId)
                  .then(() => {
                    clearFondaleCache();
                    return signOut("/", { userId, senzaCassaforte: true });
                  })
                  .catch((reason: unknown) => {
                    if (reason instanceof Error && reason.message === "Uscita annullata.") return;
                    setNote(messaggioErrore(reason, "Non riuscito. Controlla la connessione e riprova."));
                  });
              }}
            >
              {t("Togli le mie chiavi da questo telefono ed esci")}
            </button>
          </div>
        </details>
      ) : null}
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

function CodiceStaff({ onDone }: { onDone: () => Promise<void> }) {
  const t = useT();
  const [codice, setCodice] = useState("");
  const [elenco, setElenco] = useState<StaffMio[] | null>(null);
  // richieste in attesa del titolare (25/12/2026)
  const [inAttesa, setInAttesa] = useState<{ clubId: number; nome: string }[]>([]);
  // link d'invito: codice già messo e nome del diving
  const [invitoDi, setInvitoDi] = useState("");

  useEffect(() => {
    const salvato = invitoSalvato();
    if (!salvato) return;
    setCodice(salvato);
    void nomeDaCodiceStaff({ data: { codice: salvato } })
      .then((esito) => setInvitoDi(esito.nome))
      .catch(() => dimenticaInvito());
  }, []);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    void mieRichiesteStaff().then(setInAttesa).catch(() => undefined);
    return mieiStaff()
      .then(setElenco)
      .catch(() => setElenco([]));
  }

  useEffect(() => {
    let live = true;
    mieiStaff()
      .then((items) => {
        if (live) setElenco(items);
      })
      .catch(() => {
        if (live) setElenco([]);
      });
    mieRichiesteStaff()
      .then((items) => {
        if (live) setInAttesa(items);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className="mt-10 space-y-3 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Staff")}</h2>
      {inAttesa.map((item) => (
        <p key={item.clubId} className="rounded-card border border-warning px-4 py-3 text-sm">
          {t("Richiesta inviata a {nome}: entri nello staff appena il titolare accetta. Ti arriva un avviso.", { nome: item.nome })}
        </p>
      ))}
      {invitoDi ? (
        <p className="rounded-card border border-lagoon px-4 py-3 text-sm">{t("Invito per lo staff di {diving}: il codice è già messo. Tocca «Chiedi di entrare nello staff».", { diving: invitoDi })}</p>
      ) : null}
      <p className="text-sm text-mist">{t("Inserisci il codice che ti dà il titolare. Puoi entrare nello staff di più diving.")}</p>
      <ul className="space-y-2">
        {(elenco ?? []).map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 rounded-card border border-line px-4 py-3">
            <span className="min-w-0">
              <span className="block text-sm">{item.nome}</span>
              {item.sede ? <span className="block text-xs text-mist">{item.sede}</span> : null}
            </span>
            {item.attivo ? (
              <span className="text-xs text-mist">{t("Aperto")}</span>
            ) : (
              <button
                type="button"
                className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm"
                onClick={() => {
                  setBusy(true);
                  setNote(null);
                  void attivaStaff({ data: { id: item.id } })
                    .then(() => onDone())
                    .catch((reason: unknown) => {
                      setNote(messaggioErrore(reason, "Non aperto."));
                      setBusy(false);
                    });
                }}
              >
                {t("Apri")}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setNote(null);
          void becomeInstructor({ data: { codice } })
            .then(async () => {
              setCodice("");
              setInvitoDi("");
              dimenticaInvito();
              await load();
              await onDone();
              setBusy(false);
            })
            .catch((reason: unknown) => {
              setNote(messaggioErrore(reason, "Codice non valido."));
              setBusy(false);
            });
        }}
      >
        <Input label="Inserisci codice staff" value={codice} onChange={setCodice} hint="Ogni diving ha il suo. Puoi aggiungerne un altro quando vuoi." />
        <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium disabled:opacity-60">
          {busy ? t("Invio…") : t("Chiedi di entrare nello staff")}
        </button>
      </form>
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

function PassaggioMezzo({ richiesto, onDone }: { richiesto: boolean; onDone: () => Promise<void> }) {
  const t = useT();
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="mt-6 space-y-2">
      <h3 className="text-xl">{t("Scuola/Club senza mezzo nautico")}</h3>
      <p className="text-sm text-mist">{t("Barche, guide e foglio barca restano chiusi. Puoi chiedere il passaggio al gestore.")}</p>
      {richiesto ? <p className="text-sm text-warning">{t("Richiesta inviata. Solo il gestore può sbloccare il mezzo nautico.")}</p> : null}
      <button
        type="button"
        disabled={busy || richiesto}
        className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
        onClick={() => {
          setBusy(true);
          setNote(null);
          void chiediMezzoNautico()
            .then(() => onDone())
            .catch((reason: unknown) => setNote(messaggioErrore(reason, "Richiesta non inviata.")))
            .finally(() => setBusy(false));
        }}
      >
        {richiesto ? t("In attesa del gestore") : t("Richiedi il passaggio a Diving con mezzo nautico")}
      </button>
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

function Imbarcazioni() {
  const t = useT();
  const [elenco, setElenco] = useState<{ id: number; nome: string }[] | null>(null);
  const [nome, setNome] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    listImbarcazioni()
      .then((items) => {
        if (live) setElenco(items);
      })
      .catch(() => {
        if (live) setElenco([]);
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <section id="imbarcazioni" className="mt-6 scroll-mt-24 space-y-3 border-t border-line pt-4">
      <h3 className="text-xl">{t("Barche")}</h3>
      <p className="text-sm text-mist">{t("Il registro le mostra quando apri un'uscita. Da riva c'è già, non va aggiunta.")}</p>
      <ul className="space-y-2">
        {(elenco ?? []).map((barca) => (
          <li key={barca.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{barca.nome}</span>
            <button
              type="button"
              className="min-h-11 min-w-11 shrink-0 text-danger"
              onClick={() => {
                setBusy(true);
                setNote(null);
                void togliImbarcazione({ data: { id: barca.id } })
                  .then(setElenco)
                  .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non tolta.")))
                  .finally(() => setBusy(false));
              }}
            >
              {t("Togli")}
            </button>
          </li>
        ))}
      </ul>
      {elenco && elenco.length === 0 ? <p className="text-sm text-mist">{t("Nessuna barca, per ora.")}</p> : null}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setNote(null);
          void aggiungiImbarcazione({ data: { nome } })
            .then((items) => {
              setElenco(items);
              setNome("");
              setNote("Barca aggiunta. Compare nel registro.");
            })
            .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non aggiunta.")))
            .finally(() => setBusy(false));
        }}
      >
        <input
          value={nome}
          onChange={(event) => setNome(event.target.value)}
          placeholder={t("Nome della barca")}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
        />
        <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60">
          {t("Aggiungi")}
        </button>
      </form>
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}


function AffiliaDiving({
  nome,
  cognome,
  telefono,
  email,
  anagrafica,
  giaTitolare,
  nomeAttivita,
  mezzoNautico,
  onDone,
}: {
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  anagrafica: Record<string, string>;
  giaTitolare: boolean;
  nomeAttivita: string;
  mezzoNautico: boolean;
  onDone: () => Promise<void>;
}) {
  const t = useT();
  const [richiesta, setRichiesta] = useState<Affiliazione | null>(null);
  const [first, setFirst] = useState(nome);
  const [last, setLast] = useState(cognome);
  const [divingNome, setDivingNome] = useState("");
  const [sede, setSede] = useState("");
  const [cf, setCf] = useState("");
  const [mail, setMail] = useState(email);
  const [phone, setPhone] = useState(telefono);
  const [codice, setCodice] = useState("");
  const [conCodice, setConCodice] = useState(false);
  const [mezzo, setMezzo] = useState<boolean | null>(null);
  const navigate = useNavigate();
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    miaAffiliazione()
      .then((item) => {
        if (live) setRichiesta(item);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const aperta = richiesta && richiesta.stato !== "accettata";
  const oggi = new Date().toISOString().slice(0, 10);
  const inProva = oggi <= FINE_PROVA;

  return (
    <section className="mt-10 space-y-3 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Apri un diving o un club")}</h2>
      <p className="text-sm text-mist">
        {t("Dal Profilo puoi chiedere di aprire un diving o un club. Il gestore riceve i dati e ti manda un codice. Con quel codice diventi titolare.")}
      </p>
      {giaTitolare ? (
        <div className="rounded-card border border-line bg-surface p-4 text-sm">
          <p>
            {mezzoNautico
              ? t("Sei già titolare di un diving{nome}. Non puoi aprirne un altro.", { nome: nomeAttivita ? `: ${nomeAttivita}` : "" })
              : t("Sei già titolare di un club{nome}. Non puoi aprirne un altro.", { nome: nomeAttivita ? `: ${nomeAttivita}` : "" })}
          </p>
        </div>
      ) : aperta ? (
        <div className="rounded-card border border-line bg-surface p-4 text-sm">
          <p>{richiesta.stato === "codice-inviato" ? t("Il gestore ha preparato il codice. Inseriscilo qui.") : t("Richiesta inviata. Il gestore la sta leggendo.")}</p>
          <p className="mt-2 text-mist">
            {richiesta.divingNome} · {richiesta.sede}
            {richiesta.mezzoNautico == null ? "" : ` · ${richiesta.mezzoNautico ? t("Diving, con mezzo nautico") : t("Club o scuola, senza mezzo nautico")}`}
          </p>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setNote(null);
            const manca = campoMancante({ nome: first, cognome: last, mail, phone, divingNome, sede, cf });
            if (manca) {
              setNote(t("Manca: {campo}", { campo: t(manca) }));
              setBusy(false);
              return;
            }
            if (mezzo == null) {
              setNote("Scegli cosa vuoi aprire.");
              setBusy(false);
              return;
            }
            void chiediAffiliazione({
              data: {
                nome: first,
                cognome: last,
                telefono: phone,
                email: mail,
                divingNome,
                sede,
                codiceFiscale: cf,
                divingEmail: "",
                divingTelefono: "",
                anagrafica: istantaneaPersonale(anagrafica, { nome, cognome, telefono, email }),
                mezzoNautico: mezzo,
              },
            })
              .then((item) => {
                setRichiesta(item);
                setNote("Richiesta inviata al gestore.");
              })
              .catch((reason: unknown) => setNote(messaggioErrore(reason, "Richiesta non inviata.")))
              .finally(() => setBusy(false));
          }}
        >
          <fieldset className="space-y-2">
            <legend className="text-sm">{t("Cosa vuoi aprire?")}</legend>
            <button
              type="button"
              className={`min-h-11 w-full rounded-2xl px-4 text-left text-sm ${mezzo === true ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`}
              onClick={() => setMezzo(true)}
            >
              {t("Diving, con mezzo nautico")}
            </button>
            <button
              type="button"
              className={`min-h-11 w-full rounded-2xl px-4 text-left text-sm ${mezzo === false ? "border border-lagoon bg-surface font-medium text-foam" : "border border-line"}`}
              onClick={() => setMezzo(false)}
            >
              {t("Club o scuola, senza mezzo nautico")}
            </button>
          </fieldset>
          {mezzo == null ? null : inProva ? (
            <div className="rounded-card border border-line bg-surface p-4 text-sm">
              <p className="font-medium">{t("Periodo di prova gratuito")}</p>
              <p className="mt-2">{t("Fino al {data} l'attivazione è gratuita.", { data: giornoPerEsteso(FINE_PROVA) })}</p>
              <p className="mt-2">{t("Dopo questa data sarà richiesto il pagamento annuale.")}</p>
              <p className="mt-2">{t("Puoi procedere con l'apertura.")}</p>
            </div>
          ) : (
            // 25/12/2026: niente IBAN qui. Dopo il codice del gestore si paga da una pagina sola, con carta o bonifico.
            <div className="rounded-card border border-line bg-surface p-4 text-sm">
              <p className="font-medium">{mezzo ? t("Piano Diving – {prezzo} / anno", { prezzo: euro(PREZZO_DIVING_CENT) }) : t("Piano Club / Scuola – {prezzo} / anno", { prezzo: euro(PREZZO_SCUOLA_CENT) })}</p>
              <p className="mt-2">{t("Manda la richiesta: il gestore ti manda un codice. Con il codice diventi titolare e paghi dalla pagina «Attiva il tuo diving», con carta o bonifico.")}</p>
            </div>
          )}
          <Input label="Nome" value={first} onChange={setFirst} />
          <Input label="Cognome" value={last} onChange={setLast} />
          <Input label="Mail" value={mail} onChange={setMail} />
          <Input label="Cellulare" value={phone} onChange={setPhone} />
          <Input label="Nome diving" value={divingNome} onChange={setDivingNome} />
          <Input label="Indirizzo diving" value={sede} onChange={setSede} />
          <Input label="Codice fiscale diving" value={cf} onChange={setCf} />
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium disabled:opacity-60">
            {busy ? t("Invio…") : t("Invia richiesta")}
          </button>
        </form>
      )}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setNote(null);
          void riscattaAffiliazione({ data: { codice } })
            .then(async () => {
              await onDone();
              // Dopo la prova gratuita il diving nasce senza piano: si va dritti a «Attiva il tuo diving» (25/12/2026).
              if (new Date().toISOString().slice(0, 10) > FINE_PROVA) void navigate({ to: "/piano", search: { esito: undefined, session_id: undefined, tipo: "struttura" } });
            })
            .catch((reason: unknown) => {
              setNote(messaggioErrore(reason, "Codice non valido."));
              setBusy(false);
            });
        }}
      >
        {giaTitolare ? null : richiesta || conCodice ? (
          <>
            <Input label="Codice del gestore" value={codice} onChange={setCodice} hint="Te lo manda il gestore dopo aver letto la richiesta. Non è il codice staff." />
            <button type="submit" disabled={busy} className="min-h-11 rounded-full border border-line px-5 text-sm disabled:opacity-60">
              {t("Diventa titolare")}
            </button>
          </>
        ) : (
          <button type="button" className="min-h-11 text-sm text-mist underline" onClick={() => setConCodice(true)}>
            {t("Il gestore ti ha già mandato un codice?")}
          </button>
        )}
      </form>
      {note ? <p className="text-sm text-warning">{t(note)}</p> : null}
    </section>
  );
}

function campoMancante(input: { nome: string; cognome: string; mail: string; phone: string; divingNome: string; sede: string; cf: string }): string | null {
  if (!input.nome.trim()) return "Nome";
  if (!input.cognome.trim()) return "Cognome";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.mail.trim())) return "Mail";
  if (input.phone.replace(/\D/g, "").length < 8) return "Cellulare";
  if (input.divingNome.trim().length < 2) return "Nome diving";
  if (input.sede.trim().length < 5) return "Indirizzo diving";
  if (input.cf.replace(/\s/g, "").length < 11) return "Codice fiscale diving";
  return null;
}

function StaffScuola({ evidenzia }: { evidenzia?: string }) {
  const t = useT();
  const frame = useFondale();
  const [people, setPeople] = useState<MembroStaff[] | null>(null);
  const [richieste, setRichieste] = useState<RichiestaStaff[]>([]);
  // dopo aver tolto qualcuno: proposta di cambiare la chiave del diving (25/12/2026)
  const [cambioChiave, setCambioChiave] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [daTogliere, setDaTogliere] = useState<string | null>(null);
  // chi stiamo spostando nello staff a terra, e quante uscite in programma guida (per l'avviso)
  const [aTerra, setATerra] = useState<{ userId: string; uscite: number } | null>(null);
  const [busy, setBusy] = useState(false);

  function togli(person: MembroStaff) {
    setBusy(true);
    setNote(null);
    void togliDalloStaff({ data: { userId: person.userId } })
      .then(() => {
        setPeople((current) => (current ?? []).filter((item) => item.userId !== person.userId));
        setDaTogliere(null);
        setNote(t("{nome} non è più nello staff.", { nome: `${person.cognome} ${person.nome}`.trim() }));
        if (frame.club.hasChiave && person.ruolo !== "terra") setCambioChiave(true);
      })
      .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non sono riuscito a toglierla.")))
      .finally(() => setBusy(false));
  }

  function chiediTerra(person: MembroStaff) {
    setBusy(true);
    setNote(null);
    setDaTogliere(null);
    void impostaRuoloStaff({ data: { userId: person.userId, ruolo: "terra", soloConta: true } })
      .then((esito) => setATerra({ userId: person.userId, uscite: esito.usciteFuture }))
      .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non sono riuscito a spostarla.")))
      .finally(() => setBusy(false));
  }

  function sposta(person: MembroStaff, ruolo: "guida" | "terra") {
    setBusy(true);
    setNote(null);
    void impostaRuoloStaff({ data: { userId: person.userId, ruolo } })
      .then(() => {
        setPeople((current) => (current ?? []).map((item) => (item.userId === person.userId ? { ...item, ruolo } : item)));
        setATerra(null);
        const nome = `${person.cognome} ${person.nome}`.trim();
        setNote(ruolo === "terra" ? t("{nome} ora è staff a terra.", { nome }) : t("{nome} ora è tra le guide.", { nome }));
      })
      .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non sono riuscito a spostarla.")))
      .finally(() => setBusy(false));
  }

  useEffect(() => {
    let live = true;
    listStaff()
      .then((items) => {
        if (live) setPeople(items);
      })
      .catch(() => {
        if (live) setPeople([]);
      });
    richiesteStaff()
      .then((items) => {
        if (live) setRichieste(items);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function rispondi(richiesta: RichiestaStaff, accetta: boolean) {
    const nome = `${richiesta.nome} ${richiesta.cognome}`.trim();
    if (!accetta && !(await chiedi({ testo: t("Rifiutare la richiesta di {nome}?", { nome }), si: t("Rifiuta"), grave: true }))) return;
    setBusy(true);
    setNote(null);
    void rispondiRichiestaStaff({ data: { userId: richiesta.userId, accetta } })
      .then(async () => {
        setRichieste((current) => current.filter((item) => item.userId !== richiesta.userId));
        setNote(accetta ? t("{nome} ora è nello staff, tra le guide.", { nome }) : t("Richiesta di {nome} rifiutata.", { nome }));
        if (accetta) setPeople(await listStaff());
      })
      .catch((reason: unknown) => setNote(messaggioErrore(reason, "Non sono riuscito a rispondere.")))
      .finally(() => setBusy(false));
  }

  async function cambiaChiave() {
    setBusy(true);
    setNote(null);
    try {
      const pronto = await preparaRichiusura();
      await cambiaChiaveScuola({ data: { pubblica: pronto.pubblica, buste: pronto.buste, altre: pronto.altre } });
      salvaChiaveSulTelefono(pronto.privata, frame.club.id ?? undefined);
      setCambioChiave(false);
      setNote(t("Chiave del diving cambiata. Lo staff che resta la riceve da solo."));
      await frame.refresh();
    } catch (reason) {
      setNote(messaggioErrore(reason, "Chiave non cambiata."));
    } finally {
      setBusy(false);
    }
  }

  const guide = (people ?? []).filter((person) => person.ruolo !== "terra");
  const terra = (people ?? []).filter((person) => person.ruolo === "terra");

  const riga = (person: MembroStaff) => {
    const inEvidenza = evidenzia != null && evidenzia === person.userId;
    return (
      <li
        key={person.userId}
        ref={(el) => {
          if (el && inEvidenza && !el.dataset.visto) {
            el.dataset.visto = "1";
            setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
          }
        }}
        className={`rounded-card border px-4 py-3 ${inEvidenza ? "border-warning" : "border-line"}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm">
              {person.cognome} {person.nome}
            </p>
            <p className="mt-1 text-xs text-mist">
              {person.titolare ? t("Titolare") : person.telefono || t("Telefono non indicato")}
            </p>
          </div>
          {daTogliere === person.userId || person.titolare ? null : (
            <button type="button" className="inline-flex min-h-11 shrink-0 items-center text-xs text-mist underline" onClick={() => setDaTogliere(person.userId)}>
              {t("Togli dallo staff")}
            </button>
          )}
        </div>
        {person.titolare ? null : aTerra?.userId === person.userId ? (
          <div className="mt-3 rounded-xl border border-warning/40 p-3">
            <p className="text-sm">
              {t("{nome} non comparirà più tra le guide del registro e dei viaggi. Potrà usare registro, appello, moduli e soci.", { nome: person.nome || person.cognome })}
            </p>
            {aTerra.uscite > 0 ? (
              <p className="mt-2 text-sm text-warning">
                {aTerra.uscite === 1
                  ? t("Guida già 1 uscita in programma: lì comparirà «Guida da cambiare».")
                  : t("Guida già {n} uscite in programma: lì comparirà «Guida da cambiare».", { n: aTerra.uscite })}
              </p>
            ) : null}
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60" onClick={() => sposta(person, "terra")}>
                {busy ? t("Sposto…") : t("Sì, sposta")}
              </button>
              <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setATerra(null)}>
                {t("Annulla")}
              </button>
            </div>
          </div>
        ) : daTogliere === person.userId ? null : (
          <button
            type="button"
            disabled={busy}
            className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
            onClick={() => (person.ruolo === "terra" ? sposta(person, "guida") : chiediTerra(person))}
          >
            {person.ruolo === "terra" ? t("Sposta tra le guide") : t("Sposta nello staff a terra")}
          </button>
        )}
        {daTogliere === person.userId ? (
          <div className="mt-3 rounded-xl border border-warning/40 p-3">
            <p className="text-sm">{t("Togli {nome} dallo staff? Non potrà più aprire il registro né le uscite del diving. I moduli e le uscite già fatte restano.", { nome: person.nome || person.cognome })}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} className="min-h-11 rounded-full bg-danger px-4 text-sm font-medium text-white disabled:opacity-60" onClick={() => togli(person)}>
                {busy ? t("Tolgo…") : t("Sì, togli")}
              </button>
              <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setDaTogliere(null)}>
                {t("Annulla")}
              </button>
            </div>
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <section className="mt-6">
      <h2 className="text-2xl">{t("Staff")}</h2>
      {richieste.length ? (
        <div className="mt-3 space-y-2">
          <h3 className="text-lg">{t("Chiedono di entrare")}</h3>
          <p className="text-xs text-mist">{t("Hanno usato il codice staff. Entrano solo se accetti.")}</p>
          <ul className="space-y-2">
            {richieste.map((richiesta) => (
              <li
                key={richiesta.userId}
                ref={(el) => {
                  if (el && evidenzia === richiesta.userId && !el.dataset.visto) {
                    el.dataset.visto = "1";
                    setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
                  }
                }}
                className={`rounded-card border px-4 py-3 ${evidenzia === richiesta.userId ? "border-warning" : "border-line"}`}
              >
                <p className="text-sm">{richiesta.cognome} {richiesta.nome}</p>
                <p className="mt-1 text-xs text-mist">{[richiesta.telefono, richiesta.email].filter(Boolean).join(" · ") || t("Telefono non indicato")}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60" onClick={() => rispondi(richiesta, true)}>
                    {t("Accetta")}
                  </button>
                  <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60" onClick={() => rispondi(richiesta, false)}>
                    {t("Rifiuta")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {cambioChiave ? (
        <div className="mt-3 rounded-2xl border border-warning bg-warning/10 p-3 text-sm">
          <p>{t("Chi hai tolto potrebbe avere ancora la chiave del diving sul suo telefono. Se vuoi essere sicuro, cambia la chiave: i moduli si richiudono con una chiave nuova e lo staff che resta la riceve da solo.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void cambiaChiave()}>
              {busy ? t("Cambio…") : t("Cambia la chiave del diving")}
            </button>
            <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => setCambioChiave(false)}>
              {t("Non ora")}
            </button>
          </div>
        </div>
      ) : null}
      <h3 className="mt-4 text-lg">{t("Guide e istruttori")}</h3>
      <p className="text-xs text-mist">{t("Compaiono tra le guide del registro e dei viaggi.")}</p>
      <ul className="mt-2 space-y-2">{guide.map(riga)}</ul>
      {people && guide.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessuna guida ancora. Dai il codice staff: chi entra compila la sua Scheda guida da «Moduli».")}</p> : null}
      <h3 className="mt-5 text-lg">{t("Staff a terra")}</h3>
      <p className="text-xs text-mist">{t("Segreteria, skipper, aiuto in banchina: usano registro, appello, moduli e soci, ma non fanno da guida.")}</p>
      <ul className="mt-2 space-y-2">{terra.map(riga)}</ul>
      {people && terra.length === 0 ? <p className="mt-2 text-sm text-mist">{t("Nessuno. Chi accetti dalle richieste arriva tra le guide: se non fa la guida, spostalo qui.")}</p> : null}
      {note ? <p className="mt-2 text-sm text-mist">{t(note)}</p> : null}
    </section>
  );
}

function LogoField() {
  const t = useT();
  const frame = useFondale();
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = frame.club.id;

  async function save(logo: string) {
    if (id == null) return;
    setBusy(true);
    setNote(null);
    try {
      await setClubLogo({ data: { logo } });
      rememberLogo(id, logo || null);
      await frame.refresh();
      setNote(logo ? "Logo aggiornato." : "Logo rimosso.");
    } catch (reason) {
      setNote(messaggioErrore(reason, "Logo non salvato."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-card border border-line p-4">
      <p className="text-sm text-mist">{t("Logo del diving")}</p>
      <div className="mt-3 flex items-center gap-3">
        <ClubLogo
          id={id}
          hasLogo={frame.club.hasLogo}
          name={frame.club.nome}
          className="h-16 w-16 rounded-2xl bg-white object-contain"
        />
        {!frame.club.hasLogo ? <span className="text-sm text-mist">{t("Nessun logo")}</span> : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-lagoon px-4 text-sm font-medium">
          {busy ? t("Carico…") : t("Carica logo")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setBusy(true);
              setNote(null);
              void prepareLogo(file)
                .then((logo) => save(logo))
                .catch((reason: unknown) => {
                  setNote(messaggioErrore(reason, "Immagine non valida."));
                  setBusy(false);
                });
            }}
          />
        </label>
        {frame.club.hasLogo ? (
          <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60" onClick={() => void save("")}>
            {t("Rimuovi")}
          </button>
        ) : null}
      </div>
      {note ? <p className="mt-2 text-sm text-warning">{t(note)}</p> : null}
    </div>
  );
}

function Pair({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

function Input({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  const t = useT();
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-mist">{t(label)}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
      />
      {hint ? <span className="mt-1 block text-xs text-mist">{t(hint)}</span> : null}
    </label>
  );
}

/** Titolo di una sezione chiusa del profilo, con la riga che dice cosa c'è dentro. */
function Titolo({ testo, sotto, uso }: { testo: string; sotto: string; uso: string }) {
  const t = useT();
  return (
    <summary
      onClick={(event) => {
        if (!(event.currentTarget.parentElement as HTMLDetailsElement | null)?.open) contaUso(`profilo:${uso}`);
      }}
    >
      <span className="flex flex-col py-2">
        <span>{t(testo)}</span>
        <span className="text-xs font-normal text-mist">{t(sotto)}</span>
      </span>
    </summary>
  );
}

