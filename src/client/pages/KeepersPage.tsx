import { COPY } from '../copy';
import { ContactSetup } from '../components/ContactSetup';
import { PassphraseGate } from '../components/PassphraseGate';
import { useOwner } from '../owner/OwnerProvider';

/** Keepers. Spec 4 task 2 places the existing contact setup here; task 6 restyles it. */
export default function KeepersPage() {
  const { me, vault, entries, contacts, refresh } = useOwner();
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.keepers}</h1>
      <PassphraseGate vault={vault} demo={me.demoMode}>
        <ContactSetup
          vault={vault}
          me={me}
          onRekeyed={() => {
            void entries.reload();
            void contacts.reload();
            void refresh();
          }}
        />
      </PassphraseGate>
    </div>
  );
}
