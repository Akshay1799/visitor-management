'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { DEMO_PASSWORD, PRODUCT, homeFor } from '@/config/app';
import { useReady } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';
import { useAuth } from '@/stores/auth-store';

const schema = z.object({ email: z.string().email('Enter a valid email address'), password: z.string().min(1, 'Password is required') });

export default function Login() {
  const ready = useReady(), router = useRouter(), users = useApp((s) => s.users), recordLogin = useApp((s) => s.recordLogin), login = useAuth((s) => s.login);
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [show, setShow] = useState(false), [err, setErr] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse({ email, password: pw });
    if (!p.success) return setErr(p.error.issues[0].message);
    const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || pw !== DEMO_PASSWORD) return setErr('Incorrect email or password.');
    if (u.status !== 'ACTIVE') return setErr('This account is inactive. Contact an administrator.');
    login(u.id);
    router.replace(homeFor(u));
    window.setTimeout(() => {
      const result = recordLogin(u.id);
      if (!result.ok) console.error(`Sign-in succeeded, but login activity could not be saved: ${result.msg}`);
    }, 0);
  };
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2 text-lg font-semibold text-primary"><ShieldCheck />{PRODUCT.name}</div>
        <form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
          <p className="text-sub">Sign in to the visitor, card and contractor manpower workspace.</p>
          <div><label className="label" htmlFor="email">Email</label><input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
          <div><label className="label" htmlFor="pw">Password</label>
            <div className="relative"><input id="pw" className="input pr-10" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
              <button type="button" className="absolute right-2 top-2.5 text-sub" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></div>
          {err && <p role="alert" className="text-[13px] text-bad">{err}</p>}
          <button className="btn w-full" disabled={!ready}>Sign in</button>
        </form>
        <details className="mt-4 text-[13px] text-sub"><summary className="cursor-pointer">Demo accounts (password {DEMO_PASSWORD})</summary>
          <ul className="mt-2 space-y-1">{users.map((u) => <li key={u.id}><button className="underline" onClick={() => { setEmail(u.email); setPw(DEMO_PASSWORD); }}>{u.email}</button> {u.status === 'INACTIVE' && '(inactive)'}</li>)}</ul>
          <p className="mt-2">Simulated sign-in for demonstration only; not production security.</p></details>
      </div>
    </div>
  );
}
