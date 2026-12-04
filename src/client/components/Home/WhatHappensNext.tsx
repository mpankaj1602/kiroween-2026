import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { useStatusModel } from '../Status/useStatusModel';
import { ui } from '../ui';

/** Phone: the dated plan in words. What happens, when, and to whom, only if nobody checks in. */
export function WhatHappensNext() {
  const m = useStatusModel();
  const { contacts, me } = useOwner();
  if (!m || m.c.state === 'RELEASED') return null;
  const { s } = m;
  const n = contacts.contacts?.length ?? 0;
  const k = contacts.thresholdK ?? me.thresholdK ?? 0;
  const items = [
    !s.final.recorded && { b: s.final, text: COPY.home.listFinal },
    !s.grace.recorded && { b: s.grace, text: COPY.home.listGrace },
    { b: s.release, text: COPY.home.listRelease(n, k) },
  ].filter((x): x is { b: typeof s.due; text: string } => !!x);
  return (
    <section aria-labelledby="next-h">
      <h2 id="next-h" className={ui.eyebrow}>
        {COPY.home.whatNext}
      </h2>
      {m.c.state === 'ACTIVE' && <p className="m-0 mt-2 text-[15px] text-bone">{COPY.home.nothingSentUnless(m.when(s.due))}</p>}
      <ul className="m-0 mt-2 grid list-none gap-2 p-0">
        {items.map(({ b, text }) => (
          <li key={b.kind} className="grid grid-cols-[88px_1fr] gap-2 text-[14.5px] leading-[1.35]">
            <span className="font-bold tabular-nums text-bone-muted">{m.whenShort(b)}</span>
            <span className="text-bone">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
