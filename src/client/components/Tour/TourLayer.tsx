import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { COPY } from '../../copy';
import { useFreshDemo } from '../../hooks/useFreshDemo';
import { watchPhase, type Beat } from '../../lib/tour';
import { useOwner } from '../../owner/OwnerProvider';
import { useStatusModel } from '../Status/useStatusModel';
import { TourOverlay, type BubbleAction, type OverlaySpec } from './TourOverlay';

/** Focus `main`'s heading, as a route change does: where focus goes when the tour is skipped. */
export function focusMain() {
  const h = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main');
  if (!h) return;
  if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
  h.focus({ preventScroll: true });
}

/**
 * The demo tour in the owner frame (spec 5): turns the tour's view into one overlay bubble. Demo accounts only;
 * for everyone else `tour.view` is `none` and this renders nothing.
 */
export function TourLayer() {
  const { tour, breakpoint, checkIn, clock, readout, contacts, me } = useOwner();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const fresh = useFreshDemo();
  const model = useStatusModel();
  const { dispatch } = tour;
  const skip = useCallback(() => {
    dispatch({ type: 'skip' });
    focusMain();
  }, [dispatch]);
  const v = tour.view;
  if (v.kind === 'none' || v.kind === 'launcher') return null;

  const desktop = breakpoint === 'desktop';
  const skipAction: BubbleAction = { label: COPY.tour.skip, onClick: skip };
  let spec: OverlaySpec;

  if (v.kind === 'welcome') {
    spec = {
      key: 'welcome',
      holes: [],
      step: null,
      title: COPY.tour.welcome.title,
      text: COPY.tour.welcome.text,
      primary: { label: COPY.tour.welcome.start, onClick: () => dispatch({ type: 'start' }) },
      skip: { label: COPY.tour.welcome.explore, onClick: skip },
      waiting: false,
      focus: { kind: 'primary' },
    };
  } else if (v.kind === 'done') {
    spec = {
      key: 'done',
      holes: [],
      step: null,
      title: COPY.tour.done.title,
      text: COPY.tour.done.text,
      primary: { label: COPY.tour.done.close, onClick: () => dispatch({ type: 'close' }) },
      secondary: [
        { label: fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo, onClick: () => void fresh.start(), disabled: fresh.busy },
        { label: COPY.frame.makeRealAccount, onClick: () => navigate('/signin') },
      ],
      waiting: false,
      focus: { kind: 'primary' },
    };
  } else {
    const step = COPY.tour.stepOf(v.chapter);
    const s = model?.s;
    const day = (b: { day: number } | undefined) => Math.round(b?.day ?? 0);
    const base = { key: v.show, step, skip: skipAction };
    const k = me.thresholdK ?? contacts.thresholdK ?? 2;
    const n = contacts.contacts?.length ?? 3;
    const go = (to: string) => () => navigate(to);
    const beats: Record<Exclude<Beat, 'welcome' | 'done'>, Omit<OverlaySpec, 'key' | 'step' | 'skip'>> = {
      checkin: { holes: ['checkin'], ...COPY.tour.checkin, waiting: true, focus: { kind: 'target' } },
      reward: {
        holes: ['calavera'],
        ...COPY.tour.reward,
        primary: {
          label: COPY.tour.reward.next,
          onClick: () => {
            if (!desktop) checkIn.setOpen(false);
            dispatch({ type: 'next' });
            navigate('/vault/drill');
          },
        },
        waiting: false,
        focus: { kind: 'primary' },
      },
      unlock: { holes: ['unlock'], ...COPY.tour.unlock, waiting: true, focus: { kind: 'target', selector: 'button[type=submit]' } },
      rehearse: { holes: ['rehearse'], ...COPY.tour.rehearse, waiting: true, focus: { kind: 'target' } },
      gaps: {
        holes: ['gaps'],
        fallback: ['report'],
        ...COPY.tour.gaps,
        primary: {
          label: COPY.tour.gaps.next,
          onClick: () => {
            dispatch({ type: 'next' });
            navigate('/');
          },
        },
        waiting: false,
        focus: { kind: 'primary' },
      },
      clock: {
        holes: ['clock'],
        ...COPY.tour.clock,
        primary: { label: clock.starting ? COPY.tour.clock.starting : COPY.tour.clock.start, onClick: () => void clock.start(), disabled: clock.starting },
        waiting: true,
        focus: { kind: 'primary' },
      },
      watch: {
        holes: desktop ? ['line', 'status'] : ['dock'],
        title: COPY.tour.watch.title,
        text: (() => {
          const today = Math.floor(readout?.day ?? 0);
          switch (watchPhase(me.checkin?.state ?? null, today, s ? day(s.due) : null)) {
            case 'overdue':
              return COPY.tour.watch.overdue(day(s?.due));
            case 'final':
              return COPY.tour.watch.final(day(s?.final));
            case 'grace':
              return COPY.tour.watch.grace(day(s?.grace));
            default:
              return COPY.tour.watch.quiet(today, day(s?.due));
          }
        })(),
        waiting: false,
        focus: { kind: 'bubble' },
      },
      released: { holes: ['latest'], title: COPY.tour.released.title, text: COPY.tour.released.text(day(s?.release)), waiting: true, focus: { kind: 'target' } },
      shares: {
        holes: ['shares'],
        title: COPY.tour.shares.title,
        text: COPY.tour.shares.text(k, n),
        primary: { label: COPY.tour.shares.next, onClick: () => dispatch({ type: 'next' }) },
        waiting: true,
        focus: { kind: 'target', selector: '[data-copy-share]' },
      },
      keeper: { holes: ['keeper-link'], ...COPY.tour.keeper, waiting: true, focus: { kind: 'target' } },
      otherTab: {
        holes: [],
        near: 'keeper-link',
        ...COPY.tour.otherTab,
        primary: { label: COPY.tour.otherTab.finish, onClick: () => dispatch({ type: 'finish' }) },
        waiting: false,
        focus: { kind: 'primary' },
      },
    };
    const b = beats[v.show as Exclude<Beat, 'welcome' | 'done'>];
    // Where each beat's target lives. Rail and dock targets are on every owner view.
    const ROUTES: Partial<Record<Beat, string>> = {
      reward: desktop ? '/' : undefined,
      unlock: '/vault/drill',
      rehearse: '/vault/drill',
      gaps: '/vault/drill',
      watch: desktop ? '/' : undefined,
      shares: '/outbox',
      keeper: '/outbox',
      otherTab: '/outbox',
    };
    const route = ROUTES[v.show];
    const away = route !== undefined && pathname !== route;
    spec = {
      ...base,
      ...b,
      // Off the path: a centred card that opens the beat's view. On the path, while the target is missing: the
      // same bubble, centred.
      whenMissing: away
        ? { ...base, key: `${v.show}:away`, holes: [], title: b.title, text: b.text, primary: { label: COPY.tour.takeMeThere, onClick: go(route) }, waiting: false, focus: { kind: 'primary' } }
        : { ...base, ...b, holes: [], fallback: undefined, near: undefined, key: `${v.show}:card`, waiting: false, focus: b.primary ? { kind: 'primary' } : { kind: 'bubble' } },
    };
    // A beat with no hole (4d) that is off its view also needs "Take me there".
    if (away && spec.holes.length === 0) spec = spec.whenMissing!;
  }
  return <TourOverlay spec={spec} onEscape={skip} />;
}
