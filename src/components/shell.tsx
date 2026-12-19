'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { Toaster } from 'sonner';
import { PRODUCT, homeFor } from '@/config/app';
import { useReady, useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';
import { useAuth } from '@/stores/auth-store';
import type { Role } from '@/types';

export interface NavItem { href: string; label: string; icon: React.ReactNode; }

export function Shell({ nav, roles, children }: { nav: NavItem[]; roles: Role[]; children: React.ReactNode }) {
  const ready = useReady(), user = useUser(), router = useRouter(), path = usePathname(), logout = useAuth((s) => s.logout);
  const gate = useApp((s) => s.gates.find((g) => g.id === user?.assignedGateId));
  const [open, setOpen] = useState(false);
  const allowed = !!user && user.status === 'ACTIVE' && roles.includes(user.role);
  useEffect(() => {
    if (!ready) return;
    if (!user || user.status !== 'ACTIVE') router.replace('/login');
    else if (!allowed) router.replace(homeFor(user));
  }, [ready, user, allowed, router]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);
  useEffect(() => setOpen(false), [path]);
  if (!ready || !allowed || !user) return <div className="p-8 text-sub" role="status">Loading…</div>;
  return (
    <div className="flex min-h-screen">
      <aside id="app-navigation" className={`fixed inset-y-0 left-0 z-30 flex w-60 flex-col bg-side text-slate-200 transition-transform md:static md:translate-x-0 ${open ? '' : '-translate-x-full'}`}>
        <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4 font-semibold text-white"><ShieldCheck size={18} />{PRODUCT.name}</div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={`flex h-10 items-center gap-3 rounded-md px-3 text-[13px] ${path.startsWith(n.href) ? 'bg-white/10 font-medium text-white shadow-[inset_3px_0_0_#60A5FA]' : 'hover:bg-white/5'}`}>{n.icon}{n.label}</Link>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3 text-[13px]">
          <div className="font-medium text-white">{user.fullName}</div>
          <div className="mb-2 text-slate-400">{user.role.replace('_', ' ').toLowerCase()}{gate ? ` · ${gate.name}` : ''}</div>
          <button className="flex items-center gap-2 text-slate-300 hover:text-white" onClick={() => { logout(); router.replace('/login'); }}><LogOut size={14} />Log out</button>
        </div>
      </aside>
      {open && <button type="button" className="fixed inset-0 z-20 cursor-default bg-black/40 md:hidden" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center gap-3 border-b border-line bg-white px-4">
          <button type="button" className="md:hidden" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="app-navigation" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          {gate && <span className="rounded bg-primary px-2 py-0.5 text-xs font-medium text-white">{gate.name}</span>}
          <span className="ml-auto rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-warn">Demo environment</span>
        </header>
        <main className="min-w-0 p-4 md:p-6">{children}</main>
      </div>
      <Toaster position="top-right" richColors />
    </div>
  );
}
