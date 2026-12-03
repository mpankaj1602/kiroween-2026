import { Hono } from 'hono';
import type { AppEnv, Env } from './env';
import { authRoutes } from './routes/auth';
import { settingsRoutes } from './routes/settings';
import { vaultRoutes } from './routes/vault';
import { contactRoutes } from './routes/contacts';
import { checkinRoutes } from './routes/checkin';
import { pingRoutes } from './routes/ping';
import { releaseRoutes } from './routes/release';
import { demoRoutes } from './routes/demo';
import { aiRoutes } from './routes/ai';
import { cleanupDemoSessions, runCronTick } from './jobs/stateMachine';

const app = new Hono<AppEnv>();

app.get('/api/health', (c) => c.text('Last Will.exe \u2014 coming soon'));

// Route modules are registered here as they are added.
app.route('/', authRoutes);
app.route('/', settingsRoutes);
app.route('/', vaultRoutes);
app.route('/', contactRoutes);
app.route('/', checkinRoutes);
app.route('/', pingRoutes);
app.route('/', releaseRoutes);
app.route('/', demoRoutes);
app.route('/', aiRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
  return c.env.ASSETS.fetch(c.req.raw);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    await runCronTick(env, ctx);
    await cleanupDemoSessions(env);
  },
};
