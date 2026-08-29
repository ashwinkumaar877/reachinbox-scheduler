import { useState, useCallback } from 'react';
import { emailsApi } from '../api/emails.api';
import type { Email, Pagination } from '../types';

interface UseEmailsResult {
  emails: Email[];
  pagination: Pagination | null;
  loading: boolean;
  error: string | null;
  fetch: (page?: number) => Promise<void>;
}

export function useScheduledEmails(): UseEmailsResult {
  const [emails, setEmails] = useState<Email[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const data = await emailsApi.getScheduled(page);
      setEmails(data.emails);
      setPagination(data.pagination);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load emails');
    } finally {
      setLoading(false);
    }
  }, []);

  return { emails, pagination, loading, error, fetch };
}

export function useSentEmails(): UseEmailsResult {
  const [emails, setEmails] = useState<Email[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const data = await emailsApi.getSent(page);
      setEmails(data.emails);
      setPagination(data.pagination);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load emails');
    } finally {
      setLoading(false);
    }
  }, []);

  return { emails, pagination, loading, error, fetch };
}
