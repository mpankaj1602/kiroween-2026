// All user-facing strings live here (see .kiro/steering/ux-tone.md).
// Owner screens: playful and spooky, with a guiding ghost.
// Contact and release screens: calm, kind, plain. No jokes, no ghost.
// Every error answers two questions: what happened, and what to do next.
// This module is pure strings and string functions so the Worker can import it too.

import type { SensitiveCategory } from '../shared/patterns';

export const GHOST = '\u{1F47B}';

const INPUT_WARNING_LABELS: Record<SensitiveCategory, string> = {
  password: 'a password',
  pin: 'a PIN',
  '2fa': 'a 2FA code',
  card: 'a card number',
  id: 'an ID number',
  seed: 'a seed phrase',
};

export const COPY = {
  app: {
    name: 'Last Will.exe',
    tagline: 'A dead man\u2019s switch with manners.',
    loading: 'The ghost is rummaging through the archives\u2026',
  },

  // ---------- Owner screens ----------
  signIn: {
    heading: 'Sign in, if you dare',
    emailLabel: 'Your email address',
    emailPlaceholder: 'you@example.com',
    submit: 'Send me a magic link',
    sent: 'A magic link is on its way. It haunts your inbox for 15 minutes.',
    tryDemo: 'Try the demo',
    tryDemoHint: 'No email needed. A throwaway account that vanishes after 2 hours.',
    demoHeading: 'See it work first',
    emailHeading: 'Sign in with email',
  },
  disclaimer: {
    heading: 'Before we begin',
    acknowledge: 'I understand. Let me in.',
    footerSummary:
      'Last Will.exe is a hackathon prototype and no substitute for a legal will. Never store passwords, PINs, card numbers, ID numbers or seed phrases here.',
    footerLink: 'Read the full disclaimer',
    firstSaveReminder:
      'One thing before you save: this app is for instructions and wishes, never for credentials. Read the disclaimer first.',
    firstSaveReminderLink: 'Read the disclaimer',
    firstSaveContinue: 'Got it, save',
    close: 'Close',
  },
  passphrase: {
    heading: 'Whisper the passphrase',
    label: 'Vault passphrase',
    submit: 'Unlock the vault',
    setHeading: 'Choose a passphrase for your vault',
    setHint: 'It cannot be reset. We never see it, and neither does the ghost.',
    setSubmit: 'Create my vault',
    working: 'Working\u2026',
  },
  vault: {
    heading: 'Your vault',
    empty: 'Your vault is empty. Even ghosts leave notes. Add your first entry.',
    addEntry: 'Add an entry',
    save: 'Save entry',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    deleted: 'Entry deleted. The ghost has shredded it.',
    saved: 'Entry sealed in the vault.',
    titleLabel: 'Title',
    bodyLabel: 'What should they know?',
    typeLabel: 'Type',
    types: {
      letter: 'Personal letter',
      account: 'Account instructions',
      wish: 'Personal wish',
      contact: 'Contact note',
    },
    aiFlagLabel: 'Let the Death Drill and calaveras use this entry',
    aiFlagBadge: 'AI may use this',
    aiFlagNotice: 'This entry will be sent to an AI model when the Death Drill or a calavera runs.',
  },
  contacts: {
    heading: 'Your keepers',
    empty: 'No keepers yet. Choose 3 to 5 people you trust to hold the pieces of your key.',
    addContact: 'Add a keeper',
    emailLabel: 'Keeper\u2019s email',
    thresholdLabel: 'How many keepers must agree to open the vault?',
    confirm: 'Seal the shares',
    deliverySuccess: 'Your keepers have been chosen. The ghost approves.',
    statusPending: 'Waiting to send',
    statusSent: 'Delivered',
    statusFailed: 'Not delivered',
    resend: 'Send their share again',
    remove: 'Remove',
    resent: 'Share sent again.',
    ownerFallbackName: 'A friend of yours',
    passphraseLabel: 'Your vault passphrase (needed to re-lock the vault with the new key)',
    thresholdSummary: (k: number, n: number) => `Any ${k} of your ${n} keepers can open the vault.`,
    change: 'Change keepers',
    rekeyWarning:
      'Changing your keepers makes a new vault key. Every share you sent before stops working, and you will need to send fresh shares to everyone. Continue?',
    sendWithMailApp: 'Send with my email app',
    copyShare: 'Copy share',
    shareCopied: 'Share copied.',
    markSent: 'I\u2019ve sent it',
    sentTick: 'Sent',
    notSentYet: 'Not sent yet. Send their share from your own email app, then tick \u201cI\u2019ve sent it\u201d.',
    shareViaEmailOnly:
      'Shares travel only through your own email. Our server never sees them, and neither does our email provider.',
    mailSubject: (name: string) => `A piece of ${name}\u2019s key, for safekeeping`,
    mailBody: (name: string, shareHex: string, portalUrl: string) =>
      `${name} has named you a trusted contact. This email holds one piece of a key.\n\nYour share:\n${shareHex}\n\nWhat it is: one piece of a secret key that protects ${name}\u2019s digital vault. On its own it opens nothing.\nWhat to do now: nothing. Keep this email safe.\nIf ${name} stops checking in, you will get a second email with a link. Open the release portal (${portalUrl}), enter this share and the shares from the other trusted contacts, and the vault will open.`,
    noticeSubject: (name: string) => `${name} named you a trusted contact`,
    noticeBody: (name: string) =>
      `${name} named you a trusted contact; they\u2019ll send you a piece of a key from their own email.\n\nKeep that email safe. You do not need to do anything until it arrives.`,
  },
  memorial: {
    explain: 'Each candle stands for one share received.',
    litLabel: (lit: number, total: number) => `${lit} of ${total} candles lit.`,
  },
  ghost: {
    keepDefault: (days: number) => `Keep ${days} days`,
    setup: {
      1: 'First, whisper a passphrase. It locks your vault, and it cannot be reset, so pick one you will remember.',
      2: 'Your vault is empty, and even ghosts leave notes. Add your first entry.',
      3: 'Now choose your keepers: 3 to 5 people who each hold a piece of the key.',
      4: 'Last one: how often should we hear from you? The usual is every 30 days.',
    },
  },
  candle: {
    pausedLabel: 'The demo clock is paused. Press \u201cStart the clock\u201d to light the candle.',
  },
  // ---------- Spec 4: owner frame ----------
  frame: {
    skipToStatus: 'Skip to status',
    skipToContent: 'Skip to content',
    markLabel: 'Last Will.exe home',
    mainNav: 'Main',
    nav: { home: 'Home', vault: 'Your vault', keepers: 'Keepers', settings: 'Settings', outbox: 'Outbox' },
    newCount: (n: number) => `${n} new`,
    newTag: 'New',
    homeBadge: (n: number) => (n === 1 ? '1 new message in the outbox' : `${n} new messages in the outbox`),
    unlocked: 'Vault unlocked',
    unlockedShort: 'Unlocked',
    lockNow: 'Lock now',
    account: (name: string) => `Account: ${name}`,
    accountMenu: 'Account menu',
    demoAccount: 'Demo account',
    signOut: 'Sign out',
    about: 'About this prototype and the disclaimer',
    demoRegion: 'Demo account',
    demoLead: 'Demo account.',
    demoDeleted: 'It and everything in it are deleted after 2 hours.',
    demoDeletedShort: 'It is deleted after 2 hours.',
    makeRealAccount: 'Make a real account',
    statusRegion: 'Status',
    back: 'Back',
    headings: { home: 'Home', vault: 'Your vault', keepers: 'Keepers', settings: 'Settings', outbox: 'Demo outbox' },
  },
  outbox: {
    listLabel: 'Messages',
    // Spec 5: the share emails the owner sent at setup, rebuilt in this browser only.
    sharesLabel: 'Share emails sent at setup',
    sentByYou: 'Sent from your own email app at setup, not by Last Will.exe',
    copyShare: 'Copy share',
    shareCopied: 'Share copied.',
    copyShareFailed: 'The share could not be copied. Press Read and copy it from the email.',
    noShares: 'The shares stay in the browser that started this demo. In that browser, the keeper page has Fill in the demo shares.',
    notInDemo: 'Demo mode is off, so nothing goes to an outbox.',
    turnOnInSettings: 'Turn it on in Settings',
    setupLabel: 'Setup',
    earlierLabel: 'Earlier',
    dayLabel: (n: number) => `Day ${n}`,
    toYou: 'To you',
    toKeeper: (email: string) => `To ${email}`,
    toYouShort: 'you',
    arrivals: (items: { subject: string; to: string }[]) =>
      `${items.length === 1 ? '1 new message' : `${items.length} new messages`}: ${items.map((i) => `${i.subject}, to ${i.to}`).join('; ')}.`,
  },
  // ---------- Spec 4: Home ----------
  home: {
    now: 'Now',
    shortened: (days: number) => `${days} days, shortened`,
    whatNext: 'What happens next',
    nextDueLead: 'Your next check-in is due',
    lineNote: 'Drawn to scale, one notch per day. Solid has happened. Dashed happens only if nobody checks in.',
    youAreHere: 'You are here',
    youAreHereDay: (day: number) => `You are here \u00b7 Day ${day}`,
    checkinsToday: 'today',
    checkinsSoFar: 'so far',
    quoted: (subject: string) => `\u201c${subject}\u201d`,
    notSentYet: (subject: string) => `\u201c${subject}\u201d \u00b7 not sent yet`,
    releaseTitle: (when: string) => `${when} \u00b7 Released`,
    keepersGetLink: (n: number) => (n === 1 ? 'Your keeper gets a link.' : `${n} keepers each get a link.`),
    anyKofN: (k: number, n: number) => `Any ${k} of ${n} can open the vault.`,
    noKeepers: 'No keepers chosen yet.',
    nothingSentUnless: (when: string) => `Nothing is sent unless you miss ${when}.`,
    listFinal: 'Final reminder to you.',
    listGrace: 'Grace period starts.',
    listRelease: (n: number, k: number) =>
      n > 0 ? `Your ${n} keepers each get a link. Any ${k} of ${n} can open your vault.` : 'Your keepers each get a link.',
    alreadyHappened: 'Already happened',
    past: {
      checkin: 'You checked in',
      due: 'Reminder sent to you',
      final: 'Final reminder sent to you',
      grace: 'Grace period started',
      release: 'Released to your keepers',
      ping: 'Your phone pinged',
    },
    every: (days: number) => `Every ${days} days`,
    change: 'Change',
    timeLeft: 'Time left',
    phaseReminders: 'Reminders',
    phaseFinal: 'Final reminder',
    remindersPending: '3 reminders to you, only if you miss the date',
    remindersSent: (n: number) => `${n} of 3 reminders sent to you`,
    keepersEnd: (when: string) => `${when} \u00b7 keepers`,
    nextStepsHeading: 'Next steps',
    nextStepsDrill: 'The Death Drill shows what your family would struggle with, using only the entries you flag.',
    openDrill: 'Open the Death Drill',
    outboxHeading: 'Demo outbox',
    outboxNote: 'Newest first. Nobody is really emailed.',
    outboxNoteShort: 'Newest first',
    allMessages: (n: number) => `All messages (${n})`,
    allShort: (n: number) => `All ${n}`,
    read: 'Read',
    readLabel: (subject: string) => `Read: ${subject}`,
    nextOnly: 'Next, only if nobody checks in.',
    nextToYou: (when: string, subject: string) => `${when}, to you: \u201c${subject}\u201d.`,
    nextToKeepers: (when: string, n: number, subject: string) => `${when}, to all ${n} keepers: \u201c${subject}\u201d.`,
    toKeepers: (n: number) => `To ${n} keepers`,
    calaveraFrom: 'From step 1. A short mock-epitaph, written about you.',
    showAgain: 'Show it again',
    calaveraNotYet: 'Check in to get one.',
  },
  // ---------- Spec 4: vault views and the unlock bar ----------
  vaultView: {
    listLabel: 'Vault entries',
    drillRow: 'Death Drill',
    drillNotYet: 'Not rehearsed yet',
    drillJustNow: 'Rehearsed just now',
    drillEarlier: 'Rehearsed earlier in this session',
    gapBadge: (n: number) => (n === 1 ? '1 gap' : `${n} gaps`),
    groups: { letter: 'Personal letters', account: 'Account instructions', wish: 'Personal wishes', contact: 'Contact notes' },
    addType: { letter: 'Add a personal letter', account: 'Add account instructions', wish: 'Add a personal wish', contact: 'Add a contact note' },
    lockedCount: (n: number) => (n === 1 ? '1 entry, locked' : `${n} entries, locked`),
    emptyDetail: 'Choose an entry from the list, or add one with a plus.',
    backToVault: 'Your vault',
    newHeading: 'New entry',
    editHeading: 'Edit entry',
    typeLegend: 'Type',
    chooseType: 'Choose a type for this entry.',
    suggested: (gap: string) => `Suggested by the Death Drill: ${gap}`,
    backToReport: 'Back to the report',
    notFound: 'That entry is not in your vault. Pick one from the list.',
    rehearse: 'Rehearse my death',
    readNote: (entries: number, entriesTotal: number, items: number, itemsTotal: number) =>
      `The AI read only what you flagged: ${entries} of ${entriesTotal} entries and ${items} of ${itemsTotal} \u201cBefore I die\u201d items.`,
    gapsFound: (n: number) => (n === 1 ? '1 found' : `${n} found`),
    added: (title: string) => `Added: ${title}. Rehearse again to refresh.`,
    ready: (n: number) => (n === 1 ? 'Death Drill ready: 1 gap found.' : `Death Drill ready: ${n} gaps found.`),
    saved: 'Saved.',
  },
  unlock: {
    locked: 'Your vault is locked.',
    intentNew: (type: string) => `Unlock to open a new ${type.toLowerCase()} entry.`,
    intentEntry: 'Unlock to open this entry.',
    intentDrill: 'Unlock to rehearse your death.',
    intentKeepers: 'Unlock to see your keepers and send their shares.',
    intentList: 'Unlock to read your entries.',
    demoFilled: 'Demo passphrase filled in',
    submit: 'Unlock',
    why: 'Why do I need this?',
    whyText: 'Your vault is encrypted in this browser. The passphrase unlocks it for this tab only, and nobody else holds it.',
  },
  checkinLink: {
    explain: 'You opened a check-in link from your email. Nothing has happened yet. Press the button to check in.',
    button: 'Yes, I\u2019m still here',
  },
  // ---------- Spec 4: demo guide and setup checklist ----------
  guide: {
    heading: 'Try this',
    stepOf: (n: number) => `Step ${n} of 3`,
    hide: 'Hide the ghost',
    show: 'Show the ghost',
    stepsLabel: 'Demo steps',
    done: 'Done:',
    notYet: 'Not yet:',
    current: 'Now:',
    steps: [
      {
        chip: 'Get your calavera',
        question: 'What do you get for checking in?',
        desk: 'Press Check in now on the left. The ghost writes a calavera about you.',
        phone: 'Press Check in now below. The ghost writes a calavera about you.',
      },
      {
        chip: 'Rehearse your death',
        question: 'What would your family struggle with?',
        desk: 'Unlock the vault and rehearse your death. The Death Drill lists the gaps you left.',
        phone: 'Unlock the vault and rehearse your death. The Death Drill lists the gaps you left.',
      },
      {
        chip: 'See the release',
        question: 'What happens if nobody checks in?',
        desk: 'Start the clock and stop checking in. In about 20 seconds the vault is released to your keepers.',
        phone: 'Start the clock below and watch the status, the clock and the newest email change together.',
      },
    ],
    openDrill: 'Open the Death Drill',
    watchFor: 'Watch for',
    watch: {
      overdue: 'Overdue',
      final: 'Final reminder sent',
      grace: 'Grace period',
      released: 'Released',
      openedLink: 'Open a keeper\u2019s link',
    },
    wholeCycle: 'That\u2019s the whole cycle.',
    wholeCycleLine: 'You checked in, rehearsed your death and watched the release. Run it again, or keep a vault of your own.',
  },
  setup: {
    region: 'Setup checklist',
    heading: 'Getting ready',
    progress: (done: number) => `${done} of 4 done`,
    preDone: ['Account created', 'Disclaimer read'],
    steps: ['Choose a passphrase', 'Add a first entry', 'Choose your keepers', 'Choose your check-in rhythm'],
    go: ['Set the passphrase', 'Add an entry', 'Choose keepers', 'Choose a rhythm'],
  },
  // ---------- Spec 5: the demo tour (owner screens only, never the release portal) ----------
  tour: {
    stepOf: (n: number) => `Step ${n} of 4`,
    skip: 'Skip tour',
    takeMeThere: 'Take me there',
    welcome: {
      title: 'Welcome to the demo',
      text: 'This tour takes about 2 minutes. You check in, rehearse your death, let the clock run out, then open the vault as one of your keepers.',
      start: 'Start the tour',
      explore: 'Explore on my own',
    },
    checkin: {
      title: 'Check in',
      text: 'The app waits for you to check in. If you stop, your vault goes to the people you trust. Press Check in now.',
    },
    reward: {
      title: 'Your reward',
      text: 'Every check-in earns a calavera: a playful mock epitaph written about you, a Day of the Dead tradition.',
      next: 'Next: rehearse your death',
    },
    unlock: {
      title: 'Unlock',
      text: 'Your entries are encrypted in your browser. The demo passphrase is filled in. Press Unlock.',
    },
    rehearse: {
      title: 'Rehearse your death',
      text: 'AI reads only the entries you allowed and plays out what your family would face. Press Rehearse my death.',
    },
    gaps: {
      title: 'The gaps',
      text: 'These are the things your family would not find. Each one has a button to fill it in.',
      next: 'Next: stop checking in',
    },
    clock: {
      title: 'Stop checking in',
      text: 'Demo only: this clock runs 1 day per second. Real accounts use real days. Start it, then do not check in.',
      start: 'Start the clock',
      starting: 'Starting\u2026',
    },
    watch: {
      title: 'Watch',
      quiet: (day: number, due: number) => `Day ${day}. Nothing happens until Day ${due}.`,
      overdue: (day: number) => `Day ${day}. Overdue: a reminder goes to you.`,
      final: (day: number) => `Day ${day}. Final reminder.`,
      grace: (day: number) => `Day ${day}. Grace period: the last chance to check in.`,
    },
    released: {
      title: 'Released',
      text: (day: number) => `Day ${day}. Each keeper got an email with a link. Open the outbox to see it.`,
    },
    shares: {
      title: 'The shares',
      text: (k: number, n: number) =>
        `You sent each keeper one share at setup. Any ${k} of the ${n} open the vault. Copy ${k === 2 ? 'two' : k} of them.`,
      next: 'Next',
    },
    keeper: {
      title: 'Be a keeper',
      text: 'Open a keeper\u2019s link. It opens in a new tab, so this outbox stays here.',
    },
    otherTab: {
      title: 'In the other tab',
      text: 'Paste the two shares there, or press Fill in the demo shares, then Open the vault.',
      finish: 'Finish the tour',
    },
    done: {
      title: 'That is the whole loop',
      text: 'You checked in, rehearsed, stopped, and opened the vault as a keeper.',
      close: 'Done',
    },
    launcher: {
      take: 'Take the tour',
      releasedOffer: 'This demo vault is already released, so the tour would start at step 4. A fresh demo starts it from the beginning.',
      continue: 'Continue the tour',
    },
    /** What the tour's live region says when the beat changes. */
    live: (step: string | null, title: string, text: string) => `${step ? `${step}. ` : ''}${title}. ${text}`,
  },
  // ---------- Spec 4: status rail and dock ----------
  status: {
    checkins: (n: number) => (n === 1 ? '1 check-in' : `${n} check-ins`),
    checkinsDemo: (n: number) => (n === 1 ? '1 check-in in this demo' : `${n} check-ins in this demo`),
    eyebrow: 'Status',
    dayEyebrow: (n: number) => `Day ${n}`,
    live: (state: string) => `Status: ${state}.`,
    dayLabel: (n: number) => `Day ${n}`,
    nextDue: (when: string) => `Your next check-in is due ${when}.`,
    nextDueDay: (day: number) => `Your next check-in is due on Day ${day}.`,
    nextEventsLabel: 'Next events',
    daysLeft: (left: number, total: number) => `${left} of ${total} days left`,
    inDays: (n: number) => (n <= 0 ? 'today' : n === 1 ? 'in 1 day' : `in ${n} days`),
    finalSoon: (inDays: string) => `Final reminder to you, ${inDays}.`,
    graceSoon: (inDays: string) => `Grace period starts, ${inDays}.`,
    releaseSoon: (inDays: string) => `Your vault will be released ${inDays} unless you check in.`,
    graceLine: (when: string) => `Keepers get the vault on ${when} unless you check in.`,
    nothingSent: 'Nothing has been sent to your keepers yet.',
    released: (when: string, keepers: number) =>
      keepers === 1 ? `Released on ${when}. Your keeper was sent a link.` : `Released on ${when}. Your ${keepers} keepers were each sent a link.`,
    releasedShort: (when: string) => `Released on ${when}`,
    helper: (days: number) => `One press resets the clock to ${days} days.`,
    checkingIn: 'Checking in\u2026',
    checkedIn: (when: string) => `Checked in. Your next check-in is due ${when}. Your calavera is ready.`,
    doneHeading: 'Welcome back.',
    doneLine: 'The ghost has noted that you are very much alive.',
    reopenCalavera: 'Your calavera',
    rewardReady: 'Your calavera is ready.',
    readIt: 'Read it',
    closeCalavera: 'Close the calavera',
    milestone: (n: number) => `${n}th check-in`,
    clockHeading: 'Demo clock',
    clockRate: '1 day = 1 second',
    clockRateShort: '1 day = 1 s',
    clockOf: (total: number) => `of ${total}`,
    clockRunning: 'Running',
    clockPaused: 'Paused',
    clockGroup: 'Demo clock',
    latestHeading: 'Latest message',
    latestLine: (day: string, to: string) => `${day} \u00b7 ${to}`,
    latestLinePhone: (day: string, to: string) => `Latest \u00b7 ${day} \u00b7 ${to}`,
    timelineLabel: 'Timeline, from your last check-in to the release',
    timelineCheckin: 'Day 0: you checked in.',
    timelineNow: (day: string) => `Now: ${day}.`,
    timelineEvent: (when: string, what: string, happened: boolean) => `${when}: ${what}${happened ? '' : ', unless you check in'}.`,
    timelineWhat: {
      due: 'Overdue, reminder to you',
      final: 'Final reminder to you',
      grace: 'Grace period starts',
      release: 'Released to your keepers',
    },
  },
  checkin: {
    heading: 'Still with us?',
    prompt: 'Still with us? Tap below to let us know.',
    button: 'Check in now',
    backToVault: 'Back to your vault',
    timeLeft: (d: string) => `(${d} left)`,
    releaseIn: (d: string) => `Your vault will be released in ${d} unless you check in.`,
    warning: {
      OVERDUE: 'You are overdue. The ghost has sent a reminder. Check in now to stop what comes next.',
      FINAL_REMINDER: 'This is your final reminder. Check in now, or the grace period begins.',
      GRACE: 'You are in the grace period. Check in now to cancel the release.',
    },
    done: 'Welcome back. The ghost has noted that you are very much alive.',
    nextDue: (date: string) => `Your next check-in is due ${date}.`,
    intervalLabel: 'How often should we hear from you?',
    intervalOption: (days: number) => `Every ${days} days`,
    intervalSaved: 'Schedule saved. The ghost will pace the hallway accordingly.',
    stateLabels: {
      ACTIVE: 'All is well',
      OVERDUE: 'Overdue',
      FINAL_REMINDER: 'Final reminder sent',
      GRACE: 'Grace period',
      RELEASED: 'Released',
    },
  },
  ping: {
    heading: 'Proof-of-life ping',
    explain:
      'A secret link your phone or browser can call on a schedule. It buys you extra time, but only up to a point.',
    generate: 'Create a ping link',
    rotate: 'Make a new ping link',
    revoke: 'Revoke the ping link',
    urlCopied: 'Ping link copied. It will not be shown again.',
    urlShownOnce: 'Copy this link now. We only show it once.',
    copy: 'Copy',
    noPingsYet: 'No pings yet. The ghost is listening.',
    lastPing: (when: string) => `Last ping: ${when}`,
    capMessage: (date: string) => `Pings alone keep you alive until ${date}; after that, check in yourself.`,
    simulate: 'Simulate phone ping',
    simulateNeedsLink: 'To simulate a ping, make a new ping link first. The old one cannot be shown again.',
    overdueCapReached: (days: number) =>
      `Your phone has been vouching for you, but it has been ${days} days since you last checked in yourself. Please check in now.`,
  },
  settings: {
    heading: 'Settings',
    demoModeLabel: 'Demo mode (1 day = 1 second)',
    demoSaved: 'Demo mode updated.',
  },
  settingsView: {
    rhythmHeading: 'Check-in rhythm',
    rhythmHelp: 'Reminders follow the same rhythm: a reminder on the due date, a final one 2 days later, then the grace period.',
    demoHeading: 'Demo mode',
    demoHelp: 'One day passes in one second, so you can watch a release in under a minute. Nobody is really emailed.',
    disclaimerHeading: 'Disclaimer',
    advanced: 'Advanced',
    accountHeading: 'Account',
    signedInAs: (email: string) => `Signed in as ${email}.`,
  },
  keepers: {
    threshold: (k: number, n: number) =>
      `Any ${k} of your ${n} keepers can open your vault together. ${
        n - k <= 0 ? 'Every one of them is needed.' : n - k === 1 ? 'One can be lost and it still opens.' : `${n - k} can be lost and it still opens.`
      } Nobody can open it alone.`,
    whatTheyGetHeading: 'What they get, and when',
    whatTheyGet: (when: string, k: number) =>
      `Nothing, unless your vault is released, at the earliest on ${when}. Then each keeper gets an email with a link, and any ${k} of them enter their shares to open it.`,
    whatTheyGetNone: 'Nothing until you choose them. Then, only if your vault is released, each keeper gets an email with a link.',
    lockedRows: 'Unlock the vault to send or copy a share.',
  },

  // ---------- Demo ----------
  demo: {
    banner: 'Demo mode: 1 day passes in 1 second',
    throwawayBanner: 'Demo account. It and everything in it are deleted after 2 hours.',
    passphraseLabel: 'Vault passphrase: demo-passphrase',
    advanceClock: 'Advance clock',
    seeding: 'Stitching your demo vault together\u2026',
    advanceExplain:
      'The demo clock is paused. Start the clock and stop checking in: it ticks every 2 seconds, and in about 20 seconds the vault is released to your keepers.',
    startClock: 'Start the clock',
    pauseClock: 'Pause the clock',
    releasedDemo: 'This demo vault has been released to its keepers, so check-ins are over. Start a fresh demo to try again.',
    freshDemo: 'Start a fresh demo',
    outboxHeading: 'Demo outbox',
    outboxEmpty: 'The outbox is empty. Nobody has been emailed, which is the point of a demo.',
    outboxTo: 'To',
    outboxSubject: 'Subject',
    simulatePing: 'Simulate phone ping',
  },

  // ---------- Input warning ----------
  inputWarning: (category: SensitiveCategory) =>
    `This looks like ${INPUT_WARNING_LABELS[category]}. Last Will.exe is not a secure credential store. See the disclaimer before saving.`,

  // ---------- Trusted-contact and release screens (calm, plain, no ghost) ----------
  release: {
    heading: 'A message left for you',
    intro: (name: string) =>
      `You have been trusted with part of ${name}\u2019s vault. Enter your share when you are ready. Take your time.`,
    shareFieldLabel: (n: number) => `Share ${n}`,
    shareYours: 'yours',
    shareOther: 'from another trusted person',
    shareEntered: 'Share entered',
    moreShares: (n: number) => (n === 1 ? 'Enter 1 more share to open the vault.' : `Enter ${n} more shares to open the vault.`),
    opening: 'Opening\u2026',
    cantFind: 'Can\u2019t find a share?',
    cantFindText: (name: string) =>
      `Each trusted person received their share by email from ${name}, before any of this happened. Ask the others to search their inbox for \u201cA piece of ${name}\u2019s key\u201d. Nothing is lost by waiting: the vault stays closed until enough shares are entered here.`,
    whatIsThis: 'What is this?',
    whatIsThisText: (name: string, k: number) =>
      `${name} used Last Will.exe to leave messages and instructions for the people they trust. They are locked with a key split into pieces, one for each trusted person. Any ${k} pieces together open them, here in your browser. One piece alone opens nothing.`,
    groups: { letter: 'Letters', account: 'Account instructions', wish: 'Wishes', contact: 'Contact notes' },
    afterReading: 'This link keeps working for an hour after the vault is first opened. Save or print anything you want to keep.',
    loading: 'One moment. Checking your link.',
    unnamedOwner: 'someone who trusted you',
    enterShares: (n: number) =>
      `Enter the share you received by email. ${n > 1 ? `${n} shares are needed in total, so you may need to gather the others from the other trusted people.` : ''}`.trim(),
    fillDemoShares: 'Fill in the demo shares',
    demoBar: (k: number) =>
      `Demo: this is what a keeper would see. Paste ${k === 2 ? 'two' : k} shares from the outbox, or press Fill in the demo shares.`,
    backToDemo: 'Back to the demo',
    shareLabel: 'Your share',
    addShare: 'Add another share',
    sharesNeeded: (have: number, need: number) => `${have} of ${need} shares entered.`,
    unlock: 'Open the vault',
    decrypted: (name: string) => `Here are the messages and instructions ${name} left for you.`,
    releaseEmailSubject: (name: string) => `The vault of ${name} has been released`,
    releaseEmailBody: (name: string, link: string) =>
      `${name} stopped checking in, and the waiting period has ended. You are one of the people they trusted.\n\nWhen you are ready, open this link. You will need your share and enough shares from the other trusted people.\n\n${link}\n\nTake your time.`,
  },

  // ---------- Emails to the owner ----------
  email: {
    magicLinkSubject: 'Your Last Will.exe sign-in link',
    magicLinkBody: (link: string) =>
      `Here is your sign-in link. It works once and expires in 15 minutes.\n\n${link}\n\nIf you did not ask for it, you can ignore this message.`,
    intervalSubject: 'Your check-in schedule',
    intervalBody: (days: number, due: string) =>
      `You will be asked to check in every ${days} days. Your first check-in is due ${due}.`,
    overdueSubject: 'Time to check in',
    overdueBody: (link: string) =>
      `We have not heard from you. Please check in with this link.\n\n${link}\n\nIf you do nothing, a final reminder follows in 2 days.`,
    finalSubject: 'Final reminder: please check in',
    finalBody: (link: string) =>
      `This is the final reminder. Check in with this link to stop the release process.\n\n${link}`,
    graceSubject: 'Your vault will be released soon',
    graceBody: (link: string) =>
      `You are in the grace period. Check in with this link to cancel the release.\n\n${link}`,
  },

  // ---------- Errors (what happened + what to do next) ----------
  bucket: {
    heading: 'Before I die I want to\u2026',
    intro: 'A few things for you, not for your will. Your keepers never see this list.',
    empty: 'Nothing here yet. Even ghosts have unfinished business. Add your first one.',
    placeholder: 'See the northern lights',
    textLabel: 'Something you want to do',
    add: 'Add to my list',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    doneLabel: 'Done',
    aiLabel: 'AI may use this',
    aiNotice:
      'Items marked \u201cAI may use this\u201d are sent to an AI model when calaveras or the death drill run. AI calaveras also use your display name.',
    daysSince: (n: number) =>
      n === 0 ? 'You wrote this today' : n === 1 ? '1 day since you wrote it' : `${n} days since you wrote it`,
    counter: (n: number, max: number) => `${n} of ${max}`,
    added: 'Added. The ghost will hold you to it.',
    doneCheer: 'Ticked off. The ghost is impressed.',
    deleted: 'Gone from the list. No judgement from the ghost.',
  },
  drill: {
    heading: 'Death Drill',
    intro:
      'Rehearse your death now, while you can still fix the gaps. The AI reads only the entries and items you flagged for AI, for this one rehearsal.',
    button: 'Rehearse my death',
    again: 'Rehearse again',
    running: 'Rehearsing\u2026 the ghost is lying very still.',
    storyHeading: 'What your family would face',
    days: { day1: 'Day 1', day3: 'Day 3', day7: 'Day 7', day30: 'Day 30' },
    gapsHeading: 'Gaps to fix',
    noGaps: 'No gaps found. The ghost is almost disappointed.',
    fixLink: (typeLabel: string) => `Fix this: new ${typeLabel.toLowerCase()} entry`,
    aiMade: 'Written by the AI from the entries you flagged.',
    ruleMade: 'Made without AI, from the types and number of entries in your vault.',
    flagNote:
      'None of your entries are flagged for AI, so this rehearsal used rules only. Flag a few entries for AI for a fuller story.',
    gapText: {
      missing: {
        letter: 'There is no personal letter. Your accounts may get sorted, but nobody will hear from you.',
        account: 'There are no account instructions. Nobody will know which bank, insurer or provider to call.',
        wish: 'No wishes are written down. Your family will be guessing at the funeral, the music and your things.',
        contact: 'There are no contact notes. Nobody will know who to tell first or who can help.',
      },
      oneAccount:
        'Only one account is written down. Most people also have an insurer, a pension, a phone contract or subscriptions.',
    },
    /** Rule-based story, chosen by the most pressing gap (contact, account, letter, wish), or 'none'. */
    ruleStory: {
      contact: {
        day1: 'Someone finds out. They call the few people whose numbers they happen to have, and hope the word spreads.',
        day3: 'A friend you would have wanted told hears the news online. Nobody knew to call them.',
        day7: 'Your family is still asking around who handled what, and who they should even ask.',
        day30: 'Calls still trickle in from people who only just heard. The ghost winces at every one.',
      },
      account: {
        day1: 'Your family knows you had accounts, but not where. They start by opening your post.',
        day3: 'They call the bank they think you used. It is the wrong one.',
        day7: 'Direct debits keep leaving your account. Nobody knows which ones to stop, or how.',
        day30: 'An insurer you never mentioned is still waiting for a claim nobody knows to make.',
      },
      letter: {
        day1: 'The practical things start to get done. Nobody hears from you.',
        day3: 'Your family scrolls through old messages, looking for something you meant to say.',
        day7: 'At the gathering, everyone guesses what you would have wanted them to hear.',
        day30: 'The paperwork is nearly finished. What they miss is a last word from you.',
      },
      wish: {
        day1: 'Your family has to plan a funeral before anyone has slept.',
        day3: 'Burial or cremation, hymns or loud music: everyone remembers you saying something different.',
        day7: 'Two relatives have stopped speaking over the flowers.',
        day30: 'Your things are still in boxes. Nobody knows what you wanted kept, given away or let go.',
      },
      none: {
        day1: 'Your family opens the vault and finds a plan. It is still the worst day, but they know where to start.',
        day3: 'They work through your account instructions one by one. A few calls take longer than they should.',
        day7: 'The gathering goes the way you asked. Someone reads your letter out loud.',
        day30: 'Most things are closed. The gaps left are the ones only a rehearsal with AI can spot.',
      },
    },
    closingEmpty: 'Your \u201cBefore I die\u201d list is empty. Either you have done it all, or you have not started.',
    closingAllDone: 'And you did everything on your \u201cBefore I die\u201d list. The ghost tips its hat.',
    closingSome: (list: string) => `And you never got to: ${list}.`,
  },
  ai: {
    /** Shown with every non-AI fallback: what happened, and that the result was made without AI. */
    fallback: {
      unconfigured: 'AI is switched off here, so the ghost wrote this from its own notebook, without AI.',
      timeout: 'The AI took too long to answer, so this was made without AI. Try again in a minute.',
      provider_error: 'The AI could not answer just now, so this was made without AI. Try again in a few minutes.',
      invalid_output: 'The AI sent back something the ghost could not use, so this was made without AI. Try again.',
      limited:
        'You have reached the AI limit for now, so this was made without AI. Try again tomorrow, or start a fresh demo.',
      too_large:
        'There was too much to send to the AI at once, so this was made without AI. Unflag a few long entries and try again.',
    },
  },
  calavera: {
    heading: 'Your calavera',
    credit: 'A calavera literaria: a Día de Muertos tradition of playful mock-epitaphs for the living.',
    /** Used when the owner has no display name. */
    fallbackName: 'our dear mortal',
    copy: 'Copy',
    copied: 'Copied. Share your epitaph with the living.',
    copyFailed: 'The calavera could not be copied. Select the text and copy it by hand.',
    aiDisclosure: 'AI calaveras use your display name and any \u201cBefore I die\u201d items marked \u201cAI may use this\u201d.',
    writing: 'The ghost is sharpening a quill for a personal one\u2026',
    /**
     * Template bank. Placeholders: {name}, {item}, {count}. needs 'none' works on a locked vault;
     * 'item' needs one unfinished item; 'count' needs two or more. With {name} and {item} replaced by
     * 40-character strings, every line must stay within 120 characters (checked by a property test).
     */
    templates: [
      {
        id: 'c01',
        needs: 'none',
        lines: [
          'Here lies {name}, who checked in on time,',
          'cheating La Catrina of a perfectly good rhyme.',
          'She sharpened her pencil, she polished her bone,',
          'then sighed, \u201cNot today,\u201d and went back home alone.',
        ],
      },
      {
        id: 'c02',
        needs: 'none',
        lines: [
          'Death knocked for {name} with marigolds in hand,',
          'but {name} had clicked a button, as planned.',
          '\u201cAnother time,\u201d said Death, and left the sweet bread,',
          'so {name} ate the pan de muerto instead.',
        ],
      },
      {
        id: 'c03',
        needs: 'none',
        lines: [
          'The skeletons gathered to welcome {name};',
          'they\u2019d strung up the papel picado, all the same.',
          'Then the check-in came through: \u201cStill breathing, so sorry!\u201d',
          'Now the party\u2019s postponed and the band\u2019s in a hurry.',
        ],
      },
      {
        id: 'c04',
        needs: 'none',
        lines: [
          'Beneath this stone, {name} does not lie,',
          'for {name} checked in and declined to die.',
          'The gravedigger grumbles, his shovel at rest:',
          '\u201cOf all of my clients, this one\u2019s the worst guest.\u201d',
          'He\u2019ll wait at the gate with a candle and bread',
          'for the day {name} forgets to get out of bed.',
        ],
      },
      {
        id: 'c05',
        needs: 'none',
        lines: [
          'La Flaca came calling, her ledger held tight,',
          'with {name} at the top, written neatly in white.',
          'But a tap on the screen and a ghostly \u201cI\u2019m here!\u201d',
          'sent her off with a shrug: \u201cThen I\u2019ll see you next year.\u201d',
        ],
      },
      {
        id: 'c06',
        needs: 'none',
        lines: [
          'Here rests the patience of Death, worn thin',
          'from waiting for {name} to forget to check in.',
          'Each time she arrives with her best bony grin,',
          '{name} clicks a button. Again. And again.',
        ],
      },
      {
        id: 'c07',
        needs: 'none',
        lines: [
          'They carved {name} on a sugar skull,',
          'then frosted it pink so it wouldn\u2019t look dull.',
          'But {name} checked in, so the skull went to waste,',
          'and the ghosts ate it all. It had a sweet taste.',
        ],
      },
      {
        id: 'c08',
        needs: 'item',
        lines: [
          'Here lies {name}, whose list was long,',
          'with \u201c{item}\u201d near the top all along.',
          'Death read it twice and gave it a tap:',
          '\u201cDo this one first, before your next nap.\u201d',
        ],
      },
      {
        id: 'c09',
        needs: 'item',
        lines: [
          'Death peeked at the list of {name} one night',
          'and found \u201c{item}\u201d, still not done, despite',
          'a decade of Mondays, of \u201csoon\u201d and \u201csomeday\u201d.',
          '\u201cTomorrow,\u201d said {name}. Death answered, \u201cToday.\u201d',
        ],
      },
      {
        id: 'c10',
        needs: 'item',
        lines: [
          'The marigolds whisper on behalf of {name}:',
          '\u201cStill on the list: {item}.\u201d Oh, the shame!',
          'The skeletons snicker, they rattle with glee:',
          '\u201cWe finished our lists. Now we\u2019re bones. We\u2019re free.\u201d',
        ],
      },
      {
        id: 'c11',
        needs: 'item',
        lines: [
          '{name} checked in, so the coffin stays bare,',
          'but Death left a sticky note taped to the chair:',
          '\u201c{item}? Still undone? How very bold.',
          'I\u2019ll wait. But the candles are getting old.\u201d',
        ],
      },
      {
        id: 'c12',
        needs: 'count',
        lines: [
          'Here lies {name}, with {count} dreams to go,',
          'each one marked \u201clater\u201d in a tidy row.',
          'Death counted them all on her long bony hand,',
          'then ran out of fingers, which wasn\u2019t the plan.',
        ],
      },
      {
        id: 'c13',
        needs: 'count',
        lines: [
          'The ghosts took a census of {name}\u2019s to-do:',
          '{count} things undone, and none of them new.',
          'They rattled their chains and they wailed in a choir:',
          '\u201cGo do one this week, before you expire!\u201d',
        ],
      },
    ],
  },
  errors: {
    // Owner-side keys are cheeky: one light joke, then the next step. Release-side keys (shareInvalid,
    // vaultNotReleased, releaseLinkInvalid) stay calm and plain. Shared keys (serverError, network,
    // decryptionFailed) have a calm twin in `releaseErrors`. alreadyReleased stays serious on purpose.
    unauthorized: 'The ghost does not know you, and the door is locked. Request a new sign-in link from the sign-in page.',
    sessionInvalid: 'Your session has faded away, as sessions do. Sign in again from the sign-in page.',
    magicLinkExpired: 'That link vanished into the mist: it has expired or was already used. Request a new one.',
    invalidEmail: 'That email address looks a little ghostly. Check the spelling and try again.',
    wrongPassphrase: 'Wrong passphrase, and the ghost is not telling. Try again. It cannot be reset, because we never see it.',
    shareInvalid: 'That share does not look right. Check for missing characters and re-enter it.',
    plaintextShareRejected:
      'The server refuses to hold shares, on principle. Send each share from your own email app, then tick \u201cI\u2019ve sent it\u201d.',
    demoModeBlocked:
      'Demo mode will not haunt a vault that already has entries. Create a fresh account to try the demo.',
    checkinLinkExpired:
      'That check-in link has gone cold, and no check-in was recorded. Use the Check in now button in the app instead.',
    vaultNotReleased: 'The vault has not been released yet. You will receive an email when it is ready.',
    alreadyReleased:
      'The vault has already been released, so a check-in can no longer stop it. Contact your keepers to talk it through.',
    releaseLinkInvalid: 'This link is not valid. Use the link from the most recent email you received.',
    decryptionFailed: 'The vault would not open for that key. Check your passphrase and try again. The ghost can only watch.',
    invalidInterval: 'The ghost only keeps time in 7, 14, 30, 60 or 90 days. Pick one of those.',
    invalidContacts:
      'A proper haunting needs 3 to 5 different keepers, and a threshold of at least 2 that is no more than their number. Adjust the list and save again.',
    notFound: 'That item has wandered off. Go back to the list and refresh it.',
    badRequest: 'The ghost did not understand that one. Reload the page and try again.',
    pingTokenUnknown: 'That ping link leads nowhere. Create a new one from the settings page.',
    network: 'The connection dropped, maybe a ghost on the wire. Check your internet connection and try again.',
    entryUnreadable: 'This entry is keeping its secrets. Check that you unlocked the vault with the right passphrase.',
    copyFailed: 'The clipboard slipped through the ghost\u2019s fingers. Select the share and copy it by hand, or use the email button.',
    serverError: 'Our side of the haunting broke. Wait a moment and try again.',
    bucketFull: 'Your list is full at 10 items, and even ghosts have limits. Tick one off or delete one to make room.',
    aiTooLarge: 'That rehearsal was more than the ghost could read in one sitting. Unflag a few long entries for AI and try again.',
  },
  // Calm twins of the shared error keys, for the release portal and anything a trusted contact sees.
  releaseErrors: {
    serverError: 'This page could not load its information because of a problem on our side. Wait a moment, then try again.',
    network: 'The connection was lost. Check your internet connection, then try again.',
    decryptionFailed: 'The vault could not be opened with these shares. Check each share for missing characters, then try again.',
  },
} as const;

export type Copy = typeof COPY;

/** Sample vault content for the demo. Entries are plain {title, body}, encrypted in the browser before upload. */
export const DEMO_CONTENT = {
  contactEmails: ['keeper-one@demo.invalid', 'keeper-two@demo.invalid', 'keeper-three@demo.invalid'],
  // One story: Alex lives abroad from their parents, who would not know which bank or insurer to call.
  // Fictional names only; no account numbers, IDs, passwords or health details (data-policy.md).
  entries: {
    letter: {
      aiFlag: true,
      title: 'For Mum and Dad',
      body: 'Mum, Dad, if you are reading this in Lisbon, I am so sorry you have to sort out my life from so far away. My salary and savings are with my bank here, and there is some life insurance through work, I think. Sam can help you with the phone calls. I love you both.',
    },
    account: {
      aiFlag: true,
      title: 'My money',
      body: 'My salary goes into my current account, and there is a savings account with the same bank. The banking app is on my phone. Rent and bills leave by direct debit at the start of each month.',
    },
    wish: {
      aiFlag: false,
      title: 'A small send-off',
      body: 'A small gathering with good music. Nobody has to wear black unless they want to.',
    },
    contact: {
      aiFlag: true,
      title: 'Who can help',
      body: 'Mum and Dad live in Lisbon and are more comfortable in Portuguese. My friend Sam lives ten minutes from my flat and has a spare key. My manager at work knows about the insurance.',
    },
  },
  /** "Before I die" items, both unfinished. ageDays backdates "days since you wrote it". */
  bucket: [
    { text: 'Take Mum and Dad to see the northern lights', aiFlag: true, ageDays: 412 },
    { text: 'Learn Portuguese properly, so Mum stops correcting me', aiFlag: false, ageDays: 97 },
  ],
} as const;
