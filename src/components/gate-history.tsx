'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Status } from '@/components/status';
import { useUser } from '@/hooks/use-session';
import { person } from '@/lib/rules';
import { useApp } from '@/stores/app-store';

type ActivityTab = 'ALL' | 'ENTRIES' | 'EXITS' | 'INSIDE';

export function GateHistory() {
  const db = useApp((s) => s), user = useUser()!;
  const [tab, setTab] = useState<ActivityTab>('ALL'), [query, setQuery] = useState('');
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [page, setPage] = useState(0);
  const gateId = user.assignedGateId!;
  const rows = useMemo(() => db.sessions.filter((session) => {
    const enteredHere = session.entryGateId === gateId, exitedHere = session.exitGateId === gateId;
    if (tab === 'INSIDE' && (!enteredHere || session.status !== 'INSIDE')) return false;
    if (tab === 'ENTRIES' && !enteredHere) return false;
    if (tab === 'EXITS' && !exitedHere) return false;
    if (tab === 'ALL' && !enteredHere && !exitedHere) return false;
    const date = tab === 'EXITS' ? session.exitTime : session.entryTime;
    if (from && (!date || date.slice(0, 10) < from)) return false;
    if (to && (!date || date.slice(0, 10) > to)) return false;
    const p = person(db, session.subjectType, session.subjectId);
    const search = `${p?.name ?? ''} ${p?.code ?? ''} ${p?.category ?? ''}`.toLowerCase();
    return search.includes(query.trim().toLowerCase());
  }).sort((a, b) => b.entryTime.localeCompare(a.entryTime)), [db, gateId, tab, query, from, to]);
  const pageSize = 20, pages = Math.max(1, Math.ceil(rows.length / pageSize)), current = Math.min(page, pages - 1);
  const visible = rows.slice(current * pageSize, (current + 1) * pageSize);
  const gateName = (id: string | null) => db.gates.find((g) => g.id === id)?.name ?? '—';

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Gate Transaction History</h1><p className="mt-1 text-sm text-sub">Transactions involving {gateName(gateId)}. Cross-gate exits are shown at the gate where the exit was recorded.</p></div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Transaction type">
      {([['ALL', 'All gate activity'], ['ENTRIES', 'Entries'], ['EXITS', 'Exits'], ['INSIDE', 'Currently inside']] as const).map(([value, label]) =>
        <button key={value} className={tab === value ? 'btn' : 'btn2'} type="button" role="tab" aria-selected={tab === value} onClick={() => { setTab(value); setPage(0); }}>{label}</button>)}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div><label className="label" htmlFor="gate-search">Search person</label><input id="gate-search" className="input" placeholder="Name, category or ID" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} /></div>
      <div><label className="label" htmlFor="gate-from">From</label><input id="gate-from" className="input" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></div>
      <div><label className="label" htmlFor="gate-to">To</label><input id="gate-to" className="input" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></div>
    </div>
    <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>Person</th><th>Category</th><th>ID</th><th>Entry gate / time</th><th>Exit gate / time</th><th>Status</th><th>Recorded by</th><th>Action</th></tr></thead>
      <tbody>{visible.map((session) => {
        const p = person(db, session.subjectType, session.subjectId);
        const key = session.subjectType === 'VISITOR' ? db.visits.find((v) => v.id === session.subjectId)?.visitorId : session.subjectId;
        const visitor = session.subjectType === 'VISITOR' ? db.visitors.find((v) => v.id === key) : undefined;
        const code = visitor?.visitorCode ?? (session.subjectType === 'PERSONNEL' ? db.personnel.find((x) => x.id === key)?.personnelCode : undefined) ?? p?.code ?? '';
        return <tr key={session.id}><td className="font-medium">{p?.name ?? 'Unknown'}</td><td>{p?.category.replace(/_/g, ' ').toLowerCase() ?? '—'}</td><td>{code}</td>
          <td>{gateName(session.entryGateId)}<div className="text-xs text-sub">{format(new Date(session.entryTime), 'dd MMM yyyy, HH:mm')}</div></td>
          <td>{session.exitTime ? <>{gateName(session.exitGateId)}<div className="text-xs text-sub">{format(new Date(session.exitTime), 'dd MMM yyyy, HH:mm')}</div></> : '—'}</td>
          <td><Status s={session.status} /></td><td>{tab === 'EXITS' ? session.exitBy ?? '—' : session.entryBy}</td>
          <td>{session.status === 'INSIDE' && code ? <Link className="btn2 inline-flex h-9 items-center px-3 text-[13px]" href={`/gate/search?q=${encodeURIComponent(code)}`}>Verify exit</Link> : '—'}</td>
        </tr>;
      })}</tbody>
    </table>{!visible.length && <p className="p-6 text-sm text-sub">No transactions match this gate and filter set.</p>}</div>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button className="btn2 h-9" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {pages} · {rows.length} records</span>
      <button className="btn2 h-9" type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
    </div>
  </div>;
}
