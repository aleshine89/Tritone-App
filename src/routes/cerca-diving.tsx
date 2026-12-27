import { Navigate, createFileRoute } from "@tanstack/react-router";

// La ricerca dei diving ora sta in «Moduli», nella scelta del diving (27/12/2026): i vecchi link arrivano lì.
export const Route = createFileRoute("/cerca-diving")({ component: Page });

function Page() {
  return <Navigate to="/moduli" replace />;
}
