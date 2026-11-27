---
inclusion: always
---

# UX tone

This file governs the voice and tone of every user-facing string in Last Will.exe.
Read it before writing any copy, error message, label, or placeholder.

## Two audiences, two tones

### Owner screens (setup, vault editor, check-in, settings)

Playful and spooky with a little mischief. The app knows it is a Halloween-native dead man's switch
and owns that identity. Use a guiding ghost as a character -- present in empty states, loading moments,
and first-run prompts. Write as if the ghost is winking at the reader: warm, slightly theatrical,
never cruel or clinical.

Examples of the right register:
- Empty vault: "Your vault is empty -- even ghosts leave notes. Add your first entry."
- First check-in prompt: "Still with us? Tap below to let us know."
- Share delivery success: "Your keepers have been chosen. The ghost approves."

### Trusted-contact and release screens

Calm, kind, and plain. People arriving at the release portal may be grieving.
No jokes, no Halloween imagery, no witty asides. Write the way a thoughtful person
would speak at a difficult moment: clear, unhurried, compassionate.

Examples of the right register:
- Release portal intro: "You have been trusted with part of [Name]'s vault. Enter your share when you are ready."
- Decryption complete: "Here are the messages and instructions [Name] left for you."
- Error on release portal: "That share does not look right. Double-check it and try again."

## Error messages

Every error message -- on any screen -- must answer two questions:

1. **What happened?** One plain sentence.
2. **What should the user do next?** One plain sentence with a concrete action.

Do not write dead-ends. "Something went wrong" is not an error message.

Good pattern: "[What happened]. [Action to take]."
Examples:
- "This link has already been used. Request a new one from the sign-in page."
- "Incorrect passphrase. Try again, or contact support if you have forgotten it."
- "That share does not look right. Check for missing characters and re-enter it."
- "The share email could not be delivered. Check the address and re-send from the contacts page."
- "Demo mode cannot be enabled on a vault with existing entries. Create a fresh account to try the demo."

## Copy module

**All user-facing strings live in `src/client/copy.ts`.**

Do not embed raw string literals for labels, messages, placeholders, or error text directly in
React components, hooks, or utility functions. Import them from `copy.ts`.

This rule applies to:
- Page titles and headings
- Button labels and link text
- Empty-state messages
- Error messages (including those surfaced from API responses)
- Inline warnings (e.g. the sensitive-data input warning)
- Tooltip and helper text
- The demo mode and judge demo banners
- The disclaimer summary footer text

It does not apply to: HTML aria-label attributes on purely decorative elements, or test fixture strings.

## Ghost character

The ghost is unnamed and genderless. It appears as a small emoji or a simple SVG in the UI.
It guides, it does not lecture. It disappears on trusted-contact and release screens entirely.
