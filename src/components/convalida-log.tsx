import { TappetoFirmaDito } from "@/components/firma-dito";
import { Errore } from "@/components/errore";
import { useEffect, useState } from "react";
import { useFondale } from "@/components/app-frame";
import { firmaConvalida } from "@/lib/fondale.functions";
import { insieme } from "@/lib/insieme";
import { messaggioErrore, useT } from "@/lib/i18n";

export function ConvalideInAttesa() {
  const frame = useFondale();
  const [righe, setRighe] = useState<{ id: number; da: string; testo: string }[] | null>(null);

  useEffect(() => {
    let live = true;
    void insieme
      .convalideInAttesa()
      .then((rows) => {
        if (live) setRighe(rows);
      })
      .catch(() => {
        if (live) setRighe([]);
      });
    return () => {
      live = false;
    };
  }, [frame.profile?.userId]);

  if (!righe?.length) return null;

  return (
    <div className="mb-4 grid gap-3">
      {righe.map((riga) => (
        <Scheda
          key={riga.id}
          riga={riga}
          onFatta={() => {
            setRighe((lista) => lista?.filter((item) => item.id !== riga.id) ?? []);
            void frame.refresh();
          }}
        />
      ))}
    </div>
  );
}

function Scheda({ riga, onFatta }: { riga: { id: number; da: string; testo: string }; onFatta: () => void }) {
  const t = useT();
  const [firma, setFirma] = useState("");
  const [tratti, setTratti] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  async function conferma() {
    if (tratti < 1 || !firma.startsWith("data:image/png;base64,")) {
      setErrore(t("Firma col dito"));
      return;
    }
    setBusy(true);
    setErrore(null);
    try {
      await firmaConvalida({ data: { id: riga.id, firma } });
      onFatta();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non convalidata."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-card border border-line bg-deep px-4 py-4">
      <p className="text-xs uppercase tracking-wide text-lagoon">{t("Convalida immersione")}</p>
      <p className="mt-2 text-sm">{riga.testo}</p>
      <Tappeto onChange={(data, n) => { setFirma(data); setTratti(n); }} />
      {errore ? <Errore className="mt-2 text-sm">{errore}</Errore> : null}
      <button type="button" disabled={busy || tratti < 1} className="mt-3 min-h-12 w-full rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60" onClick={() => void conferma()}>
        {busy ? t("Salvo…") : t("Conferma")}
      </button>
    </section>
  );
}

function Tappeto({ onChange }: { onChange: (data: string, tratti: number) => void }) {
  return <TappetoFirmaDito onChange={onChange} />;
}
