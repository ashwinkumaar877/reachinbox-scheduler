"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const mockUpdateMany = vitest_1.vi.fn();
const mockFindUnique = vitest_1.vi.fn();
const mockUpdate = vitest_1.vi.fn();
vitest_1.vi.mock('../src/config/prisma', () => ({
    prisma: {
        email: {
            findUnique: mockFindUnique,
            updateMany: mockUpdateMany,
            update: mockUpdate,
        },
    },
}));
vitest_1.vi.mock('../src/services/smtp.service', () => ({
    sendEmail: vitest_1.vi.fn().mockResolvedValue({ messageId: 'test-id', previewUrl: 'http://test' }),
}));
vitest_1.vi.mock('../src/services/elasticsearch.service', () => ({
    indexEmail: vitest_1.vi.fn().mockResolvedValue(undefined),
}));
vitest_1.vi.mock('../src/services/rate-limit.service', () => ({
    checkHourlyRateLimit: vitest_1.vi.fn().mockResolvedValue({ allowed: true, current: 1, msUntilNextHour: 3600000 }),
    acquireMinDelay: vitest_1.vi.fn().mockResolvedValue({ acquired: true, remainingMs: 0 }),
}));
vitest_1.vi.mock('../src/queues/email.queue', () => ({
    getEmailQueue: vitest_1.vi.fn().mockReturnValue({ getJob: vitest_1.vi.fn().mockResolvedValue(null), add: vitest_1.vi.fn() }),
}));
vitest_1.vi.mock('../src/modules/slack/slack.service', () => ({
    notifySlackRateLimit: vitest_1.vi.fn().mockResolvedValue(undefined),
}));
(0, vitest_1.describe)('Email Processor Idempotency', () => {
    (0, vitest_1.beforeEach)(() => {
        vitest_1.vi.clearAllMocks();
    });
    (0, vitest_1.it)('skips processing if email is already sent', async () => {
        const { processEmail } = await Promise.resolve().then(() => __importStar(require('../src/services/email-processor.service')));
        const { sendEmail } = await Promise.resolve().then(() => __importStar(require('../src/services/smtp.service')));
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
        (0, vitest_1.expect)(sendEmail).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('skips if atomic claim fails (another worker already claimed it)', async () => {
        const { processEmail } = await Promise.resolve().then(() => __importStar(require('../src/services/email-processor.service')));
        const { sendEmail } = await Promise.resolve().then(() => __importStar(require('../src/services/smtp.service')));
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
        (0, vitest_1.expect)(sendEmail).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('sends email when successfully claimed', async () => {
        const { processEmail } = await Promise.resolve().then(() => __importStar(require('../src/services/email-processor.service')));
        const { sendEmail } = await Promise.resolve().then(() => __importStar(require('../src/services/smtp.service')));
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
        (0, vitest_1.expect)(sendEmail).toHaveBeenCalledOnce();
        (0, vitest_1.expect)(sendEmail).toHaveBeenCalledWith(vitest_1.expect.objectContaining({
            to: 'test@example.com',
            subject: 'Test',
        }));
    });
});
//# sourceMappingURL=idempotency.test.js.map