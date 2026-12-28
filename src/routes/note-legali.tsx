import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { NotaSiae } from "@/components/copyright";
import { FotoPiena } from "@/components/foto-vista";
import { PaginaPubblica, SezionePubblica } from "@/components/pagina-pubblica";
import { useT } from "@/lib/i18n";
import { DOCUMENTO_ACCORDO, documentiDi } from "@/lib/legali";
import { VENDITORE } from "@/lib/venditore";

// Pagina pubblica: si apre anche senza accesso, come /login (D.Lgs. 70/2003, art. 7).
export const Route = createFileRoute("/note-legali")({ component: NoteLegali });

const LINK = "inline-flex min-h-11 items-center break-all text-sm text-lagoon underline underline-offset-4";

function NoteLegali() {
  const t = useT();
  const [pdf, setPdf] = useState<{ titolo: string; href: string } | null>(null);
  // Tutti e quattro i documenti: titoli, versioni e indirizzi vengono da lib/legali.
  const documenti = documentiDi("diving");
  const righe = [
    { etichetta: t("Sede"), valore: VENDITORE.sede, href: "" },
    { etichetta: t("Partita IVA"), valore: VENDITORE.partitaIva, href: "" },
    { etichetta: t("Email"), valore: VENDITORE.email, href: `mailto:${VENDITORE.email}` },
    { etichetta: t("PEC"), valore: VENDITORE.pec, href: `mailto:${VENDITORE.pec}` },
    { etichetta: t("Sito"), valore: VENDITORE.sito, href: `https://${VENDITORE.sito}` },
  ].filter((riga) => riga.valore);

  return (
    <PaginaPubblica titolo={t("Chi siamo e note legali")} sotto={t("Chi gestisce Tritone, i documenti da leggere, come recedere e come chiedere aiuto.")}>
      <SezionePubblica titolo={t("Chi gestisce Tritone")}>
        <div className="mt-4 rounded-card border border-line bg-deep p-4">
          <p className="text-lg font-medium">{VENDITORE.nome}</p>
          <dl className="mt-2 space-y-1 text-sm">
            {righe.map((riga) => (
              <div key={riga.etichetta} className="flex min-h-11 flex-wrap items-center gap-x-2">
                <dt className="text-mist">{riga.etichetta}:</dt>
                <dd>
                  {riga.href ? (
                    <a href={riga.href} className={LINK}>
                      {riga.valore}
                    </a>
                  ) : (
                    riga.valore
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </SezionePubblica>

      <SezionePubblica titolo={t("Termini e privacy")}>
        <p className="mt-2 text-sm text-mist">{t("Sono i documenti in vigore. Si aprono in PDF.")}</p>
        <ul className="mt-4 space-y-3">
          {documenti.map((voce) => (
            <li key={voce.href} className="rounded-2xl border border-line px-4 py-3">
              <p className="font-medium">{t(voce.titolo)}</p>
              <p className="mt-1 text-sm text-mist">
                {t("Versione {versione}", { versione: voce.versione })}
                {voce.href === DOCUMENTO_ACCORDO.href ? ` · ${t("Riguarda solo i diving e le scuole.")}` : ""}
              </p>
              <a
                href={voce.href}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm"
                onClick={(event) => {
                  // con Ctrl, Maiusc o il tasto centrale resta un link normale, che apre il PDF in un'altra scheda
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                  event.preventDefault();
                  setPdf({ titolo: t(voce.titolo), href: voce.href });
                }}
              >
                {t("Apri il PDF")}
              </a>
            </li>
          ))}
        </ul>
        {/* Prima stava in fondo alla Home del subacqueo (27/12/2026). */}
        <p className="mt-4 text-sm leading-relaxed text-mist">{t("Modelli operativi allineati alla Legge 7 maggio 2026, n. 70 e alle prassi documentali di settore. Non sostituiscono certificati o polizze. I registri vanno conservati secondo normativa.")}</p>
      </SezionePubblica>

      <SezionePubblica titolo={t("Come recedere")}>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-mist">
          <p>{t("Se compri Tritone Pro hai 14 giorni dall'acquisto per recedere, senza dare motivazioni.")}</p>
          <p>
            {VENDITORE.pec
              ? t("Scrivi a {email} o alla PEC {pec}. Puoi usare il modulo in fondo ai Termini.", { email: VENDITORE.email, pec: VENDITORE.pec })
              : t("Scrivi a {email}. Puoi usare il modulo in fondo ai Termini.", { email: VENDITORE.email })}
          </p>
          {/* Recesso online (art. 54-bis del Codice del consumo): chi ha l'account lo trova nella pagina del piano. */}
          <p>{t("Se hai l'account puoi recedere anche dall'app: nella pagina del piano trovi «Recedi dal contratto qui», finché sei nei 14 giorni.")}</p>
          <p>{t("Ti rimborsiamo entro 14 giorni da quando ce lo scrivi, con lo stesso mezzo di pagamento. Se avevi chiesto di far partire subito il Pro, può restare da pagare solo la parte già usata, nei casi previsti dalla legge.")}</p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={`mailto:${VENDITORE.email}?subject=${encodeURIComponent("Recesso Tritone")}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm">
            {t("Scrivi per recedere")}
          </a>
          <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm">
            {t("Apri la pagina del piano")}
          </Link>
        </div>
      </SezionePubblica>

      <SezionePubblica titolo={t("Assistenza")}>
        <p className="mt-2 text-sm leading-relaxed text-mist">{t("Per chiedere aiuto o segnalare un problema scrivi a {email}. Leggiamo tutto.", { email: VENDITORE.email })}</p>
        <a href={`mailto:${VENDITORE.email}?subject=${encodeURIComponent("Assistenza Tritone")}`} className="mt-3 inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm">
          {t("Scrivi all'assistenza")}
        </a>
      </SezionePubblica>

      <Link to="/crediti" className="mt-8 flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-deep px-4 py-2">
        <span className="flex-1">
          <span className="block text-base font-medium">{t("Crediti e licenze")}</span>
          <span className="block text-xs text-mist">{t("Mappe, dati sul mare, specie, caratteri e icone")}</span>
        </span>
        <span aria-hidden className="text-mist">
          ›
        </span>
      </Link>

      <NotaSiae className="mt-8 text-center" />

      {pdf ? <FotoPiena src={pdf.href} alt={pdf.titolo} onClose={() => setPdf(null)} /> : null}
    </PaginaPubblica>
  );
}
