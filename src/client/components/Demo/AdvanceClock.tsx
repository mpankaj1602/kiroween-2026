import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { buttonClass, Card, ErrorText, ghostButtonClass } from '../Shell';

/**
 * Demo only. The controls for the shared demo clock, which lives in the owner layout (`useDemoClock`), so it
 * keeps ticking while the visitor moves between views. Replaced by the status panel's clock in spec 4 task 3.
 */
export function AdvanceClock() {
  const { clock } = useOwner();
  return (
    <Card id="advance-clock" className="space-y-2">
      <p className="text-sm text-slate-400">{COPY.demo.advanceExplain}</p>
      <div className="flex flex-wrap gap-2">
        <button
          className={buttonClass}
          onClick={() => void (clock.running ? clock.pause() : clock.start())}
          aria-pressed={clock.running}
          disabled={clock.starting}
        >
          {clock.running ? COPY.demo.pauseClock : COPY.demo.startClock}
        </button>
        <button className={ghostButtonClass} onClick={() => void clock.advance()}>
          {COPY.demo.advanceClock}
        </button>
      </div>
      {clock.running && <p className="text-xs text-slate-400">{COPY.demo.clockRunning}</p>}
      {clock.error && <ErrorText>{clock.error}</ErrorText>}
    </Card>
  );
}
