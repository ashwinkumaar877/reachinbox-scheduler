import { getRedisClient } from '../config/redis';
import { env } from '../config/env';

/**
 * Lua script for atomic hourly rate limiting.
 * KEYS[1] = rate limit key (email-rate:{senderId}:{YYYY-MM-DD-HH})
 * ARGV[1] = expiry timestamp (Unix seconds, next hour boundary)
 * ARGV[2] = max allowed per hour
 *
 * Returns: current count (1..limit) or -1 if limit exceeded
 */
const RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIREAT', KEYS[1], ARGV[1])
end
if current > tonumber(ARGV[2]) then
  return -1
end
return current
`;

function getNextHourBoundaryUnix(): number {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setHours(now.getHours() + 1, 0, 0, 0);
  return Math.floor(nextHour.getTime() / 1000);
}

function getHourKey(senderId: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const hour = String(now.getUTCHours()).padStart(2, '0');
  return `email-rate:${senderId}:${year}-${month}-${day}-${hour}`;
}

export interface RateLimitResult {
  allowed: boolean;
  current: number;
  msUntilNextHour: number;
}

/**
 * Atomically check + increment hourly rate limit for a sender.
 * Safe across multiple workers/processes via Redis Lua script.
 */
export async function checkHourlyRateLimit(
  senderId: string,
  limit: number = env.MAX_EMAILS_PER_HOUR_PER_SENDER
): Promise<RateLimitResult> {
  const redis = getRedisClient();
  const key = getHourKey(senderId);
  const nextHourUnix = getNextHourBoundaryUnix();
  const msUntilNextHour = nextHourUnix * 1000 - Date.now();

  const result = (await redis.eval(
    RATE_LIMIT_LUA,
    1,
    key,
    String(nextHourUnix),
    String(limit)
  )) as number;

  if (result === -1) {
    // We over-incremented; roll back
    await redis.decr(key);
    return { allowed: false, current: limit, msUntilNextHour };
  }

  return { allowed: true, current: result, msUntilNextHour };
}

/**
 * Acquire minimum send delay lock using Redis SET NX PX.
 * Distributed-safe: works across multiple worker processes.
 *
 * Trade-off: Using a single global lock means different senders
 * also wait on each other. A per-sender lock key can be used
 * instead if sender isolation is needed at cost of slightly more
 * complex coordination.
 */
const MIN_DELAY_KEY = 'email-min-delay-lock';

export async function acquireMinDelay(): Promise<{ acquired: boolean; remainingMs: number }> {
  const redis = getRedisClient();
  const delayMs = env.MIN_SEND_DELAY_MS;

  const result = await redis.set(MIN_DELAY_KEY, '1', 'PX', delayMs, 'NX');
  if (result === 'OK') {
    return { acquired: true, remainingMs: 0 };
  }

  // Key exists — another send happened recently
  const ttl = await redis.pttl(MIN_DELAY_KEY);
  return { acquired: false, remainingMs: Math.max(ttl, 0) };
}
