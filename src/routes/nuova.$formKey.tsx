import { createFileRoute } from "@tanstack/react-router";
import { AppFrame } from "@/components/app-frame";
import { SchedaEditor } from "@/components/scheda-editor";
import { quandoValido } from "@/lib/moduli-quando";

// ?diving=ID: il diving scelto nella pagina Moduli. Dentro il modulo non si cambia (si torna a Moduli).
// ?dal=AAAA-MM-GG&al=AAAA-MM-GG: i giorni scelti in «Per quando?». Il modulo parte già con quelli.
export const Route = createFileRoute("/nuova/$formKey")({
  component: Page,
  validateSearch: (search: Record<string, unknown>): { diving?: number; dal?: string; al?: string } => {
    const id = Number(search.diving);
    const quando = quandoValido(search.dal, search.al);
    return { ...(Number.isInteger(id) && id > 0 ? { diving: id } : {}), ...(quando ? { dal: quando.dal, al: quando.al } : {}) };
  },
});

function Page() {
  const { formKey } = Route.useParams();
  const { diving, dal, al } = Route.useSearch();
  return (
    <AppFrame moduli>
      <SchedaEditor formKey={formKey} divingFisso={diving} periodoFisso={quandoValido(dal, al) ?? undefined} />
    </AppFrame>
  );
}