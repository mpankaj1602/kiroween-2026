import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { COPY } from '../../copy';
import { useSignOut } from '../../hooks/useSignOut';
import { useOwner } from '../../owner/OwnerProvider';
import { Icon } from './Icon';

/** The account button: who is signed in, Settings and Sign out. A disclosure, closed by Escape or a click outside. */
export function AccountMenu({ showName = true }: { showName?: boolean }) {
  const { me, vault } = useOwner();
  const signOut = useSignOut(vault);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const name = me.displayName ?? me.email ?? COPY.frame.demoAccount;

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={COPY.frame.account(name)}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent px-2.5 text-[15px] font-bold text-bone"
      >
        <Icon name="person" size={20} color="#C7B8A4" />
        {showName && me.displayName && <span>{me.displayName}</span>}
        <Icon name="chevronDown" size={16} color="#C7B8A4" />
      </button>
      {open && (
        <div id={menuId} className="absolute right-0 top-full z-40 mt-1 w-60 rounded-panel border border-hairline bg-rail p-2 shadow-lg">
          <p className="m-0 truncate px-3 py-2 text-[13.5px] text-bone-muted">{me.email ?? COPY.frame.demoAccount}</p>
          <Link to="/settings" className="flex min-h-11 items-center rounded-nav px-3 font-bold text-bone no-underline hover:bg-raised">
            {COPY.frame.nav.settings}
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-11 w-full cursor-pointer items-center rounded-nav border-0 bg-transparent px-3 text-left text-[15px] font-bold text-bone hover:bg-raised"
          >
            {COPY.frame.signOut}
          </button>
        </div>
      )}
    </div>
  );
}
