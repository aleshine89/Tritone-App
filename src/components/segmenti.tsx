// Scelte affiancate (sì o no, un metodo o l'altro, una vista o l'altra): un binario con la pastiglia sulla voce scelta.
// Il turchese pieno resta ai bottoni che fanno qualcosa; qui si sceglie soltanto, e si vede.
export function Segmenti<T extends string>({
  voci,
  valore,
  onChange,
  etichetta,
  className,
}: {
  voci: { valore: T; nome: string; spento?: boolean }[];
  valore: T;
  onChange: (valore: T) => void;
  /** Cosa si sta scegliendo, per chi usa il lettore di schermo. */
  etichetta: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={etichetta} className={`flex gap-1 rounded-full border border-line bg-deep p-1 ${className ?? ""}`}>
      {voci.map((voce) => {
        const scelto = voce.valore === valore;
        return (
          <button
            key={voce.valore}
            type="button"
            aria-pressed={scelto}
            disabled={voce.spento}
            className={`min-h-11 flex-1 rounded-full px-3 text-sm disabled:opacity-45 ${scelto ? "bg-surface font-medium text-foam ring-1 ring-lagoon" : "text-mist"}`}
            onClick={() => onChange(voce.valore)}
          >
            {voce.nome}
          </button>
        );
      })}
    </div>
  );
}
