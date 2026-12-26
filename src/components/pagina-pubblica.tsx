import type { ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Copyright } from "@/components/copyright";
import { useT } from "@/lib/i18n";

/**
 * Pagina che si apre anche senza accesso (note legali, crediti): niente barra dell'app, solo «Indietro» in cima.
 * Ci si arriva dalla pagina di accesso e dal Profilo: «Indietro» riporta da dove si è venuti.
 */
export function PaginaPubblica({ titolo, sotto, children }: { titolo: string; sotto?: string; children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="pagina">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-mist"
          onClick={() => {
            // aperta da un link esterno non c'è niente dietro: si va all'app
            if (window.history.length > 1) router.history.back();
            else void router.navigate({ to: "/" });
          }}
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t("Indietro")}
        </button>
        <h1 className="mt-2 text-3xl leading-none">{titolo}</h1>
        {sotto ? <p className="mt-3 text-sm leading-relaxed text-mist">{sotto}</p> : null}
        {children}
        <Copyright className="mt-10" />
      </div>
    </main>
  );
}

/** Una sezione della pagina: titolo e, sotto, il contenuto. */
export function SezionePubblica({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-line pt-6">
      <h2 className="text-2xl">{titolo}</h2>
      {children}
    </section>
  );
}
