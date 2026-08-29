import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';

const createSenderSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  smtpHost: z.string().min(1),
  smtpPort: z.number().int().min(1).max(65535),
  smtpUser: z.string().min(1),
  smtpPassword: z.string().min(1),
});

export async function listSendersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.session.userId!;
    const senders = await prisma.sender.findMany({
      where: { userId },
      select: { id: true, email: true, name: true, smtpHost: true, smtpPort: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ senders });
  } catch (err) {
    next(err);
  }
}

export async function createSenderHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.session.userId!;
    const data = createSenderSchema.parse(req.body);
    const sender = await prisma.sender.create({
      data: { ...data, userId },
      select: { id: true, email: true, name: true, smtpHost: true, smtpPort: true, createdAt: true },
    });
    res.status(201).json({ sender });
  } catch (err) {
    next(err);
  }
}

export async function deleteSenderHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.session.userId!;
    const { id } = req.params;
    const sender = await prisma.sender.findFirst({ where: { id, userId } });
    if (!sender) throw new AppError('Sender not found', 404);
    await prisma.sender.delete({ where: { id } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
