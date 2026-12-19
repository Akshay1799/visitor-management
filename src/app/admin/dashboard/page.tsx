'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { format, isToday } from 'date-fns';
import { Status } from '@/components/status';
import { effCard, effClr, person } from '@/lib/rules';
import { useApp } from '@/stores/app-store';

export default function AdminDashboard() {
  const db = useApp((s) => s);
  const [gate, setGate] = useState('all');
  const m = useMemo(() => {
    const g = (id: string) => gate === 'all' || id === gate;
    const inside = db.sessions.filter((s) => s.status === 'INSIDE' && g(s.entryGateId));
    const pending = db.clearances.filter((c) => effClr(c) === 'PENDING').length;
    const events = db.sessions.flatMap((s) => [{ s, kind: 'Entry', t: s.entryTime, gate: s.entryGateId, by: s.entryBy }, ...(s.exitTime ? [{ s, kind: 'Exit', t: s.exitTime, gate: s.exitGateId!, by: s.exitBy! }] : [])]).filter((e) => g(e.gate));
    return {
      rows: [
        ['Visitors registered today', db.visits.filter((v) => isToday(new Date(v.createdAt)) && g(v.registrationGateId)).length],
        ['Currently inside', inside.length],
        ['Entries today', events.filter((e) => e.kind === 'Entry' && isToday(new Date(e.t))).length],
        ['Exits today', events.filter((e) => e.kind === 'Exit' && isToday(new Date(e.t))).length],
        ['Pending safety clearances', pending],
        ['Contractor workers inside', inside.filter((s) => s.subjectType === 'PERSONNEL' && person(db, 'PERSONNEL', s.subjectId)?.category === 'CONTRACTOR_WORKER').length],
      ] as [string, number][],
      second: [
        ['Green Card holders', db.cards.filter((c) => c.cardCategory === 'GREEN').length], ['White Card holders', db.cards.filter((c) => c.cardCategory === 'WHITE').length],
        ['Active personnel', db.personnel.filter((p) => p.status === 'ACTIVE').length], ['Active contractors', db.contractors.filter((c) => c.status === 'ACTIVE').length],
        ['Expired cards', db.cards.filter((c) => effCard(c) === 'EXPIRED').length], ['Suspended cards', db.cards.filter((c) => c.status === 'SUSPENDED').length],
      ] as [string, number][],
      recent: events.sort((a, b) => b.t.localeCompare(a.t)).slice(0, 10),
    };
  }, [db, gate]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div><h1 className="text-2xl font-semibold">Operations Overview</h1><p className="text-sub">{format(new Date(), 'EEEE, dd MMM yyyy')} · {gate === 'all' ? 'All gates' : db.gates.find((x) => x.id === gate)?.name}</p></div>
        <select aria-label="Gate filter" className="input ml-auto w-36" value={gate} onChange={(e) => setGate(e.target.value)}><option value="all">All Gates</option>{db.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>
      <section className="panel grid grid-cols-2 divide-line md:grid-cols-3 xl:grid-cols-6 xl:divide-x" aria-label="Key metrics">
        {m.rows.map(([l, v]) => <div key={l} className="border-b border-line p-4 xl:border-b-0"><div className="text-[26px] font-semibold">{v}</div><div className="text-[13px] text-sub">{l}</div></div>)}
      </section>
      <section className="panel grid grid-cols-2 gap-4 p-4 md:grid-cols-6">{m.second.map(([l, v]) => <div key={l}><div className="text-lg font-semibold">{v}</div><div className="text-[12px] text-sub">{l}</div></div>)}</section>
      <section className="panel overflow-x-auto"><h2 className="p-4 text-base font-semibold">Recent activity</h2>
        <table className="tbl"><thead><tr><th>Person</th><th>Category</th><th>Gate</th><th>Action</th><th>Time</th><th>Recorded by</th></tr></thead>
          <tbody>{m.recent.map((e, i) => { const p = person(db, e.s.subjectType, e.s.subjectId); return <tr key={i}><td>{p?.name}</td><td>{p?.category.replace('_', ' ').toLowerCase()}</td><td>{db.gates.find((g) => g.id === e.gate)?.name}</td><td>{e.kind}</td><td>{format(new Date(e.t), 'dd MMM, HH:mm')}</td><td>{e.by}</td></tr>; })}</tbody></table>
        {!m.recent.length && <p className="p-4 text-sub">No transactions for this gate yet.</p>}
      </section>
      <section className="panel p-4"><h2 className="mb-2 text-base font-semibold">Needs attention</h2>
        <Link className="underline" href="/admin/safety-clearance">{m.rows[4][1]} safety clearances pending approval</Link> · <Status s="EXPIRED" /> {m.second[4][1]} cards · <Status s="SUSPENDED" /> {m.second[5][1]} cards</section>
    </div>
  );
}
