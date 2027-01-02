import { Errore } from "@/components/errore";
import { useEffect, useState } from "react";
import { elencoAbbonamenti, impostaAccountAbbonamento, impostaMezzoNautico, impostaPianoDiving, scaricaDatiAccount, type AccountGestore, type DivingPiano } from "@/lib/gestore.functions";
import { ROLE_LABEL } from "@/lib/forms";
import { ClausoleGestore } from "@/components/clausole-firmate";
import { messaggioErrore, useT, type Traduci } from "@/lib/i18n";

function ruoloVisibile(ruolo: string, t: Traduci): string {
  if (ruolo === "subacqueo" || ruolo === "istruttore" || ruolo === "scuola" || ruolo === "piattaforma") return t(ROLE_LABEL[ruolo]);
  return ruolo;
}

/**
 * Gli account. Nel pannello gestore la ricerca arriva dalla barra in cima (cerca) e il filtro dai bottoni Sub/Diving/Scuole.
 */
export function AccountGestore({ cerca, soloSub = false }: { cerca?: string; soloSub?: boolean } = {}) {
  const t = useT();
  const [account, setAccount] = useState<AccountGestore[] | null>(null);
  const [diving, setDiving] = useState<DivingPiano[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [scarico, setScarico] = useState(false);

  function carica() {
    return elencoAbbonamenti().then((data) => {
      setAccount(data.account);
      setDiving(data.diving);
    });
  }

  useEffect(() => {
    let live = true;
    elencoAbbonamenti()
      .then((data) => {
        if (!live) return;
        setAccount(data.account);
        setDiving(data.diving);
      })
      .catch((reason: unknown) => {
        if (live) setError(messaggioErrore(reason, "Non riesco a leggere gli account."));
      });
    return () => {
      live = false;
    };
  }, []);

  const senza = (account ?? []).filter((row) => !row.ruolo);
  const esterna = cerca !== undefined;
  const filtro = (esterna ? cerca : nome).trim().toLowerCase();
  const persone = (account ?? []).filter((row) => {
    if (soloSub && !(row.ruolo === "sub" || (!row.ruolo && row.ruoloApp === "subacqueo"))) return false;
    if (!filtro) return true;
    const diretto = `${row.nome} ${row.cognome}`.toLowerCase();
    const inverso = `${row.cognome} ${row.nome}`.toLowerCase();
    // dalla barra in cima si cerca anche per email e per diving
    const altro = esterna ? `${row.email} ${row.scuola}`.toLowerCase() : "";
    return diretto.includes(filtro) || inverso.includes(filtro) || altro.includes(filtro);
  });

  return (
    <div className="mx-auto max-w-3xl">
      {esterna ? null : <h1 className="text-3xl leading-none">{t("Account")}</h1>}
      <button
        type="button"
        disabled={scarico}
        className="mt-4 min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
        onClick={() => {
          setScarico(true);
          setError(null);
          void scaricaDatiAccount()
            .then((righe) => {
              const csv = csvAccount(righe);
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = "account-tritone.csv";
              link.click();
              URL.revokeObjectURL(url);
            })
            .catch((reason: unknown) => setError(messaggioErrore(reason, "Elenco non scaricato.")))
            .finally(() => setScarico(false));
        }}
      >
        {scarico ? t("Preparo il file…") : t("Scarica tutti i dati")}
      </button>
      <p className="mt-2 text-sm text-mist">
        {account ? t("{n} account", { n: account.length }) : t("Carico gli account…")}. {senza.length ? t("{n} senza ruolo.", { n: senza.length }) : t("Tutti hanno un ruolo.")} {t("Nessuna cancellazione.")}
      </p>
      {error ? <Errore className="mt-4 text-sm">{error}</Errore> : null}

      <section className={esterna ? "mt-4" : "mt-8"}>
        <h2 className="text-2xl">{soloSub ? t("Subacquei") : t("Persone")}</h2>
        <p className="mt-1 text-sm text-mist">{soloSub ? t("{n} trovati", { n: persone.length }) : t("Subacquei, staff e titolari.")}</p>
        {esterna ? null : (
        <label className="mt-3 block text-sm">
          <span className="mb-1 block text-mist">{t("Cerca per nome")}</span>
          <input
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            placeholder={t("Nome o cognome")}
            className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3"
          />
        </label>
        )}
        <ul className="mt-3 space-y-3">
          {persone.map((row) => (
            <PersonaRiga
              key={row.id}
              row={row}
              diving={diving ?? []}
              busy={busyId === row.id}
              onSave={(value) => {
                setBusyId(row.id);
                setError(null);
                void impostaAccountAbbonamento({ data: value })
                  .then(() => carica())
                  .catch((reason: unknown) => setError(messaggioErrore(reason, "Non salvato.")))
                  .finally(() => setBusyId(null));
              }}
            />
          ))}
        </ul>
        {account && filtro && persone.length === 0 ? <p className="mt-3 text-sm text-mist">{esterna ? t("Nessun account trovato.") : t("Nessun account con questo nome.")}</p> : null}
      </section>
    </div>
  );
}

function csvAccount(righe: { nome: string; cognome: string; email: string; ruolo: string; registrato: string; stato: string }[]): string {
  const cella = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const righeCsv = righe.map((row) => [row.nome, row.cognome, row.email, row.ruolo, row.registrato, row.stato].map(cella).join(","));
  return `\uFEFF${["nome", "cognome", "email", "ruolo", "data_registrazione", "stato"].join(",")}\n${righeCsv.join("\n")}\n`;
}

/** Mezzo nautico e piano del diving: stanno nella scheda della scuola, nella pagina gestore. */
export function PianoScuola({ row, onSalvato }: { row: DivingPiano; onSalvato: () => Promise<unknown> }) {
  const t = useT();
  const [piano, setPiano] = useState(row.piano || "trial");
  const [provaFino, setProvaFino] = useState(row.provaFino);
  const [attivoFino, setAttivoFino] = useState(row.attivoFino);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  function esegui(lavoro: () => Promise<unknown>) {
    setBusy(true);
    setErrore(null);
    void lavoro()
      .then(() => onSalvato())
      .catch((reason: unknown) => setErrore(messaggioErrore(reason, "Non salvato.")))
      .finally(() => setBusy(false));
  }
  return (
    <div className="mt-4 space-y-3">
      <button
        type="button"
        role="switch"
        aria-checked={row.mezzoNautico}
        disabled={busy}
        className="flex min-h-11 w-full items-center justify-between rounded-full border border-line px-4 text-sm disabled:opacity-60"
        onClick={() => esegui(() => impostaMezzoNautico({ data: { id: row.id, attivo: !row.mezzoNautico } }))}
      >
        <span>{t("Mezzo nautico")}</span>
        <span className={`rounded-full px-3 py-1 ${row.mezzoNautico ? "bg-lagoon text-ink" : "border border-line"}`}>{row.mezzoNautico ? t("acceso") : t("spento")}</span>
      </button>
      <p className="text-xs text-mist">{row.mezzoNautico ? t("Diving con barca: barche, guide sulla barca e lista allo skipper.") : t("Scuola/Club senza barca: uscite da riva, con le guide.")}</p>
      <div>
        <p className="text-sm">{t("Piano")}</p>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          <select value={piano} onChange={(event) => setPiano(event.target.value)} className="min-h-11 rounded-xl border border-line bg-abyss px-3">
            <option value="trial">{t("trial")}</option>
            <option value="active">{t("active")}</option>
            <option value="sospeso">{t("sospeso")}</option>
          </select>
          {piano === "active" ? (
            <label className="text-xs text-mist">
              {t("Attivo fino al")}
              <input type="date" value={attivoFino} onChange={(event) => setAttivoFino(event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-abyss px-3 text-base text-foam" />
            </label>
          ) : (
            <label className="text-xs text-mist">
              {t("Prova fino al")}
              <input type="date" value={provaFino} onChange={(event) => setProvaFino(event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-abyss px-3 text-base text-foam" />
            </label>
          )}
        </div>
        <button
          type="button"
          disabled={busy}
          className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
          onClick={() => {
            if (piano === "active" && !attivoFino) {
              setErrore(t("Per il piano attivo scrivi fino a quando vale."));
              return;
            }
            if (piano !== row.piano && !window.confirm(t("Cambiare il piano di {nome} in «{piano}»?", { nome: row.nome, piano: t(piano) }))) return;
            esegui(() => impostaPianoDiving({ data: { id: row.id, piano, provaFino, attivoFino } }));
          }}
        >
          {busy ? t("Salvo…") : t("Salva piano")}
        </button>
      </div>
      <ClausoleGestore clubId={row.id} quando={row.clausoleFirmate} />
      {errore ? <p className="text-sm text-danger">{errore}</p> : null}
    </div>
  );
}

function PersonaRiga({
  row,
  diving,
  busy,
  onSave,
}: {
  row: AccountGestore;
  diving: DivingPiano[];
  busy: boolean;
  onSave: (value: { id: string; ruolo: string; piano: string; provaFino: string; scuolaId: number }) => void;
}) {
  const t = useT();
  const [ruolo, setRuolo] = useState(row.ruolo);
  const [piano, setPiano] = useState(row.piano || "free");
  const [provaFino, setProvaFino] = useState(row.provaFino);
  const [scuolaId, setScuolaId] = useState(row.scuolaId ? String(row.scuolaId) : "");
  return (
    <li className="rounded-card border border-line bg-deep p-4">
      <p className="text-lg">{[row.cognome, row.nome].filter(Boolean).join(" ") || row.email}</p>
      <p className="mt-1 select-all text-sm text-lagoon">{row.email}</p>
      <p className="mt-1 text-xs text-mist">{[row.ruoloApp ? ruoloVisibile(row.ruoloApp, t) : "", row.scuola].filter(Boolean).join(" · ")}</p>
      {row.ruoloApp === "piattaforma" || row.senzaProfilo ? null : (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center text-xs text-mist underline decoration-line underline-offset-4">{t("Ruolo e piano (raramente serve)")}</summary>
          {!row.ruolo ? <p className="mt-1 text-sm text-warning">{t("Senza ruolo. Non è stato indovinato.")}</p> : null}
          <div className="mt-2 grid gap-2">
            <select
              value={ruolo}
              onChange={(event) => {
                const next = event.target.value;
                setRuolo(next);
                if (next === "staff") setPiano("");
              }}
              className="min-h-11 rounded-xl border border-line bg-abyss px-3"
            >
              <option value="">{t("Scegli")}</option>
              <option value="sub">{t("sub")}</option>
              <option value="staff">{t("staff")}</option>
              <option value="titolare">{t("titolare")}</option>
            </select>
            {ruolo === "sub" ? (
              <select value={piano} onChange={(event) => setPiano(event.target.value)} className="min-h-11 rounded-xl border border-line bg-abyss px-3">
                <option value="trial">{t("trial")}</option>
                <option value="free">{t("free")}</option>
                <option value="pro">{t("pro")}</option>
              </select>
            ) : null}
            {ruolo === "sub" ? (
              <input type="date" value={provaFino} onChange={(event) => setProvaFino(event.target.value)} className="min-h-11 rounded-xl border border-line bg-abyss px-3" />
            ) : null}
            {ruolo === "staff" || ruolo === "titolare" ? (
              <select value={scuolaId} onChange={(event) => setScuolaId(event.target.value)} className="min-h-11 rounded-xl border border-line bg-abyss px-3">
                <option value="">{t("Scuola")}</option>
                {diving.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <button
            type="button"
            disabled={busy || !ruolo}
            className="mt-3 min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60"
            onClick={() =>
              onSave({
                id: row.id,
                ruolo,
                piano: ruolo === "sub" ? piano : "",
                provaFino: ruolo === "staff" ? "" : provaFino,
                scuolaId: Number(scuolaId) || 0,
              })
            }
          >
            {busy ? t("Salvo…") : t("Salva account")}
          </button>
        </details>
      )}
    </li>
  );
}
