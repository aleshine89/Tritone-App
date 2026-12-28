import { useCallback, useEffect, useState } from "react";
import { Errore } from "@/components/errore";
import { CLASSE_INDIETRO, FrecciaIndietro } from "@/components/indietro";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { Sagome } from "@/components/bello";
import { FotoPiena } from "@/components/foto-vista";
import { messaggioErrore, useT } from "@/lib/i18n";
import { useCatalogo } from "@/lib/scubadex-pigro";
import { FOTO_PER_SPECIE, decidiFoto, fotoDaDecidere, fotoTritone, type SpecieDaDecidere } from "@/lib/catalogo-foto.functions";
import { faiMiniatura } from "@/lib/qualita-foto";

// Pagina del gestore: le foto candidate dai sub per il catalogo, specie per specie (sua scelta del 15/12/2026).
export const Route = createFileRoute("/catalogo-foto")({
  component: Page,
});

function Page() {
  return (
    <AppFrame>
      <CatalogoFoto />
    </AppFrame>
  );
}

function CatalogoFoto() {
  const t = useT();
  const frame = useFondale();
  const cat = useCatalogo();
  const [dati, setDati] = useState<SpecieDaDecidere[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [aperta, setAperta] = useState<string | null>(null);

  const carica = useCallback(async () => {
    try {
      setDati(await fotoDaDecidere());
      setErrore(null);
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Pagina non aperta."));
      setDati([]);
    }
  }, []);
  useEffect(() => {
    void carica();
  }, [carica]);

  if (!frame.platform) return <p className="mt-6 text-sm text-mist">{t("Solo il gestore della piattaforma può aprire questa pagina.")}</p>;

  const nome = (id: string) => cat?.CATALOGO_SCUBADEX.find((s) => s.id === id)?.nomeComune || id;
  const daFare = (dati ?? []).filter((s) => s.approvate.length < FOTO_PER_SPECIE);
  const piene = (dati ?? []).filter((s) => s.approvate.length >= FOTO_PER_SPECIE);

  const voce = (s: SpecieDaDecidere) => (
    <li key={s.specieId} className="rounded-2xl border border-line">
      <button type="button" aria-expanded={aperta === s.specieId} className="flex min-h-14 w-full items-center justify-between gap-3 px-3 text-left" onClick={() => setAperta(aperta === s.specieId ? null : s.specieId)}>
        <span className="min-w-0">
          <span className="block truncate">{nome(s.specieId)}</span>
          <span className="block truncate text-xs italic text-mist">{s.specieId}</span>
        </span>
        <span className="shrink-0 text-xs text-mist">
          {t("{n} nel catalogo · {c} candidate", { n: s.approvate.length, c: s.candidate.length })}
        </span>
      </button>
      {aperta === s.specieId ? <DecidiSpecie specie={s} onFatto={() => void carica()} /> : null}
    </li>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/" search={{ sezione: "contenuti" }} className={CLASSE_INDIETRO}><FrecciaIndietro />{t("Pannello gestore")}</Link>
      <h1 className="mt-2 text-3xl leading-none">{t("Foto per il catalogo")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Le foto candidate dai sub, specie per specie. Al massimo {n} foto per specie: la prima approvata diventa la principale.", { n: FOTO_PER_SPECIE })}</p>
      {errore ? <Errore className="mt-3 text-sm">{errore}</Errore> : null}
      {dati === null ? (
        <Sagome righe={3} />
      ) : !dati.length ? (
        <p className="mt-6 rounded-2xl border border-line px-3 py-3 text-sm text-mist">{t("Nessuna foto da guardare. Quando un sub ne candida una, la trovi qui.")}</p>
      ) : (
        <>
          {daFare.length ? <ul className="mt-4 grid gap-2">{daFare.map(voce)}</ul> : <p className="mt-4 text-sm text-mist">{t("Niente da decidere: le specie con candidate hanno già tutte le foto.")}</p>}
          {piene.length ? (
            <details className="mt-6">
              <summary className="cursor-pointer text-sm text-mist">{t("Specie già complete, con nuove candidate ({n})", { n: piene.length })}</summary>
              <ul className="mt-2 grid gap-2">{piene.map(voce)}</ul>
            </details>
          ) : null}
        </>
      )}
    </div>
  );
}

function useFotoCandidata(id: number | null): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl("");
    if (!id) return;
    let vivo = true;
    void fotoTritone({ data: { id } })
      .then((f) => vivo && setUrl(f.url))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [id]);
  return url;
}

function DecidiSpecie({ specie, onFatto }: { specie: SpecieDaDecidere; onFatto: () => void }) {
  const t = useT();
  const [scelta, setScelta] = useState<number | null>(specie.candidate[0]?.id ?? null);
  const [sostituisce, setSostituisce] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [piena, setPiena] = useState<string | null>(null);
  const urlScelta = useFotoCandidata(scelta);
  const completa = specie.approvate.length >= FOTO_PER_SPECIE;
  const candidata = specie.candidate.find((c) => c.id === scelta);

  async function fai(azione: "approva" | "scarta" | "principale" | "togli", id: number) {
    setBusy(true);
    setErrore(null);
    try {
      const mini = azione === "approva" && urlScelta ? await faiMiniatura(urlScelta) : undefined;
      await decidiFoto({ data: { id, azione, sostituisce: azione === "approva" ? sostituisce : null, mini } });
      onFatto();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non fatto."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-line p-3">
      <p className="text-xs text-mist">{t("Nel catalogo")}</p>
      {specie.approvate.length ? (
        <div className="mt-1 grid grid-cols-5 gap-1.5">
          {specie.approvate.map((a) => (
            <div key={a.id} className={`overflow-hidden rounded-lg border ${sostituisce === a.id ? "border-danger" : a.principale ? "border-lagoon" : "border-line"}`}>
              <img src={a.mini} alt="" className="aspect-square w-full object-cover" />
              <p className="truncate px-1 text-xs text-mist">{a.autore}</p>
              {completa ? (
                <button type="button" className="w-full py-1 text-xs text-danger" onClick={() => setSostituisce(sostituisce === a.id ? null : a.id)}>
                  {sostituisce === a.id ? t("✓ da sostituire") : t("Sostituisci")}
                </button>
              ) : (
                <div className="flex text-xs">
                  {!a.principale ? <button type="button" disabled={busy} className="flex-1 py-1 text-lagoon" onClick={() => void fai("principale", a.id)}>{t("Principale")}</button> : <span className="flex-1 py-1 text-center text-lagoon">★</span>}
                  <button type="button" disabled={busy} className="flex-1 py-1 text-danger" onClick={() => void fai("togli", a.id)}>{t("Togli")}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-1 text-sm text-mist">{t("Ancora nessuna foto dei sub: si vede quella di iNaturalist.")}</p>
      )}

      <p className="mt-4 text-xs text-mist">{t("Candidate ({n})", { n: specie.candidate.length })}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {specie.candidate.map((c) => (
          <button key={c.id} type="button" aria-pressed={scelta === c.id} className={`min-h-11 rounded-full border px-3 text-xs ${scelta === c.id ? "border-lagoon bg-lagoon/15" : "border-line"}`} onClick={() => setScelta(c.id)}>
            {c.autore} · {c.data.slice(8, 10)}/{c.data.slice(5, 7)}
          </button>
        ))}
      </div>
      {candidata ? (
        <div className="mt-2">
          {urlScelta ? (
            <button type="button" className="block w-full overflow-hidden rounded-xl" onClick={() => setPiena(urlScelta)}>
              <img src={urlScelta} alt="" className="max-h-72 w-full object-contain bg-abyss" />
            </button>
          ) : (
            <p className="text-sm text-mist">{t("Apro la foto…")}</p>
          )}
          {completa && !sostituisce ? <p className="mt-2 text-xs text-warning">{t("La specie ha già {n} foto: tocca «Sostituisci» su quella da togliere.", { n: FOTO_PER_SPECIE })}</p> : null}
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy || !urlScelta || (completa && !sostituisce)} className="min-h-11 flex-1 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void fai("approva", candidata.id)}>
              {t("Metti nel catalogo")}
            </button>
            <button type="button" disabled={busy} className="min-h-11 flex-1 rounded-full border border-line px-4 text-sm" onClick={() => void fai("scarta", candidata.id)}>
              {t("Scarta")}
            </button>
          </div>
        </div>
      ) : null}
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
      {piena ? <FotoPiena src={piena} alt="" onClose={() => setPiena(null)} /> : null}
    </div>
  );
}
