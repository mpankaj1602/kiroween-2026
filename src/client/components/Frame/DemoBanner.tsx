import { Link } from 'react-router-dom';
import { COPY } from '../../copy';
import { useFreshDemo } from '../../hooks/useFreshDemo';
import { useOwner } from '../../owner/OwnerProvider';
import { ui } from '../ui';
import { Icon } from './Icon';

/**
 * Non-dismissible demo notice on every owner view. Throwaway accounts get the deletion line, "Start a fresh demo"
 * and "Make a real account"; a real owner with demo mode on sees only the clock-speed line.
 */
export function DemoBanner({ compact }: { compact: boolean }) {
  const { me } = useOwner();
  const fresh = useFreshDemo();
  if (!me.demoMode) return null;
  const throwaway = me.email === null;

  if (compact) {
    return (
      <div role="region" aria-label={COPY.frame.demoRegion} className="border-y border-hairline bg-band px-4 py-1.5">
        <p className="m-0 flex items-center gap-2 text-[13px] text-bone">
          <Icon name="hourglass" size={16} color="#F2A31B" />
          {throwaway ? (
            <span>
              <strong>{COPY.frame.demoLead}</strong> {COPY.frame.demoDeletedShort}
            </span>
          ) : (
            <span>{COPY.demo.banner}</span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div role="region" aria-label={COPY.frame.demoRegion} className="border-y border-hairline bg-band">
      <div className="mx-auto flex min-h-[52px] max-w-[1280px] flex-wrap items-center gap-x-3.5 gap-y-1 px-6 py-1">
        <Icon name="hourglass" size={20} color="#F2A31B" />
        {throwaway && (
          <p className="m-0 text-[14.5px] text-bone">
            <strong>{COPY.frame.demoLead}</strong> {COPY.frame.demoDeleted}
          </p>
        )}
        <p className="m-0 text-[14px] text-bone-muted">{COPY.demo.banner}</p>
        <span className="flex-1" />
        {throwaway && (
          <>
            <button type="button" className={ui.outline} onClick={() => void fresh.start()} disabled={fresh.busy}>
              <Icon name="restart" size={17} />
              {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
            </button>
            <Link to="/signin" className="inline-flex min-h-11 items-center px-1 text-[14.5px] font-bold">
              {COPY.frame.makeRealAccount}
            </Link>
          </>
        )}
        {fresh.error && (
          <p role="alert" className={`${ui.error} basis-full`}>
            {fresh.error}
          </p>
        )}
      </div>
    </div>
  );
}

/** Phone header button: the fresh demo lives here, because the phone banner is a single line. */
export function FreshDemoButton() {
  const { me } = useOwner();
  const fresh = useFreshDemo();
  if (!me.demoMode || me.email !== null) return null;
  return (
    <>
      <button type="button" className={`${ui.outline} gap-1.5 whitespace-nowrap px-2.5 text-[13.5px]`} onClick={() => void fresh.start()} disabled={fresh.busy}>
        <Icon name="restart" size={16} />
        {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
      </button>
      {fresh.error && (
        <p role="alert" className={`${ui.error} order-last basis-full pb-2`}>
          {fresh.error}
        </p>
      )}
    </>
  );
}
