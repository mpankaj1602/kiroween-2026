import { Link, NavLink, useLocation } from 'react-router-dom';
import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { ui } from '../ui';
import { AccountMenu } from './AccountMenu';
import { FreshDemoButton } from './DemoBanner';
import { Icon, type IconName } from './Icon';
import { Mark } from './Mark';

export const NAV_ITEMS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: COPY.frame.nav.home, icon: 'home', end: true },
  { to: '/vault', label: COPY.frame.nav.vault, icon: 'vault' },
  { to: '/keepers', label: COPY.frame.nav.keepers, icon: 'keepers' },
  { to: '/settings', label: COPY.frame.nav.settings, icon: 'settings' },
];

/** "Vault unlocked · Lock now", shown only while the key is in memory. */
export function LockState({ short = false }: { short?: boolean }) {
  const { vault } = useOwner();
  if (vault.status !== 'unlocked') return null;
  return (
    <>
      <p className="m-0 flex items-center gap-[7px] text-[13.5px] text-bone-muted">
        <Icon name="unlocked" size={18} color="#7FD1C7" />
        {short ? COPY.frame.unlockedShort : COPY.frame.unlocked}
      </p>
      <button type="button" className={ui.outline} onClick={vault.lock}>
        {COPY.frame.lockNow}
      </button>
    </>
  );
}

/** Desktop and tablet: the mark, four destinations (plus Outbox in the demo), the lock state and the account. */
export function TopNav() {
  const { me, outbox } = useOwner();
  const items = me.demoMode ? [...NAV_ITEMS, { to: '/outbox', label: COPY.frame.nav.outbox, icon: 'mail' as IconName }] : NAV_ITEMS;
  return (
    <nav aria-label={COPY.frame.mainNav} className="mx-auto flex h-[62px] max-w-[1280px] items-center gap-[22px] px-6">
      <Mark size={24} />
      <ul className="m-0 ml-2.5 flex list-none gap-0.5 p-0">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group inline-flex min-h-11 items-center gap-2 rounded-nav px-3 text-[15px] font-bold text-bone no-underline hover:text-bone ${isActive ? 'shadow-nav-active' : 'hover:bg-rail'}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} color={isActive ? '#F2A31B' : '#C7B8A4'} />
                  {item.label}
                  {item.to === '/outbox' && outbox.newCount > 0 && <span className={ui.pillNew}>{COPY.frame.newCount(outbox.newCount)}</span>}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <span className="flex-1" />
      <LockState />
      <AccountMenu />
    </nav>
  );
}

/** Phone: a short header with the mark, the demo restart (demo only), the disclaimer link and the account. */
export function PhoneHeader() {
  const { me } = useOwner();
  const { pathname } = useLocation();
  // A vault detail screen (drill, editor, entry) is pushed over the list: the header leads back to it.
  if (/^\/vault\/.+/.test(pathname)) {
    return (
      <div className="flex min-h-[54px] items-center gap-1.5 pl-2 pr-2">
        <Link to="/vault" className="inline-flex min-h-11 items-center gap-1 px-2 text-[15.5px] font-bold text-bone no-underline">
          <Icon name="chevronLeft" size={20} color="#F2A31B" />
          {COPY.vaultView.backToVault}
        </Link>
        <span className="flex-1" />
        <LockState short />
        <Link to="/disclaimer" aria-label={COPY.frame.about} className="inline-flex h-11 w-11 items-center justify-center rounded-control">
          <Icon name="info" size={22} color="#C7B8A4" />
        </Link>
      </div>
    );
  }
  return (
    <div className="flex min-h-[54px] items-center gap-1.5 pl-4 pr-2">
      <Mark size={19} />
      <span className="flex-1" />
      <FreshDemoButton />
      <Link
        to="/disclaimer"
        aria-label={COPY.frame.about}
        className="inline-flex h-11 w-11 items-center justify-center rounded-control text-bone-muted"
      >
        <Icon name="info" size={22} color="#C7B8A4" />
      </Link>
      {!(me.demoMode && me.email === null) && <AccountMenu />}
    </div>
  );
}
