import type { Hono } from 'hono';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Set with `wrangler secret put RESEND_API_KEY`; local dev uses .dev.vars. Optional: demo mode works without it. */
  RESEND_API_KEY?: string;
  /** Sender address for Resend, e.g. "Last Will.exe <onboarding@resend.dev>". */
  RESEND_FROM?: string;
  /** Public base URL used in email links. Falls back to the request origin. */
  APP_URL?: string;
}

export type Variables = { ownerId: string };

export type AppEnv = { Bindings: Env; Variables: Variables };
export type App = Hono<AppEnv>;

export const SESSION_COOKIE = 'session';
export const DAY_MS = 86_400_000;
export const DEMO_DAY_MS = 1_000;

/** Minimal execution context: all we need is waitUntil (Hono's context type differs slightly from workers-types). */
export type Ctx = { waitUntil(promise: Promise<unknown>): void };
