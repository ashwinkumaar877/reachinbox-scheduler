import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { addEmailJob } from '../../queues/email.queue';
import { indexEmail, searchEmails } from '../../services/elasticsearch.service';
import { AppError } from '../../utils/errors';
import { validateEmails } from '../../utils/validate-email';

const scheduleSchema = z.object({
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Body is required'),
  startTime: z.string().datetime({ message: 'Invalid startTime' }),
  delayMs: z.number().int().positive('delayMs must be positive'),
  hourlyLimit: z.number().int().positive('hourlyLimit must be positive'),
  senderId: z.string().uuid('Invalid senderId'),
  recipients: z.array(z.string()).min(1, 'At least one recipient required'),
});

export async function scheduleEmailsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    const data = scheduleSchema.parse(req.body);

    const sender = await prisma.sender.findFirst({
      where: { id: data.senderId, userId },
    });
    if (!sender) throw new AppError('Sender not found or not owned by user', 404);

    const startTime = new Date(data.startTime);
    if (startTime <= new Date()) {
      throw new AppError('startTime must be in the future', 400);
    }

    const { valid, invalid } = validateEmails(data.recipients);
    if (valid.length === 0) {
      throw new AppError('No valid email addresses provided', 400);
    }

    const baseDelay = startTime.getTime() - Date.now();
    const createdEmails: string[] = [];

    for (let i = 0; i < valid.length; i++) {
      const recipient = valid[i];
      const jobDelay = baseDelay + i * data.delayMs;

      const email = await prisma.email.create({
        data: {
          userId,
          senderId: data.senderId,
          recipient,
          subject: data.subject,
          body: data.body,
          scheduledAt: new Date(Date.now() + jobDelay),
          status: 'scheduled',
          bullJobId: `email-temp-${Date.now()}-${i}`,
        },
      });

      const jobId = `email-${email.id}`;

      await prisma.email.update({
        where: { id: email.id },
        data: { bullJobId: jobId },
      });

      await addEmailJob(email.id, jobDelay);
      createdEmails.push(email.id);

      indexEmail({
        id: email.id,
        userId: email.userId,
        senderId: email.senderId,
        recipient: email.recipient,
        subject: email.subject,
        body: email.body,
        status: 'scheduled',
        scheduledAt: email.scheduledAt.toISOString(),
        createdAt: email.createdAt.toISOString(),
      }).catch((err) => console.warn('[ES] Index failed:', (err as Error).message));
    }

    res.status(201).json({
      success: true,
      scheduled: createdEmails.length,
      invalid: invalid.length,
      emailIds: createdEmails,
      invalidAddresses: invalid,
    });
  } catch (err) {
    next(err);
  }
}

export async function getScheduledEmailsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [emails, total] = await Promise.all([
      prisma.email.findMany({
        where: { userId, status: { in: ['scheduled', 'processing'] } },
        select: {
          id: true,
          recipient: true,
          subject: true,
          scheduledAt: true,
          status: true,
          attempts: true,
          sender: { select: { email: true, name: true } },
        },
        orderBy: { scheduledAt: 'asc' },
        skip,
        take: limit,
      }),
      prisma.email.count({
        where: { userId, status: { in: ['scheduled', 'processing'] } },
      }),
    ]);

    res.json({
      emails,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getSentEmailsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [emails, total] = await Promise.all([
      prisma.email.findMany({
        where: { userId, status: { in: ['sent', 'failed'] } },
        select: {
          id: true,
          recipient: true,
          subject: true,
          scheduledAt: true,
          sentAt: true,
          status: true,
          sender: { select: { email: true, name: true } },
        },
        orderBy: { sentAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.email.count({
        where: { userId, status: { in: ['sent', 'failed'] } },
      }),
    ]);

    res.json({
      emails,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function searchEmailsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ emails: [], total: 0 });
      return;
    }
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 20);

    const { hits, total } = await searchEmails(userId, q, page, limit);
    res.json({ emails: hits, total, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
}

export async function getEmailByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.session.userId!;
    const { id } = req.params;
    const email = await prisma.email.findFirst({
      where: { id, userId },
      include: { sender: { select: { email: true, name: true } } },
    });
    if (!email) throw new AppError('Email not found', 404);
    res.json({ email });
  } catch (err) {
    next(err);
  }
}
