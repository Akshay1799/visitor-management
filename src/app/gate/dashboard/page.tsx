'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { format, isToday } from 'date-fns';
import { Search } from 'lucide-react';
import { effClr, person } from '@/lib/rules';
import { useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';

export default function GateDashboard() {
  const db = useApp((s) => s), user = useUser()!, router = useRouter(), [q, setQ] = useState(''), [clock, setClock] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setClock(new Date()), 30000); return () => clearInterval(t); }, []);
  const g = user.assignedGateId!, gate = db.gates.find((x) => x.id === g)?.name;
  const stats: [string, number][] = [
    ['Entries today', db.sessions.filter((s) => s.entryGateId === g && isToday(new Date(s.entryTime))).length],
    ['Exits today', db.sessions.filter((s) => s.exitGateId === g && s.exitTime && isToday(new Date(s.exitTime))).length],
    ['Pending visitor checks', db.visits.filter((v) => v.registrationGateId === g && effClr(db.clearances.find((c) => c.subjectId === v.id)) === 'PENDING').length],
    ['Inside (entered here)', db.sessions.filter((s) => s.status === 'INSIDE' && s.entryGateId === g).length],
  ];
  const recent = db.sessions.flatMap((s) => [{ s, k: 'Entry', t: s.entryTime, ok: s.entryGateId === g }, ...(s.exitTime ? [{ s, k: 'Exit', t: s.exitTime, ok: s.exitGateId === g }] : [])]).filter((e) => e.ok).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 8);
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-semibold">{gate}</h1><p className="text-sub">{format(clock, 'EEE, dd MMM yyyy HH:mm')} · {user.fullName}</p></div>
      <form className="flex min-w-0 gap-2" onSubmit={(e) => { e.preventDefault(); router.push(`/gate/search?q=${encodeURIComponent(q)}`); }}>
        <input className="input h-12 min-w-0 text-base" aria-label="Search people" placeholder="Name, mobile, visitor ID, employee code, card number" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <button className="btn h-12 min-w-28 shrink-0"><Search size={16} />Search</button></form>
      <div className="flex flex-wrap gap-2"><Link className="btn h-11" href="/gate/register-visitor">Register visitor</Link><Link className="btn2 h-11" href="/gate/search">Verify / entry / exit</Link></div>
      <section className="panel grid grid-cols-2 md:grid-cols-4">{stats.map(([l, v]) => <div key={l} className="p-4"><div className="text-[26px] font-semibold">{v}</div><div className="text-[13px] text-sub">{l}</div></div>)}</section>
      <section className="panel overflow-x-auto"><h2 className="p-4 text-base font-semibold">Recent activity at this gate</h2>
        <table className="tbl"><tbody>{recent.map((e, i) => <tr key={i}><td>{person(db, e.s.subjectType, e.s.subjectId)?.name}</td><td>{e.k}</td><td>{format(new Date(e.t), 'dd MMM, HH:mm')}</td></tr>)}</tbody></table>
        {!recent.length && <p className="p-4 text-sub">No transactions at this gate yet.</p>}</section>
    </div>
  );
}
