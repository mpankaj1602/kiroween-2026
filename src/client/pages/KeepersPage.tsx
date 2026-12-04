import { COPY } from '../copy';
import { ContactSetup } from '../components/ContactSetup';
import { UnlockBar } from '../components/Vault/UnlockBar';
import { useOwner } from '../owner/OwnerProvider';

/** Keepers. The contact setup needs the vault key, so the Unlock bar comes first. Spec 4 task 6 restyles it. */
export default function KeepersPage() {
  const { me, vault, entries, contacts, refresh } = useOwner();
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.keepers}</h1>
      <UnlockBar intent={COPY.unlock.intentKeepers} />
      {vault.status === 'unlocked' && (
        <ContactSetup
          vault={vault}
          me={me}
          onRekeyed={() => {
            void entries.reload();
            void contacts.reload();
            void refresh();
          }}
        />
      )}
    </div>
  );
}
