import { WebClient } from '@slack/web-api';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';

export async function notifySlackRateLimit(
  userId: string,
  senderEmail: string,
  senderId: string
): Promise<void> {
  try {
    const connection = await prisma.slackConnection.findUnique({
      where: { userId },
    });

    if (!connection) {
      console.log('[Slack] No connection for user, skipping notification.');
      return;
    }

    const client = new WebClient(connection.accessToken);
    const channel = connection.channelId || '#general';
    const limit = env.MAX_EMAILS_PER_HOUR_PER_SENDER;

    await client.chat.postMessage({
      channel,
      text: `:warning: *Rate Limit Reached*\n\n*Sender:* ${senderEmail}\n*Hourly limit:* ${limit} emails/hour\n\nThe remaining scheduled emails have been delayed until the next available hour.`,
      blocks: [
        {
          type: 'header',
          text: { type: 'plain_text', text: '⚠️ Email Rate Limit Reached' },
        },
        {
          type: 'section',
          fields: [
            { type: 'mrkdwn', text: `*Sender:*\n${senderEmail}` },
            { type: 'mrkdwn', text: `*Hourly Limit:*\n${limit} emails` },
          ],
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: 'The remaining scheduled emails have been delayed until the next available hour.',
          },
        },
      ],
    });

    console.log(`[Slack] Rate limit notification sent for sender ${senderEmail}`);
  } catch (err) {
    console.error('[Slack] Failed to send notification:', (err as Error).message);
  }
}
