import { Worker, Job } from 'bullmq';
import { getRedisClient } from '../config/redis';
import { processEmail } from '../services/email-processor.service';
import { env } from '../config/env';

let emailWorker: Worker | null = null;

/**
 * Start the BullMQ worker.
 * Concurrency is configurable via WORKER_CONCURRENCY env var.
 * On startup, BullMQ automatically reconnects to Redis and picks up
 * any existing delayed jobs — no manual job recreation needed.
 */
export function startEmailWorker(): Worker {
  if (emailWorker) return emailWorker;

  emailWorker = new Worker(
    'email-send',
    async (job: Job) => {
      const { emailId } = job.data as { emailId: string };
      console.log(`[Worker] Processing job ${job.id} for email ${emailId}`);
      await processEmail(emailId);
    },
    {
      connection: getRedisClient(),
      concurrency: env.WORKER_CONCURRENCY,
    }
  );

  emailWorker.on('completed', (job) => {
    console.log(`[Worker] Job ${job.id} completed`);
  });

  emailWorker.on('failed', (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed (attempt ${job?.attemptsMade}):`, err.message);
  });

  emailWorker.on('error', (err) => {
    console.error('[Worker] Worker error:', err.message);
  });

  console.log(`[Worker] Started with concurrency ${env.WORKER_CONCURRENCY}`);
  return emailWorker;
}

export async function closeEmailWorker(): Promise<void> {
  if (emailWorker) {
    await emailWorker.close();
    emailWorker = null;
  }
}
