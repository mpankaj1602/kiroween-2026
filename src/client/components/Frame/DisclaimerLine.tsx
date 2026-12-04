import { Link } from 'react-router-dom';
import { COPY } from '../../copy';

/** The one-line disclaimer, one tap from the full text. On every owner view (rail on desktop, end of content below). */
export function DisclaimerLine({ className = '' }: { className?: string }) {
  return (
    <p className={`m-0 text-[12.5px] leading-snug text-bone-muted ${className}`}>
      {COPY.disclaimer.footerSummary} <Link to="/disclaimer">{COPY.disclaimer.footerLink}</Link>
    </p>
  );
}
