'use client';
import { useEffect, useState } from 'react';
import { startSync, useApp } from '@/stores/app-store';
import { useAuth } from '@/stores/auth-store';

/** Hydrates both stores on the client (avoids SSR mismatches) and starts cross-tab sync. */
export function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    useAuth.persist.rehydrate();
    useApp.persist.rehydrate();
    setReady(true);
    return startSync();
  }, []);
  return ready;
}
export function useUser() {
  const id = useAuth((s) => s.userId);
  return useApp((s) => s.users.find((u) => u.id === id));
}
