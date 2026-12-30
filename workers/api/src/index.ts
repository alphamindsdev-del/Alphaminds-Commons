import { Hono } from 'hono';
import { Env } from '../../shared/types.js';
import { authRouter } from './routes/auth.js';
import { membersRouter } from './routes/members.js';
import { housesRouter } from './routes/houses.js';
import { roomsRouter, chapterRoomsRouter } from './routes/rooms.js';
import { postsRouter, roomPostsRouter } from './routes/posts.js';
import { eventsRouter, chapterEventsRouter } from './routes/events.js';
import { challengesRouter, chapterLeaderboardRouter } from './routes/challenges.js';
import { dailyRouter } from './routes/daily.js';
import { notificationsRouter } from './routes/notifications.js';
import { mediaRouter } from './routes/media.js';
import { adminRouter } from './routes/admin.js';
import { codeRouter } from './routes/code.js';
import { journeyRouter } from './routes/journey.js';
import { relfiRouter } from './routes/relfi.js';
import { plansRouter } from './routes/plans.js';
import { libraryRouter } from './routes/library.js';
import { healthRouter } from './routes/health.js';
import { feedsRouter } from './routes/feeds.js';
import { featuresRouter } from './routes/features.js';
import { requireFeature } from './middleware/requireFeature.js';
import type { FeatureKey } from '../../shared/features.js';

const app = new Hono<{ Bindings: Env }>();

// CORS — allow localhost dev servers and production origins
app.use('*', async (c, next) => {
  const origin = c.req.header('Origin');
  if (origin && (/^http:\/\/localhost:\d+$/.test(origin) || origin === 'https://app.alphaminds.com' || origin === 'https://commons.alphaminds.com')) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
  }
  c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  c.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Requested-With');
  c.header('Access-Control-Max-Age', '86400');
  if (c.req.method === 'OPTIONS') return c.body(null, 204);
  return await next();
});

app.onError((err, c) => {
  console.error('Hono error:', err);
  return c.json({ error: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined }, 500);
});

// Feature access gates (backend-enforced). Admins/founders always bypass
// these inside requireFeature. Event APIs stay reachable through Feeds so
// admin-created event posts can show event details and RSVP.
function gateFeature(
  path: string,
  key: FeatureKey,
  options?: { allowIfFeature?: FeatureKey },
  includeChildren = true,
) {
  const middleware = requireFeature(key, options) as any;
  app.use(path, middleware);
  if (includeChildren && !path.includes(':') && !path.includes('*')) {
    app.use(`${path}/*`, middleware);
  }
}

gateFeature('/v1/journey', 'journey');
gateFeature('/v1/code', 'code');
gateFeature('/v1/daily-content', 'daily');
gateFeature('/v1/feeds', 'feeds');
gateFeature('/v1/plans', 'plans');
gateFeature('/v1/library', 'library');
gateFeature('/v1/rooms', 'rooms');
gateFeature('/v1/posts', 'rooms');
gateFeature('/v1/challenges', 'challenges');
gateFeature('/v1/me/challenges', 'challenges');
gateFeature('/v1/health', 'alpha_body');
gateFeature('/v1/relfi', 'rel_fi');
gateFeature('/v1/auth/relfi-handoff', 'rel_fi');
gateFeature('/v1/events', 'events', { allowIfFeature: 'feeds' });
app.use('/v1/chapters/:chapterId/rooms', requireFeature('rooms') as any);
app.use(
  '/v1/chapters/:chapterId/events',
  requireFeature('events', { allowIfFeature: 'feeds' }) as any,
);
app.use('/v1/chapters/:chapterId/leaderboard', requireFeature('challenges') as any);

// Mount top-level resource routes
app.route('/v1/auth', authRouter);
app.route('/v1/me', membersRouter);
app.route('/v1/me/notifications', notificationsRouter);
app.route('/v1/members', membersRouter);
app.route('/v1/houses', housesRouter);
app.route('/v1/rooms', roomsRouter);
app.route('/v1/posts', postsRouter);
app.route('/v1/events', eventsRouter);
app.route('/v1/challenges', challengesRouter);
app.route('/v1/daily-content', dailyRouter);
app.route('/v1/media', mediaRouter);
app.route('/v1/admin', adminRouter);
app.route('/v1/code', codeRouter);
app.route('/v1/journey', journeyRouter);
app.route('/v1/relfi', relfiRouter);
app.route('/v1/plans', plansRouter);
app.route('/v1/library', libraryRouter);
app.route('/v1/health', healthRouter);
app.route('/v1/feeds', feedsRouter);
app.route('/v1/features', featuresRouter);

// Mount chapter-scoped routes
app.route('/v1/chapters', chapterRoomsRouter);
app.route('/v1/chapters', chapterEventsRouter);
app.route('/v1/chapters', chapterLeaderboardRouter);

// Mount room/post sub-routes
app.route('/v1/rooms', roomPostsRouter);

app.get('/', (c) => {
  return c.json({ name: 'AlphaMinds Commons API', version: '1.0' });
});

export default app;
