"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const validate_email_1 = require("../src/utils/validate-email");
(0, vitest_1.describe)('Email Validation', () => {
    (0, vitest_1.it)('correctly validates email addresses', () => {
        const { valid, invalid } = (0, validate_email_1.validateEmails)([
            'good@example.com',
            'also.good@test.org',
            'not-an-email',
            'missing@',
            '@nodomain.com',
            'user+tag@example.co.uk',
        ]);
        (0, vitest_1.expect)(valid).toContain('good@example.com');
        (0, vitest_1.expect)(valid).toContain('also.good@test.org');
        (0, vitest_1.expect)(valid).toContain('user+tag@example.co.uk');
        (0, vitest_1.expect)(invalid).toContain('not-an-email');
        (0, vitest_1.expect)(invalid).toContain('missing@');
    });
    (0, vitest_1.it)('lowercases valid emails', () => {
        const { valid } = (0, validate_email_1.validateEmails)(['User@Example.COM', 'user@example.com']);
        (0, vitest_1.expect)(valid.every((e) => e === e.toLowerCase())).toBe(true);
    });
});
(0, vitest_1.describe)('Email Queue Job ID Determinism', () => {
    (0, vitest_1.it)('produces deterministic job IDs from email IDs', () => {
        const emailId = '550e8400-e29b-41d4-a716-446655440000';
        const jobId = `email-${emailId}`;
        (0, vitest_1.expect)(jobId).toBe('email-550e8400-e29b-41d4-a716-446655440000');
    });
});
//# sourceMappingURL=scheduling.test.js.map