import IORedis from 'ioredis';
import { env } from './env';

let redisClient: IORedis | null = null;

export function getRedisClient(): IORedis {
  if (!redisClient) {
    const commonOpts = {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    };

    if (env.REDIS_URL) {
      redisClient = new IORedis(env.REDIS_URL, commonOpts);
    } else {
      redisClient = new IORedis({
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        password: env.REDIS_PASSWORD || undefined,
        ...commonOpts,
      });
    }

    redisClient.on('error', (err) => {
      console.error('[Redis] Connection error:', err.message);
    });
    redisClient.on('connect', () => {
      console.log('[Redis] Connected');
    });
  }
  return redisClient;
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
}
