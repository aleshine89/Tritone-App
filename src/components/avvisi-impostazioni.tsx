import { useEffect, useState } from "react";
import { leggiPreferenzeAvvisi, salvaPreferenzeAvvisi, type PreferenzeAvvisi } from "@/lib/avvisi.functions";
import { TIPI_AVVISO } from "@/lib/avvisi-tipi";
import { GiornataPerfetta } from "@/components/giornata-perfetta";
import { attivaNotificheTelefono, ascoltaNotificheTelefono, disattivaNotificheTelefono, notificheTelefonoAttive } from "@/lib/push-client";
import { messaggioErrore, useT } from "@/lib/i18n";

// Le impostazioni delle notifiche stanno in un posto solo: Profilo › Notifiche e aspetto (sua scelta del 15/12/2026).

const ORE = Array.from({ length: 24 }, (_, h) => h);

export function ImpostazioniAvvisi() {
  const t = useT();
  const [acceso, setAcceso] = useState(false);
  const [pref, setPref] = useState<PreferenzeAvvisi | null>(null);
  const [busy, setBusy] = useState(false);
  const [nota, setNota] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setAcceso(notificheTelefonoAttive());
    sync();
    void leggiPreferenzeAvvisi().then(setPref).catch(() => undefined);
    return ascoltaNotificheTelefono(sync);
  }, []);

  async function salva(nuove: PreferenzeAvvisi) {
    const prima = pref;
    setPref(nuove);
    setNota(null);
    try {
      await salvaPreferenzeAvvisi({ data: nuove });
    } catch (reason) {
      setPref(prima);
      setNota(messaggioErrore(reason, "Scelta non salvata."));
    }
  }

  function telefono() {
    setBusy(true);
    setNota(null);
    const run = acceso ? disattivaNotificheTelefono().then(() => null) : attivaNotificheTelefono();
    void run
      .then((message) => {
        setAcceso(notificheTelefonoAttive());
        if (message) setNota(t(message));
      })
      .catch(() => setNota(t("Non riesco a cambiare le notifiche. Su iPhone l'app va aperta dalla Home.")))
      .finally(() => setBusy(false));
  }

  return (
    <section className="mt-10 space-y-1 border-t border-line pt-6">
      <h2 className="text-2xl">{t("Notifiche sul telefono")}</h2>
      <p className="text-sm text-mist">{t("Un solo permesso per tutta l'app. Qui sotto scegli cosa ti arriva e quando il telefono sta zitto.")}</p>
      <button
        type="button"
        disabled={busy}
        className={`mt-2 min-h-11 rounded-full px-5 text-sm font-medium disabled:opacity-60 ${acceso ? "bg-lagoon text-ink" : "border border-line"}`}
        onClick={telefono}
      >
        {busy ? t("Attendo…") : acceso ? t("Notifiche accese") : t("Attiva le notifiche")}
      </button>
      {pref ? (
        <>
          <p className="mt-4 text-sm">{t("Cosa ti arriva")}</p>
          <ul className="mt-1 divide-y divide-line">
            {TIPI_AVVISO.map((tipo) => {
              const on = !pref.spenti.includes(tipo.id);
              return (
                <li key={tipo.id}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3">
                    <span aria-hidden className="text-lg">{tipo.icona}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">{t(tipo.nome)}</span>
                      <span className="block text-xs text-mist">{t(tipo.spiega)}</span>
                    </span>
                    <input
                      type="checkbox"
                      className="size-5 accent-lagoon"
                      checked={on}
                      onChange={() => void salva({ ...pref, spenti: on ? [...pref.spenti, tipo.id] : pref.spenti.filter((x) => x !== tipo.id) })}
                    />
                  </label>
                </li>
              );
            })}
            <GiornataPerfetta />
          </ul>
          <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3">
            <span aria-hidden className="text-lg">🌙</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm">{t("Ore di silenzio")}</span>
              <span className="block text-xs text-mist">{t("Il telefono non suona. Gli avvisi restano qui e li vedi dopo.")}</span>
            </span>
            <input type="checkbox" className="size-5 accent-lagoon" checked={pref.silenzio} onChange={() => void salva({ ...pref, silenzio: !pref.silenzio })} />
          </label>
          {pref.silenzio ? (
            <div className="flex items-center gap-2 pl-9 text-sm">
              <span>{t("dalle")}</span>
              <select aria-label={t("Inizio silenzio")} className="min-h-11 rounded-xl border border-line bg-surface px-2" value={pref.da} onChange={(e) => void salva({ ...pref, da: Number(e.target.value) })}>
                {ORE.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
              </select>
              <span>{t("alle")}</span>
              <select aria-label={t("Fine silenzio")} className="min-h-11 rounded-xl border border-line bg-surface px-2" value={pref.a} onChange={(e) => void salva({ ...pref, a: Number(e.target.value) })}>
                {ORE.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
              </select>
            </div>
          ) : null}
        </>
      ) : null}
      {nota ? <p className="mt-2 text-sm text-warning">{nota}</p> : null}
    </section>
  );
}
