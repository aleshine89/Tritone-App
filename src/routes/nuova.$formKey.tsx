import { createFileRoute } from "@tanstack/react-router";
import { AppFrame } from "@/components/app-frame";
import { SchedaEditor } from "@/components/scheda-editor";

// ?diving=ID: il diving scelto nella pagina Moduli. Dentro il modulo non si cambia (si torna a Moduli).
export const Route = createFileRoute("/nuova/$formKey")({
  component: Page,
  validateSearch: (search: Record<string, unknown>): { diving?: number } => {
    const id = Number(search.diving);
    return Number.isInteger(id) && id > 0 ? { diving: id } : {};
  },
});

function Page() {
  const { formKey } = Route.useParams();
  const { diving } = Route.useSearch();
  return (
    <AppFrame>
      <SchedaEditor formKey={formKey} divingFisso={diving} />
    </AppFrame>
  );
}