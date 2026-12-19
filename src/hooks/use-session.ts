'use client';
import { useEffect, useState } from 'react';
import { startSync, useApp } from '@/stores/app-store';
import { useAuth } from '@/stores/auth-store';

let clientInitialization: Promise<void> | null = null;

function initializeClientState() {
  if (!clientInitialization) {
    clientInitialization = Promise.all([
      Promise.resolve(useAuth.persist.rehydrate()),
      Promise.resolve(useApp.persist.rehydrate()),
    ]).then(() => {
      startSync();
    });
  }
  return clientInitialization;
}

/** Hydrates persisted stores once per page load and starts cross-tab sync. */
export function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    void initializeClientState().then(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);
  return ready;
}
export function useUser() {
  const id = useAuth((s) => s.userId);
  return useApp((s) => s.users.find((u) => u.id === id));
}
