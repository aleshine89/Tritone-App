import { useT } from "@/lib/i18n";

export function Copyright({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <p className={`text-center text-xs text-mist ${className}`.trim()}>
      © 2026 Mogliani Alessandro - {t("Tutti i diritti riservati.")}
    </p>
  );
}
