import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUpdateMany = vi.fn();
const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();

vi.mock('../src/config/prisma', () => ({
  prisma: {
    email: {
      findUnique: mockFindUnique,
      updateMany: mockUpdateMany,
      update: mockUpdate,
    },
  },
}));

vi.mock('../src/services/smtp.service', () => ({
  sendEmail: vi.fn().mockResolvedValue({ messageId: 'test-id', previewUrl: 'http://test' }),
}));

vi.mock('../src/services/elasticsearch.service', () => ({
  indexEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/services/rate-limit.service', () => ({
  checkHourlyRateLimit: vi.fn().mockResolvedValue({ allowed: true, current: 1, msUntilNextHour: 3600000 }),
  acquireMinDelay: vi.fn().mockResolvedValue({ acquired: true, remainingMs: 0 }),
}));

vi.mock('../src/queues/email.queue', () => ({
  getEmailQueue: vi.fn().mockReturnValue({ getJob: vi.fn().mockResolvedValue(null), add: vi.fn() }),
}));

vi.mock('../src/modules/slack/slack.service', () => ({
  notifySlackRateLimit: vi.fn().mockResolvedValue(undefined),
}));

describe('Email Processor Idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('skips processing if email is already sent', async () => {
    const { processEmail } = await import('../src/services/email-processor.service');
    const { sendEmail } = await import('../src/services/smtp.service');

    mockFindUnique.mockResolvedValue({
      id: 'email-1',
      status: 'sent',
      userId: 'user-1',
      senderId: 'sender-1',
      recipient: 'test@example.com',
      subject: 'Test',
      body: 'Hello',
      scheduledAt: new Date(),
      sender: { email: 'from@example.com', name: 'Test Sender' },
      user: { id: 'user-1' },
    });

    await processEmail('email-1');

    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('skips if atomic claim fails (another worker already claimed it)', async () => {
    const { processEmail } = await import('../src/services/email-processor.service');
    const { sendEmail } = await import('../src/services/smtp.service');

    mockFindUnique.mockResolvedValue({
      id: 'email-2',
      status: 'scheduled',
      userId: 'user-1',
      senderId: 'sender-1',
      recipient: 'test@example.com',
      subject: 'Test',
      body: 'Hello',
      scheduledAt: new Date(),
      sender: { email: 'from@example.com', name: 'Test Sender' },
      user: { id: 'user-1' },
    });

    mockUpdateMany.mockResolvedValue({ count: 0 });

    await processEmail('email-2');

    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('sends email when successfully claimed', async () => {
    const { processEmail } = await import('../src/services/email-processor.service');
    const { sendEmail } = await import('../src/services/smtp.service');

    mockFindUnique.mockResolvedValue({
      id: 'email-3',
      status: 'scheduled',
      userId: 'user-1',
      senderId: 'sender-1',
      recipient: 'test@example.com',
      subject: 'Test',
      body: 'Hello',
      scheduledAt: new Date(),
      sender: { email: 'from@example.com', name: 'Test Sender' },
      user: { id: 'user-1' },
    });

    mockUpdateMany.mockResolvedValue({ count: 1 });
    mockUpdate.mockResolvedValue({
      id: 'email-3',
      status: 'sent',
      sentAt: new Date(),
      userId: 'user-1',
      senderId: 'sender-1',
      recipient: 'test@example.com',
      subject: 'Test',
      body: 'Hello',
      scheduledAt: new Date(),
      createdAt: new Date(),
    });

    await processEmail('email-3');

    expect(sendEmail).toHaveBeenCalledOnce();
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'test@example.com',
      subject: 'Test',
    }));
  });
});
