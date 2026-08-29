import client from './client';
import type { Sender } from '../types';

export interface CreateSenderData {
  email: string;
  name: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
}

export const sendersApi = {
  list: async (): Promise<Sender[]> => {
    const { data } = await client.get<{ senders: Sender[] }>('/senders');
    return data.senders;
  },
  create: async (data: CreateSenderData): Promise<Sender> => {
    const { data: res } = await client.post<{ sender: Sender }>('/senders', data);
    return res.sender;
  },
  delete: async (id: string): Promise<void> => {
    await client.delete(`/senders/${id}`);
  },
};
