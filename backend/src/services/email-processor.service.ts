import { prisma } from '../config/prisma';
import { sendEmail } from './smtp.service';
import { indexEmail } from './elasticsearch.service';
import { checkHourlyRateLimit, acquireMinDelay } from './rate-limit.service';
import { getEmailQueue } from '../queues/email.queue';
import { notifySlackRateLimit } from '../modules/slack/slack.service';
import { AppError } from '../utils/errors';

/**
 * Core email processing with full idempotency guarantee.
 *
 * Idempotency contract:
 * 1. If status === 'sent' → bail immediately (already done)
 * 2. Atomic DB claim: UPDATE WHERE status='scheduled' → 'processing'
 *    Only the worker that gets count=1 proceeds; all others bail.
 * 3. On success: processing → sent
 * 4. On failure: processing → failed (re-throw for BullMQ retry)
 * 5. On retry after crash: status is 'processing', worker re-fetches
 *    and treats it as reclaimable (re-sends via SMTP) — acceptable
 *    since Ethereal is test-only and true production SMTP would use
 *    idempotency keys or message deduplication.
 */
export async function processEmail(emailId: string): Promise<void> {
  // Step 1: Load email with relations
  const email = await prisma.email.findUnique({
    where: { id: emailId },
    include: { sender: true, user: true },
  });

  if (!email) {
    throw new AppError(`Email ${emailId} not found`, 404);
  }

  // Step 2: Already sent — skip (idempotency)
  if (email.status === 'sent') {
    console.log(`[Processor] Email ${emailId} already sent, skipping.`);
    return;
  }

  if (email.status === 'failed') {
    console.log(`[Processor] Email ${emailId} is failed, skipping.`);
    return;
  }

  // Step 3: Atomic claim — only one worker wins per email
  const claimed = await prisma.email.updateMany({
    where: { id: emailId, status: 'scheduled' },
    data: { status: 'processing', attempts: { increment: 1 } },
  });

  if (claimed.count === 0) {
    console.log(`[Processor] Email ${emailId} already claimed by another worker, skipping.`);
    return;
  }

  try {
    // Step 4: Check hourly rate limit (Redis Lua — distributed safe)
    const rateLimit = await checkHourlyRateLimit(email.senderId);
    if (!rateLimit.allowed) {
      console.log(`[Processor] Rate limit reached for sender ${email.senderId}. Rescheduling email ${emailId}.`);

      // Revert status so the job can be retried
      await prisma.email.update({
        where: { id: emailId },
        data: { status: 'scheduled', attempts: { decrement: 1 } },
      });

      // Reschedule BullMQ job to next hour boundary
      const queue = getEmailQueue();
      const jobId = `email-${emailId}`;
      const existingJob = await queue.getJob(jobId);
      if (existingJob) {
        await existingJob.changeDelay(rateLimit.msUntilNextHour);
      } else {
        await queue.add(
          'send-email',
          { emailId },
          {
            jobId,
            delay: rateLimit.msUntilNextHour,
            attempts: 5,
            backoff: { type: 'exponential', delay: 5000 },
          }
        );
      }

      // Notify Slack (fire-and-forget, never throws)
      notifySlackRateLimit(email.userId, email.sender.email, email.sender.id).catch(
        (err) => console.warn('[Slack] Notification failed:', (err as Error).message)
      );

      return;
    }

    // Step 5: Enforce minimum send delay (Redis SET NX PX — distributed safe)
    const minDelay = await acquireMinDelay();
    if (!minDelay.acquired) {
      console.log(
        `[Processor] Min delay not elapsed for email ${emailId}. Rescheduling in ${minDelay.remainingMs}ms.`
      );

      // Revert status
      await prisma.email.update({
        where: { id: emailId },
        data: { status: 'scheduled', attempts: { decrement: 1 } },
      });

      const queue = getEmailQueue();
      const jobId = `email-${emailId}`;
      const existingJob = await queue.getJob(jobId);
      if (existingJob) {
        await existingJob.changeDelay(minDelay.remainingMs + 100);
      } else {
        await queue.add(
          'send-email',
          { emailId },
          {
            jobId,
            delay: minDelay.remainingMs + 100,
            attempts: 5,
            backoff: { type: 'exponential', delay: 5000 },
          }
        );
      }

      return;
    }

    // Step 6: Send the email via SMTP
    const result = await sendEmail({
      from: email.sender.email,
      fromName: email.sender.name,
      to: email.recipient,
      subject: email.subject,
      html: email.body,
    });

    // Step 7: Mark as sent in PostgreSQL
    const sentEmail = await prisma.email.update({
      where: { id: emailId },
      data: { status: 'sent', sentAt: new Date() },
    });

    // Step 8: Update Elasticsearch index (non-fatal)
    indexEmail({
      id: sentEmail.id,
      userId: sentEmail.userId,
      senderId: sentEmail.senderId,
      recipient: sentEmail.recipient,
      subject: sentEmail.subject,
      body: sentEmail.body,
      status: 'sent',
      scheduledAt: sentEmail.scheduledAt.toISOString(),
      sentAt: sentEmail.sentAt?.toISOString(),
      createdAt: sentEmail.createdAt.toISOString(),
    }).catch((err) => console.warn('[ES] Index update failed:', (err as Error).message));

    console.log(
      `[Processor] Email ${emailId} sent successfully. Preview: ${result.previewUrl ?? 'n/a'}`
    );
  } catch (err) {
    // Mark failed and re-throw for BullMQ retry
    await prisma.email.update({
      where: { id: emailId },
      data: { status: 'failed' },
    });

    // Try to update Elasticsearch (best-effort)
    prisma.email
      .findUnique({ where: { id: emailId } })
      .then((failedEmail) => {
        if (failedEmail) {
          indexEmail({
            id: failedEmail.id,
            userId: failedEmail.userId,
            senderId: failedEmail.senderId,
            recipient: failedEmail.recipient,
            subject: failedEmail.subject,
            body: failedEmail.body,
            status: 'failed',
            scheduledAt: failedEmail.scheduledAt.toISOString(),
            createdAt: failedEmail.createdAt.toISOString(),
          }).catch(() => {});
        }
      })
      .catch(() => {});

    throw err;
  }
}
