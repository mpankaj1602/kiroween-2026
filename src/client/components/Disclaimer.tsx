import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import disclaimerMarkdown from '../../../DISCLAIMER.md?raw';
import { COPY } from '../copy';
import { ui } from './ui';

function stripInline(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`(.+?)`/g, '$1');
}

/** Minimal renderer for DISCLAIMER.md: headings, bullets and paragraphs. */
export function DisclaimerText({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      const items = bullets;
      blocks.push(
        <ul key={`ul${blocks.length}`} className="m-0 list-disc space-y-1.5 pl-5">
          {items.map((b, i) => (
            <li key={i}>{stripInline(b)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  const Top = headingLevel === 1 ? 'h1' : 'h2';
  for (const line of disclaimerMarkdown.split('\n')) {
    if (line.startsWith('- ')) {
      bullets.push(line.slice(2));
      continue;
    }
    flush();
    if (line.startsWith('# '))
      blocks.push(
        <Top key={blocks.length} className="m-0 font-display soft text-[28px] font-semibold leading-tight">
          {stripInline(line.slice(2))}
        </Top>,
      );
    else if (line.startsWith('## '))
      blocks.push(
        <h3 key={blocks.length} className="m-0 pt-2 text-[16.5px] font-bold">
          {stripInline(line.slice(3))}
        </h3>,
      );
    else if (line.trim())
      blocks.push(
        <p key={blocks.length} className="m-0">
          {stripInline(line)}
        </p>,
      );
  }
  flush();
  return <div className="space-y-3 text-[15.5px] leading-relaxed text-bone">{blocks}</div>;
}

/**
 * A modal overlay. On open, focus moves to its last button (the action that continues); Tab and Shift+Tab stay
 * inside it; on close, focus returns to where it was. Without this a keyboard user would have to Tab through the
 * whole page behind it to reach the dialog.
 */
function Overlay({ children, label }: { children: ReactNode; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () => [...(box.current?.querySelectorAll<HTMLElement>('button, a[href], input, textarea, select') ?? [])].filter((e) => !e.hasAttribute('disabled'));
    focusables().at(-1)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!box.current?.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 flex items-center justify-center bg-night/90 p-4">
      <div ref={box} className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-rail border border-hairline bg-rail p-6">
        {children}
      </div>
    </div>
  );
}

/** Shown to a real owner who has not acknowledged the disclaimer. The vault stays hidden until they do. */
export function DisclaimerModal({ onAcknowledge, busy, error }: { onAcknowledge: () => void; busy?: boolean; error?: string | null }) {
  return (
    <Overlay label={COPY.disclaimer.heading}>
      <h2 className="m-0 font-display soft text-[30px] font-semibold text-bone">{COPY.disclaimer.heading}</h2>
      <DisclaimerText />
      {error && (
        <p role="alert" className={ui.error}>
          {error}
        </p>
      )}
      <button type="button" className={ui.primary} onClick={onAcknowledge} disabled={busy}>
        {COPY.disclaimer.acknowledge}
      </button>
    </Overlay>
  );
}

const REMINDER_KEY = 'lw-first-save-reminder';

/**
 * Once per browser session, show a reminder before the first save. Call `request(save)`:
 * it runs `save` at once if the reminder was already shown, otherwise after the owner continues.
 */
export function useFirstSaveReminder() {
  const [pending, setPending] = useState<null | (() => void)>(null);
  const [showFull, setShowFull] = useState(false);

  const request = useCallback((save: () => void) => {
    if (sessionStorage.getItem(REMINDER_KEY)) return save();
    setPending(() => save);
  }, []);

  const element = pending ? (
    <Overlay label={COPY.disclaimer.firstSaveReminder}>
      <p className="m-0 text-[16.5px] text-bone">{COPY.disclaimer.firstSaveReminder}</p>
      {showFull && <DisclaimerText />}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={ui.outline} onClick={() => setShowFull((v) => !v)}>
          {COPY.disclaimer.firstSaveReminderLink}
        </button>
        <button
          type="button"
          className={ui.primary}
          onClick={() => {
            sessionStorage.setItem(REMINDER_KEY, '1');
            const run = pending;
            setPending(null);
            setShowFull(false);
            run();
          }}
        >
          {COPY.disclaimer.firstSaveContinue}
        </button>
      </div>
    </Overlay>
  ) : null;

  return { request, element };
}
