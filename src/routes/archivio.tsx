import { Navigate, createFileRoute } from "@tanstack/react-router";

// L'archivio dei moduli ricevuti ora è la pagina «Moduli» del diving (27/12/2026): i vecchi link arrivano lì.
export const Route = createFileRoute("/archivio")({ component: Page });

function Page() {
  return <Navigate to="/moduli" replace />;
}
