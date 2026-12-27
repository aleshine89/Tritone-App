import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useT } from "@/lib/i18n";

/** Il tasto per tornare è uguale in ogni pagina: freccia, nome della pagina dove porta, 44 px da toccare. */
export const CLASSE_INDIETRO = "no-print inline-flex min-h-11 items-center gap-2 text-sm text-mist";

export function FrecciaIndietro() {
  return <ArrowLeft className="size-4" aria-hidden />;
}

/** In cima alle pagine che non stanno nella barra in basso. */
export function IndietroHome() {
  const t = useT();
  return (
    <Link to="/" className={CLASSE_INDIETRO}>
      <FrecciaIndietro />
      {t("Home")}
    </Link>
  );
}
