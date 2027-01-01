import { useEffect, useState } from "react";
import { Link, Navigate, createFileRoute } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { AppFrame, useFondale } from "@/components/app-frame";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { formatDay } from "@/lib/format";
import { messaggioErrore, useT } from "@/lib/i18n";
import { seiInRegola } from "@/lib/in-regola.functions";
import { luceDiTutto, type AreaChiave, type AreaRegola, type Luce, type Motivo, type RigaRegola, type SeiInRegola } from "@/lib/in-regola";

// «Sei in regola?» (1/1/2027): una pagina sola, col semaforo, per il titolare. Mette insieme quello che era sparso
// tra Registro, Staff, documenti delle persone, schede istruttore o guida e registro attrezzatura. Non cambia niente: legge.
export const Route = createFileRoute("/in-regola")({ component: Page });

function Page() {
  return (
    <AppFrame>
      <InRegola />
    </AppFrame>
  );
}

const COLORE: Record<Luce, string> = {
  rosso: "bg-danger",
  giallo: "bg-warning-fill",
  verde: "bg-emerald-400",
  vuoto: "bg-mist/40",
};

const TITOLO: Record<AreaChiave, string> = {
  registri: "Registri delle uscite",
  staff: "Staff: brevetto e certificato medico",
  polizze: "Polizze",
  soccorso: "Primo soccorso",
  attrezzatura: "Attrezzatura",
};

/** Cosa c'è scritto quando l'area è a posto: {n} sono le persone o i pezzi guardati. */
const A_POSTO: Record<AreaChiave, string> = {
  registri: "Nessun registro aperto dei giorni passati.",
  staff: "Brevetti e certificati medici a posto. Persone guardate: {n}.",
  polizze: "Polizze a posto. Persone guardate: {n}.",
  soccorso: "Abilitazioni e schede a posto. Persone guardate: {n}.",
  attrezzatura: "Nessuna scadenza vicina. Pezzi guardati: {n}.",
};

const VUOTO: Record<AreaChiave, string> = {
  registri: "Nessun registro aperto dei giorni passati.",
  staff: "Nessuno nello staff, per ora.",
  polizze: "Nessuno nello staff, per ora.",
  soccorso: "Nessuno nello staff, per ora.",
  attrezzatura: "Nessun pezzo nel registro attrezzatura, per ora.",
};

/** Chi sistema la cosa, e dove: una riga sotto l'elenco. */
const COME: Record<AreaChiave, string> = {
  registri: "Un registro si chiude dalla sua uscita, con la firma di fine giornata.",
  staff: "Brevetto e certificato li carica ognuno tra i suoi documenti, nel suo profilo.",
  polizze: "La polizza la carica ognuno tra i suoi documenti; quella infortuni sta nella scheda istruttore o guida.",
  soccorso: "Sta nella scheda istruttore o guida: chi deve aggiornarla la rimanda dai Moduli.",
  attrezzatura: "Dopo la revisione, scrivi l'intervento nel registro: la scadenza si aggiorna da sola.",
};

const MOTIVO: Record<Motivo, string> = {
  "registro-aperto": "Registro ancora aperto",
  "brevetto-assente": "Brevetto non caricato",
  "brevetto-scaduto": "Brevetto scaduto il {data}",
  "brevetto-scade": "Brevetto in scadenza il {data}",
  "medico-assente": "Certificato medico non caricato",
  "medico-scaduto": "Certificato medico scaduto il {data}",
  "medico-scade": "Certificato medico in scadenza il {data}",
  "polizza-assente": "Polizza non caricata",
  "polizza-scaduta": "Polizza scaduta il {data}",
  "polizza-scade": "Polizza in scadenza il {data}",
  "infortuni-scaduta": "Polizza infortuni scaduta il {data}",
  "infortuni-scade": "Polizza infortuni in scadenza il {data}",
  "scheda-assente": "Scheda istruttore o guida non inviata",
  "scheda-vecchia": "Scheda istruttore o guida da rinnovare: valeva fino al {data}",
  "soccorso-scaduto": "Abilitazione al primo soccorso scaduta il {data}",
  "soccorso-scade": "Abilitazione al primo soccorso in scadenza il {data}",
  "attrezzo-scaduto": "Scaduto il {data}",
  "attrezzo-revisione": "Da revisionare",
  "attrezzo-scade": "Scade il {data}",
};

/** Quante righe si vedono subito in ogni area: le altre si aprono con un tocco. */
const SUBITO = 4;

function InRegola() {
  const t = useT();
  const frame = useFondale();
  const [dati, setDati] = useState<SeiInRegola | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    if (!frame.owner) return;
    let live = true;
    seiInRegola()
      .then((risposta) => {
        if (live) setDati(risposta);
      })
      .catch((reason: unknown) => {
        if (live) setErrore(messaggioErrore(reason, "Non riesco a fare il controllo."));
      });
    return () => {
      live = false;
    };
  }, [frame.owner, frame.profile?.userId]);

  // la pagina è del titolare: chi non lo è torna alla Home
  if (!frame.owner) return <Navigate to="/" replace />;

  const righe = dati ? dati.aree.flatMap((voce) => voce.righe) : [];
  const rosse = righe.filter((riga) => riga.luce === "rosso").length;
  const gialle = righe.length - rosse;
  const tutto = dati ? luceDiTutto(dati.aree) : null;
  const frase =
    tutto === "rosso"
      ? rosse === 1
        ? t("1 cosa da sistemare subito")
        : t("{n} cose da sistemare subito", { n: rosse })
      : tutto === "giallo"
        ? gialle === 1
          ? t("1 cosa da tenere d'occhio")
          : t("{n} cose da tenere d'occhio", { n: gialle })
        : t("Tutto a posto");
  const sotto =
    tutto === "rosso"
      ? gialle === 0
        ? t("Qualcosa è scaduto o in ritardo.")
        : gialle === 1
          ? t("Qualcosa è scaduto o in ritardo. In più, 1 cosa da tenere d'occhio.")
          : t("Qualcosa è scaduto o in ritardo. In più, {n} cose da tenere d'occhio.", { n: gialle })
      : tutto === "giallo"
        ? t("Niente di scaduto. Qualcosa manca in Tritone o scade entro 30 giorni.")
        : t("Oggi non c'è niente di scaduto, in ritardo o in scadenza.");

  return (
    <div className="mx-auto max-w-xl">
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{t("Sei in regola?")}</h1>
      {errore ? <Errore className="mt-4 text-sm">{errore}</Errore> : null}
      {!dati && !errore ? <p className="mt-6 text-sm text-mist">{t("Controllo…")}</p> : null}
      {dati && tutto ? (
        <>
          <section className="mt-5 flex items-center gap-4 rounded-3xl border border-line bg-deep p-4" aria-label={frase}>
            <Semaforo luce={tutto} />
            <div className="min-w-0">
              <p className="font-display text-2xl leading-tight">{frase}</p>
              <p className="mt-1 text-sm text-mist">{sotto}</p>
            </div>
          </section>
          <div className="mt-4 grid gap-3">
            {dati.aree.map((voce) => (
              <Area key={voce.chiave} voce={voce} />
            ))}
          </div>
          <ul className="mt-5 grid gap-1.5 text-xs text-mist">
            <li className="flex items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-full ${COLORE.rosso}`} aria-hidden />
              {t("Rosso: scaduto o in ritardo.")}
            </li>
            <li className="flex items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-full ${COLORE.giallo}`} aria-hidden />
              {t("Giallo: manca in Tritone o scade entro 30 giorni.")}
            </li>
            <li className="flex items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-full ${COLORE.verde}`} aria-hidden />
              {t("Verde: a posto.")}
            </li>
          </ul>
          <p className="mt-4 text-xs text-mist">
            {t("Controllo fatto il {data} su quello che è scritto in Tritone. Non sostituisce i documenti veri né i controlli di legge.", { data: formatDay(dati.oggi) })}
          </p>
        </>
      ) : null}
    </div>
  );
}

/** Il semaforo in cima: tre luci, accesa solo quella di oggi. */
function Semaforo({ luce }: { luce: "rosso" | "giallo" | "verde" }) {
  return (
    <span className="flex shrink-0 flex-col gap-1.5 rounded-full border border-line bg-abyss p-1.5" aria-hidden>
      {(["rosso", "giallo", "verde"] as const).map((colore) => (
        <span key={colore} className={`size-5 rounded-full ${colore === luce ? COLORE[colore] : "bg-mist/25"}`} />
      ))}
    </span>
  );
}

function Area({ voce }: { voce: AreaRegola }) {
  const t = useT();
  const [tutte, setTutte] = useState(false);
  const visibili = tutte ? voce.righe : voce.righe.slice(0, SUBITO);
  const nascoste = voce.righe.length - visibili.length;
  const conto = voce.righe.length;
  return (
    <section className="rounded-2xl border border-line bg-deep p-4">
      <div className="flex items-center gap-3">
        <span className={`size-3.5 shrink-0 rounded-full ${COLORE[voce.luce]}`} aria-hidden />
        <h2 className="min-w-0 flex-1 text-base font-medium">{t(TITOLO[voce.chiave])}</h2>
        <span className={`shrink-0 text-sm ${voce.luce === "rosso" ? "text-danger" : voce.luce === "giallo" ? "text-warning" : "text-mist"}`}>
          {conto === 0
            ? voce.luce === "vuoto"
              ? t("Niente da guardare")
              : t("A posto")
            : voce.luce === "rosso"
              ? conto === 1
                ? t("1 da sistemare")
                : t("{n} da sistemare", { n: conto })
              : conto === 1
                ? t("1 da guardare")
                : t("{n} da guardare", { n: conto })}
        </span>
      </div>
      {conto === 0 ? (
        <p className="mt-2 text-sm text-mist">{voce.luce === "vuoto" ? t(VUOTO[voce.chiave]) : t(A_POSTO[voce.chiave], { n: voce.guardati })}</p>
      ) : (
        <>
          <ul className="mt-3 grid gap-2">
            {visibili.map((riga, i) => (
              <Riga key={`${riga.motivo}-${riga.chi}-${riga.data}-${i}`} riga={riga} area={voce.chiave} />
            ))}
          </ul>
          {nascoste > 0 ? (
            <button type="button" className="mt-2 min-h-11 text-sm text-lagoon" onClick={() => setTutte(true)}>
              {nascoste === 1 ? t("Vedi l'altra") : t("Vedi le altre {n}", { n: nascoste })}
            </button>
          ) : null}
          <p className="mt-3 text-xs text-mist">{t(COME[voce.chiave])}</p>
        </>
      )}
      <Vai area={voce.chiave} />
    </section>
  );
}

function Riga({ riga, area }: { riga: RigaRegola; area: AreaChiave }) {
  const t = useT();
  const perche = t(MOTIVO[riga.motivo], { data: riga.data ? formatDay(riga.data) : "" });
  // nei registri il giorno dell'uscita sta davanti al posto; altrove c'è prima chi o che cosa
  const chi = area === "registri" ? [riga.data ? formatDay(riga.data) : "", riga.chi].filter(Boolean).join(" · ") : riga.chi;
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${COLORE[riga.luce]}`} aria-hidden />
      <span className="min-w-0">
        <span className="block font-medium">{chi || t("Senza nome")}</span>
        <span className={`block ${riga.luce === "rosso" ? "text-danger" : "text-mist"}`}>{perche}</span>
      </span>
    </li>
  );
}

/** Il tasto in fondo a ogni area: porta dove quella cosa si guarda o si sistema. */
function Vai({ area }: { area: AreaChiave }) {
  const t = useT();
  const classe = "mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-line pt-2 text-sm text-lagoon";
  const freccia = <ChevronRight className="size-4 shrink-0" aria-hidden />;
  if (area === "registri") {
    return (
      <Link to="/uscite" search={{ id: undefined }} className={classe}>
        {t("Apri il registro delle uscite")}
        {freccia}
      </Link>
    );
  }
  if (area === "attrezzatura") {
    return (
      <Link to="/attrezzatura" className={classe}>
        {t("Apri il registro attrezzatura")}
        {freccia}
      </Link>
    );
  }
  if (area === "soccorso") {
    return (
      <Link to="/moduli" className={classe}>
        {t("Apri i moduli ricevuti")}
        {freccia}
      </Link>
    );
  }
  return (
    <Link to="/profilo" search={{ scuola: true }} hash="staff" className={classe}>
      {t("Apri lo staff")}
      {freccia}
    </Link>
  );
}
