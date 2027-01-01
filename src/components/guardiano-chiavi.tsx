import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useFondale } from "@/components/app-frame";
import { PiedeStampa, TestataStampa } from "@/components/testata-stampa";
import {
  EVENTO_CHIAVE_DA_RECUPERARE,
  EVENTO_CHIAVE_NUOVA,
  EVENTO_CHIAVI,
  aggiungiChiavi,
  assicuratiChiaveMia,
  bloccaChiaveNuova,
  chiaveMia,
  chiaviCentro,
  chiaviMie,
  cifra,
  copiaLocale,
  decifra,
  importaChiaveMia,
  salvaChiaveSulTelefono,
  salvaCopiaLocale,
  tutteLeChiavi,
} from "@/lib/cifrario";
import {
  apriChiaveCopia,
  apriPortachiavi,
  chiudiChiaveCopia,
  chiudiPortachiavi,
  creaChiaveCopia,
  creaCodice,
  formattaCodice,
  improntaChiaveCopia,
  normalizzaCodice,
  pubblicaDaPrivata,
  sembraCodiceVecchio,
  unisciChiavi,
} from "@/lib/copia-chiavi";
import {
  chiaveCentroSbagliata,
  confermaCodiceRecupero,
  leggiPortachiaviCopia,
  passaChiaveCentro,
  registraChiavePubblica,
  salvaCopiaChiavi,
  statoChiavi,
  type StatoChiavi,
} from "@/lib/chiavi.functions";
import { messaggioErrore, useT } from "@/lib/i18n";
import { apriLaCassaforte, cassaforteSulTelefono } from "@/lib/cassaforte";

/**
 * Chiavi dei documenti (gruppo 3): sta sempre accesa dietro l'app e
 * - fa vedere il codice di recupero quando nasce la chiave personale;
 * - su un telefono nuovo (o nell'app appena installata) chiede il codice e rimette le chiavi;
 * - tiene aggiornata la copia sul server quando le chiavi cambiano;
 * - dopo una settimana chiede una volta di riscrivere il codice, per essere sicuri che ci sia;
 * - passa la chiave del centro allo staff e la riceve, senza copia e incolla.
 * Da fuori si apre una schermata con apriChiavi("recupera" | "nuovo-codice" | "controllo" | "crea").
 */

export type SchermataChiavi = "recupera" | "nuovo-codice" | "controllo" | "crea" | "staff";
const EVENTO_APRI = "tritone-chiavi-apri";
const SETTIMANA = 7 * 24 * 60 * 60 * 1000;

export function apriChiavi(schermata: SchermataChiavi) {
  window.dispatchEvent(new CustomEvent(EVENTO_APRI, { detail: schermata }));
}

const visto = (userId: string, cosa: string) => `tritone-chiavi-${cosa}-${userId}`;

function giaChiesto(userId: string, cosa: string, perQuanto: number): boolean {
  try {
    const quando = Number(localStorage.getItem(visto(userId, cosa)) ?? 0);
    return Date.now() - quando < perQuanto;
  } catch {
    return true;
  }
}

function segnaChiesto(userId: string, cosa: string) {
  try {
    localStorage.setItem(visto(userId, cosa), String(Date.now()));
  } catch {
    /* niente */
  }
}

type Schermo =
  | { tipo: "codice"; codice: string; motivo: "nuovo" | "cambiato" | "esistente" }
  | { tipo: "recupera"; obbligo: boolean }
  | { tipo: "salva-esistenti" }
  | { tipo: "controllo" }
  | { tipo: "staff" }
  | null;

export function GuardianoChiavi() {
  const frame = useFondale();
  const userId = frame.profile?.userId ?? "";
  const [stato, setStato] = useState<StatoChiavi | null>(null);
  const [schermo, setSchermo] = useState<Schermo>(null);
  const occupato = useRef(false);
  const statoRef = useRef<StatoChiavi | null>(null);

  const leggi = useCallback(async (): Promise<StatoChiavi | null> => {
    if (!userId) return null;
    try {
      const nuovo = await statoChiavi();
      statoRef.current = nuovo;
      setStato(nuovo);
      // sul server c'è una copia ma questo telefono non ha la sua chiave: niente chiave personale nuova finché non scrive il codice
      bloccaChiaveNuova(Boolean(nuovo.copia) && !copiaLocale(userId));
      return nuovo;
    } catch {
      return null;
    }
  }, [userId]);

  /** Rimanda il portachiavi al server, chiuso con la chiave della copia di questo telefono. */
  const aggiornaCopia = useCallback(async () => {
    const locale = copiaLocale(userId);
    if (!locale) return;
    try {
      const chiavi = tutteLeChiavi();
      // si rimanda solo se le chiavi sono cambiate dall'ultima volta (anche se cambiate fuori dall'app)
      const firma = chiavi.map((item) => item.privata).sort().join("|");
      const giaInviata = visto(userId, "inviate");
      const impronta = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(firma))), (b) => b.toString(16).padStart(2, "0")).join("");
      if (localStorage.getItem(giaInviata) === impronta) return;
      const portachiavi = await chiudiPortachiavi(locale.kb, chiavi);
      await salvaCopiaChiavi({ data: { portachiavi, impronta: await improntaChiaveCopia(locale.kb) } });
      localStorage.setItem(giaInviata, impronta);
    } catch (reason) {
      if (reason instanceof Error && reason.message.includes("COPIA_VECCHIA")) {
        // sul server c'è una copia fatta da un altro telefono con un altro codice: serve quel codice
        localStorage.removeItem("tritone-copia-chiavi");
        await leggi();
      }
    }
  }, [leggi, userId]);

  /** Prima copia (o ricomincio da capo): chiave della copia nuova, codice nuovo, su al server. */
  const creaCopia = useCallback(
    async (sostituisci: boolean): Promise<string> => {
      const kb = creaChiaveCopia();
      const codice = creaCodice();
      const chiusa = await chiudiChiaveCopia(kb, codice);
      const portachiavi = await chiudiPortachiavi(kb, tutteLeChiavi());
      await salvaCopiaChiavi({ data: { ...chiusa, portachiavi, impronta: await improntaChiaveCopia(kb), sostituisci } });
      salvaCopiaLocale({ userId, kb, creata: Date.now() });
      bloccaChiaveNuova(false);
      await leggi();
      return codice;
    },
    [leggi, userId],
  );

  /** Pubblica la propria chiave, riceve la chiave del centro, la passa a chi non ce l'ha. Tutto in silenzio. */
  const sincronizzaCentro = useCallback(
    async (s: StatoChiavi) => {
      const mia = chiaveMia();
      if (mia && s.pubblica !== mia.pubblica) {
        await registraChiavePubblica({ data: { pubblica: mia.pubblica } }).catch(() => undefined);
        return void leggi();
      }
      if (!s.centro) return;
      let giusta = "";
      for (const privata of chiaviCentro()) {
        try {
          if ((await pubblicaDaPrivata(privata)) === s.centro.pubblica) {
            giusta = privata;
            break;
          }
        } catch {
          /* chiave rovinata: provo la prossima */
        }
      }
      if (!giusta && s.bustaCentro) {
        let ricevuta = "";
        for (const privata of chiaviMie()) {
          try {
            ricevuta = await decifra(privata, s.bustaCentro.busta);
            break;
          } catch {
            /* provo la prossima */
          }
        }
        const valida = ricevuta ? await pubblicaDaPrivata(ricevuta).then((p) => p === s.centro?.pubblica, () => false) : false;
        if (valida) {
          salvaChiaveSulTelefono(ricevuta, s.centro.clubId);
          giusta = ricevuta;
        } else if (ricevuta || chiaviMie().length) {
          await chiaveCentroSbagliata().catch(() => undefined);
        }
      }
      if (giusta && s.staffSenzaChiave.length) {
        const buste = await Promise.all(s.staffSenzaChiave.map(async (item) => ({ userId: item.userId, pubblica: item.pubblica, busta: await cifra(item.pubblica, giusta) })));
        await passaChiaveCentro({ data: { buste } }).catch(() => undefined);
      }
      if (!giusta && !chiaveMia() && !s.copia && !giaChiesto(userId, "staff", 3 * 24 * 60 * 60 * 1000)) {
        // nello staff di un diving con la chiave, ma senza chiave personale: senza non riceve la chiave del centro
        setSchermo((attuale) => attuale ?? { tipo: "staff" });
      }
    },
    [leggi, userId],
  );

  // all'avvio e quando cambia chi è entrato
  useEffect(() => {
    let vivo = true;
    // rientro sullo stesso telefono: prima si riaprono le chiavi lasciate nella cassaforte (niente codice da scrivere)
    const daCassaforte = Boolean(userId) && cassaforteSulTelefono(userId) && !copiaLocale(userId);
    if (daCassaforte) bloccaChiaveNuova(true);
    void (async () => {
      if (daCassaforte) await apriLaCassaforte(userId);
      const s = await leggi();
      if (!vivo || !s) return;
      const locale = copiaLocale(userId);
      const chiavi = tutteLeChiavi();
      if (s.copia && !locale) {
        // telefono nuovo, app appena installata o copia fatta da un altro telefono
        if (!giaChiesto(userId, "recupera", 24 * 60 * 60 * 1000)) setSchermo({ tipo: "recupera", obbligo: false });
      } else if (!s.copia && chiavi.length > 0 && !giaChiesto(userId, "salva", 3 * 24 * 60 * 60 * 1000)) {
        // chi aveva già la chiave da prima: una volta, «Salva il tuo codice di recupero»
        setSchermo({ tipo: "salva-esistenti" });
      } else if (s.copia && locale && !s.copia.confermata && Date.now() - Date.parse(s.copia.codiceCambiato) > SETTIMANA && !giaChiesto(userId, "controllo", 24 * 60 * 60 * 1000)) {
        setSchermo({ tipo: "controllo" });
      }
      await aggiornaCopia();
      await sincronizzaCentro(s);
    })();
    return () => {
      vivo = false;
    };
  }, [aggiornaCopia, leggi, sincronizzaCentro, userId]);

  // eventi dalle altre parti dell'app
  useEffect(() => {
    const nuova = () => {
      if (occupato.current) return;
      occupato.current = true;
      void creaCopia(false)
        .then((codice) => setSchermo({ tipo: "codice", codice, motivo: "nuovo" }))
        .catch(() => setSchermo({ tipo: "salva-esistenti" }))
        .finally(() => {
          occupato.current = false;
        });
    };
    const cambiate = () => {
      void aggiornaCopia().then(async () => {
        const s = await leggi();
        if (s) await sincronizzaCentro(s);
      });
    };
    const recupera = () => setSchermo({ tipo: "recupera", obbligo: true });
    const apri = (event: Event) => {
      const cosa = (event as CustomEvent<SchermataChiavi>).detail;
      if (cosa === "recupera") setSchermo({ tipo: "recupera", obbligo: false });
      else if (cosa === "controllo") setSchermo({ tipo: "controllo" });
      else if (cosa === "staff") setSchermo({ tipo: "staff" });
      else if (cosa === "crea") setSchermo({ tipo: "salva-esistenti" });
      else if (cosa === "nuovo-codice") {
        void nuovoCodice().then((codice) => {
          if (codice) setSchermo({ tipo: "codice", codice, motivo: "cambiato" });
        });
      }
    };
    window.addEventListener(EVENTO_CHIAVE_NUOVA, nuova);
    window.addEventListener(EVENTO_CHIAVI, cambiate);
    window.addEventListener(EVENTO_CHIAVE_DA_RECUPERARE, recupera);
    window.addEventListener(EVENTO_APRI, apri);
    return () => {
      window.removeEventListener(EVENTO_CHIAVE_NUOVA, nuova);
      window.removeEventListener(EVENTO_CHIAVI, cambiate);
      window.removeEventListener(EVENTO_CHIAVE_DA_RECUPERARE, recupera);
      window.removeEventListener(EVENTO_APRI, apri);
    };
  });

  /** Codice nuovo per la stessa copia: quello vecchio smette di funzionare. */
  async function nuovoCodice(): Promise<string | null> {
    const locale = copiaLocale(userId);
    if (!locale) {
      setSchermo({ tipo: statoRef.current?.copia ? "recupera" : "salva-esistenti", ...(statoRef.current?.copia ? { obbligo: false } : {}) } as Schermo);
      return null;
    }
    const codice = creaCodice();
    const chiusa = await chiudiChiaveCopia(locale.kb, codice);
    await salvaCopiaChiavi({ data: { ...chiusa, portachiavi: "", impronta: await improntaChiaveCopia(locale.kb) } });
    salvaCopiaLocale({ ...locale, salvato: false, creata: Date.now() });
    await leggi();
    return codice;
  }

  function chiudi() {
    setSchermo(null);
  }

  if (!schermo) return null;
  if (schermo.tipo === "codice") {
    return (
      <MostraCodice
        codice={schermo.codice}
        motivo={schermo.motivo}
        onFatto={() => {
          const locale = copiaLocale(userId);
          if (locale) salvaCopiaLocale({ ...locale, salvato: true });
          chiudi();
        }}
      />
    );
  }
  if (schermo.tipo === "recupera") {
    return (
      <Recupera
        obbligo={schermo.obbligo}
        stato={stato}
        onRecuperato={async (kb) => {
          salvaCopiaLocale({ userId, kb, creata: Date.now(), controllata: Date.now(), salvato: true });
          bloccaChiaveNuova(false);
          await confermaCodiceRecupero().catch(() => undefined);
          await aggiornaCopia();
          const s = await leggi();
          if (s) await sincronizzaCentro(s);
          chiudi();
        }}
        onRicomincia={async () => {
          if (!chiaveMia()) {
            bloccaChiaveNuova(false);
            occupato.current = true;
            try {
              await assicuratiChiaveMia();
            } finally {
              occupato.current = false;
            }
          }
          const codice = await creaCopia(true);
          setSchermo({ tipo: "codice", codice, motivo: "nuovo" });
        }}
        onDopo={() => {
          segnaChiesto(userId, "recupera");
          chiudi();
        }}
      />
    );
  }
  if (schermo.tipo === "controllo") {
    return (
      <Controllo
        stato={stato}
        userId={userId}
        onGiusto={async () => {
          await confermaCodiceRecupero().catch(() => undefined);
          const locale = copiaLocale(userId);
          if (locale) salvaCopiaLocale({ ...locale, controllata: Date.now(), salvato: true });
          await leggi();
          chiudi();
        }}
        onNuovo={async () => {
          const codice = await nuovoCodice();
          if (codice) setSchermo({ tipo: "codice", codice, motivo: "cambiato" });
        }}
        onDopo={() => {
          segnaChiesto(userId, "controllo");
          chiudi();
        }}
      />
    );
  }
  return (
    <CreaCodice
      staff={schermo.tipo === "staff"}
      onCrea={async () => {
        if (schermo.tipo === "staff" || !chiaveMia()) {
          occupato.current = true;
          try {
            await assicuratiChiaveMia();
          } finally {
            occupato.current = false;
          }
        }
        const codice = await creaCopia(false);
        setSchermo({ tipo: "codice", codice, motivo: schermo.tipo === "staff" ? "nuovo" : "esistente" });
      }}
      onDopo={() => {
        segnaChiesto(userId, schermo.tipo === "staff" ? "staff" : "salva");
        chiudi();
      }}
    />
  );
}

function Pagina({ sopra, titolo, children }: { sopra: string; titolo: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-abyss" role="dialog" aria-modal="true" aria-label={titolo}>
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 py-8 pt-[calc(1.25rem+env(safe-area-inset-top))]">
        <p className="text-xs uppercase tracking-widest text-lagoon">{sopra}</p>
        <h1 className="mt-2 text-3xl leading-none">{titolo}</h1>
        {children}
      </main>
    </div>
  );
}

function MostraCodice({ codice, motivo, onFatto }: { codice: string; motivo: "nuovo" | "cambiato" | "esistente"; onFatto: () => void }) {
  const t = useT();
  const [fatto, setFatto] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  const bello = formattaCodice(codice);
  const testoDaSalvare = t("Codice di recupero Tritone: {codice}", { codice: bello });

  return (
    <Pagina sopra={t("Solo per te")} titolo={t("Il tuo codice di recupero")}>
      <p className="mt-4 text-sm leading-relaxed text-mist">
        {motivo === "cambiato"
          ? t("È il codice nuovo: quello di prima non vale più.")
          : t("Chiude brevetti, certificato medico e assicurazione. Se cambi telefono o installi l'app, con questo codice li riapri. Senza, non si riaprono più.")}
      </p>
      <p data-codice-recupero className="mt-6 select-all rounded-2xl border border-warning/60 bg-deep px-4 py-5 text-center font-mono text-2xl tracking-wider text-foam">
        {/* tre gruppi per riga: si legge e si ricopia meglio */}
        <span className="block">{bello.slice(0, 14)}</span>
        <span className="block">{bello.slice(15)}</span>
      </p>
      <p className="mt-2 text-xs text-mist">{t("Non lo chiediamo mai per mail o telefono. Non darlo a nessuno.")}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink"
          onClick={() => {
            void navigator.clipboard.writeText(bello).then(
              () => {
                setFatto(true);
                setNota("Codice copiato. Incollalo in un posto sicuro, solo tuo.");
              },
              () => setNota("Copia non riuscita: scrivilo a mano o fotografalo."),
            );
          }}
        >
          {t("Copia")}
        </button>
        {typeof navigator !== "undefined" && "share" in navigator ? (
          <button
            type="button"
            className="min-h-11 rounded-full border border-line px-4 text-sm"
            onClick={() => {
              void navigator.share({ title: t("Il tuo codice di recupero"), text: testoDaSalvare }).then(
                () => setFatto(true),
                () => undefined,
              );
            }}
          >
            {t("Condividi")}
          </button>
        ) : null}
        <button
          type="button"
          className="min-h-11 rounded-full border border-line px-4 text-sm"
          onClick={() => {
            setFatto(true);
            window.print();
          }}
        >
          {t("Stampa")}
        </button>
      </div>
      {!fatto ? (
        <button type="button" className="mt-1 inline-flex min-h-11 items-center self-start text-sm text-mist underline underline-offset-4" onClick={() => setFatto(true)}>
          {t("L'ho scritto a mano")}
        </button>
      ) : null}
      {nota ? <p className="mt-3 text-sm text-warning">{t(nota)}</p> : null}
      <button type="button" disabled={!fatto} onClick={onFatto} className="mt-8 min-h-12 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-40">
        {t("Ho messo il codice al sicuro")}
      </button>
      <div className="stampa-codice px-4 py-5 md:px-8">
        <TestataStampa dentro cosa={t("Documenti")} titolo={t("Il tuo codice di recupero")} />
        <p className="codice">{bello}</p>
        <p>{t("Tritone · chiude brevetti, certificato medico e assicurazione.")}</p>
        <p>{t("Su un telefono nuovo: entra, scrivi questo codice e ritrovi i tuoi documenti. Tienilo solo per te.")}</p>
        <PiedeStampa />
      </div>
      <style>{`
        @media screen { .stampa-codice { display: none; } }
        @media print {
          body * { visibility: hidden !important; }
          /* la pagina che sta dietro non occupa fogli: prima il codice usciva su tanti fogli quanti ne occupava lei */
          body .cornice-app { display: none !important; }
          .stampa-codice, .stampa-codice * { visibility: visible !important; }
          .stampa-codice { position: fixed; inset: 0; background: #fff; color: #000; font-family: var(--font-sans), sans-serif; font-size: 11pt; line-height: 1.5; }
          .stampa-codice .codice { font-family: monospace; font-size: 22pt; letter-spacing: 2px; margin: 1cm 0; }
        }
      `}</style>
    </Pagina>
  );
}

function CampoCodice({ valore, onChange, etichetta }: { valore: string; onChange: (v: string) => void; etichetta: string }) {
  return (
    <label className="mt-5 block text-sm">
      <span className="mb-1 block text-mist">{etichetta}</span>
      <textarea
        value={valore}
        onChange={(event) => onChange(event.target.value)}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        rows={2}
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
        className="w-full rounded-xl border border-line bg-deep px-3 py-3 font-mono text-lg tracking-wider text-foam outline-none focus-visible:border-lagoon"
      />
    </label>
  );
}

function Recupera({
  obbligo,
  stato,
  onRecuperato,
  onRicomincia,
  onDopo,
}: {
  obbligo: boolean;
  stato: StatoChiavi | null;
  onRecuperato: (kb: string) => Promise<void>;
  onRicomincia: () => Promise<void>;
  onDopo: () => void;
}) {
  const t = useT();
  const [codice, setCodice] = useState("");
  const [nota, setNota] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [perso, setPerso] = useState(false);

  async function usa() {
    setNota(null);
    if (sembraCodiceVecchio(codice)) {
      // il codice lungo di prima: rimette quella chiave, poi serve un codice di recupero nuovo
      try {
        importaChiaveMia(codice);
        setPerso(true);
        setNota("Chiave di prima rimessa su questo telefono. Ora crea il codice di recupero nuovo.");
      } catch {
        setNota("Codice non valido.");
      }
      return;
    }
    if (!normalizzaCodice(codice)) {
      setNota("Il codice ha 24 caratteri, a gruppi di quattro. Controlla di averlo scritto tutto.");
      return;
    }
    const copia = stato?.copia;
    if (!copia) return;
    setBusy(true);
    try {
      const kb = await apriChiaveCopia(copia, codice);
      const salvato = await leggiPortachiaviCopia();
      if (salvato?.portachiavi) aggiungiChiavi(unisciChiavi([], await apriPortachiavi(kb, salvato.portachiavi)));
      await onRecuperato(kb);
    } catch (reason) {
      setNota(messaggioErrore(reason, "Codice non giusto."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pagina sopra={t("Chiave dei documenti")} titolo={t("Hai un codice di recupero?")}>
      <p className="mt-4 text-sm leading-relaxed text-mist">
        {obbligo
          ? t("Per chiudere un documento nuovo prima ritrova le tue chiavi: scrivi il codice di recupero che hai salvato.")
          : t("Su questo telefono le chiavi dei tuoi documenti non ci sono ancora. Scrivi il codice di recupero e ritrovi brevetti, certificato e assicurazione.")}
      </p>
      <CampoCodice valore={codice} onChange={setCodice} etichetta={t("Codice di recupero")} />
      {nota ? <p className="mt-3 text-sm text-warning">{t(nota)}</p> : null}
      <button type="button" disabled={busy || !codice.trim()} onClick={() => void usa()} className="mt-4 min-h-12 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-50">
        {busy ? t("Controllo…") : t("Ritrova le chiavi")}
      </button>
      {perso ? (
        <div className="mt-6 space-y-3 rounded-2xl border border-warning/60 p-4">
          <p className="text-sm">{t("Senza il codice, i documenti chiusi con la chiave di prima non si riaprono su questo telefono. Il diving li vede lo stesso. Ne creo uno nuovo: da qui in poi vale quello.")}</p>
          <button
            type="button"
            disabled={busy}
            className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-50"
            onClick={() => {
              setBusy(true);
              void onRicomincia()
                .catch((reason: unknown) => setNota(messaggioErrore(reason, "Non riuscito.")))
                .finally(() => setBusy(false));
            }}
          >
            {t("Crea un codice nuovo")}
          </button>
        </div>
      ) : (
        <button type="button" className="mt-3 inline-flex min-h-11 items-center self-start text-sm text-mist underline underline-offset-4" onClick={() => setPerso(true)}>
          {t("Non ho più il codice")}
        </button>
      )}
      <button type="button" className="mt-1 inline-flex min-h-11 items-center self-start text-sm text-mist underline underline-offset-4" onClick={onDopo}>
        {t("Più tardi")}
      </button>
    </Pagina>
  );
}

function Controllo({ stato, userId, onGiusto, onNuovo, onDopo }: { stato: StatoChiavi | null; userId: string; onGiusto: () => Promise<void>; onNuovo: () => Promise<void>; onDopo: () => void }) {
  const t = useT();
  const [codice, setCodice] = useState("");
  const [nota, setNota] = useState<string | null>(null);
  const [sbagliato, setSbagliato] = useState(false);
  const [busy, setBusy] = useState(false);

  async function prova() {
    setNota(null);
    const copia = stato?.copia;
    const locale = copiaLocale(userId);
    if (!copia || !locale) return;
    if (!normalizzaCodice(codice)) {
      setNota("Il codice ha 24 caratteri, a gruppi di quattro. Controlla di averlo scritto tutto.");
      return;
    }
    setBusy(true);
    try {
      const kb = await apriChiaveCopia(copia, codice);
      if (kb !== locale.kb) throw new Error("Codice non giusto.");
      await onGiusto();
    } catch {
      setSbagliato(true);
      setNota("Non è quello giusto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pagina sopra={t("Una volta sola")} titolo={t("Ti ricordi dove hai messo il codice?")}>
      <p className="mt-4 text-sm leading-relaxed text-mist">{t("Riscrivilo qui: controlliamo che sia quello giusto, così se cambi telefono sei sicuro di ritrovare i tuoi documenti.")}</p>
      <CampoCodice valore={codice} onChange={setCodice} etichetta={t("Codice di recupero")} />
      {nota ? <p className="mt-3 text-sm text-warning">{t(nota)}</p> : null}
      <button type="button" disabled={busy || !codice.trim()} onClick={() => void prova()} className="mt-4 min-h-12 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-50">
        {busy ? t("Controllo…") : t("Controlla")}
      </button>
      <button
        type="button"
        className={`mt-3 inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4 ${sbagliato ? "text-warning" : "text-mist"}`}
        onClick={() => {
          setBusy(true);
          void onNuovo()
            .catch((reason: unknown) => setNota(messaggioErrore(reason, "Non riuscito.")))
            .finally(() => setBusy(false));
        }}
      >
        {t("Non lo trovo: fammi un codice nuovo")}
      </button>
      <button type="button" className="mt-1 inline-flex min-h-11 items-center self-start text-sm text-mist underline underline-offset-4" onClick={onDopo}>
        {t("Più tardi")}
      </button>
    </Pagina>
  );
}

function CreaCodice({ staff, onCrea, onDopo }: { staff: boolean; onCrea: () => Promise<void>; onDopo: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  return (
    <Pagina sopra={t("Chiave dei documenti")} titolo={staff ? t("Il tuo codice per i moduli del diving") : t("Salva il tuo codice di recupero")}>
      <p className="mt-4 text-sm leading-relaxed text-mist">
        {staff
          ? t("Con il tuo codice, la chiave del diving arriva da sola su questo telefono e i moduli chiusi si aprono. Niente da copiare dal titolare.")
          : t("Le chiavi dei tuoi documenti sono solo su questo telefono. Con il codice di recupero le ritrovi se cambi telefono o installi l'app.")}
      </p>
      {nota ? <p className="mt-3 text-sm text-warning">{t(nota)}</p> : null}
      <button
        type="button"
        disabled={busy}
        className="mt-6 min-h-12 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-50"
        onClick={() => {
          setBusy(true);
          setNota(null);
          void onCrea()
            .catch((reason: unknown) => setNota(messaggioErrore(reason, "Non riuscito.")))
            .finally(() => setBusy(false));
        }}
      >
        {busy ? t("Creo…") : t("Crea il codice")}
      </button>
      <button type="button" className="mt-1 inline-flex min-h-11 items-center self-start text-sm text-mist underline underline-offset-4" onClick={onDopo}>
        {t("Più tardi")}
      </button>
    </Pagina>
  );
}
