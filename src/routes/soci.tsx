import { createFileRoute } from "@tanstack/react-router";
import { IndietroHome } from "@/components/indietro";
import { AppFrame } from "@/components/app-frame";
import { AreaSoci } from "@/components/area-soci";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/soci")({ component: Page });

function Page() {
  return (
    <AppFrame>
      <Soci />
    </AppFrame>
  );
}

function Soci() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl">
      <IndietroHome />
      <h1 className="mt-2 text-3xl leading-none">{t("Soci")}</h1>
      <AreaSoci />
    </div>
  );
}
