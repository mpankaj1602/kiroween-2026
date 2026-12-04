import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards spec 4 Requirement 5 (an authored look): colours come only from the design tokens in index.css,
// and fonts are served from the app's own origin.
const ROOT = new URL('..', import.meta.url).pathname;
const CLIENT = join(ROOT, 'src/client');

const PALETTES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const UTILITIES = 'bg|text|border|outline|ring|fill|stroke|from|to|via|divide|placeholder|shadow|decoration|accent|caret';
const DEFAULT_CLASS = new RegExp(`\\b(?:[a-z-]+:)*(?:${UTILITIES})(?:-[xytrbl])?-(?:${PALETTES})-\\d{2,3}\\b`);
const GOOGLE_FONTS = /fonts\.(?:googleapis|gstatic)\.com/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(tsx?|css)$/.test(name) ? [p] : [];
  });
}

function offenders(paths: string[], pattern: RegExp): string[] {
  return paths.flatMap((p) =>
    readFileSync(p, 'utf8')
      .split('\n')
      .map((text, i) => ({ text, i }))
      .filter(({ text }) => pattern.test(text))
      .map(({ text, i }) => `${relative(ROOT, p)}:${i + 1}: ${text.trim().slice(0, 100)}`),
  );
}

describe('design tokens', () => {
  const sources = files(CLIENT);

  it('no client file uses a Tailwind default palette class', () => {
    expect(offenders(sources, DEFAULT_CLASS)).toEqual([]);
  });

  it('no client file or index.html loads fonts from Google', () => {
    expect(offenders([...sources, join(ROOT, 'index.html')], GOOGLE_FONTS)).toEqual([]);
  });

  it('the theme removes the default palette', () => {
    expect(readFileSync(join(CLIENT, 'index.css'), 'utf8')).toMatch(/--color-\*:\s*initial;/);
  });

  it('the patterns catch what they should', () => {
    expect(DEFAULT_CLASS.test('className="bg-slate-950 p-4"')).toBe(true);
    expect(DEFAULT_CLASS.test('focus-visible:outline-violet-400')).toBe(true);
    expect(DEFAULT_CLASS.test('hover:border-x-stone-300')).toBe(true);
    expect(DEFAULT_CLASS.test('className="bg-night text-bone-muted border-hairline"')).toBe(false);
    expect(DEFAULT_CLASS.test('bg-jade/12')).toBe(false);
    expect(GOOGLE_FONTS.test('https://fonts.googleapis.com/css2?family=Fraunces')).toBe(true);
  });
});
