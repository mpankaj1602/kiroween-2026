import { Hono } from 'hono';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  RESEND_API_KEY?: string;
}

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.text('Last Will.exe — coming soon'));

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, _env: Env, _ctx: ExecutionContext): Promise<void> {
    // no-op until the state machine job lands
  },
};
