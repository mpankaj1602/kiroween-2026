# Disclaimer

**Last Will.exe is a hackathon prototype. It is not a legal, financial or security product.**

## What this app is not

- It does not replace a legal will or other legal document.
- It is not a lawyer, financial adviser or executor.
- It is not a secure password manager or credential store.

## What to store

Store what helps your family after you are gone: letters, a list of your accounts with what to do with each, where your important papers are, useful contacts, and your wishes for the funeral and your things. For your password manager, say where its emergency kit is kept. Never write down what is in it.

## What you must not store

Encryption does not make these safe.

- Passwords or passphrases, including old ones and hints.
- PINs, security-question answers, 2FA codes and backup or recovery codes.
- Full payment card numbers or CVVs.
- Government ID numbers: social security, passport, driver's licence, tax ID.
- Cryptocurrency seed phrases, private keys and recovery codes.
- Medical records or health information.
- Private details about other people, unless they agreed.
- Signed originals of a will or other legal document. Keep the original in a safe or with a solicitor, and note where.

Keep credentials in an audited password manager and use its emergency-access feature.

## Encryption

Your browser encrypts the vault with AES-GCM before anything leaves your device. The key is split with Shamir's secret sharing and each piece goes to someone you choose.

- No professional has audited the cryptography, share delivery or release.
- Shares travel only through your own email. Your browser writes the message and you send it from your own email app. Our servers and our email provider never receive a share. The provider only sends sign-in links, check-in reminders and release links.
- Items you mark for AI go as plain text to Groq or Cloudflare Workers AI, for the Death Drill and calaveras. Mark nothing sensitive.

## No warranty

The app comes as it is. The authors accept no liability for lost data, wrong recipients, early or failed release, or other harm.

## Legal advice

Ask a qualified estate lawyer in your area before you make decisions.
