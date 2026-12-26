import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PaginaPubblica, SezionePubblica } from "@/components/pagina-pubblica";
import { useT } from "@/lib/i18n";

// Pagina pubblica: si apre anche senza accesso. Solo fonti usate davvero nel codice, con la licenza letta
// nei file LICENSE dei pacchetti o nelle formule già scritte nell'app. Dove la licenza non è verificata, c'è solo la fonte.
export const Route = createFileRoute("/crediti")({ component: Crediti });

/** Gli stessi riferimenti di routes/condizioni.tsx e lib/mare.functions.ts. */
const DOI_MARE = ["10.48670/mds-00373", "10.48670/mds-00359", "10.48670/moi-00279", "10.48670/mds-00358"];

function Fonte({ nome, href, children }: { nome: string; href?: string; children: ReactNode }) {
  return (
    <li className="rounded-2xl border border-line px-4 py-3">
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-lagoon underline underline-offset-4">
          {nome}
        </a>
      ) : (
        <p className="flex min-h-11 items-center font-medium">{nome}</p>
      )}
      <p className="text-sm leading-relaxed text-mist">{children}</p>
    </li>
  );
}

function Crediti() {
  const t = useT();
  return (
    <PaginaPubblica titolo={t("Crediti e licenze")} sotto={t("Tritone usa mappe, dati e programmi fatti da altri. Qui trovi di chi sono e con quale licenza.")}>
      <SezionePubblica titolo={t("Mappe")}>
        <p className="mt-2 text-sm text-mist">{t("Mappa © OpenStreetMap, OpenMapTiles, OpenFreeMap.")}</p>
        <ul className="mt-4 space-y-3">
          <Fonte nome="© OpenStreetMap" href="https://www.openstreetmap.org/copyright">
            {t("I dati della mappa: strade, coste, nomi dei luoghi.")}
          </Fonte>
          <Fonte nome="© OpenMapTiles" href="https://www.openmaptiles.org/">
            {t("Lo schema con cui la mappa è preparata.")}
          </Fonte>
          <Fonte nome="OpenFreeMap" href="https://openfreemap.org">
            {t("Il servizio che manda le mappe all'app.")}
          </Fonte>
          <Fonte nome="MapLibre GL JS" href="https://maplibre.org/">
            {t("Il programma che disegna la mappa. Licenza BSD a 3 clausole.")}
          </Fonte>
          <Fonte nome="Nominatim" href="https://nominatim.openstreetmap.org/">
            {t("La ricerca dei luoghi per nome in Condizioni, sui dati di OpenStreetMap.")}
          </Fonte>
        </ul>
      </SezionePubblica>

      <SezionePubblica titolo={t("Dati sul mare")}>
        <ul className="mt-4 space-y-3">
          <Fonte nome="Copernicus Marine Service" href="https://marine.copernicus.eu/">
            Generated using E.U. Copernicus Marine Service Information
          </Fonte>
        </ul>
        <p className="mt-3 text-sm text-mist">{t("Riferimenti dei dati (DOI):")}</p>
        <ul className="flex flex-wrap gap-x-5">
          {DOI_MARE.map((doi) => (
            <li key={doi}>
              <a href={`https://doi.org/${doi}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm text-lagoon underline underline-offset-4">
                {doi}
              </a>
            </li>
          ))}
        </ul>
      </SezionePubblica>

      <SezionePubblica titolo={t("Specie")}>
        <ul className="mt-4 space-y-3">
          <Fonte nome="iNaturalist" href="https://www.inaturalist.org/">
            {t("Le foto e i nomi delle specie. Usiamo solo foto con licenza CC0, CC BY o CC BY-SA. Quando apri una specie, sotto la foto trovi l'autore.")}
          </Fonte>
          <Fonte nome="GBIF.org" href="https://www.gbif.org/">
            {t("Le segnalazioni delle specie in zona. Dati CC0 e CC BY.")}
          </Fonte>
          <Fonte nome="Nudi Pixel">{t("I nudibranchi della costa del Conero. Licenza CC BY.")}</Fonte>
          <Fonte nome="WoRMS" href="https://www.marinespecies.org/">
            {t("I nomi scientifici accettati e i mari dove vive una specie.")}
          </Fonte>
          <Fonte nome="OBIS" href="https://obis.org/">
            {t("Le segnalazioni in Adriatico, per dire dove vive una specie.")}
          </Fonte>
          <Fonte nome="Wikipedia" href="https://it.wikipedia.org/">
            {t("I testi di alcune schede, da Wikipedia in italiano. Licenza CC BY-SA 4.0.")}
          </Fonte>
        </ul>
      </SezionePubblica>

      <SezionePubblica titolo={t("Lettura dei documenti")}>
        <ul className="mt-4 space-y-3">
          <Fonte nome="Tesseract.js" href="https://github.com/naptha/tesseract.js">
            {t("Legge il testo nelle foto dei documenti e del computer subacqueo. Licenza Apache 2.0.")}
          </Fonte>
        </ul>
      </SezionePubblica>

      <SezionePubblica titolo={t("Caratteri e icone")}>
        <ul className="mt-4 space-y-3">
          <Fonte nome="Fraunces" href="https://github.com/undercasetype/Fraunces">
            {t("Il carattere dei titoli. © 2020 The Fraunces Project Authors. Licenza SIL Open Font License 1.1.")}
          </Fonte>
          <Fonte nome="Outfit" href="https://github.com/Outfitio/Outfit-Fonts">
            {t("Il carattere dei testi. © 2021 The Outfit Project Authors. Licenza SIL Open Font License 1.1.")}
          </Fonte>
          <Fonte nome="Lucide" href="https://lucide.dev">
            {t("Le icone. Licenza ISC.")}
          </Fonte>
        </ul>
      </SezionePubblica>
    </PaginaPubblica>
  );
}
