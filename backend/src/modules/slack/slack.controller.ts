import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../utils/errors';

export function connectSlackHandler(req: Request, res: Response): void {
  const params = new URLSearchParams({
    client_id: env.SLACK_CLIENT_ID,
    scope: 'chat:write,channels:read',
    redirect_uri: env.SLACK_REDIRECT_URI,
    state: req.session.userId!,
  });
  res.redirect(`https://slack.com/oauth/v2/authorize?${params.toString()}`);
}

export async function slackCallbackHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { code, state } = req.query as { code: string; state: string };
    if (!code || !state) throw new AppError('Missing code or state', 400);

    const userId = state;

    const response = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.SLACK_CLIENT_ID,
        client_secret: env.SLACK_CLIENT_SECRET,
        code,
        redirect_uri: env.SLACK_REDIRECT_URI,
      }).toString(),
    });

    const data = (await response.json()) as {
      ok: boolean;
      access_token?: string;
      team?: { id: string; name: string };
      incoming_webhook?: { channel: string; channel_id: string };
      error?: string;
    };

    if (!data.ok) {
      throw new AppError(`Slack OAuth error: ${data.error}`, 400);
    }

    await prisma.slackConnection.upsert({
      where: { userId },
      update: {
        accessToken: data.access_token!,
        teamId: data.team?.id ?? '',
        teamName: data.team?.name ?? '',
        channelId: data.incoming_webhook?.channel_id,
        channelName: data.incoming_webhook?.channel,
      },
      create: {
        userId,
        accessToken: data.access_token!,
        teamId: data.team?.id ?? '',
        teamName: data.team?.name ?? '',
        channelId: data.incoming_webhook?.channel_id,
        channelName: data.incoming_webhook?.channel,
      },
    });

    res.redirect(`${env.FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err) {
    next(err);
  }
}

export async function getSlackStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    const connection = await prisma.slackConnection.findUnique({
      where: { userId },
      select: { teamName: true, channelName: true, createdAt: true },
    });
    res.json({ connected: !!connection, connection });
  } catch (err) {
    next(err);
  }
}

export async function disconnectSlackHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    await prisma.slackConnection.deleteMany({ where: { userId } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
