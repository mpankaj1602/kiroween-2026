# Last Will.exe

Last Will.exe is a dead man's switch for your digital life. You check in on a schedule, and if the check-ins stop, your encrypted letters and account instructions are released to the people you chose, who must combine their key shares to open them.

It is for people like someone whose parents live abroad: if something happened, would they know which bank or insurer to call? Last Will.exe lets you leave that map now, and rehearse what your family would be missing.

Built for the [Kiroween 2026](https://kiroween.devpost.com/) hackathon, Frankenstein category.

**Live app:** https://last-will-exe.lastwill-exe.workers.dev

## Try the demo

Open the live app and press **Try the demo**. No email or setup is needed. You get a throwaway account with sample entries that is deleted after 2 hours. A "Try this" card walks you through three steps:

1. **Check in.** You get a short mock-epitaph about yourself (a calavera).
2. **Rehearse your death.** Unlock the vault with the pre-filled passphrase, then run the Death Drill to see what your family would struggle with.
3. **Advance the clock.** Start the demo clock and stop checking in. In about 20 seconds the vault is released to your keepers. Open the demo outbox, follow a release link and enter the shares to decrypt.

Demo accounts use a compressed clock and an in-app outbox instead of real email.

## Features

**Check-ins and the release flow.** You pick an interval. A missed check-in starts reminders (overdue, final reminder, grace period). Only after the grace period ends does the vault release, and each trusted contact receives a one-time link to a calm release portal. A state machine drives this, and property tests check that it never releases early.

**Encryption in the browser, key shares that never touch the server.** Entries are encrypted with AES-GCM using Web Crypto. The vault key is wrapped with your passphrase (PBKDF2) and split with [`shamir-secret-sharing`](https://www.npmjs.com/package/shamir-secret-sharing) into k-of-n shares. Plaintext shares reach your contacts through your own email app (a `mailto:` link built in the browser). The server stores only a copy of each share encrypted with the vault key, which is useless without the key. Contacts combine k shares in the release portal, and decryption happens in their browser.

**Proof-of-life ping.** A secret URL that a phone automation can call when you open an app. Each ping extends the check-in deadline without any action, up to a cap (the deadline never passes `last check-in + 3 × interval`), so you must still check in yourself. A ping never triggers or hastens a release. Setup steps for iOS and Android are in [docs/proof-of-life-ping.md](docs/proof-of-life-ping.md).

**Calaveras, the Death Drill and the "Before I die" list.**
- *Calaveras:* every check-in returns a short, teasing mock-epitaph in the *calavera literaria* tradition. A bank of 13 templates is always available, and AI writes a fresh one when it can.
- *Death Drill:* the AI rehearses your death using only the entries you marked "AI may use". It produces a day-by-day story of what your family would struggle with and a list of gaps, such as a bank with no instructions. Without AI, a rule-based checklist produces the gaps.
- *Before I die I want to…:* a few private goals with done ticks and "days since you wrote it". They are never part of the release. The AI sees one only if you tick "AI may use this".

## How it works

```
 Browser (React + Vite)                 Cloudflare Worker (Hono)
 +----------------------+  HTTPS/JSON   +---------------------------+
 | Web Crypto AES-GCM   | ------------> | /api/* routes             |
 | Shamir split/combine |  ciphertext,  | auth, vault, check-in,    |
 | passphrase unlock    |  flagged text | ping, release, demo, AI   |
 +----------+-----------+  for AI only  +----+-----------+-------+--+
            |                                |           |       |
            | mailto: (plaintext shares)     v           v       v
            v                           Cloudflare D1   Resend   Groq
     your own email app                 (ciphertext,    (magic   (calaveras
     -> trusted contacts                 check-in        links,   and drill,
                                         state, hashes)  reminders flagged
 Cron Trigger (hourly) --> Worker                        release  entries
   state-machine tick: reminders,                        links)   only)
   grace period, release emails
```

Static files are served by the same Worker. Cloudflare Workers AI is a fallback AI provider, chosen with the `AI_PROVIDER` variable.

## Privacy model

**What the server can see:** your email, contact emails, check-in timestamps and state, SHA-256 hashes of tokens, and ciphertext with its entry type and "AI may use" flag. Each stored share is encrypted with your vault key.

**What the server cannot see:** your passphrase, the vault key, the plaintext of any entry, or any plaintext share. The wrapped vault key it stores can only be opened with your passphrase.

**What the AI sees:** only the entries you individually marked "AI may use", plus "Before I die" items you ticked. Your browser decrypts just those and sends them through the Worker to Groq. The AI never receives unflagged entries, the vault in bulk, the vault key, shares or key material. The Worker does not store or log prompts or responses. On a failed call it logs only the route, provider, status and error class. Releases to contacts never include "Before I die" items.

**What not to store:** passwords, PINs, 2FA codes, card numbers, government ID numbers, seed phrases and health records. The editor warns inline when text looks like one of these. Read [DISCLAIMER.md](DISCLAIMER.md) before you save anything.

## Local setup

```bash
npm install
npm run build                                          # the Worker serves dist/
npx wrangler d1 migrations apply last-will-exe --local
npx wrangler dev
npm test                                               # Vitest, including the property tests
npm run typecheck
```

Local development needs no secrets. Email goes to the in-app demo outbox, and the AI features use their non-AI fallbacks.

## Deploy

```bash
npm run build
npx wrangler d1 migrations apply last-will-exe --remote
npx wrangler deploy                        # or: npm run deploy
npx wrangler secret put RESEND_API_KEY     # email delivery
npx wrangler secret put GROQ_API_KEY       # AI calaveras and Death Drill
```

Set secrets only with `npx wrangler secret put`. Never put keys in committed files. `.dev.vars` is gitignored and is for local overrides only.

`wrangler.toml` holds the D1 binding, the hourly Cron Trigger, and `APP_URL` for links in emails.

## Documentation

- [docs/kiro-usage.md](docs/kiro-usage.md): how this project used Kiro specs, steering, hooks, MCP and property tests.
- [docs/proof-of-life-ping.md](docs/proof-of-life-ping.md): phone automation setup.
- [DISCLAIMER.md](DISCLAIMER.md): what this prototype is not, and what must never be stored.
- [ROADMAP.md](ROADMAP.md): features deferred pending security or legal review.
- [research/](research/): hackathon brief and idea research.

## Built with

Open-source libraries from `package.json`:

- [Hono](https://hono.dev) for the API
- [React](https://react.dev), React DOM and [React Router](https://reactrouter.com) for the client
- [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com) and TypeScript for the build and styling
- [`shamir-secret-sharing`](https://www.npmjs.com/package/shamir-secret-sharing) for key splitting
- [Resend](https://resend.com) Node SDK for email
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/) and the Cloudflare Workers types for deployment
- [Vitest](https://vitest.dev) and [fast-check](https://fast-check.dev) for tests

No pre-existing code. Everything else was written for this hackathon with Kiro, starting Nov 26, 2026.

## Licence

MIT. See [LICENSE](LICENSE).
