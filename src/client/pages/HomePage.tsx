import { COPY } from '../copy';
import { CheckInBanner } from '../components/CheckInBanner';
import { AdvanceClock } from '../components/Demo/AdvanceClock';
import { Outbox } from '../components/Demo/Outbox';
import { GhostGuide } from '../components/Visual/GhostGuide';
import { useOwner } from '../owner/OwnerProvider';

/** Home. Spec 4 task 2 places the existing pieces here; tasks 3 and 4 replace them. */
export default function HomePage() {
  const { me, vault, entries, clock, refresh } = useOwner();
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.home}</h1>
      <GhostGuide me={me} entryCount={entries.estateCount} />
      <CheckInBanner me={me} vaultKey={vault.key} clockRunning={clock.running} onChanged={() => void refresh()} />
      {me.demoMode && <AdvanceClock />}
      {me.demoMode && <Outbox />}
    </div>
  );
}
