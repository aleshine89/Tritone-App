import { useEffect, useRef, useState } from "react";
import { FoglioBasso } from "@/components/foglio-basso";
import { linguaDiAdesso, traduci, useLingua, type LinguaScelta } from "@/lib/i18n";

/**
 * Le conferme dell'app (27/12/2026): un foglio solo, quello che sale dal basso, al posto delle finestre
 * del telefono («OK / Annulla»). Vale anche per le azioni gravi, dove per confermare si scrive una parola.
 *
 *   if (!(await chiedi(t("Eliminare questa attività?")))) return;
 *   if (!(await chiedi({ testo: t("…"), si: t("Elimina"), grave: true, scrivi: "ELIMINA" }))) return;
 */
export type Domanda = {
  /** La domanda. Se dopo il primo «?» c'è altro testo, quello va sotto, più piccolo. */
  testo: string;
  /** Il bottone che conferma (se manca: «Conferma»). */
  si?: string;
  /** Il bottone che rinuncia (se manca: «Annulla»). */
  no?: string;
  /** Azione che non si annulla: il bottone che conferma è rosso. */
  grave?: boolean;
  /** Parola da scrivere per confermare (RICOMINCIA, CHIUDI, ELIMINA, il nome del diving). */
  scrivi?: string;
};

/** `lingua`: quella in cui si leggeva quando è nata la domanda. In una pagina dei moduli può non essere quella dell'app. */
type Richiesta = { domanda: Domanda; rispondi: (si: boolean) => void; lingua: LinguaScelta };

const EVENTO = "tritone-chiedi";
let ospiti = 0;

/** Chiede conferma e aspetta la risposta: vero se la persona conferma, falso se rinuncia o chiude il foglio. */
export function chiedi(domanda: string | Domanda): Promise<boolean> {
  const cosa = typeof domanda === "string" ? { testo: domanda } : domanda;
  if (typeof window === "undefined") return Promise.resolve(false);
  // Fuori dalla cornice dell'app il foglio non c'è: resta la finestra del telefono, così la domanda non si perde.
  if (!ospiti) {
    if (!cosa.scrivi) return Promise.resolve(window.confirm(cosa.testo));
    const scritto = window.prompt(cosa.testo, "");
    return Promise.resolve(scritto != null && stessaParola(scritto, cosa.scrivi));
  }
  return new Promise<boolean>((rispondi) => {
    window.dispatchEvent(new CustomEvent<Richiesta>(EVENTO, { detail: { domanda: cosa, rispondi, lingua: linguaDiAdesso() } }));
  });
}

function stessaParola(scritto: string, attesa: string): boolean {
  return scritto.trim().toLowerCase() === attesa.trim().toLowerCase();
}

/** Titolo e spiegazione: «Lasciare lo staff? Non potrai più aprire il registro.» → domanda sopra, il resto sotto. */
function dividi(testo: string): { titolo: string; resto: string } {
  const taglio = testo.indexOf("?");
  if (taglio < 0 || taglio >= testo.trimEnd().length - 1) return { titolo: testo.trim(), resto: "" };
  return { titolo: testo.slice(0, taglio + 1).trim(), resto: testo.slice(taglio + 1).trim() };
}

/** Il foglio delle conferme: montato una volta sola, nella cornice dell'app. */
export function Domande() {
  const { app } = useLingua();
  const [coda, setCoda] = useState<Richiesta[]>([]);
  const [scritto, setScritto] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const attuale = coda[0] ?? null;

  useEffect(() => {
    ospiti += 1;
    const ascolta = (event: Event) => {
      const richiesta = (event as CustomEvent<Richiesta>).detail;
      if (richiesta?.domanda && typeof richiesta.rispondi === "function") setCoda((prima) => [...prima, richiesta]);
    };
    window.addEventListener(EVENTO, ascolta);
    return () => {
      ospiti -= 1;
      window.removeEventListener(EVENTO, ascolta);
    };
  }, []);

  // Se la cornice sparisce con una domanda aperta, la risposta è «no»: nessuna azione parte da sola.
  const inSospeso = useRef<Richiesta[]>([]);
  inSospeso.current = coda;
  useEffect(() => () => inSospeso.current.forEach((richiesta) => richiesta.rispondi(false)), []);

  useEffect(() => {
    setScritto("");
    if (attuale?.domanda.scrivi) window.setTimeout(() => campo.current?.focus(), 250);
  }, [attuale]);

  function chiudi(si: boolean) {
    if (!attuale) return;
    attuale.rispondi(si);
    setCoda((prima) => prima.slice(1));
  }

  if (!attuale) return null;
  const { domanda, lingua } = attuale;
  // I bottoni parlano la lingua della domanda: da una pagina dei moduli è quella dei moduli.
  const t = (it: string, vars?: Record<string, string | number>) => traduci(lingua, it, vars);
  const { titolo, resto } = dividi(domanda.testo);
  const pronto = !domanda.scrivi || stessaParola(scritto, domanda.scrivi);
  const si = domanda.si ?? t("Conferma");
  const no = domanda.no ?? t("Annulla");
  // due bottoni affiancati finché le scritte ci stanno su una riga; altrimenti uno sotto l'altro
  const affiancati = Math.max(si.length, no.length) <= 16;

  return (
    <FoglioBasso aperto onChiudi={() => chiudi(false)} titolo={titolo} lingua={lingua !== app ? lingua : undefined}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (pronto) chiudi(true);
        }}
      >
        {resto ? <p className="whitespace-pre-line px-1 text-sm text-mist">{resto}</p> : null}
        {domanda.scrivi ? (
          <label className="mt-4 block px-1 text-sm">
            <span className="mb-1 block text-mist">{t("Per confermare scrivi {parola}", { parola: domanda.scrivi })}</span>
            <input
              ref={campo}
              value={scritto}
              onChange={(event) => setScritto(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="min-h-12 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
            />
          </label>
        ) : null}
        <div className={affiancati ? "mt-4 grid grid-cols-2 gap-2" : "mt-4 flex flex-col-reverse gap-2"}>
          <button type="button" className="min-h-12 rounded-full border border-line px-4 text-sm" onClick={() => chiudi(false)}>
            {no}
          </button>
          <button
            type="submit"
            disabled={!pronto}
            className={`min-h-12 rounded-full px-4 text-sm font-semibold disabled:opacity-50 ${domanda.grave ? "bg-danger text-ink" : "bg-lagoon text-ink"}`}
          >
            {si}
          </button>
        </div>
      </form>
    </FoglioBasso>
  );
}
