import client from './client';
import type { PaginatedEmails, ScheduleEmailRequest, ScheduleEmailResponse, Email } from '../types';

export const emailsApi = {
  schedule: async (data: ScheduleEmailRequest): Promise<ScheduleEmailResponse> => {
    const { data: res } = await client.post<ScheduleEmailResponse>('/emails/schedule', data);
    return res;
  },
  getScheduled: async (page = 1, limit = 20): Promise<PaginatedEmails> => {
    const { data } = await client.get<PaginatedEmails>('/emails/scheduled', { params: { page, limit } });
    return data;
  },
  getSent: async (page = 1, limit = 20): Promise<PaginatedEmails> => {
    const { data } = await client.get<PaginatedEmails>('/emails/sent', { params: { page, limit } });
    return data;
  },
  search: async (q: string, page = 1, limit = 20): Promise<{ emails: Email[]; total: number }> => {
    const { data } = await client.get('/emails/search', { params: { q, page, limit } });
    return data;
  },
  getById: async (id: string): Promise<Email> => {
    const { data } = await client.get<{ email: Email }>(`/emails/${id}`);
    return data.email;
  },
};
