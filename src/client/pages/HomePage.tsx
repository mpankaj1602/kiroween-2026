import { COPY } from '../copy';
import { AlreadyHappened } from '../components/Home/AlreadyHappened';
import { CalaveraCard } from '../components/Home/CalaveraCard';
import { DemoGuide } from '../components/Home/DemoGuide';
import { HomeStatus } from '../components/Home/HomeStatus';
import { NextSteps } from '../components/Home/NextSteps';
import { OutboxPreview } from '../components/Home/OutboxPreview';
import { SetupChecklist } from '../components/Home/SetupChecklist';
import { ToScaleLine } from '../components/Home/ToScaleLine';
import { WhatHappensNext } from '../components/Home/WhatHappensNext';
import { useOwner } from '../owner/OwnerProvider';

/**
 * Home answers where you stand, what happens next and what has happened.
 * Desktop: the rail holds the status, so Home draws the plan to scale. Phone: the status block comes first
 * (outside the demo), then the plan in words. In the demo, the guide leads and the outbox follows.
 */
export default function HomePage() {
  const { me, breakpoint, checkIn } = useOwner();
  const desktop = breakpoint === 'desktop';
  const phone = breakpoint === 'phone';
  // The checklist shows while setup is unfinished, then gives way to the ghost's one suggestion.
  const nextUp = <SetupChecklist fallback={<NextSteps />} />;
  // On desktop the calavera lives on Home (the rail only says it is ready). The open poem needs a wider column.
  const poemOpen = checkIn.open && !!checkIn.calavera.lines;

  if (me.demoMode) {
    return (
      <div className="space-y-3.5">
        <h1 className="sr-only">{COPY.frame.headings.home}</h1>
        <DemoGuide />
        {!phone && <ToScaleLine />}
        {desktop ? (
          <div className={`grid ${poemOpen ? 'grid-cols-[minmax(0,1fr)_380px]' : 'grid-cols-[minmax(0,1fr)_250px]'} items-start gap-5`}>
            <OutboxPreview narrow={poemOpen} />
            <CalaveraCard />
          </div>
        ) : (
          <OutboxPreview />
        )}
      </div>
    );
  }

  if (desktop) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">{COPY.frame.headings.home}</h1>
        <ToScaleLine />
        <div className="grid grid-cols-2 items-start gap-8">
          <div className="space-y-6">
            <AlreadyHappened />
            {checkIn.count > 0 && <CalaveraCard />}
          </div>
          {nextUp}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <HomeStatus />
      {phone ? <WhatHappensNext /> : <ToScaleLine />}
      <AlreadyHappened />
      {nextUp}
    </div>
  );
}
