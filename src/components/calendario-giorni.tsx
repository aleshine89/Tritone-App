import { useRef, useState } from "react";
import { localeFormato } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { oggiLocale, toccoSulGiorno, type Quando } from "@/lib/moduli-quando";

const GIORNI_CORTI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

function spostaMese(mese: string, delta: number): string {
  const [anno, numero] = mese.split("-").map(Number);
  const data = new Date(anno, numero - 1 + delta, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

function celle(mese: string): (string | null)[] {
  const [anno, numero] = mese.split("-").map(Number);
  const primo = new Date(anno, numero - 1, 1);
  const vuoti = (primo.getDay() + 6) % 7;
  const giorni = new Date(anno, numero, 0).getDate();
  const out: (string | null)[] = Array.from({ length: vuoti }, () => null);
  for (let giorno = 1; giorno <= giorni; giorno += 1) {
    out.push(`${anno}-${String(numero).padStart(2, "0")}-${String(giorno).padStart(2, "0")}`);
  }
  return out;
}

const STILI = {
  // dentro il foglio di carta dei moduli
  carta: {
    riquadro: "border-rule bg-paper-2",
    testo: "text-ink",
    nota: "text-ink-soft",
    estremo: "border-tide bg-tide font-medium text-white",
    dentro: "border-transparent bg-lagoon/25 text-ink",
    libero: "border-rule bg-paper text-ink",
    spento: "border-transparent text-ink-soft opacity-40",
  },
  // nelle pagine dell'app, tema scuro e chiaro
  app: {
    riquadro: "border-line bg-deep",
    testo: "",
    nota: "text-mist",
    estremo: "border-lagoon bg-lagoon font-semibold text-ink",
    dentro: "border-transparent bg-lagoon/20",
    libero: "border-line bg-surface",
    spento: "border-transparent text-mist opacity-40",
  },
} as const;

/**
 * Calendario per scegliere un giorno o più giorni di fila.
 * Il primo tocco sceglie quel giorno e basta; il secondo, su un altro giorno, fa il periodo.
 */
export function CalendarioGiorni({
  quando,
  onScegli,
  stile = "app",
  minimo,
}: {
  quando: Quando | null;
  onScegli: (quando: Quando) => void;
  stile?: keyof typeof STILI;
  /** i giorni prima di questo non si toccano */
  minimo?: string;
}) {
  const t = useT();
  const oggi = oggiLocale();
  const [mese, setMese] = useState(() => (quando?.dal || oggi).slice(0, 7));
  const toccato = useRef(false);
  const [anno, numero] = mese.split("-").map(Number);
  const titolo = new Intl.DateTimeFormat(localeFormato(), { month: "long", year: "numeric" }).format(new Date(anno, numero - 1, 1));
  const s = STILI[stile];
  const indietroSpento = Boolean(minimo && mese <= minimo.slice(0, 7));

  return (
    <div className={`rounded-2xl border p-3 ${s.riquadro}`}>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={indietroSpento}
          className={`grid size-11 place-items-center rounded-full text-xl disabled:opacity-30 ${s.testo}`}
          aria-label={t("Mese precedente")}
          onClick={() => setMese((current) => spostaMese(current, -1))}
        >
          ‹
        </button>
        <p className={`text-base capitalize ${s.testo}`}>{titolo}</p>
        <button type="button" className={`grid size-11 place-items-center rounded-full text-xl ${s.testo}`} aria-label={t("Mese successivo")} onClick={() => setMese((current) => spostaMese(current, 1))}>
          ›
        </button>
      </div>
      <div className={`mt-2 grid grid-cols-7 gap-1 text-center text-xs ${s.nota}`}>
        {GIORNI_CORTI.map((nome) => (
          <span key={nome}>{t(nome)}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {celle(mese).map((giorno, index) => {
          if (!giorno) return <span key={`vuoto-${index}`} />;
          const estremo = Boolean(quando && (giorno === quando.dal || giorno === quando.al));
          const dentro = Boolean(quando && giorno > quando.dal && giorno < quando.al);
          const spento = Boolean(minimo && giorno < minimo);
          return (
            <button
              key={giorno}
              type="button"
              disabled={spento}
              aria-pressed={estremo || dentro}
              onClick={() => {
                onScegli(toccoSulGiorno(quando, giorno, !toccato.current));
                toccato.current = true;
              }}
              className={`min-h-12 rounded-xl border text-sm ${spento ? s.spento : estremo ? s.estremo : dentro ? s.dentro : s.libero} ${giorno === oggi && !estremo ? "ring-1 ring-lagoon" : ""}`}
            >
              {Number(giorno.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
