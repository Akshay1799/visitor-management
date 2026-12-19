'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { homeFor } from '@/config/app';
import { useReady, useUser } from '@/hooks/use-session';

export default function RootPage() {
  const ready = useReady();
  const user = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    router.replace(user?.status === 'ACTIVE' ? homeFor(user) : '/login');
  }, [ready, user, router]);

  return <div className="flex min-h-screen items-center justify-center p-8 text-sub" role="status" aria-live="polite">Loading…</div>;
}
