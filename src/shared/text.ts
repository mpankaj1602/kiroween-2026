// Plain-text helpers shared by the calavera renderer (browser) and the AI validators (Worker). Pure.

/** Length in code points, so an emoji counts as one character. */
export function charCount(s: string): number {
  return Array.from(s).length;
}

/**
 * One line of plain text: newlines, tabs and Unicode line separators become spaces, other control
 * characters are removed, runs of spaces collapse, ends are trimmed.
 */
export function cleanText(s: string): string {
  return s
    .replace(/[\r\n\t\u2028\u2029\u0085]/g, ' ')
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Shorten to `max` code points, ending with "…" when cut. */
export function truncate(s: string, max: number): string {
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  return chars.slice(0, max - 1).join('').trimEnd() + '\u2026';
}
