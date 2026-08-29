import { Queue } from 'bullmq';
import { getRedisClient } from '../config/redis';

let emailQueue: Queue | null = null;

export function getEmailQueue(): Queue {
  if (!emailQueue) {
    emailQueue = new Queue('email-send', {
      connection: getRedisClient(),
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 },
      },
    });
    console.log('[Queue] email-send queue initialized');
  }
  return emailQueue;
}

/**
 * Add a BullMQ job for a single email.
 * Uses deterministic job ID: email-{emailId} to prevent duplicates.
 * If a job already exists (e.g. after restart), we skip creation —
 * BullMQ/Redis already has the delayed job and will fire it on schedule.
 */
export async function addEmailJob(emailId: string, delayMs: number): Promise<void> {
  const queue = getEmailQueue();
  const jobId = `email-${emailId}`;

  // Idempotency: don't recreate an existing job
  const existing = await queue.getJob(jobId);
  if (existing) {
    console.log(`[Queue] Job ${jobId} already exists, skipping re-enqueue.`);
    return;
  }

  await queue.add(
    'send-email',
    { emailId },
    {
      jobId,
      delay: delayMs,
      attempts: 5,
      backoff: { type: 'exponential', delay: 5000 },
    }
  );
  console.log(`[Queue] Added job ${jobId} with delay ${delayMs}ms`);
}

export async function closeEmailQueue(): Promise<void> {
  if (emailQueue) {
    await emailQueue.close();
    emailQueue = null;
  }
}
