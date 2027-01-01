import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useFondale } from "@/components/app-frame";
import { conferma } from "@/components/bello";
import { Errore } from "@/components/errore";
import { FoglioBasso } from "@/components/foglio-basso";
import {
  TROPPO_LONTANA_KM,
  camereVicine,
  cercaCamere,
  nomeConLuogo,
  numeriDaChiamare,
  telefoniInRiga,
  type CameraIperbarica,
  type CameraVicina,
} from "@/lib/camere-iperbariche";
import { messaggioErrore, useT } from "@/lib/i18n";
import { doveStaLaCitta, salvaCameraIperbarica } from "@/lib/iperbarica.functions";

/**
 * La camera iperbarica più vicina al diving (1/1/2027). L'app propone le più vicine dall'elenco della SIMSI,
 * il titolare ne sceglie una, controlla il numero e salva: da lì si vede tra i numeri delle Emergenze
 * e esce sul cartello da appendere. Finché non la sceglie lui, sul cartello resta la riga da scrivere a penna.
 */

const campo = "mt-1 min-h-11 w-full rounded-xl border border-line bg-deep px-3 text-foam outline-none focus-visible:border-lagoon";

/** La riga tra i numeri delle Emergenze, per staff e titolare. */
export function RigaCameraIperbarica() {
  const t = useT();
  const frame = useFondale();
  const [aperta, setAperta] = useState(false);
  const nome = frame.club.iperbaricaNome ?? "";
  const telefono = frame.club.iperbaricaTelefono ?? "";
  // La sceglie il titolare: lo staff la vede e la chiama.
  const titolare = frame.owner;
  if (!nome && !titolare) return null;

  return (
    <li>
      {nome ? (
        <div className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-line bg-deep px-4 py-3">
          <span className="min-w-0 text-sm">
            <span className="block font-medium">{t("Camera iperbarica più vicina")}</span>
            <span className="block text-xs text-mist">{nome}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1 text-sm">
            {numeriDaChiamare(telefono).map((voce) =>
              voce.tel ? (
                <a key={voce.testo} href={voce.tel} className="text-lagoon">
                  {voce.testo}
                </a>
              ) : (
                <span key={voce.testo}>{voce.testo}</span>
              ),
            )}
          </span>
        </div>
      ) : (
        <button
          type="button"
          className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-line px-4 py-3 text-left"
          onClick={() => setAperta(true)}
        >
          <span className="min-w-0 text-sm">
            <span className="block font-medium">{t("Camera iperbarica più vicina")}</span>
            <span className="block text-xs text-mist">{t("Scegli quella del tuo diving: esce anche sul cartello da appendere.")}</span>
          </span>
          <span className="shrink-0 text-sm text-lagoon">{t("Scegli")}</span>
        </button>
      )}
      {nome && titolare ? (
        <button type="button" className="min-h-11 px-1 text-sm text-lagoon" onClick={() => setAperta(true)}>
          {t("Cambia la camera iperbarica")}
        </button>
      ) : null}
      {titolare ? <SceltaCamera aperta={aperta} onChiudi={() => setAperta(false)} /> : null}
    </li>
  );
}

function VoceCamera({ camera, km, scelta, onScegli }: { camera: CameraIperbarica; km?: number; scelta: boolean; onScegli: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      aria-pressed={scelta}
      className={`w-full rounded-2xl border px-4 py-3 text-left ${scelta ? "border-lagoon bg-surface" : "border-line bg-abyss"}`}
      onClick={onScegli}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-sm font-medium">{camera.nome}</span>
        {km != null ? <span className="shrink-0 text-xs text-mist">{t("circa {km} km", { km })}</span> : null}
      </span>
      <span className="mt-0.5 block text-xs text-mist">
        {camera.luogo} · {telefoniInRiga(camera, t)}
      </span>
      {camera.urgenze ? <span className="mt-2 inline-block rounded-full border border-lagoon px-2 py-0.5 text-xs text-lagoon">{t("Urgenze 24 ore su 24")}</span> : null}
      {camera.nota ? <span className="mt-1 block text-xs text-warning">{t(camera.nota)}</span> : null}
    </button>
  );
}

function SceltaCamera({ aperta, onChiudi }: { aperta: boolean; onChiudi: () => void }) {
  const t = useT();
  const frame = useFondale();
  const citta = (frame.club.citta ?? "").trim();
  const provincia = (frame.club.provincia ?? "").trim();
  const salvatoNome = frame.club.iperbaricaNome ?? "";
  const salvatoTelefono = frame.club.iperbaricaTelefono ?? "";
  const [stato, setStato] = useState<"attesa" | "pronto" | "senza-citta" | "non-trovata">("attesa");
  const [vicine, setVicine] = useState<CameraVicina[]>([]);
  const [nome, setNome] = useState(salvatoNome);
  const [telefono, setTelefono] = useState(salvatoTelefono);
  const [cerca, setCerca] = useState("");
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  // A ogni apertura si riparte da quella salvata e si cercano le più vicine alla città del diving.
  useEffect(() => {
    if (!aperta) return;
    setNome(salvatoNome);
    setTelefono(salvatoTelefono);
    setCerca("");
    setErrore(null);
    if (!citta) {
      setStato("senza-citta");
      return;
    }
    let vivo = true;
    setStato("attesa");
    doveStaLaCitta({ data: { citta, provincia } }).then(
      (punto) => {
        if (!vivo) return;
        if (!punto) {
          setStato("non-trovata");
          return;
        }
        setVicine(camereVicine(punto.lat, punto.lon));
        setStato("pronto");
      },
      () => {
        if (vivo) setStato("non-trovata");
      },
    );
    return () => {
      vivo = false;
    };
  }, [aperta, citta, provincia, salvatoNome, salvatoTelefono]);

  const scegli = (camera: CameraIperbarica) => {
    setNome(nomeConLuogo(camera));
    setTelefono(telefoniInRiga(camera, t));
    setErrore(null);
  };

  async function salva(next: { nome: string; telefono: string }, fatto: string) {
    setBusy(true);
    setErrore(null);
    try {
      await salvaCameraIperbarica({ data: next });
      await frame.refresh();
      conferma(t(fatto));
      onChiudi();
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Non salvato."));
    } finally {
      setBusy(false);
    }
  }

  const trovate = cercaCamere(cerca);

  return (
    <FoglioBasso aperto={aperta} onChiudi={onChiudi} titolo={t("Camera iperbarica più vicina")}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void salva({ nome, telefono }, "Camera iperbarica salvata: esce sul cartello.");
        }}
      >
        {stato === "attesa" ? <p className="px-1 text-sm text-mist">{t("Cerco le più vicine a {citta}…", { citta })}</p> : null}
        {stato === "senza-citta" ? (
          <p className="px-1 text-sm text-mist">
            {t("Nei dati del diving manca la città: con quella ti propongo le più vicine.")}{" "}
            <Link to="/profilo" search={{ scuola: true }} hash="dati-diving" className="text-lagoon underline">
              {t("Apri i dati del diving")}
            </Link>
          </p>
        ) : null}
        {stato === "non-trovata" ? <p className="px-1 text-sm text-mist">{t("Non riesco a capire dove sta {citta}. Cerca qui sotto la città della camera iperbarica, oppure scrivila tu.", { citta })}</p> : null}
        {stato === "pronto" && vicine.length === 0 ? (
          <p className="px-1 text-sm text-mist">{t("Nell'elenco non ci sono camere iperbariche entro {km} km da {citta}. Scrivila tu qui sotto.", { km: TROPPO_LONTANA_KM, citta })}</p>
        ) : null}
        {stato === "pronto" && vicine.length > 0 ? (
          <>
            <p className="px-1 text-sm text-mist">{t("Le più vicine a {citta}, in linea d'aria. Toccane una, controlla il numero e salva.", { citta })}</p>
            <ul className="mt-3 grid gap-2">
              {vicine.map((camera) => (
                <li key={nomeConLuogo(camera)}>
                  <VoceCamera camera={camera} km={camera.km} scelta={nome === nomeConLuogo(camera)} onScegli={() => scegli(camera)} />
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <label className="mt-4 block px-1 text-sm">
          {t("Cerca in un'altra città")}
          <input className={campo} value={cerca} onChange={(event) => setCerca(event.target.value)} placeholder={t("Per esempio: Genova")} autoComplete="off" />
        </label>
        {trovate.length > 0 ? (
          <ul className="mt-2 grid gap-2">
            {trovate.map((camera) => (
              <li key={nomeConLuogo(camera)}>
                <VoceCamera camera={camera} scelta={nome === nomeConLuogo(camera)} onScegli={() => scegli(camera)} />
              </li>
            ))}
          </ul>
        ) : cerca.trim().length >= 2 ? (
          <p className="mt-2 px-1 text-sm text-mist">{t("Nell'elenco non c'è una camera iperbarica in questa città.")}</p>
        ) : null}

        <div className="mt-4 grid gap-3 border-t border-line px-1 pt-4">
          <p className="text-sm font-medium">{t("Sul cartello esce così")}</p>
          <label className="block text-sm">
            {t("Nome e città")}
            <input className={campo} value={nome} onChange={(event) => setNome(event.target.value)} maxLength={160} autoComplete="off" />
          </label>
          <label className="block text-sm">
            {t("Telefono")}
            <input className={campo} value={telefono} onChange={(event) => setTelefono(event.target.value)} maxLength={120} autoComplete="off" />
          </label>
        </div>
        <p className="mt-3 px-1 text-xs text-mist">
          {t("L'elenco è della SIMSI, la società italiana di medicina subacquea e iperbarica (dati di agosto 2026). «Urgenze 24 ore su 24» c'è solo dove il centro lo dichiara: per gli altri chiedi al centro. I numeri possono cambiare: controllali prima di stampare il cartello.")}
        </p>
        {errore ? <Errore className="mt-3 px-1 text-sm">{errore}</Errore> : null}
        <div className="mt-4 flex flex-wrap items-center gap-2 px-1">
          <button type="submit" disabled={busy || !nome.trim()} className="min-h-11 rounded-full bg-lagoon px-5 text-sm font-medium disabled:opacity-60">
            {t("Salva")}
          </button>
          {salvatoNome ? (
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
              onClick={() => void salva({ nome: "", telefono: "" }, "Camera iperbarica tolta dal cartello.")}
            >
              {t("Togli dal cartello")}
            </button>
          ) : null}
          <button type="button" className="min-h-11 px-3 text-sm text-mist" onClick={onChiudi}>
            {t("Annulla")}
          </button>
        </div>
      </form>
    </FoglioBasso>
  );
}
