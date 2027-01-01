import { useLingua, useT } from "@/lib/i18n";

/** Solo fuori dall'italiano (inglese e lingue in più), vicino ai testi legali tradotti: vale il testo italiano. */
export function NotaTestoItaliano({ className = "text-mist" }: { className?: string }) {
  const { lingua } = useLingua();
  const t = useT();
  if (lingua !== "en") return null;
  return <p className={`text-xs italic ${className}`.trim()}>{t("Nel dubbio vale il testo italiano.")}</p>;
}
