import { COPY } from '../copy';
import { PingPanel } from '../components/CheckIn/PingPanel';
import { SettingsPanel } from '../components/SettingsPanel';
import { useOwner } from '../owner/OwnerProvider';

/** Settings. Spec 4 task 2 places the existing panels here; task 6 restyles them. */
export default function SettingsPage() {
  const { me, refresh } = useOwner();
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.settings}</h1>
      <SettingsPanel me={me} onChanged={() => void refresh()} />
      <PingPanel me={me} onChanged={() => void refresh()} />
    </div>
  );
}
