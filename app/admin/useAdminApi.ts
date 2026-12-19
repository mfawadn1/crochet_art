'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Notify } from './types';

/**
 * Sends a request to an admin API route, shows a toast and reloads the
 * page data on success. Returns the JSON response (or null on failure).
 */
export function useAdminApi(notify: Notify) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startTransition] = useTransition();

  const call = async (
    url: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown,
    successMessage?: string,
  ): Promise<Record<string, unknown> | null> => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.status === 401) {
        notify('Session expired. Please log in again.', 'error');
        router.push('/admin/login');
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) throw new Error(data.error || 'Something went wrong');
      if (successMessage) notify(successMessage);
      startTransition(() => router.refresh());
      return data;
    } catch (e) {
      notify((e as Error).message, 'error');
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { call, busy: busy || refreshing };
}
