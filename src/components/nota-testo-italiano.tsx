import { useLingua } from "@/lib/i18n";

/** Solo in inglese, vicino ai testi legali tradotti: vale il testo italiano. */
export function NotaTestoItaliano({ className = "text-mist" }: { className?: string }) {
  const { lingua } = useLingua();
  if (lingua !== "en") return null;
  return <p className={`text-xs italic ${className}`.trim()}>In case of doubt, the Italian text prevails.</p>;
}
