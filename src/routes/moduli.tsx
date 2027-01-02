import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { chiudiGiro, iniziaGiro } from "@/lib/giro-moduli";
import { useDatiCompleti } from "@/lib/dati-completi";
import { Award, BadgeCheck, ChevronDown, ClipboardList, HeartPulse, PenLine, UserPlus, UserRound, Waves, Wrench, type LucideIcon } from "lucide-react";
import { AppFrame, useFondale } from "@/components/app-frame";
import { useT } from "@/lib/i18n";
import { formatDay, formatGiornoLungo, formatGiornoMese } from "@/lib/format";
import { DISCLAIMER, FORMS, fonteModulo, type FormDef } from "@/lib/forms";
import { listDivingScelte, listSubmissions, type DivingScelta, type SubmissionListItem } from "@/lib/fondale.functions";
import { SceltaDiving } from "@/components/scelta-diving";
import { ClubLogo } from "@/components/club-logo";
import { LinguaRapidaModuli } from "@/components/lingua-account";
import { SOCIO, STAFF, giornoLocale, leggiQuando, perQuando, ricordaQuando, valePer } from "@/lib/moduli-oggi";
import { giorniTra, spostaGiorno, tipoQuando, type Quando } from "@/lib/moduli-quando";
import { CalendarioGiorni } from "@/components/calendario-giorni";
import { ArchivioModuli } from "@/components/archivio-moduli";
import { DIVING_SCELTO } from "@/lib/invito-moduli";
import { ATTIVITA, leggiAttivita, moduliPer, notaPerBanco, ricordaAttivita, type Attivita } from "@/lib/attivita-moduli";

export const Route = createFileRoute("/moduli")({ component: Page });

function Page() {
  return (
    <AppFrame moduli>
      <Catalog />
    </AppFrame>
  );
}

const ICONE: Record<string, LucideIcon> = {
  "scheda-socio": UserRound,
  "registro-immersione": Waves,
  "scheda-partecipante": UserPlus,
  "questionario-medico": HeartPulse,
  "brevetto-esperienza": Award,
  "informativa-consenso": PenLine,
  "scheda-istruttore": BadgeCheck,
  "registro-attrezzatura": Wrench,
};

const RICORDA = "tritone-diving-moduli";
/** scritto dalla Home («Invia un modulo») e dal cartello col QR del diving: vale più del diving ricordato */
const DA_CERCA = DIVING_SCELTO;

function prendiDaCerca(): number | null {
  try {
    const value = Number(sessionStorage.getItem(DA_CERCA));
    sessionStorage.removeItem(DA_CERCA);
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** AAAA-MM-GG un anno dopo (il 29 febbraio diventa il 28). */
function unAnnoDopo(giorno: string): string {
  const [a, m, g] = giorno.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a + 1, m, 0)).getUTCDate();
  return `${a + 1}-${String(m).padStart(2, "0")}-${String(Math.min(g, ultimo)).padStart(2, "0")}`;
}

function leggiRicordato(): number | null {
  try {
    const value = Number(localStorage.getItem(RICORDA));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function ricorda(id: number) {
  try {
    localStorage.setItem(RICORDA, String(id));
  } catch {
    /* va bene anche senza */
  }
}

function Catalog() {
  const frame = useFondale();
  const latoScuola = (frame.owner || frame.desk) && !frame.comeCliente;
  const forms = FORMS.filter((form) => {
    if (form.key === "scheda-istruttore" && !frame.owner) return false;
    if (form.group === "attrezzatura" && !latoScuola) return false;
    if (!latoScuola && form.group === "staff") return false;
    return true;
  });
  // chi è staff (o titolare) trova la sua scheda istruttore/guida anche nell'area subacqueo, solo per il suo diving
  // lo staff a terra non fa da guida: niente scheda istruttore/guida (20/12/2026)
  const schedaStaff = !latoScuola && frame.desk && !frame.staffTerra ? (FORMS.find((form) => form.key === STAFF) ?? null) : null;
  // il diving apre «Moduli» sui moduli ricevuti; quelli in bianco stanno in «Compila un modulo» (27/12/2026)
  if (latoScuola && frame.desk) return <ArchivioModuli compila={<ModuliBanco forms={forms} />} />;
  return latoScuola ? <CatalogoScuola forms={forms} /> : <CatalogoSub forms={forms} schedaStaff={schedaStaff} mioDiving={frame.club?.id ?? null} />;
}

/**
 * «Per quando?»: oggi, domani o altri giorni. Lo usano la pagina del subacqueo e «Compila un modulo» del diving (`banco`),
 * che ricorda la scelta a parte: al banco i giorni sono del cliente, non di chi compila.
 */
function useQuando(banco: boolean) {
  const oggi = giornoLocale(new Date().toISOString());
  const [quando, setQuando] = useState<Quando>({ dal: oggi, al: oggi });
  const [altroGiorno, setAltroGiorno] = useState(false);
  // Il calendario si apre toccando «Altro giorno» e si richiude da solo quando il periodo è fatto;
  // tornando in Moduli resta chiuso, con i giorni scritti in una riga.
  const [calendario, setCalendario] = useState(false);
  useEffect(() => {
    const ricordato = leggiQuando(oggi, banco);
    setQuando(ricordato);
    setAltroGiorno(tipoQuando(ricordato, oggi) === "giorno" || tipoQuando(ricordato, oggi) === "periodo");
  }, [oggi, banco]);
  const tipo = tipoQuando(quando, oggi);
  const scegliQuando = (nuovo: Quando, altro: boolean) => {
    setQuando(nuovo);
    setAltroGiorno(altro);
    setCalendario(altro && nuovo.dal === nuovo.al);
    ricordaQuando(nuovo, banco);
  };
  return { oggi, quando, tipo, altroGiorno, calendario, scegliQuando, setAltroGiorno, setCalendario };
}

function PerQuando({ scelte }: { scelte: ReturnType<typeof useQuando> }) {
  const t = useT();
  const { oggi, quando, tipo, altroGiorno, calendario, scegliQuando, setAltroGiorno, setCalendario } = scelte;
  return (
    <div className="mt-5">
      <p className="text-xs uppercase tracking-widest text-mist">{t("Per quando?")}</p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={t("Per quando?")}>
        {(
          [
            { nome: "Oggi", acceso: !altroGiorno && tipo === "oggi", tocca: () => scegliQuando({ dal: oggi, al: oggi }, false) },
            { nome: "Domani", acceso: !altroGiorno && tipo === "domani", tocca: () => scegliQuando({ dal: spostaGiorno(oggi, 1), al: spostaGiorno(oggi, 1) }, false) },
            {
              nome: "Altro giorno",
              acceso: altroGiorno,
              tocca: () => {
                setCalendario(!(altroGiorno && calendario));
                setAltroGiorno(true);
              },
            },
          ] as const
        ).map((voce) => (
          <button
            key={voce.nome}
            type="button"
            aria-pressed={voce.acceso}
            onClick={voce.tocca}
            className={`min-h-11 rounded-full border px-2 text-sm ${voce.acceso ? "border-lagoon bg-surface font-semibold text-foam" : "border-line bg-deep"}`}
          >
            {t(voce.nome)}
          </button>
        ))}
      </div>
      {altroGiorno ? (
        <div className="mt-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium first-letter:uppercase">
                {tipo === "periodo" ? t("Dal {inizio} al {fine}", { inizio: formatGiornoMese(quando.dal), fine: formatGiornoMese(quando.al) }) : formatGiornoLungo(quando.dal)}
              </p>
              <p className="text-sm text-mist">{tipo === "periodo" ? t("{n} giorni", { n: giorniTra(quando.dal, quando.al) + 1 }) : t("Solo questo giorno")}</p>
            </div>
            {calendario ? null : (
              <button type="button" className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm" onClick={() => setCalendario(true)}>
                {t("Cambia giorno")}
              </button>
            )}
          </div>
          {calendario ? (
            <>
              <p className="mt-1 text-xs text-mist">{t("Tocca un giorno. Tocca un altro giorno per il periodo.")}</p>
              <div className="mt-2">
                <CalendarioGiorni quando={quando} minimo={oggi} onScegli={(nuovo) => scegliQuando(nuovo, true)} />
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** L'attività che decide quali moduli servono. Al banco (`banco`) è quella del cliente e si ricorda a parte. */
function useAttivita(banco: boolean): [Attivita, (nuova: Attivita) => void] {
  const [attivita, setAttivita] = useState<Attivita>("immersione");
  useEffect(() => {
    setAttivita(leggiAttivita(banco));
  }, [banco]);
  const scegliAttivita = (nuova: Attivita) => {
    setAttivita(nuova);
    ricordaAttivita(nuova, banco);
  };
  return [attivita, scegliAttivita];
}

/** I quattro tasti dell'attività. Il titolo cambia: «Cosa vieni a fare?» per il subacqueo, «Cosa viene a fare?» al banco del diving. */
function CosaFare({ titolo, attivita, onScegli }: { titolo: string; attivita: Attivita; onScegli: (nuova: Attivita) => void }) {
  const t = useT();
  return (
    <div className="mt-5">
      <p className="text-xs uppercase tracking-widest text-mist">{t(titolo)}</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={t(titolo)}>
        {ATTIVITA.map((voce) => (
          <button
            key={voce.id}
            type="button"
            aria-pressed={attivita === voce.id}
            onClick={() => onScegli(voce.id)}
            className={`min-h-11 rounded-full border px-2 text-sm ${attivita === voce.id ? "border-lagoon bg-surface font-semibold text-foam" : "border-line bg-deep"}`}
          >
            {t(voce.nome)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Subacqueo: si sceglie il diving una volta, in cima; contatore e stati sono per quel diving. */
function CatalogoSub({ forms, schedaStaff, mioDiving }: { forms: FormDef[]; schedaStaff: FormDef | null; mioDiving: number | null }) {
  const t = useT();
  const frame = useFondale();
  const datiCompleti = useDatiCompleti();
  const navigate = useNavigate();
  const [diving, setDiving] = useState<DivingScelta[] | null>(null);
  const [mie, setMie] = useState<SubmissionListItem[]>([]);
  const [scelto, setScelto] = useState<number | "">("");

  useEffect(() => {
    let live = true;
    void Promise.all([listDivingScelte().catch(() => [] as DivingScelta[]), listSubmissions({ data: { personali: true } }).catch(() => [] as SubmissionListItem[])]).then(([lista, schede]) => {
      if (!live) return;
      setDiving(lista);
      setMie(schede);
      const ids = new Set(lista.map((item) => item.id));
      const daCerca = prendiDaCerca();
      const ricordato = leggiRicordato();
      const ultimo = schede.find((item) => item.clubId != null && ids.has(item.clubId))?.clubId ?? null;
      const primo = daCerca && ids.has(daCerca) ? daCerca : ricordato && ids.has(ricordato) ? ricordato : ultimo;
      if (primo) {
        setScelto(primo);
        if (primo === daCerca) ricorda(primo);
      }
    });
    return () => {
      live = false;
    };
  }, []);

  const club = diving?.find((item) => item.id === scelto) ?? null;
  // i diving già usati, dal più recente: si toccano senza cercare
  const recenti = useMemo(() => {
    const out: number[] = [];
    const ricordato = leggiRicordato();
    if (ricordato) out.push(ricordato);
    for (const item of [...mie].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      if (item.clubId != null && !out.includes(item.clubId)) out.push(item.clubId);
    }
    return out;
  }, [mie, scelto]);
  // «Per quando?»: oggi, domani o altri giorni. Vale per il conto, per gli stati e per tutto il giro dei moduli.
  const scelteQuando = useQuando(false);
  const { oggi, quando, tipo } = scelteQuando;
  // «Cosa vieni a fare?» (1/1/2027): la scelta decide quali moduli servono. Resta sul telefono; la prima volta è l'immersione.
  const [attivita, scegliAttivita] = useAttivita(false);
  const stato = useMemo(() => {
    const out = new Map<string, SubmissionListItem>();
    if (!club) return out;
    for (const item of mie) {
      if (item.clubId !== club.id) continue;
      const key = item.formKey === "scheda-cliente" ? "registro-immersione" : item.formKey;
      // la scheda socio vale l'anno: conta l'ultima; gli altri moduli valgono per i giorni dell'uscita scritti dentro
      if (key !== SOCIO && key !== STAFF && !valePer(item, quando)) continue;
      const prima = out.get(key);
      // l'inviato vale più della bozza; tra due uguali, il più recente
      if (!prima || (prima.status !== "inviato" && item.status === "inviato") || (prima.status === item.status && item.createdAt > prima.createdAt)) out.set(key, item);
    }
    return out;
  }, [mie, club, quando]);
  // la scheda socio solo per i diving che tesserano i soci (lo decide il titolare nei Dati del diving)
  const socio = club && club.tesseraSoci ? (forms.find((form) => form.key === SOCIO) ?? null) : null;
  const delGiorno = forms.filter((form) => form.key !== SOCIO && form.key !== STAFF);
  const staff = schedaStaff && club && mioDiving != null && club.id === mioDiving ? schedaStaff : null;
  // per l'attività scelta: i moduli che servono (contatore, bottone e giro guardano solo questi), quelli «solo se», e tutti gli altri
  const scelta = moduliPer(attivita);
  const trova = (key: string) => delGiorno.find((form) => form.key === key);
  const servono = scelta.servono.map(trova).filter((form): form is FormDef => Boolean(form));
  const seServe = scelta.seServe.flatMap((voce) => {
    const form = trova(voce.key);
    return form ? [{ form, quando: voce.quando }] : [];
  });
  const altri = delGiorno.filter((form) => !servono.includes(form) && !seServe.some((voce) => voce.form === form));
  const inviati = servono.filter((form) => stato.get(form.key)?.status === "inviato").length;
  const giro = servono.length ? Math.round((inviati / servono.length) * 100) : 0;
  const statoDi = (form: FormDef) => {
    if (!club) return null;
    const riga = stato.get(form.key);
    if (riga?.status === "inviato" && form.key === STAFF) {
      // la scheda staff vale un anno dall'invio, poi va rinnovata
      const fino = unAnnoDopo(giornoLocale(riga.createdAt));
      if (fino < oggi) return { testo: t("Da rinnovare"), fatto: false };
      return { testo: t("Valida fino al {data}", { data: formatDay(fino) }), fatto: true };
    }
    if (riga?.status === "inviato") {
      return { testo: form.key === SOCIO || form.key === STAFF ? t("Inviata il {data}", { data: formatDay(giornoLocale(riga.createdAt)) }) : tipo === "oggi" ? t("Inviato per oggi") : t("Inviato"), fatto: true };
    }
    return { testo: riga?.status === "bozza" ? t("Bozza") : form.key === SOCIO || form.key === STAFF || tipo !== "oggi" ? t("Da inviare") : t("Da inviare oggi"), fatto: false };
  };
  // Un modulo che per questa attività non è chiesto non ha «Da inviare»: il cartellino c'è solo se è già mandato o in bozza.
  const statoSeFatto = (form: FormDef) => (stato.get(form.key) ? statoDi(form) : null);
  // La bozza già salvata per questi giorni si riapre: toccando il modulo non ne nasce uno nuovo.
  const bozzaDi = (form: FormDef): number | undefined => {
    const riga = stato.get(form.key);
    return riga?.status === "bozza" ? riga.id : undefined;
  };
  const perQuandoTesto = perQuando(quando, oggi, t);

  return (
    <div className="mx-auto max-w-3xl">
      {/* La lingua dei moduli si sceglie da qui (1/1/2027): cambia solo i moduli, il resto dell'app resta nella lingua che aveva. */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl leading-none">{t("Moduli")}</h1>
        <LinguaRapidaModuli className="shrink-0" />
      </div>
      {/* Un solo arrivo (27/12/2026): finché il percorso «Completa i tuoi documenti» non è finito si va lì, come da Home e Profilo; dopo, ai dati del Profilo. */}
      {datiCompleti === false ? (
        frame.profile?.role === "subacqueo" && !frame.owner && !frame.platform && frame.wizardOk === false ? (
          <Link to="/inizia" className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-line px-4 py-2.5 text-sm">
            <span className="text-mist">{t("Ti mancano dati nel profilo: i moduli non si compilano da soli.")}</span>
            <span className="shrink-0 text-lagoon">{t("Completa ›")}</span>
          </Link>
        ) : (
          <Link to="/profilo" search={{ scuola: false, apri: "dati" }} className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-line px-4 py-2.5 text-sm">
            <span className="text-mist">{t("Ti mancano dati nel profilo: i moduli non si compilano da soli.")}</span>
            <span className="shrink-0 text-lagoon">{t("Completa ›")}</span>
          </Link>
        )
      ) : null}
      <div className="mt-5">
        <p className="text-xs uppercase tracking-widest text-mist">{t("Per quale diving?")}</p>
        <SceltaDiving
          lista={diving}
          scelto={scelto}
          recenti={recenti}
          onScegli={(id) => {
            setScelto(id);
            ricorda(id);
          }}
        />
      </div>
      <PerQuando scelte={scelteQuando} />
      <CosaFare titolo="Cosa vieni a fare?" attivita={attivita} onScegli={scegliAttivita} />
      {club ? (
        <div className="mt-4 flex items-center gap-4">
          <svg viewBox="0 0 36 36" className="size-16 shrink-0 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" className="text-line" strokeWidth="3" />
            <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" className="text-lagoon" strokeWidth="3" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(4, giro)} 100`} />
          </svg>
          <div>
            <p className="font-display text-2xl leading-none">{t("{n} di {totale}", { n: inviati, totale: servono.length })}</p>
            <p className="mt-1 text-sm text-mist">{tipo === "oggi" ? t("inviati per oggi a {nome}", { nome: club.nome }) : t("inviati {quando} a {nome}", { quando: perQuandoTesto, nome: club.nome })}</p>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-mist">{t("Scegli il diving: i moduli che compili vanno a lui, e qui vedi quali hai già mandato.")}</p>
      )}
      {club && inviati < servono.length ? (
        <button
          type="button"
          className="mt-4 flex min-h-14 w-full items-center justify-center rounded-full bg-lagoon px-4 font-medium text-ink"
          onClick={() => {
            const daFare = servono.filter((form) => stato.get(form.key)?.status !== "inviato");
            const bozze: Record<string, number> = {};
            for (const form of daFare) {
              const id = bozzaDi(form);
              if (id) bozze[form.key] = id;
            }
            iniziaGiro(club.id, daFare.map((form) => form.key), { quando, bozze });
            const prima = daFare[0];
            const bozza = bozze[prima.key];
            if (bozza) void navigate({ to: "/scheda/$id", params: { id: String(bozza) } });
            else void navigate({ to: "/nuova/$formKey", params: { formKey: prima.key }, search: { diving: club.id, dal: quando.dal, al: quando.al } });
          }}
        >
          {tipo === "oggi"
            ? inviati
              ? t("Continua i moduli di oggi ({n})", { n: servono.length - inviati })
              : t("Compila i moduli di oggi ({n})", { n: servono.length })
            : tipo === "domani"
              ? inviati
                ? t("Continua i moduli {quando} ({n})", { quando: perQuandoTesto, n: servono.length - inviati })
                : t("Compila i moduli {quando} ({n})", { quando: perQuandoTesto, n: servono.length })
              : // un altro giorno o un periodo: i giorni sono scritti nella riga sopra, il bottone resta su una riga
                inviati
                ? t("Continua i moduli ({n})", { n: servono.length - inviati })
                : t("Compila i moduli ({n})", { n: servono.length })}
        </button>
      ) : null}
      {club && inviati < servono.length ? <p className="mt-1 text-center text-xs text-mist">{t("Uno dopo l'altro, già compilati con i tuoi dati: controlli e invii.")}</p> : null}
      <ul className="mt-5 grid gap-2.5">
        {servono.map((form) => (
          <li key={form.key}>
            <SchedaModulo form={form} diving={club?.id} stato={statoDi(form)} quando={quando} bozza={bozzaDi(form)} />
          </li>
        ))}
      </ul>
      {seServe.length ? (
        <div className="mt-5">
          <p className="text-xs uppercase tracking-widest text-mist">{t("Solo se serve")}</p>
          <ul className="mt-2 grid gap-2.5">
            {seServe.map(({ form, quando: caso }) => (
              <li key={form.key}>
                <SchedaModulo form={form} diving={club?.id} stato={statoSeFatto(form)} quando={quando} bozza={bozzaDi(form)} nota={t(caso)} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {/* Sua richiesta (1/1/2027): resta la possibilità di vedere tutti i moduli, anche quelli che per questa scelta non servono.
          Qui dentro stanno anche Scheda socio e Scheda staff (sua decisione del 1/1/2027, ore 23:02): valgono un anno e non dipendono
          da «Cosa vieni a fare?», quindi non si mettono tra la domanda e i moduli dell'attività. */}
      {altri.length || socio || staff ? (
        <details className="group mt-5">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl border border-line px-4 text-sm [&::-webkit-details-marker]:hidden">
            <span>{t("Vedi tutti i moduli")}</span>
            <ChevronDown className="size-5 shrink-0 text-mist transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          {socio ? (
            <div className="mt-4">
              <p className="text-xs uppercase tracking-widest text-mist">{t("Iscrizione, vale un anno")}</p>
              <div className="mt-2">
                <SchedaModulo form={socio} diving={club?.id} stato={statoDi(socio)} />
              </div>
            </div>
          ) : null}
          {staff ? (
            <div className="mt-4">
              <p className="text-xs uppercase tracking-widest text-mist">{t("Scheda staff, vale un anno, solo per il tuo diving")}</p>
              <div className="mt-2">
                <SchedaModulo form={staff} diving={club?.id} stato={statoDi(staff)} />
              </div>
            </div>
          ) : null}
          {altri.length ? (
            <>
              <p className={`${socio || staff ? "mt-4" : "mt-3"} text-sm text-mist`}>{t("Gli altri moduli: compilali solo se il diving te li chiede.")}</p>
              <ul className="mt-2 grid gap-2.5">
                {altri.map((form) => (
                  <li key={form.key}>
                    <SchedaModulo form={form} diving={club?.id} stato={statoSeFatto(form)} quando={quando} bozza={bozzaDi(form)} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </details>
      ) : null}
      <Avvertenza />
    </div>
  );
}

/** Chi è titolare senza il banco aperto: gli stessi moduli, in pagina. */
function CatalogoScuola({ forms }: { forms: FormDef[] }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl leading-none">{t("Moduli")}</h1>
      <ModuliBanco forms={forms} />
    </div>
  );
}

/**
 * «Compila un modulo» del diving (titolare e staff), dal 2/1/2027 (sua richiesta): la stessa pagina del subacqueo,
 * senza la scelta del diving. Dall'area del diving si compila per il cliente che si ha davanti e i moduli vanno solo
 * al proprio diving; chi vuole mandarne uno a un altro diving passa all'area Subacqueo.
 * Qui non ci sono gli stati «Inviato»: al banco passano clienti diversi, e i moduli ricevuti stanno nell'elenco di «Moduli».
 */
function ModuliBanco({ forms }: { forms: FormDef[] }) {
  const t = useT();
  const frame = useFondale();
  const navigate = useNavigate();
  const scelteQuando = useQuando(true);
  const { oggi, quando, tipo } = scelteQuando;
  const [attivita, scegliAttivita] = useAttivita(true);
  // Aprendo «Compila un modulo» si comincia per un cliente nuovo: un giro lasciato a metà, con i dati del cliente di prima, finisce qui.
  useEffect(() => {
    chiudiGiro();
  }, []);
  const mio = frame.club.id ?? undefined;
  const socio = forms.find((form) => form.key === SOCIO) ?? null;
  // la scheda istruttore o guida è nell'elenco solo per il titolare: lo staff manda la sua dall'area Subacqueo
  const staff = forms.find((form) => form.key === STAFF) ?? null;
  const delDiving = forms.filter((form) => form.group === "attrezzatura");
  const delGiorno = forms.filter((form) => form.key !== SOCIO && form.key !== STAFF && form.group !== "attrezzatura");
  const scelta = moduliPer(attivita);
  const trova = (key: string) => delGiorno.find((form) => form.key === key);
  const servono = scelta.servono.map(trova).filter((form): form is FormDef => Boolean(form));
  const seServe = scelta.seServe.flatMap((voce) => {
    const form = trova(voce.key);
    return form ? [{ form, quando: voce.quando }] : [];
  });
  const altri = delGiorno.filter((form) => !servono.includes(form) && !seServe.some((voce) => voce.form === form));

  return (
    <>
      <div className="mt-5">
        <p className="text-xs uppercase tracking-widest text-mist">{t("I moduli vanno a")}</p>
        <div className="mt-2 flex min-h-14 items-center gap-3 rounded-xl border border-lagoon bg-surface px-3 py-2">
          {mio != null ? <ClubLogo id={mio} hasLogo={frame.club.hasLogo} name={frame.club.nome} className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" /> : null}
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">{frame.club.nome}</span>
            <span className="block truncate text-xs text-mist">{t("Il tuo diving")}</span>
          </span>
        </div>
      </div>
      <PerQuando scelte={scelteQuando} />
      <CosaFare titolo="Cosa viene a fare?" attivita={attivita} onScegli={scegliAttivita} />
      {mio != null && servono.length ? (
        <>
          <button
            type="button"
            className="mt-5 flex min-h-14 w-full items-center justify-center rounded-full bg-lagoon px-4 font-medium text-ink"
            onClick={() => {
              iniziaGiro(mio, servono.map((form) => form.key), { quando });
              void navigate({ to: "/nuova/$formKey", params: { formKey: servono[0].key }, search: { diving: mio, dal: quando.dal, al: quando.al } });
            }}
          >
            {tipo === "oggi"
              ? t("Compila i moduli di oggi ({n})", { n: servono.length })
              : tipo === "domani"
                ? t("Compila i moduli {quando} ({n})", { quando: perQuando(quando, oggi, t), n: servono.length })
                : t("Compila i moduli ({n})", { n: servono.length })}
          </button>
          <p className="mt-1 text-center text-xs text-mist">{t("Uno dopo l'altro, per lo stesso cliente: i suoi dati li scrivi una volta sola.")}</p>
        </>
      ) : null}
      <ul className="mt-5 grid gap-2.5">
        {servono.map((form) => (
          <li key={form.key}>
            <SchedaModulo form={form} diving={mio} stato={null} quando={quando} onApri={chiudiGiro} />
          </li>
        ))}
      </ul>
      {seServe.length ? (
        <div className="mt-5">
          <p className="text-xs uppercase tracking-widest text-mist">{t("Solo se serve")}</p>
          <ul className="mt-2 grid gap-2.5">
            {seServe.map(({ form, quando: caso }) => (
              <li key={form.key}>
                <SchedaModulo form={form} diving={mio} stato={null} quando={quando} nota={t(notaPerBanco(caso))} onApri={chiudiGiro} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {/* Come per il subacqueo: scheda socio e scheda staff valgono un anno e non dipendono dall'attività, quindi stanno qui dentro.
          Qui dentro sta anche il registro dell'attrezzatura, che è del diving e non del cliente. */}
      <details className="group mt-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl border border-line px-4 text-sm [&::-webkit-details-marker]:hidden">
          <span>{t("Vedi tutti i moduli")}</span>
          <ChevronDown className="size-5 shrink-0 text-mist transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        {socio ? (
          <div className="mt-4">
            <p className="text-xs uppercase tracking-widest text-mist">{t("Iscrizione, vale un anno")}</p>
            <div className="mt-2">
              <SchedaModulo form={socio} diving={mio} stato={null} onApri={chiudiGiro} />
            </div>
          </div>
        ) : null}
        {staff ? (
          <div className="mt-4">
            <p className="text-xs uppercase tracking-widest text-mist">{t("Scheda staff, vale un anno")}</p>
            <div className="mt-2">
              <SchedaModulo form={staff} diving={mio} stato={null} onApri={chiudiGiro} />
            </div>
          </div>
        ) : null}
        {delDiving.length ? (
          <div className="mt-4">
            <p className="text-xs uppercase tracking-widest text-mist">{t("Attrezzatura del diving")}</p>
            <ul className="mt-2 grid gap-2.5">
              {delDiving.map((form) => (
                <li key={form.key}>
                  <SchedaModulo form={form} diving={mio} stato={null} onApri={chiudiGiro} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {altri.length ? (
          <>
            <p className="mt-4 text-sm text-mist">{t("Gli altri moduli: compilali solo se servono.")}</p>
            <ul className="mt-2 grid gap-2.5">
              {altri.map((form) => (
                <li key={form.key}>
                  <SchedaModulo form={form} diving={mio} stato={null} quando={quando} onApri={chiudiGiro} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </details>
      <Avvertenza />
    </>
  );
}

function SchedaModulo({
  form,
  diving,
  stato,
  quando,
  bozza,
  nota,
  onApri,
}: {
  form: FormDef;
  diving?: number;
  stato: { testo: string; fatto: boolean } | null;
  /** i giorni scelti in «Per quando?»: il modulo del giorno si apre già con quelli */
  quando?: Quando;
  /** la bozza già salvata per quei giorni: si riapre quella */
  bozza?: number;
  /** in che caso serve («Solo se il refresh è in mare»): si legge sotto il titolo */
  nota?: string;
  /** al banco del diving: il modulo toccato da solo non fa parte di un giro */
  onApri?: () => void;
}) {
  const classe = `flex items-center gap-3 rounded-2xl border px-3 py-3 ${stato?.fatto ? "border-lagoon/50" : "border-line"} bg-deep`;
  if (bozza) {
    return (
      <Link to="/scheda/$id" params={{ id: String(bozza) }} className={classe}>
        <CorpoModulo form={form} stato={stato} nota={nota} />
      </Link>
    );
  }
  return (
    <Link to="/nuova/$formKey" params={{ formKey: form.key }} search={{ ...(diving ? { diving } : {}), ...(quando ? { dal: quando.dal, al: quando.al } : {}) }} className={classe} onClick={onApri}>
      <CorpoModulo form={form} stato={stato} nota={nota} />
    </Link>
  );
}

function CorpoModulo({ form, stato, nota }: { form: FormDef; stato: { testo: string; fatto: boolean } | null; nota?: string }) {
  const t = useT();
  const Icona = ICONE[form.key] ?? ClipboardList;
  const fonte = fonteModulo(form.key);
  return (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-lagoon">
        <Icona className="size-5" strokeWidth={1.7} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{t(form.title)}</span>
        {nota ? <span className="block text-sm font-medium text-foam">{nota}</span> : null}
        <span className="block text-sm text-mist">{t(form.summary)}</span>
        {fonte.testo ? (
          <span className={`mt-1 inline-block rounded-full border px-2 text-xs ${fonte.legge ? "border-foam/40 text-foam" : "border-line text-mist"}`}>{t(fonte.testo)}</span>
        ) : null}
      </span>
      {stato ? (
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${stato.fatto ? "bg-lagoon/15 text-lagoon" : "bg-warning/15 text-warning"}`}>{stato.testo}</span>
      ) : null}
    </>
  );
}

function Avvertenza() {
  const t = useT();
  return (
    <details className="mt-6 text-xs text-mist">
      <summary className="min-h-11 cursor-pointer list-none py-3 [&::-webkit-details-marker]:hidden">
        {t("Modelli allineati alla legge 70/2026 e alla prassi del settore.")} <span className="text-lagoon">{t("Leggi di più")}</span>
      </summary>
      <p className="leading-relaxed">{t(DISCLAIMER)}</p>
    </details>
  );
}
