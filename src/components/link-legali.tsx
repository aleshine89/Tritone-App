import { useState, type ReactNode } from "react";
import { FotoPiena } from "@/components/foto-vista";
import { useT } from "@/lib/i18n";
import { DOCUMENTI_SUB, dichiarazioniDi, type ChiaveDichiarazione } from "@/lib/legali";

export type DocumentoBreve = Exclude<ChiaveDichiarazione, "accordo">;

const TUTTI: readonly DocumentoBreve[] = ["privacy", "termini", "condizioni"];

/** Un link nel testo, alto 44 px: lo usano anche le pagine che mettono un link accanto ai documenti. */
export const CLASSE_LINK_LEGALE = "inline-flex min-h-11 items-center text-left text-sm text-lagoon underline underline-offset-4";

/**
 * Link ai documenti legali in PDF, da tenere dove si raccolgono i dati: accesso, iscrizione, informativa breve.
 * Indirizzi e titoli vengono da lib/legali. Il tocco apre il visore dell'app, come dal Profilo; resta un link vero al PDF.
 * I `children` sono altri link da mettere in coda, sulla stessa riga.
 */
export function LinkLegali({ voci = TUTTI, className = "", children }: { voci?: readonly DocumentoBreve[]; className?: string; children?: ReactNode }) {
  const t = useT();
  const [aperto, setAperto] = useState<{ titolo: string; href: string } | null>(null);
  const nomi: Record<DocumentoBreve, string> = {
    privacy: t("Informativa Privacy (PDF)"),
    termini: t("Termini (PDF)"),
    condizioni: t("Condizioni economiche (PDF)"),
  };
  const documenti = dichiarazioniDi("subacqueo");

  return (
    <>
      <ul className={`flex flex-wrap gap-x-5 ${className}`.trim()}>
        {voci.map((chiave) => {
          const href = documenti.find((voce) => voce.chiave === chiave)?.href;
          if (!href) return null;
          const titolo = t(DOCUMENTI_SUB.find((voce) => voce.href === href)?.titolo ?? nomi[chiave]);
          return (
            <li key={chiave}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className={CLASSE_LINK_LEGALE}
                onClick={(event) => {
                  // con Ctrl, Maiusc o il tasto centrale resta un link normale, che apre il PDF in un'altra scheda
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                  event.preventDefault();
                  setAperto({ titolo, href });
                }}
              >
                {nomi[chiave]}
              </a>
            </li>
          );
        })}
        {children ? <li>{children}</li> : null}
      </ul>
      {aperto ? <FotoPiena src={aperto.href} alt={aperto.titolo} onClose={() => setAperto(null)} /> : null}
    </>
  );
}
