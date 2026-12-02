# Last Will.exe

A digital-legacy dead man's switch for the [Kiroween 2026](https://kiroween.devpost.com/) hackathon
(Frankenstein category). You check in regularly. If you stop responding, encrypted instructions and letters
are released to the people you chose using secret sharing, and an AI "executor" guides your family through
closing your accounts.

**Status:** research done, build not started. Submission deadline: Dec 4, 2026, 2:00 PM PT.

## Research

- [Hackathon brief](research/01-hackathon-brief.md): rules, dates, submission checklist, judging, prizes.
- [Idea research and category choice](research/02-idea-research.md): Kiroween 2025 data, 12 scored ideas,
  why Last Will.exe, rules check.

## Disclaimer

Last Will.exe is a hackathon prototype. It is **not** a legal, financial, estate-planning or security product, and it is not a substitute for a valid will or a professional secrets manager.

See [DISCLAIMER.md](DISCLAIMER.md) for the full disclaimer, including the list of data types that must never be stored in the vault, and [ROADMAP.md](ROADMAP.md) for features deferred pending security or legal review.

## Deploy and secrets

```bash
npm install
npm run build                              # vite build -> dist/
npx wrangler d1 migrations apply last-will-exe --remote   # apply migrations/*.sql to D1
npx wrangler deploy                        # or: npm run deploy
npx wrangler secret put RESEND_API_KEY     # email delivery (Resend)
npx wrangler secret put GROQ_API_KEY       # AI executor (later spec)
```

Local development uses no secrets: email goes to the in-app demo outbox and the AI executor uses its non-AI fallback. Real Resend and Groq calls are tested only on the deployed Worker, where the keys are Wrangler secrets. Run `npx wrangler d1 migrations apply last-will-exe --local` then `npx wrangler dev`.

Migrations live in `migrations/`. Apply locally with `npx wrangler d1 migrations apply last-will-exe --local`, and to production with `--remote`.
