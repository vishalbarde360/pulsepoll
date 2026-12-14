import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import routes from './routes/index.js';
import { env } from './config/env.js';
import { sanitize, apiLimiter, notFoundHandler, errorHandler } from './middleware/index.js';

export function createApp() {
  const app = express();
  // 1 = Render only. Set TRUST_PROXY=2 when requests come through the Vercel /api proxy,
  // so rate limits see the real visitor IP instead of Vercel's.
  app.set('trust proxy', env.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
    })
  );
  app.use(cors({ origin: env.clientUrls, credentials: true }));
  app.use(express.json({ limit: '200kb' })); // room for a small profile photo
  app.use(cookieParser());
  app.use(sanitize);

  app.get('/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'up' : 'down', time: new Date().toISOString() });
  });

  app.use('/api', apiLimiter, routes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
