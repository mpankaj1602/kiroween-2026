import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { COPY } from '../copy';
import { Outbox } from '../components/Demo/Outbox';
import { useOwner } from '../owner/OwnerProvider';

/** Demo outbox. Opening it marks every message as seen. Spec 4 task 6 restyles it. */
export default function OutboxPage() {
  const { me, outbox } = useOwner();
  const { markSeen, messages } = outbox;
  // Mark what is on screen whenever a message arrives while the view is open (the poll replaces the array
  // every 2 s, so this keys on the ids, not the array).
  const ids = messages?.map((m) => m.id).join(',');
  useEffect(() => {
    if (ids !== undefined) markSeen(ids ? ids.split(',') : []);
  }, [ids]);
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.outbox}</h1>
      {me.demoMode ? (
        <Outbox />
      ) : (
        <p className="m-0 text-bone-muted">
          {COPY.demo.notInDemo} <Link to="/settings">{COPY.frame.nav.settings}</Link>
        </p>
      )}
    </div>
  );
}
