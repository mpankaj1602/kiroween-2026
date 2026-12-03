// Request and response shapes for the AI routes. Pure types.
import type { EstateType } from './entryTypes';

/** Browser → server. Never a display name, key, share, ciphertext or IV. */
export interface AiEntry {
  id: string;
  entryType: EstateType;
  title: string;
  body: string;
}
export interface AiItem {
  id: string;
  text: string;
  done: boolean;
}
export interface CalaveraRequest {
  items: AiItem[];
}
export interface DrillRequest {
  entries: AiEntry[];
  items: AiItem[];
}

export const AI_MAX_ENTRIES = 50;
export const AI_MAX_ITEMS = 10;
export const AI_MAX_BODY_BYTES = 32 * 1024;

export type NotAvailableReason = 'unconfigured' | 'timeout' | 'provider_error' | 'invalid_output' | 'limited';
export type AiResult<T> = { available: true; result: T } | { available: false; reason: NotAvailableReason };

export interface CalaveraAi {
  lines: string[];
}
export interface Gap {
  entryType: EstateType;
  text: string;
}
export interface Story {
  day1: string;
  day3: string;
  day7: string;
  day30: string;
}
export const STORY_DAYS = ['day1', 'day3', 'day7', 'day30'] as const;
export interface DrillAi {
  story: Story;
  gaps: Gap[];
}
