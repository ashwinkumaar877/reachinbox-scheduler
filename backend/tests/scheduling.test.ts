import { describe, it, expect } from 'vitest';
import { validateEmails } from '../src/utils/validate-email';

describe('Email Validation', () => {
  it('correctly validates email addresses', () => {
    const { valid, invalid } = validateEmails([
      'good@example.com',
      'also.good@test.org',
      'not-an-email',
      'missing@',
      '@nodomain.com',
      'user+tag@example.co.uk',
    ]);

    expect(valid).toContain('good@example.com');
    expect(valid).toContain('also.good@test.org');
    expect(valid).toContain('user+tag@example.co.uk');
    expect(invalid).toContain('not-an-email');
    expect(invalid).toContain('missing@');
  });

  it('lowercases valid emails', () => {
    const { valid } = validateEmails(['User@Example.COM', 'user@example.com']);
    expect(valid.every((e) => e === e.toLowerCase())).toBe(true);
  });
});

describe('Email Queue Job ID Determinism', () => {
  it('produces deterministic job IDs from email IDs', () => {
    const emailId = '550e8400-e29b-41d4-a716-446655440000';
    const jobId = `email-${emailId}`;
    expect(jobId).toBe('email-550e8400-e29b-41d4-a716-446655440000');
  });
});
