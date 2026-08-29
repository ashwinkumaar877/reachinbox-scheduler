import client from './client';
import type { User } from '../types';

export const authApi = {
  getMe: async (): Promise<User> => {
    const { data } = await client.get<User>('/auth/me');
    return data;
  },
  logout: async (): Promise<void> => {
    await client.post('/auth/logout');
  },
  loginWithGoogle: (): void => {
    window.location.href = '/api/auth/google';
  },
};
