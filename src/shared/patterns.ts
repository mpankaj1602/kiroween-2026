// Sensitive-data detectors for free-text vault fields (data-policy.md input-warning rules).
// Consumed by client code only. Do NOT import this in any worker module.
import { BIP39_WORDS } from './bip39Words';

export type SensitiveCategory = 'password' | 'pin' | '2fa' | 'card' | 'id' | 'seed';

/** Labelled password ("password: x") or a single high-entropy token (see isHighEntropyToken). */
export const PASSWORD_LABEL_PATTERN = /\b(?:password|passphrase|passwd|pwd|passcode)\b\s*(?:is|=|:)\s*\S+/i;
/** Standalone 4-8 digit number. */
export const PIN_PATTERN = /(?<![\w-])\d{4,8}(?![\w-])/;
/** 6-8 digit code near a 2FA keyword, or a block of 4+ one-time recovery codes. */
export const TWO_FA_PATTERN =
  /(?:\b(?:2fa|mfa|otp|totp|authenticator|verification|backup|recovery)\b[^\n]{0,40}(?<![\w-])\d{6,8}(?![\w-]))|(?:(?:^|\n)\s*[A-Za-z0-9]{4,6}-[A-Za-z0-9]{4,6}\s*(?:\n\s*[A-Za-z0-9]{4,6}-[A-Za-z0-9]{4,6}\s*){3,})/i;
/** 13-19 digits, optionally grouped by spaces or dashes. Luhn-checked in detectSensitivePattern. */
export const CARD_PATTERN = /(?<![\d])(?:\d[ -]?){12,18}\d(?![\d])/;
/** SSN or passport-style ID. */
export const ID_PATTERN = /\b\d{3}-\d{2}-\d{4}\b|\b[A-Z]{1,2}[0-9]{6,9}\b/;
/** 12 or 24 lowercase words, space separated. Each word is checked against the BIP-39 list. */
export const SEED_PHRASE_PATTERN = /^\s*[a-z]{3,8}(?:\s+[a-z]{3,8}){11}(?:(?:\s+[a-z]{3,8}){12})?\s*$/;

export function luhnValid(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return digits.length > 0 && sum % 10 === 0;
}

function isHighEntropyToken(token: string): boolean {
  if (token.length < 10 || token.length > 128) return false;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(token)).length;
  if (classes < 3) return false;
  const unique = new Set(token).size;
  return unique >= 7 && !/^https?:\/\//i.test(token) && !/@/.test(token);
}

/** Returns the matched category, or null when the text looks fine. First match wins. */
export function detectSensitivePattern(text: string): SensitiveCategory | null {
  if (!text) return null;

  if (SEED_PHRASE_PATTERN.test(text)) {
    const words = text.trim().split(/\s+/);
    if ((words.length === 12 || words.length === 24) && words.every((w) => BIP39_WORDS.has(w))) return 'seed';
  }

  const cardMatch = text.match(new RegExp(CARD_PATTERN.source, 'g'));
  if (cardMatch) {
    for (const m of cardMatch) {
      const digits = m.replace(/[ -]/g, '');
      if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) return 'card';
    }
  }

  if (ID_PATTERN.test(text)) return 'id';
  if (TWO_FA_PATTERN.test(text)) return '2fa';
  if (PASSWORD_LABEL_PATTERN.test(text)) return 'password';
  if (PIN_PATTERN.test(text)) return 'pin';
  if (text.split(/\s+/).some(isHighEntropyToken)) return 'password';
  return null;
}
