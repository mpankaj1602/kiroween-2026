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
  },
  disclaimer: {
    heading: 'Before we begin',
    acknowledge: 'I understand. Let me in.',
    footerSummary:
      'Last Will.exe is a hackathon prototype, not a legal, financial or security product. Never store passwords, PINs, card numbers, ID numbers or seed phrases here.',
    footerLink: 'Read the full disclaimer',
    firstSaveReminder:
      'A gentle reminder: this is not a secure credential store and not a legal will. Check the disclaimer before you save.',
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
    empty: 'Your vault is empty \u2014 even ghosts leave notes. Add your first entry.',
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
    aiFlagLabel: 'Let the AI executor use this entry',
    aiFlagBadge: 'AI may use this',
    aiFlagNotice: 'This entry will be shared with an AI model when the executor runs.',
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

  // ---------- Demo ----------
  demo: {
    banner: 'DEMO MODE \u2014 time is compressed',
    judgeBanner: 'JUDGE DEMO \u2014 this account and all its data will be deleted after 2 hours.',
    passphraseLabel: 'Vault passphrase: demo-passphrase',
    advanceClock: 'Advance clock',
    notInDemo: 'Demo mode is off. Turn it on from the settings on your vault page.',
    seeding: 'Stitching your demo vault together\u2026',
    advanceExplain: 'The clock also advances by itself every 2 seconds while this page is open.',
    outboxHeading: 'Demo outbox',
    outboxEmpty: 'The outbox is empty. Nobody has been emailed, which is the point of a demo.',
    outboxTo: 'To',
    outboxSubject: 'Subject',
    simulatePing: 'Simulate phone ping',
  },

  // ---------- Input warning ----------
  inputWarning: (category: SensitiveCategory) =>
    `This looks like ${INPUT_WARNING_LABELS[category]}. Last Will.exe is not a secure credential store \u2014 see the disclaimer before saving.`,

  // ---------- Trusted-contact and release screens (calm, plain, no ghost) ----------
  release: {
    heading: 'A message left for you',
    intro: (name: string) =>
      `You have been trusted with part of ${name}\u2019s vault. Enter your share when you are ready.`,
    loading: 'One moment. Checking your link.',
    unnamedOwner: 'someone who trusted you',
    enterShares: (n: number) =>
      `Enter the share you received by email. ${n > 1 ? `${n} shares are needed in total, so you may need to gather the others from the other trusted people.` : ''}`.trim(),
    fillDemoShares: 'Fill in the demo shares',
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
  errors: {
    unauthorized: 'You are not signed in. Request a new sign-in link from the sign-in page.',
    sessionInvalid: 'Your session has ended. Sign in again from the sign-in page.',
    magicLinkExpired: 'This link has expired or already been used. Please request a new one.',
    invalidEmail: 'That email address does not look right. Check it and try again.',
    wrongPassphrase: 'Incorrect passphrase. Try again. It cannot be reset \u2014 we never see it.',
    shareInvalid: 'That share does not look right. Check for missing characters and re-enter it.',
    plaintextShareRejected:
      'Shares are never accepted by the server. Send each share from your own email app, then tick \u201cI\u2019ve sent it\u201d.',
    demoModeBlocked:
      'Demo mode cannot be enabled on a vault with existing entries. Create a fresh account to try the demo.',
    checkinLinkExpired:
      'This check-in link has expired. No check-in was recorded. Use the Check In Now button in the app instead.',
    vaultNotReleased: 'The vault has not been released yet. You will receive an email when it is ready.',
    alreadyReleased:
      'The vault has already been released, so a check-in can no longer stop it. Contact your keepers to talk it through.',
    releaseLinkInvalid: 'This link is not valid. Use the link from the most recent email you received.',
    decryptionFailed: 'Decryption failed. One or more shares may be incorrect. Check each share and try again.',
    invalidInterval: 'That interval is not available. Choose 7, 14, 30, 60 or 90 days.',
    invalidContacts: 'Choose between 3 and 5 different keepers, with a threshold of at least 2 and no more than their number.',
    notFound: 'That item no longer exists. Go back to the list and refresh it.',
    badRequest: 'The request was not understood. Reload the page and try again.',
    pingTokenUnknown: 'This ping link is not valid. Create a new one from the settings page.',
    network: 'The connection dropped. Check your internet connection and try again.',
    entryUnreadable: 'This entry could not be decrypted. Check that you unlocked the vault with the right passphrase.',
    copyFailed: 'The share could not be copied. Select it and copy it by hand, or use the email button instead.',
    serverError: 'Something broke on our side. Wait a moment and try again.',
    bucketFull: 'Your list is full at 10 items. Tick one off or delete one to make room.',
    aiTooLarge: 'That rehearsal had too much to read at once. Unflag a few long entries for AI and try again.',
  },
} as const;

export type Copy = typeof COPY;

/** Sample vault content for the judge demo. Entries are plain {title, body}, encrypted in the browser before upload. */
export const DEMO_CONTENT = {
  contactEmails: ['keeper-one@demo.invalid', 'keeper-two@demo.invalid', 'keeper-three@demo.invalid'],
  entries: {
    letter: {
      title: 'A letter to my family',
      body: 'If you are reading this, the switch did its job. Thank you for looking after each other. Please keep the garden going.',
    },
    account: {
      title: 'Closing my streaming accounts',
      body: 'Cancel the streaming subscriptions from the billing pages. My email account can be closed last, once everything else is sorted.',
    },
    wish: {
      title: 'A small wish',
      body: 'Play something loud at the gathering, and share the good stories rather than the sad ones.',
    },
    contact: {
      title: 'Who to call',
      body: 'My old flatmate knows where the spare keys are. My accountant can explain the paperwork.',
    },
  },
} as const;
