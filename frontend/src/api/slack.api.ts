import client from './client';
import type { SlackStatus } from '../types';

export const slackApi = {
  getStatus: async (): Promise<SlackStatus> => {
    const { data } = await client.get<SlackStatus>('/slack/status');
    return data;
  },
  connect: (): void => {
    window.location.href = '/api/slack/connect';
  },
  disconnect: async (): Promise<void> => {
    await client.post('/slack/disconnect');
  },
};
