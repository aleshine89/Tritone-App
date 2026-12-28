import { useEffect, useRef, useState } from "react";
import { Errore } from "@/components/errore";
import { AnteprimaFile } from "@/components/foto-vista";
import { annunciaCestino } from "@/components/cestino";
import {
  clearChecklist,
  deleteChecklist,
  deleteTool,
  getToolFile,
  listChecklist,
  listTools,
  saveChecklist,
  saveTool,
  toggleChecklist,
  type CheckVoce,
  type ToolFile,
} from "@/lib/fondale.functions";
import { messaggioErrore, useT } from "@/lib/i18n";
import { prepareFile } from "@/lib/prepare-file";

const inputClass = "min-h-11 w-full rounded-xl border border-line bg-deep px-3 text-foam outline-none focus-visible:border-lagoon";

export function ToolsPanel({ onCount }: { onCount: (count: number) => void }) {
  const t = useT();
  const [items, setItems] = useState<ToolFile[] | null>(null);
  const [titolo, setTitolo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    const rows = await listTools();
    setItems(rows);
    onCount(rows.length);
  }

  useEffect(() => {
    let live = true;
    listTools()
      .then((rows) => {
        if (!live) return;
        setItems(rows);
        onCount(rows.length);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setError(messaggioErrore(reason, "Tools non disponibile."));
        setItems([]);
      });
    return () => {
      live = false;
    };
  }, [onCount]);

  async function add(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const prepared = await prepareFile(file);
      await saveTool({ data: { titolo, file: prepared } });
      setTitolo("");
      await load();
    } catch (reason) {
      setError(messaggioErrore(reason, "Non riesco a salvare il file."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    setError(null);
    try {
      const via = await deleteTool({ data: { id } });
      await load();
      annunciaCestino(via.cestino, t("Il file"), () => void load());
    } catch (reason) {
      setError(messaggioErrore(reason, "Non riesco a togliere il file."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h1 className="mt-2 text-3xl leading-none">{t("Tools")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Foto e documenti tuoi. Li vedi solo tu. Tocca l'anteprima per aprirla a schermo intero, senza scaricarla.")}</p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-mist">{t("Nome, se vuoi")}</span>
        <input value={titolo} onChange={(event) => setTitolo(event.target.value)} className={inputClass} placeholder={t("Mappa del sito, libretto…")} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium disabled:opacity-60" onClick={() => photoRef.current?.click()}>
          {t("Foto dal telefono")}
        </button>
        <button type="button" disabled={busy} className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => fileRef.current?.click()}>
          {t("Aggiungi file")}
        </button>
      </div>
      <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={(event) => { void add(event.target.files?.[0]); event.target.value = ""; }} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(event) => { void add(event.target.files?.[0]); event.target.value = ""; }} />
      {error ? <Errore className="mt-3 text-sm">{error}</Errore> : null}
      {items === null ? <p className="mt-4 text-sm text-mist">{t("Carico i file…")}</p> : null}
      {items && items.length === 0 ? <p className="mt-4 text-sm text-mist">{t("Nessun file ancora.")}</p> : null}
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {items?.map((item) => (
          <li key={item.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
            <AnteprimaFile id={item.id} enabled load={loadToolFile} alt={item.titolo} className="aspect-square w-full object-cover" />
            <p className="px-3 pt-2 text-sm">{item.titolo}</p>
            <p className="px-3 text-xs text-mist">{item.fileType === "application/pdf" ? "PDF" : t("Foto")}</p>
            <button type="button" disabled={busy} className="min-h-11 px-3 text-sm text-danger-soft" onClick={() => void remove(item.id)}>
              {t("Togli")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function loadToolFile(id: number) {
  return getToolFile({ data: { id } });
}

// Checklist rifatta il 16/12/2026 (sua richiesta: via «Da prendere»): cerchio da spuntare, voci a gruppi,
// barra di avanzamento, modifica a parte e controllo col compagno prima di entrare.
const GRUPPI_CHECK: { nome: string; voci: string[] }[] = [
  { nome: "Per te", voci: ["maschera", "boccaglio", "pinne", "muta", "sottomuta", "cappuccio", "guanti", "calzari"] },
  { nome: "Per respirare", voci: ["bombola", "erogatore", "octopus", "manometro", "fruste", "computer"] },
  { nome: "Assetto", voci: ["gav", "zavorra"] },
  { nome: "Sicurezza", voci: ["torcia", "boa segnasub", "mulinello e cima", "coltello o cutter", "lavagnetta"] },
  { nome: "Da portare", voci: ["borsa attrezzatura", "documento e brevetto"] },
];

const CONTROLLO_COMPAGNO: { nome: string; cosa: string }[] = [
  { nome: "GAV", cosa: "Si gonfia e si sgonfia, la frusta è attaccata." },
  { nome: "Zavorra", cosa: "Quanta ne porta e dove; si sgancia con una mano." },
  { nome: "Sganci e cinghie", cosa: "Fibbie chiuse, bombola ferma nello schienale." },
  { nome: "Aria", cosa: "Rubinetto tutto aperto, manometro pieno, si respira bene da erogatore e octopus." },
  { nome: "Ok finale", cosa: "Maschera, pinne e computer acceso. Segnali e piano ripassati." },
];

function gruppoDi(label: string): string {
  const l = label.trim().toLowerCase();
  return GRUPPI_CHECK.find((g) => g.voci.includes(l))?.nome ?? "Altro";
}

export function ChecklistPanel({ onCount }: { onCount: (count: number) => void }) {
  const t = useT();
  const [items, setItems] = useState<CheckVoce[] | null>(null);
  const [label, setLabel] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [modifica, setModifica] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [compagno, setCompagno] = useState<string[]>([]);

  async function load() {
    const rows = await listChecklist();
    setItems(rows);
    onCount(rows.length);
  }

  useEffect(() => {
    let live = true;
    listChecklist()
      .then((rows) => {
        if (!live) return;
        setItems(rows);
        onCount(rows.length);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setError(messaggioErrore(reason, "Checklist non disponibile."));
        setItems([]);
      });
    return () => {
      live = false;
    };
  }, [onCount]);

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await task();
      await load();
    } catch (reason) {
      setError(messaggioErrore(reason, "Non salvato."));
    } finally {
      setBusy(false);
    }
  }

  // la spunta cambia subito; se il salvataggio non va, la lista torna com'era sul server
  function spunta(id: number) {
    setItems((cur) => cur?.map((item) => (item.id === id ? { ...item, done: !item.done } : item)) ?? cur);
    void toggleChecklist({ data: { id } }).catch((reason: unknown) => {
      setError(messaggioErrore(reason, "Non salvato."));
      void load().catch(() => undefined);
    });
  }

  const done = items?.filter((item) => item.done).length ?? 0;
  const totale = items?.length ?? 0;
  const pronto = totale > 0 && done === totale;
  const gruppi = [...GRUPPI_CHECK.map((g) => g.nome), "Altro"]
    .map((nome) => ({ nome, voci: (items ?? []).filter((item) => gruppoDi(item.label) === nome) }))
    .filter((g) => g.voci.length);

  return (
    <section>
      <h1 className="mt-2 text-3xl leading-none">{t("Checklist")}</h1>
      <p className="mt-2 text-sm text-mist">{t("Spunta quello che hai già in borsa: la lista resta salvata finché non la ricominci.")}</p>

      {items && totale ? (
        <div className="mt-4 rounded-2xl border border-line bg-deep p-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className={`text-sm font-medium ${pronto ? "text-lagoon" : ""}`}>
              {pronto ? t("Tutto pronto. Buona immersione!") : t("{fatte} di {totale} pronte", { fatte: done, totale })}
            </p>
            {done ? (
              <button type="button" disabled={busy} className="min-h-11 text-xs text-lagoon underline underline-offset-4" onClick={() => void run(() => clearChecklist())}>
                {t("Ricomincia")}
              </button>
            ) : null}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line/60">
            <div className="h-full rounded-full bg-lagoon transition-[width] duration-300" style={{ width: `${Math.round((done / totale) * 100)}%` }} />
          </div>
        </div>
      ) : null}
      {error ? <Errore className="mt-3 text-sm">{error}</Errore> : null}
      {items === null ? <p className="mt-4 text-sm text-mist">{t("Carico la checklist…")}</p> : null}

      {gruppi.map((g) => (
        <div key={g.nome} className="mt-5">
          <p className="px-1 text-xs font-medium uppercase tracking-widest text-mist">
            {t(g.nome)} <span className="normal-case tracking-normal">· {g.voci.filter((v) => v.done).length}/{g.voci.length}</span>
          </p>
          <ul className="mt-1.5 overflow-hidden rounded-2xl border border-line bg-surface">
            {g.voci.map((item) => (
              <li key={item.id} className="border-b border-line last:border-b-0">
                {modifica && editId === item.id ? (
                  <form
                    className="flex gap-2 p-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void run(async () => {
                        await saveChecklist({ data: { id: item.id, label: editLabel } });
                        setEditId(null);
                      });
                    }}
                  >
                    <input value={editLabel} onChange={(event) => setEditLabel(event.target.value)} className={inputClass} aria-label={t("Nome della voce")} />
                    <button type="submit" disabled={busy} className="min-h-11 shrink-0 rounded-full bg-lagoon px-3 text-sm text-ink">{t("Salva")}</button>
                  </form>
                ) : modifica ? (
                  <div className="flex min-h-12 items-center gap-2 px-3">
                    <span className="flex-1 text-sm">{t(item.label)}</span>
                    <button type="button" className="min-h-11 px-2 text-xs text-lagoon" onClick={() => { setEditId(item.id); setEditLabel(item.label); }}>
                      {t("Rinomina")}
                    </button>
                    <button type="button" disabled={busy} className="min-h-11 px-2 text-xs text-danger-soft" onClick={() => void run(() => deleteChecklist({ data: { id: item.id } }))}>
                      {t("Togli")}
                    </button>
                  </div>
                ) : (
                  <button type="button" role="checkbox" aria-checked={item.done} className="flex min-h-12 w-full items-center gap-3 px-3 text-left active:bg-lagoon/10" onClick={() => spunta(item.id)}>
                    <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors ${item.done ? "border-lagoon bg-lagoon text-ink" : "border-mist/60"}`} aria-hidden>
                      {item.done ? (
                        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg>
                      ) : null}
                    </span>
                    <span className={`text-sm ${item.done ? "text-mist line-through decoration-mist/50" : ""}`}>{t(item.label)}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}

      {items ? (
        modifica ? (
          <div className="mt-5 rounded-2xl border border-line bg-deep p-3">
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  await saveChecklist({ data: { label } });
                  setLabel("");
                });
              }}
            >
              <input value={label} onChange={(event) => setLabel(event.target.value)} className={inputClass} placeholder={t("Nuova voce, es. Crema solare")} />
              <button type="submit" disabled={busy || !label.trim()} className="min-h-11 shrink-0 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-50">{t("Aggiungi")}</button>
            </form>
            <button type="button" className="mt-3 min-h-11 w-full rounded-full border border-line text-sm" onClick={() => { setModifica(false); setEditId(null); }}>
              {t("Fine modifiche")}
            </button>
          </div>
        ) : (
          <button type="button" className="mt-4 min-h-11 text-sm text-lagoon" onClick={() => setModifica(true)}>
            {t("Modifica lista")} ›
          </button>
        )
      ) : null}

      <div className="mt-8 rounded-2xl border border-warning/50 bg-deep p-3">
        <p className="text-sm font-medium text-warning">{t("Prima di entrare: controllo col compagno")}</p>
        <p className="mt-0.5 text-xs text-mist">{t("Uno controlla l'altro, a turno. Queste spunte non si salvano.")}</p>
        <ul className="mt-2 grid gap-1">
          {CONTROLLO_COMPAGNO.map((c) => {
            const ok = compagno.includes(c.nome);
            return (
              <li key={c.nome}>
                <button type="button" role="checkbox" aria-checked={ok} className="flex w-full items-start gap-3 rounded-xl px-1 py-2 text-left" onClick={() => setCompagno((cur) => (ok ? cur.filter((x) => x !== c.nome) : [...cur, c.nome]))}>
                  <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 ${ok ? "border-lagoon bg-lagoon text-ink" : "border-mist/60"}`} aria-hidden>
                    {ok ? <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg> : null}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-medium ${ok ? "text-mist" : ""}`}>{t(c.nome)}</span>
                    <span className="block text-xs text-mist">{t(c.cosa)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {compagno.length === CONTROLLO_COMPAGNO.length ? <p className="mt-1 px-1 text-sm text-lagoon">{t("Controllo fatto. Buona immersione!")}</p> : null}
        {compagno.length ? (
          <button type="button" className="mt-1 min-h-11 px-1 text-xs text-mist underline underline-offset-4" onClick={() => setCompagno([])}>{t("Rifai il controllo")}</button>
        ) : null}
      </div>
    </section>
  );
}
