import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

/**
 * Il messaggio d'errore dell'app (27/12/2026): rosso, con l'icona, e annunciato da chi legge lo schermo.
 * L'ottone resta per «attenzione» e per le note; un errore si riconosce sempre da questo.
 */
export function Errore({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={`flex items-start gap-2 text-danger ${className}`}>
      <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
