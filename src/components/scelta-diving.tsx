import { useState, type ReactNode } from "react";
import { ClubLogo } from "@/components/club-logo";
import { useT } from "@/lib/i18n";
import type { DivingScelta } from "@/lib/fondale.functions";
import { FoglioBasso } from "@/components/foglio-basso";

/** Oltre questo numero la lista completa non si mostra: si cerca. */
const TUTTI_FINO_A = 8;

/** Minuscole e senza accenti, per cercare «liguria» e trovare «Liguria». */
export function piega(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Paese · provincia o regione, come lo ha scritto il titolare nei Dati del diving. */
export function luogoDiving(item: Pick<DivingScelta, "sede" | "citta" | "provincia">): string {
  const base = (item.citta || item.sede || "").trim();
  const provincia = (item.provincia || "").trim();
  if (base && provincia && !piega(base).includes(piega(provincia))) return `${base} · ${provincia}`;
  return base || provincia;
}

function corrisponde(item: DivingScelta, q: string): boolean {
  return piega(`${item.nome} ${item.citta} ${item.provincia} ${item.sede}`).includes(q);
}

type Stile = {
  scelto: string;
  riga: string;
  rigaAttiva: string;
  nome: string;
  luogo: string;
  etichetta: string;
  campo: string;
  cambia: string;
};

const STILI: Record<"app" | "carta", Stile> = {
  app: {
    scelto: "border-lagoon bg-surface",
    riga: "border-line bg-deep",
    rigaAttiva: "border-lagoon bg-surface",
    nome: "text-foam",
    luogo: "text-mist",
    etichetta: "text-xs uppercase tracking-widest text-mist",
    campo: "min-h-12 w-full rounded-full border border-line bg-abyss px-4 text-base text-foam outline-none focus-visible:border-lagoon",
    cambia: "text-lagoon",
  },
  carta: {
    scelto: "border-2 border-lagoon bg-white",
    riga: "border-rule",
    rigaAttiva: "border-lagoon bg-white",
    nome: "text-ink",
    luogo: "text-ink-soft",
    etichetta: "text-xs text-ink-soft",
    campo: "min-h-11 w-full border-0 border-b border-rule bg-transparent text-ink outline-none focus-visible:border-lagoon",
    cambia: "text-lagoon",
  },
};

/**
 * La scelta del diving, uguale in Moduli e dentro il modulo:
 * il diving scelto in cima con «Cambia»; per cambiarlo, prima i tuoi diving (quelli già usati), poi la ricerca per nome, paese o regione.
 */
export function SceltaDiving({
  lista,
  scelto,
  onScegli,
  recenti = [],
  stile = "app",
  nota,
  attenuato,
  ordina,
}: {
  lista: DivingScelta[] | null;
  scelto: number | "";
  onScegli: (id: number) => void;
  /** id dei diving già usati, dal più recente */
  recenti?: number[];
  stile?: "app" | "carta";
  /** riga in più sotto il nome (per esempio «non riceve ancora i questionari») */
  nota?: (item: DivingScelta) => ReactNode;
  attenuato?: (item: DivingScelta) => boolean;
  ordina?: (a: DivingScelta, b: DivingScelta) => number;
}) {
  const t = useT();
  const s = STILI[stile];
  const [aperto, setAperto] = useState(false);
  const [cerca, setCerca] = useState("");

  if (lista === null) return <p className={`mt-2 text-sm ${s.luogo}`}>{t("Carico…")}</p>;
  if (lista.length === 0) return <p className={`mt-2 text-sm ${s.luogo}`}>{t("Nessun diving affiliato, per ora.")}</p>;

  const corrente = lista.find((item) => item.id === scelto) ?? null;

  const riga = (item: DivingScelta, chiudi: boolean) => {
    const posto = luogoDiving(item);
    const extra = nota?.(item);
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => {
            onScegli(item.id);
            if (chiudi) {
              setAperto(false);
              setCerca("");
            }
          }}
          className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${item.id === scelto ? s.rigaAttiva : s.riga} ${attenuato?.(item) ? "opacity-60" : ""}`}
        >
          <ClubLogo id={item.id} hasLogo={item.hasLogo} name={item.nome} className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
          <span className="min-w-0">
            <span className={`block text-sm font-medium ${s.nome}`}>{item.nome}</span>
            {posto ? <span className={`block truncate text-xs ${s.luogo}`}>{posto}</span> : null}
            {extra}
          </span>
        </button>
      </li>
    );
  };

  const cartaScelto = (corrente: DivingScelta) => {
    const posto = luogoDiving(corrente);
    const extra = nota?.(corrente);
    return (
      <div className={`mt-2 flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 ${s.scelto}`}>
        <ClubLogo id={corrente.id} hasLogo={corrente.hasLogo} name={corrente.nome} className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
        <span className="min-w-0 flex-1">
          <span className={`block text-base font-medium ${s.nome}`}>{corrente.nome}</span>
          {posto ? <span className={`block truncate text-xs ${s.luogo}`}>{posto}</span> : null}
          {extra}
        </span>
        {lista.length > 1 ? (
          <button type="button" onClick={() => setAperto(true)} className={`min-h-11 shrink-0 px-2 text-sm font-medium underline-offset-2 hover:underline ${s.cambia}`}>
            {t("Cambia")}
          </button>
        ) : null}
      </div>
    );
  };
  if (corrente && !aperto) return cartaScelto(corrente);

  const q = piega(cerca);
  const ordinati = ordina ? [...lista].sort(ordina) : lista;
  const tuoi = q
    ? []
    : recenti
        .map((id) => lista.find((item) => item.id === id))
        .filter((item): item is DivingScelta => Boolean(item))
        .slice(0, 3);
  const pochi = lista.length <= TUTTI_FINO_A;
  const trovati = q ? ordinati.filter((item) => corrisponde(item, q)) : pochi ? ordinati.filter((item) => !tuoi.includes(item)) : [];

  const scelta = (
    <div className={stile === "app" && corrente ? "" : "mt-2"}>
      {tuoi.length ? (
        <>
          <p className={s.etichetta}>{t("I tuoi diving")}</p>
          <ul className="mt-2 space-y-2">{tuoi.map((item) => riga(item, true))}</ul>
        </>
      ) : null}
      <input
        type="search"
        value={cerca}
        onChange={(event) => setCerca(event.target.value)}
        placeholder={t("Cerca per nome, paese o regione")}
        aria-label={t("Cerca per nome, paese o regione")}
        className={`${tuoi.length ? "mt-4" : ""} ${s.campo}`}
      />
      {trovati.length ? <ul className="mt-2 space-y-2">{trovati.map((item) => riga(item, true))}</ul> : null}
      {q && !trovati.length ? <p className={`mt-2 text-sm ${s.luogo}`}>{t("Nessun diving trovato. Prova col paese o la regione.")}</p> : null}
      {!q && !pochi ? <p className={`mt-2 text-xs ${s.luogo}`}>{t("Scrivi per cercare tra {n} diving.", { n: lista.length })}</p> : null}
      {corrente ? (
        <button
          type="button"
          onClick={() => {
            setAperto(false);
            setCerca("");
          }}
          className={`mt-2 min-h-11 text-sm ${s.luogo} underline-offset-2 hover:underline`}
        >
          {t("Resta su {nome}", { nome: corrente.nome })}
        </button>
      ) : null}
    </div>
  );
  // in Moduli, «Cambia» apre la scelta in un foglio dal basso e il diving scelto resta al suo posto
  if (stile === "app" && corrente) {
    return (
      <>
        {cartaScelto(corrente)}
        <FoglioBasso
          aperto={aperto}
          onChiudi={() => {
            setAperto(false);
            setCerca("");
          }}
          titolo={t("Scegli il diving")}
        >
          {scelta}
        </FoglioBasso>
      </>
    );
  }
  return scelta;
}
