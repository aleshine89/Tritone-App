import { Errore } from "@/components/errore";
import { useState } from "react";
import { useFondale } from "@/components/app-frame";
import { CATEGORIE, ESITI, PROPRIETA, TIPI, leggiFoglio, matricoleDa, pezziDaFoglio, type Pezzo, type Scarto } from "@/lib/attrezzatura-blocco";
import { registraAttrezzatureInBlocco } from "@/lib/fondale.functions";
import { messaggioErrore, useT } from "@/lib/i18n";
import { chiedi } from "@/components/chiedi";

/** 26/12/2026: tanti pezzi in una volta. «serie» = stesse caratteristiche, tante matricole; «foglio» = da Excel o CSV. */
export function AttrezzaturaInBlocco({ modo, onChiudi, onFatto }: { modo: "serie" | "foglio"; onChiudi: () => void; onFatto: (n: number) => Promise<void> }) {
  const t = useT();
  const frame = useFondale();
  const firma = `${frame.profile?.cognome ?? ""} ${frame.profile?.nome ?? ""}`.trim();
  const [comune, setComune] = useState<Pezzo>({
    categoria: "",
    marca: "",
    modello: "",
    proprieta: "ASD",
    data_acquisto: "",
    data_intervento: "",
    tipo_intervento: "",
    officina: "",
    esito: "",
    prossima_scadenza: "",
    note: "",
    firma,
  });
  const [matricole, setMatricole] = useState("");
  const [foglio, setFoglio] = useState<{ nome: string; righe: string[][] } | null>(null);
  const [scadenzaComune, setScadenzaComune] = useState("");
  const [dataComune, setDataComune] = useState("");
  const [tipoComune, setTipoComune] = useState("");
  const [esitoComune, setEsitoComune] = useState("");
  const [nota, setNota] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (chiave: string) => (valore: string) => setComune((c) => ({ ...c, [chiave]: valore }));
  const elenco = matricoleDa(matricole);
  const daFoglio = foglio
    ? pezziDaFoglio(foglio.righe, {
        firma,
        scadenza: scadenzaComune,
        dataIntervento: dataComune,
        tipo: tipoComune,
        esito: esitoComune,
        origine: `Caricato da ${foglio.nome} il ${frame.oggi.split("-").reverse().join("/")}`,
      })
    : null;
  // per le righe senza questi dati: si sceglie, non si indovina
  const servono = foglio
    ? pezziDaFoglio(foglio.righe, { firma, scadenza: "", dataIntervento: "", tipo: "", esito: "", origine: "" }).scarti.map((s) => s.motivo).join(" ")
    : "";
  const pezzi: Pezzo[] =
    modo === "serie" ? elenco.map((matricola) => ({ ...comune, matricola })) : (daFoglio?.pezzi ?? []);
  const mancaSerie =
    modo === "serie" &&
    (!comune.categoria || !comune.marca.trim() || !comune.tipo_intervento || !comune.esito || !comune.prossima_scadenza || !comune.data_intervento || !comune.firma.trim() || !elenco.length);

  async function registra() {
    if (!pezzi.length) return;
    if (!(await chiedi({ testo: pezzi.length === 1 ? t("Registrare 1 pezzo nel registro?") : t("Registrare {n} pezzi nel registro?", { n: pezzi.length }), si: t("Registra") }))) return;
    setBusy(true);
    setNota(null);
    try {
      const esito = await registraAttrezzatureInBlocco({ data: { pezzi } });
      await onFatto(esito.registrati);
    } catch (reason) {
      setNota(messaggioErrore(reason, "Pezzi non registrati."));
    } finally {
      setBusy(false);
    }
  }

  const campo = "min-h-11 w-full rounded-xl border border-line bg-abyss px-3 text-sm outline-none focus-visible:border-lagoon";
  const etichetta = (testo: string, figlio: React.ReactNode, mezzo = false) => (
    <label className={`block text-sm ${mezzo ? "" : "col-span-2"}`}>
      <span className="mb-1 block text-mist">{t(testo)}</span>
      {figlio}
    </label>
  );

  return (
    <section className="mt-5 rounded-card border border-lagoon/60 bg-deep p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-xl">{modo === "serie" ? t("Tanti pezzi uguali") : t("Carica da Excel")}</h2>
        <button type="button" className="min-h-11 text-sm text-mist underline" onClick={onChiudi}>
          {t("Chiudi")}
        </button>
      </div>
      {modo === "serie" ? (
        <>
          <p className="mt-1 text-sm text-mist">{t("Scrivi una volta quello che hanno in comune, poi solo le matricole. Esce un pezzo per ogni matricola.")}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {etichetta(
              "Categoria",
              <select value={comune.categoria} onChange={(e) => set("categoria")(e.target.value)} className={campo}>
                <option value="">—</option>
                {CATEGORIE.map((c) => (
                  <option key={c} value={c}>
                    {t(c)}
                  </option>
                ))}
              </select>,
            )}
            {etichetta("Marca", <input value={comune.marca} onChange={(e) => set("marca")(e.target.value)} className={campo} />, true)}
            {etichetta("Modello", <input value={comune.modello} onChange={(e) => set("modello")(e.target.value)} className={campo} />, true)}
            {etichetta(
              "Proprietà",
              <select value={comune.proprieta} onChange={(e) => set("proprieta")(e.target.value)} className={campo}>
                {PROPRIETA.map((p) => (
                  <option key={p.value} value={p.value}>
                    {t(p.label)}
                  </option>
                ))}
              </select>,
              true,
            )}
            {etichetta("Data acquisto o messa in servizio", <input type="date" value={comune.data_acquisto} onChange={(e) => set("data_acquisto")(e.target.value)} className={campo} />, true)}
            {etichetta("Data intervento", <input type="date" value={comune.data_intervento} onChange={(e) => set("data_intervento")(e.target.value)} className={campo} />, true)}
            {etichetta(
              "Tipo",
              <select value={comune.tipo_intervento} onChange={(e) => set("tipo_intervento")(e.target.value)} className={campo}>
                <option value="">—</option>
                {TIPI.map((v) => (
                  <option key={v} value={v}>
                    {t(v)}
                  </option>
                ))}
              </select>,
              true,
            )}
            {etichetta("Officina o tecnico", <input value={comune.officina} onChange={(e) => set("officina")(e.target.value)} className={campo} />, true)}
            {etichetta(
              "Esito",
              <select value={comune.esito} onChange={(e) => set("esito")(e.target.value)} className={campo}>
                <option value="">—</option>
                {ESITI.map((v) => (
                  <option key={v} value={v}>
                    {t(v)}
                  </option>
                ))}
              </select>,
              true,
            )}
            {etichetta("Prossima scadenza", <input type="date" value={comune.prossima_scadenza} onChange={(e) => set("prossima_scadenza")(e.target.value)} className={campo} />, true)}
            {etichetta("Registrato da", <input value={comune.firma} onChange={(e) => set("firma")(e.target.value)} className={campo} />, true)}
            {etichetta(
              "Matricole, una per riga",
              <textarea value={matricole} onChange={(e) => setMatricole(e.target.value)} className="min-h-32 w-full rounded-xl border border-line bg-abyss px-3 py-2 text-sm outline-none focus-visible:border-lagoon" />,
            )}
          </div>
          <p className="mt-2 text-sm text-mist">{elenco.length === 1 ? t("1 matricola") : t("{n} matricole", { n: elenco.length })}</p>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-mist">
            {t("Un foglio con una riga per pezzo e i titoli nella prima riga: categoria, marca, modello, matricola, data di acquisto, ultima revisione, prossima scadenza. Vanno bene .xlsx e .csv.")}
          </p>
          <input
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="mt-3 block w-full text-sm"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setNota(null);
              void leggiFoglio(file)
                .then((righe) => setFoglio({ nome: file.name, righe }))
                .catch((reason: unknown) => {
                  setFoglio(null);
                  setNota(messaggioErrore(reason, "Non riesco a leggere il file."));
                });
            }}
          />
          {daFoglio ? (
            <div className="mt-4 space-y-2 text-sm">
              <p>
                {t("{nome}: {ok} pezzi pronti", { nome: foglio?.nome ?? "", ok: daFoglio.pezzi.length })}
                {daFoglio.scarti.length ? ` · ${(daFoglio.scarti.length === 1 ? t("1 riga da sistemare") : t("{n} righe da sistemare", { n: daFoglio.scarti.length }))}` : ""}
              </p>
              {daFoglio.colonne.matricola == null || daFoglio.colonne.marca == null || daFoglio.colonne.categoria == null ? (
                <Errore>{t("Nella prima riga mancano i titoli categoria, marca o matricola: scrivili e ricarica il file.")}</Errore>
              ) : null}
              {/data intervento|tipo di intervento|esito|scadenza/.test(servono) ? (
                <div className="space-y-2 rounded-xl border border-line p-3">
                  <p className="text-mist">{t("Per le righe dove il foglio non lo dice, scegli tu: l'app non inventa date o esiti.")}</p>
                  {/data intervento/.test(servono) ? (
                    <label className="block">
                      <span className="mb-1 block text-mist">{t("Data intervento")}</span>
                      <input type="date" value={dataComune} onChange={(e) => setDataComune(e.target.value)} className={campo} />
                    </label>
                  ) : null}
                  {/tipo di intervento/.test(servono) ? (
                    <label className="block">
                      <span className="mb-1 block text-mist">{t("Tipo")}</span>
                      <select value={tipoComune} onChange={(e) => setTipoComune(e.target.value)} className={campo}>
                        <option value="">—</option>
                        {TIPI.map((v) => (
                          <option key={v} value={v}>
                            {t(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {/esito/.test(servono) ? (
                    <label className="block">
                      <span className="mb-1 block text-mist">{t("Esito")}</span>
                      <select value={esitoComune} onChange={(e) => setEsitoComune(e.target.value)} className={campo}>
                        <option value="">—</option>
                        {ESITI.map((v) => (
                          <option key={v} value={v}>
                            {t(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {/scadenza/.test(servono) ? (
                    <label className="block">
                      <span className="mb-1 block text-mist">{t("Prossima scadenza")}</span>
                      <input type="date" value={scadenzaComune} onChange={(e) => setScadenzaComune(e.target.value)} className={campo} />
                    </label>
                  ) : null}
                </div>
              ) : null}
              {daFoglio.scarti.length ? (
                <ul className="space-y-1 text-mist">
                  {daFoglio.scarti.slice(0, 8).map((s: Scarto) => (
                    <li key={s.riga}>{t("Riga {riga}: {motivo}", { riga: s.riga, motivo: t(s.motivo) })}</li>
                  ))}
                  {daFoglio.scarti.length > 8 ? <li>{t("…e altre {n}", { n: daFoglio.scarti.length - 8 })}</li> : null}
                </ul>
              ) : null}
              {daFoglio.pezzi.slice(0, 3).map((p, i) => (
                <p key={i} className="rounded-xl border border-line px-3 py-2">
                  {[t(p.categoria), p.marca, p.modello, p.matricola].filter(Boolean).join(" · ")} · {t("scade {data}", { data: p.prossima_scadenza.split("-").reverse().join("/") })}
                </p>
              ))}
            </div>
          ) : null}
        </>
      )}
      {nota ? <p className="mt-3 text-sm text-warning">{t(nota)}</p> : null}
      <button
        type="button"
        disabled={busy || !pezzi.length || mancaSerie}
        onClick={() => void registra()}
        className="mt-4 min-h-11 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-50"
      >
        {busy ? t("Registro…") : pezzi.length === 1 ? t("Registra 1 pezzo") : t("Registra {n} pezzi", { n: pezzi.length })}
      </button>
      {mancaSerie && elenco.length ? <p className="mt-2 text-xs text-mist">{t("Mancano categoria, marca, data, tipo o esito dell'intervento, prossima scadenza o chi registra.")}</p> : null}
    </section>
  );
}
