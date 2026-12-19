'use client';
import { useState } from 'react';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Status } from '@/components/status';
import { downloadCsv } from '@/lib/csv';
import { person } from '@/lib/rules';
import { useApp } from '@/stores/app-store';

export default function GateActivity() {
  const db = useApp((s) => s);
  const [gate, setGate] = useState('all'), [tab, setTab] = useState<'all' | 'inside'>('all'), [q, setQ] = useState(''), [page, setPage] = useState(0);
  const gn = (id: string | null) => db.gates.find((g) => g.id === id)?.name ?? '-';
  const rows = db.sessions.filter((s) => (gate === 'all' || s.entryGateId === gate || s.exitGateId === gate) && (tab === 'all' || s.status === 'INSIDE'))
    .map((s) => ({ s, p: person(db, s.subjectType, s.subjectId) })).filter((r) => r.p && `${r.p.name} ${r.p.code}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.s.entryTime.localeCompare(a.s.entryTime));
  const pages = Math.max(1, Math.ceil(rows.length / 15)), cur = Math.min(page, pages - 1);
  const exportCsv = () => { downloadCsv(`gate-activity-${format(new Date(), 'yyyyMMdd-HHmm')}.csv`, [['Name', 'ID', 'Category', 'Entry gate', 'Entry time', 'Exit gate', 'Exit time', 'Status', 'Entry by', 'Exit by'],
    ...rows.map(({ s, p }) => [p!.name, p!.code, p!.category, gn(s.entryGateId), s.entryTime, gn(s.exitGateId), s.exitTime ?? '', s.status, s.entryBy, s.exitBy ?? ''])]); toast.success('Report exported'); };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Gate Activity</h1>
      <div className="flex flex-wrap gap-2">
        <button className={tab === 'all' ? 'btn' : 'btn2'} onClick={() => { setTab('all'); setPage(0); }}>All transactions</button>
        <button className={tab === 'inside' ? 'btn' : 'btn2'} onClick={() => { setTab('inside'); setPage(0); }}>Currently inside ({db.sessions.filter((s) => s.status === 'INSIDE').length})</button>
        <select aria-label="Gate" className="input w-36" value={gate} onChange={(e) => { setGate(e.target.value); setPage(0); }}><option value="all">All Gates</option>{db.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <input className="input w-56" aria-label="Search" placeholder="Search name or ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <button className="btn2 ml-auto" onClick={exportCsv}><Download size={14} />Export CSV</button>
      </div>
      <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>Person</th><th>ID</th><th>Category</th><th>Entry</th><th>Exit</th><th>Status</th><th>{tab === 'inside' ? 'Time inside' : 'Recorded by'}</th></tr></thead>
        <tbody>{rows.slice(cur * 15, cur * 15 + 15).map(({ s, p }) => <tr key={s.id}><td>{p!.name}</td><td>{p!.code}</td><td>{p!.category.replace('_', ' ').toLowerCase()}</td>
          <td>{gn(s.entryGateId)} · {format(new Date(s.entryTime), 'dd MMM HH:mm')}</td><td>{s.exitTime ? `${gn(s.exitGateId)} · ${format(new Date(s.exitTime), 'dd MMM HH:mm')}` : '-'}</td><td><Status s={s.status} /></td>
          <td>{tab === 'inside' ? formatDistanceToNowStrict(new Date(s.entryTime)) : s.entryBy}</td></tr>)}</tbody></table>
        {!rows.length && <p className="p-6 text-sub">No matching transactions.</p>}</div>
      <div className="flex flex-wrap items-center gap-3 text-[13px]"><button className="btn2 h-9" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button>Page {cur + 1} of {pages} · {rows.length} records<button className="btn2 h-9" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button></div>
    </div>
  );
}
