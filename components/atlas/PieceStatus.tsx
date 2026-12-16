import { MapPin } from 'lucide-react';
import { ledgerStatusLine, type LedgerRow } from './ledgerRow';

/** A piece's status as a person reads it at a glance. A work no keeper has
 *  registered shows a pin with "Bali" and an "Available" mark (Adrian,
 *  2026-12-16: "It could be a location icon with Bali and maybe available
 *  icon as well"); every other status keeps its words. The full sentence
 *  stays for screen readers. */
export function PieceStatus({ row }: { row: Pick<LedgerRow, 'norm' | 'atStudio' | 'cityName'> }) {
  const line = ledgerStatusLine(row as LedgerRow);
  if (!(row.norm === 'at-rest' && row.atStudio)) return <>{line}</>;
  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1" aria-label="In Bali, available">
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <MapPin size={12} strokeWidth={1.75} />
        Bali
      </span>
      <span className="inline-flex items-center gap-1.5" aria-hidden="true">
        <span className="inline-block size-1.5 rounded-full bg-current" />
        Available
      </span>
    </span>
  );
}
