import { NavLink, useLocation } from 'react-router-dom';
import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { NAV_ITEMS } from './Header';
import { Icon } from './Icon';

/** Phone: the four destinations in the thumb zone. Home carries a count of new outbox messages when you are elsewhere. */
export function TabBar() {
  const { outbox } = useOwner();
  const { pathname } = useLocation();
  return (
    <nav aria-label={COPY.frame.mainNav} className="owner-tabbar border-t border-hairline bg-night-deep">
      <ul className="m-0 grid list-none grid-cols-4 p-0">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-xs font-bold no-underline ${isActive ? 'text-bone hover:text-bone' : 'text-bone-muted hover:text-bone'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span aria-hidden="true" className="absolute left-1/4 right-1/4 top-0 h-[3px] rounded-b-[3px] bg-marigold" />}
                  <span className="relative">
                    <Icon name={item.icon} size={22} color={isActive ? '#F2A31B' : '#C7B8A4'} />
                    {item.to === '/' && pathname !== '/' && outbox.newCount > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 rounded-full bg-marigold px-1.5 text-[11px] leading-[16px] text-night">
                        <span aria-hidden="true">{outbox.newCount}</span>
                        <span className="sr-only">{COPY.frame.homeBadge(outbox.newCount)}</span>
                      </span>
                    )}
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
