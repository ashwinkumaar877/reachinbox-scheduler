import 'dotenv/config';
import { env } from './config/env';
import { createApp } from './app';
import { connectDatabase, closeDatabase } from './config/prisma';
import { getRedisClient, closeRedis } from './config/redis';
import { connectElasticsearch, closeElasticsearch } from './config/elasticsearch';
import { getEmailQueue, closeEmailQueue } from './queues/email.queue';
import { startEmailWorker, closeEmailWorker } from './queues/email.worker';
import { createBullBoardRouter } from './utils/bull-board';
import http from 'http';

async function main(): Promise<void> {
  await connectDatabase();

  const redis = getRedisClient();
  await redis.ping();
  console.log('[Redis] Ping OK');

  await connectElasticsearch();

  const app = createApp();

  const queue = getEmailQueue();

  const { router: bullBoardRouter } = createBullBoardRouter(queue);
  app.use('/admin/queues', bullBoardRouter);

  startEmailWorker();

  const server = http.createServer(app);
  server.listen(env.PORT, () => {
    console.log(`[Server] Running on port ${env.PORT}`);
    console.log(`[Server] Environment: ${env.NODE_ENV}`);
    console.log(`[Bull Board] Available at http://localhost:${env.PORT}/admin/queues`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await closeEmailWorker();
        await closeEmailQueue();
        await closeElasticsearch();
        await closeDatabase();
        await closeRedis();
        console.log('[Server] Graceful shutdown complete.');
        process.exit(0);
      } catch (err) {
        console.error('[Server] Error during shutdown:', err);
        process.exit(1);
      }
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
