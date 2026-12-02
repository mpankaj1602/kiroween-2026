import { useCallback, useState, type ReactNode } from 'react';
import disclaimerMarkdown from '../../../DISCLAIMER.md?raw';
import { COPY } from '../copy';
import { buttonClass, ghostButtonClass } from './Shell';

function stripInline(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`(.+?)`/g, '$1');
}

/** Minimal renderer for DISCLAIMER.md: headings, bullets and paragraphs. */
export function DisclaimerText() {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      const items = bullets;
      blocks.push(
        <ul key={`ul${blocks.length}`} className="list-disc space-y-1 pl-5">
          {items.map((b, i) => (
            <li key={i}>{stripInline(b)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const line of disclaimerMarkdown.split('\n')) {
    if (line.startsWith('- ')) {
      bullets.push(line.slice(2));
      continue;
    }
    flush();
    if (line.startsWith('# ')) blocks.push(<h2 key={blocks.length} className="text-xl font-bold">{stripInline(line.slice(2))}</h2>);
    else if (line.startsWith('## ')) blocks.push(<h3 key={blocks.length} className="pt-2 font-semibold">{stripInline(line.slice(3))}</h3>);
    else if (line.trim()) blocks.push(<p key={blocks.length}>{stripInline(line)}</p>);
  }
  flush();
  return <div className="space-y-3 text-sm text-slate-200">{blocks}</div>;
}

function Overlay({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6">{children}</div>
    </div>
  );
}

/** Full-screen modal shown at first sign-in. The vault stays hidden until the owner acknowledges. */
export function DisclaimerModal({ onAcknowledge, busy }: { onAcknowledge: () => void; busy?: boolean }) {
  return (
    <Overlay label={COPY.disclaimer.heading}>
      <h2 className="text-2xl font-bold">{COPY.disclaimer.heading}</h2>
      <DisclaimerText />
      <button className={buttonClass} onClick={onAcknowledge} disabled={busy}>
        {COPY.disclaimer.acknowledge}
      </button>
    </Overlay>
  );
}

/** Persistent, non-dismissible footer with a link to the full text. */
export function DisclaimerFooter() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <footer className="fixed inset-x-0 bottom-0 border-t border-slate-800 bg-slate-950/95 px-4 py-2 text-xs text-slate-400">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3">
          <span>{COPY.disclaimer.footerSummary}</span>
          <button className="underline" onClick={() => setOpen(true)}>
            {COPY.disclaimer.footerLink}
          </button>
        </div>
      </footer>
      {open && (
        <Overlay label={COPY.disclaimer.heading}>
          <DisclaimerText />
          <button className={ghostButtonClass} onClick={() => setOpen(false)}>
            {COPY.disclaimer.close}
          </button>
        </Overlay>
      )}
    </>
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
      <p>{COPY.disclaimer.firstSaveReminder}</p>
      {showFull && <DisclaimerText />}
      <div className="flex gap-3">
        <button className={ghostButtonClass} onClick={() => setShowFull((v) => !v)}>
          {COPY.disclaimer.firstSaveReminderLink}
        </button>
        <button
          className={buttonClass}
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
