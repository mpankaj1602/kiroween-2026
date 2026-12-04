import { COPY } from '../../copy';

const cls =
  'sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-control focus:bg-marigold focus:px-4 focus:py-2.5 focus:font-bold focus:text-night';

/** First stops for keyboard users: the status panel, then the view's content. */
export function SkipLinks({ hasStatus }: { hasStatus: boolean }) {
  return (
    <>
      {hasStatus && (
        <a href="#status" className={cls}>
          {COPY.frame.skipToStatus}
        </a>
      )}
      <a href="#main" className={cls}>
        {COPY.frame.skipToContent}
      </a>
    </>
  );
}
