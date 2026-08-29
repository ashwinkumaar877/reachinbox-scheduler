export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export interface Sender {
  id: string;
  email: string;
  name: string;
  smtpHost: string;
  smtpPort: number;
  createdAt: string;
}

export type EmailStatus = 'scheduled' | 'processing' | 'sent' | 'failed';

export interface Email {
  id: string;
  recipient: string;
  subject: string;
  scheduledAt: string;
  sentAt?: string;
  status: EmailStatus;
  attempts: number;
  sender?: {
    email: string;
    name: string;
  };
}

export interface ScheduleEmailRequest {
  subject: string;
  body: string;
  startTime: string;
  delayMs: number;
  hourlyLimit: number;
  senderId: string;
  recipients: string[];
}

export interface ScheduleEmailResponse {
  success: boolean;
  scheduled: number;
  invalid: number;
  emailIds: string[];
  invalidAddresses: string[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface PaginatedEmails {
  emails: Email[];
  pagination: Pagination;
}

export interface SlackStatus {
  connected: boolean;
  connection?: {
    teamName: string;
    channelName?: string;
    createdAt: string;
  };
}

export interface ApiError {
  error: string;
  details?: Record<string, string[]>;
}
