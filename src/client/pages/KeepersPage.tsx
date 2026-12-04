import { COPY } from '../copy';
import { ContactSetup } from '../components/ContactSetup';
import { useStatusModel } from '../components/Status/useStatusModel';
import { ui } from '../components/ui';
import { UnlockBar } from '../components/Vault/UnlockBar';
import { useOwner } from '../owner/OwnerProvider';

/**
 * Keepers: the "any k of n" rule in words, with how many can be lost; one row per keeper with their delivery state
 * and the existing actions (send with my email app, copy, "I've sent it"); and what they get, and when. Sending
 * or copying a share needs the vault key, so the Unlock bar comes first.
 */
export default function KeepersPage() {
  const { me, vault, entries, contacts, refresh } = useOwner();
  const model = useStatusModel();
  const n = contacts.contacts?.length ?? 0;
  const k = contacts.thresholdK ?? me.thresholdK;
  return (
    <div className="max-w-[720px] space-y-5">
      <h1 className={ui.pageTitle}>{COPY.contacts.heading}</h1>
      {n > 0 && k && <p className="m-0 text-[16px] leading-relaxed text-bone">{COPY.keepers.threshold(k, n)}</p>}
      <UnlockBar intent={COPY.unlock.intentKeepers} />
      {vault.status === 'unlocked' ? (
        <ContactSetup
          vault={vault}
          me={me}
          onRekeyed={() => {
            void entries.reload();
            void contacts.reload();
            void refresh();
          }}
        />
      ) : (
        n > 0 && (
          <ul className="m-0 list-none p-0">
            {contacts.contacts!.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline py-3">
                <span className="break-all text-[15px] font-bold text-bone">{c.email}</span>
                <span className={`text-[13.5px] font-bold ${c.deliveryStatus === 'sent' ? 'text-jade' : 'text-marigold'}`}>
                  {c.deliveryStatus === 'sent' ? COPY.contacts.sentTick : COPY.contacts.statusPending}
                </span>
              </li>
            ))}
          </ul>
        )
      )}
      <section aria-labelledby="get-h" className="border-t border-hairline pt-5">
        <h2 id="get-h" className={ui.sectionTitle}>
          {COPY.keepers.whatTheyGetHeading}
        </h2>
        <p className="m-0 mt-2 text-[15px] leading-relaxed text-bone">
          {n > 0 && k && model ? COPY.keepers.whatTheyGet(model.when(model.s.release), k) : COPY.keepers.whatTheyGetNone}
        </p>
      </section>
    </div>
  );
}
