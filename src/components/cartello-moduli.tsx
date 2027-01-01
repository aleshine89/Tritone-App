import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toDataURL } from "qrcode";
import { Printer } from "lucide-react";
import { ClubLogo } from "@/components/club-logo";
import { useFondale } from "@/components/app-frame";
import { useT } from "@/lib/i18n";
import { linkModuli, linkModuliCorto } from "@/lib/invito-moduli";

/**
 * Cartello «Inquadra e compila» (1/1/2027): un foglio A4 col QR del diving, da tenere sul bancone.
 * Chi lo inquadra apre Tritone e arriva in «Moduli» con questo diving già scelto.
 * Sullo schermo c'è solo il riquadro con i tasti; il foglio esiste solo mentre si stampa.
 * `nudo` = senza titolo e senza riga sopra, per quando sta dentro un foglio che il titolo ce l'ha già.
 */

// Il cartello lo leggono anche i turisti: sotto l'italiano c'è sempre l'inglese, qualunque lingua usi chi lo stampa.
const PASSI: [string, string][] = [
  ["Inquadra il codice con la fotocamera", "Point your phone camera at the code"],
  ["Entra in Tritone, o iscriviti la prima volta", "Sign in to Tritone, or sign up the first time"],
  ["Compila e firma: i moduli ci arrivano subito", "Fill in and sign: we get your forms right away"],
];

export function CartelloModuli({ nudo = false }: { nudo?: boolean }) {
  const t = useT();
  const frame = useFondale();
  const club = frame.club;
  // chi non ha ancora un diving non ha niente da stampare
  const id = club.id ?? 0;
  const link = id ? linkModuli(id) : "";
  const [qr, setQr] = useState("");
  const [stampo, setStampo] = useState(false);
  const [nota, setNota] = useState<string | null>(null);

  useEffect(() => {
    if (!link) return;
    let live = true;
    // grande abbastanza da restare nitido anche stampato largo 8 cm
    toDataURL(link, { margin: 0, width: 900, errorCorrectionLevel: "M", color: { dark: "#07141a", light: "#ffffff" } })
      .then((url) => {
        if (live) setQr(url);
      })
      .catch(() => {
        if (live) setQr("");
      });
    return () => {
      live = false;
    };
  }, [link]);

  // Il foglio compare, parte la stampa, e alla fine il foglio sparisce: così le altre stampe della pagina restano com'erano.
  useEffect(() => {
    if (!stampo) return;
    document.body.classList.add("stampa-cartello");
    const fine = () => setStampo(false);
    window.addEventListener("afterprint", fine);
    // su alcuni telefoni «afterprint» non arriva: dopo un minuto il foglio si toglie comunque
    const scadenza = window.setTimeout(fine, 60_000);
    const avvio = window.setTimeout(() => window.print(), 250);
    return () => {
      window.clearTimeout(avvio);
      window.clearTimeout(scadenza);
      window.removeEventListener("afterprint", fine);
      document.body.classList.remove("stampa-cartello");
    };
  }, [stampo]);

  async function copia() {
    setNota(null);
    try {
      await navigator.clipboard.writeText(link);
      setNota(t("Link copiato: chi lo apre arriva ai moduli del tuo diving."));
    } catch {
      // senza il permesso di copiare, l'indirizzo si legge e si copia a mano
      setNota(link);
    }
  }

  if (!id) return null;
  return (
    <section className={nudo ? "space-y-3" : "mt-6 space-y-3 border-t border-line pt-4"}>
      {nudo ? null : <h3 className="text-xl">{t("Cartello per il bancone")}</h3>}
      <p className="text-sm text-mist">{t("Un foglio col QR del tuo diving, da tenere sul bancone. Chi lo inquadra apre Tritone sui moduli, con il tuo diving già scelto.")}</p>
      <div className="flex items-center gap-4">
        {qr ? <img src={qr} alt={t("QR dei moduli del tuo diving")} className="size-28 shrink-0 rounded-xl bg-white p-2" /> : <span className="size-28 shrink-0 rounded-xl border border-line" aria-hidden />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <button
            type="button"
            disabled={!qr || stampo}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-lagoon px-4 text-sm font-medium text-ink disabled:opacity-60"
            onClick={() => setStampo(true)}
          >
            <Printer className="size-4" aria-hidden />
            {t("Stampa il cartello")}
          </button>
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm" onClick={() => void copia()}>
            {t("Copia il link")}
          </button>
        </div>
      </div>
      {nota ? (
        <p className="break-all text-sm text-mist" role="status">
          {nota}
        </p>
      ) : null}
      {stampo && typeof document !== "undefined"
        ? createPortal(
            <div className="cartello-carta">
              <div className="cartello-fascia">
                <div className="cartello-testi">
                  <p className="cartello-riga">
                    <span className="cartello-marca">TRITONE</span>
                    <span className="cartello-cosa">Moduli · Forms</span>
                  </p>
                  <p className="cartello-diving">{club.nome}</p>
                  <span className="cartello-onda" aria-hidden />
                </div>
                <ClubLogo id={id} hasLogo={club.hasLogo} name={club.nome} className="cartello-logo" />
              </div>
              <p className="cartello-titolo">Inquadra e compila</p>
              <p className="cartello-inglese">Scan and fill in your forms</p>
              <div className="cartello-qr">
                <img src={qr} alt="" />
              </div>
              <ol className="cartello-passi">
                {PASSI.map(([italiano, inglese], i) => (
                  <li key={italiano}>
                    <span className="cartello-numero">{i + 1}</span>
                    <strong>{italiano}</strong>
                    <em>{inglese}</em>
                  </li>
                ))}
              </ol>
              <p className="cartello-link">
                <span>Non riesci a inquadrare? Apri questo indirizzo</span>
                <em>Can't scan? Open this address</em>
                <b>{linkModuliCorto(id)}</b>
              </p>
              <p className="cartello-piede">Tritone · tritoneapp.it</p>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
