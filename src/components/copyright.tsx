import { anniDiritti } from "@/lib/format";
import { useT } from "@/lib/i18n";

export function Copyright({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <p className={`text-center text-xs text-mist ${className}`.trim()}>
      © {anniDiritti(2026)} Mogliani Alessandro - {t("Tutti i diritti riservati.")}
    </p>
  );
}

/** La registrazione del software alla SIAE. Dal 27/12/2026 sta in «Chi siamo e note legali» e nel Profilo, non più in fondo alla Home. */
export function NotaSiae({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <p className={`text-xs leading-snug text-mist ${className}`.trim()}>
      {t("Software registrato SIAE – Registro Pubblico Speciale per i programmi per elaboratore")}
      <br />
      TRITONE - LA VOCE DEL MARE · Numero di registrazione: D000030864 – 27/10/2026 · Numero progressivo: D000032389 · Pubblicazione: 07/10/2026
    </p>
  );
}
