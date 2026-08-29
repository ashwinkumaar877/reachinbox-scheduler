import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import session from 'express-session';
import RedisStore from 'connect-redis';
import passport from 'passport';
import { env } from './config/env';
import { getRedisClient } from './config/redis';
import { configurePassport } from './modules/auth/passport.config';
import { errorHandler } from './middleware/error.middleware';
import authRouter from './modules/auth/auth.router';
import emailsRouter from './modules/emails/emails.router';
import sendersRouter from './modules/senders/senders.router';
import slackRouter from './modules/slack/slack.router';

export function createApp(): express.Application {
  const app = express();

  // Trust Render reverse proxy for HTTPS protocol detection & secure cookies
  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: false,
  }));

  app.use(cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  const redisClient = getRedisClient();
  const store = new RedisStore({ client: redisClient as any });

  app.use(
    session({
      store,
      secret: env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
      name: 'reachinbox.sid',
    })
  );

  configurePassport();
  app.use(passport.initialize());
  app.use(passport.session());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/emails', emailsRouter);
  app.use('/api/senders', sendersRouter);
  app.use('/api/slack', slackRouter);

  app.use(errorHandler);

  return app;
}
