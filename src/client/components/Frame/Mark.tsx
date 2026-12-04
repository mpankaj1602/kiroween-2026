import { Link } from 'react-router-dom';
import { COPY } from '../../copy';

/** The candle-flame mark and "Last Will.exe" word mark, linking Home. */
export function Mark({ size = 24, to = '/' }: { size?: number; to?: string }) {
  const flame = Math.round(size * 1.0);
  return (
    <Link to={to} aria-label={COPY.frame.markLabel} className="inline-flex min-h-11 items-center gap-[9px] text-bone no-underline hover:text-bone">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 20 26" width={Math.round(flame * 0.77)} height={flame} className="block shrink-0">
        <path d="M10 1.5C13.5 6.5 17 9.5 16.5 15.5C16 21 13 24.5 10 24.5C7 24.5 4 21 3.5 15.5C3.2 11 6 8.5 7.5 5.5C8.2 8 9.2 8.6 10 1.5Z" fill="#F2A31B" />
        <path d="M10 11C11.8 13.6 13 15.4 12.8 18C12.6 20.6 11.4 22 10 22C8.6 22 7.4 20.6 7.2 18C7 15.6 8.6 14 10 11Z" fill="#FFF1C9" />
      </svg>
      <span className="font-display soft font-[650] tracking-[-.01em]" style={{ fontSize: size }}>
        Last Will
      </span>
      <span className="-ml-1.5 mt-1 text-bone-muted" style={{ fontSize: Math.round(size * 0.63) }}>
        .exe
      </span>
    </Link>
  );
}
