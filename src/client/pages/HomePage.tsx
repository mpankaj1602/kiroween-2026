import { COPY } from '../copy';
import { Outbox } from '../components/Demo/Outbox';
import { GhostGuide } from '../components/Visual/GhostGuide';
import { useOwner } from '../owner/OwnerProvider';

/** Home. The status lives in the frame since spec 4 task 3; task 4 rebuilds the rest of this view. */
export default function HomePage() {
  const { me, entries } = useOwner();
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.home}</h1>
      <GhostGuide me={me} entryCount={entries.estateCount} />
      {me.demoMode && <Outbox />}
    </div>
  );
}
