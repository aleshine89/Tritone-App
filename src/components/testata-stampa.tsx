import { ClubLogo } from "@/components/club-logo";

/**
 * La testata delle stampe: la stessa dei PDF (fascia scura, «TRITONE», che foglio è, il titolo, il logo del diving).
 * Sullo schermo non c'è: compare solo sulla carta.
 * `dentro` = sta già dentro un pezzo che si vede solo in stampa, quindi non si nasconde da sola.
 */
export function TestataStampa({
  cosa,
  titolo,
  sotto = [],
  diving,
  dentro = false,
  className = "",
}: {
  cosa?: string | null;
  titolo: string;
  sotto?: (string | null | undefined | false)[];
  diving?: { id: number | null; hasLogo?: boolean; nome: string } | null;
  dentro?: boolean;
  className?: string;
}) {
  const righe = sotto.filter((riga): riga is string => Boolean(riga));
  return (
    <div className={`testata-stampa ${dentro ? "" : "print-only"} ${className}`.trim()}>
      <div className="testata-fascia">
        <div className="testata-testi">
          <p className="testata-riga">
            <span className="testata-marca">TRITONE</span>
            {cosa ? <span className="testata-cosa">{cosa}</span> : null}
          </p>
          <p className="testata-titolo">{titolo}</p>
          <span className="testata-onda" aria-hidden />
        </div>
        {diving?.hasLogo && diving.id != null ? <ClubLogo id={diving.id} hasLogo name={diving.nome} className="testata-logo" /> : null}
      </div>
      {righe.map((riga) => (
        <p key={riga} className="testata-sotto">
          {riga}
        </p>
      ))}
    </div>
  );
}

/** In fondo a una stampa, come in fondo ai PDF. */
export function PiedeStampa() {
  return <p className="piede-stampa print-only">Tritone · tritoneapp.it</p>;
}
