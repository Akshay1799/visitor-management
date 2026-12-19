'use client';
import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Status } from '@/components/status';
import { effClr, person } from '@/lib/rules';
import { useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';
import type { ClearanceStatus } from '@/types';

const TABS: (ClearanceStatus | 'ALL')[] = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'ALL'];
export default function Safety() {
  const db = useApp((s) => s), user = useUser()!, decide = useApp((s) => s.decideClearance);
  const [tab, setTab] = useState<ClearanceStatus | 'ALL'>('PENDING'), [q, setQ] = useState(''), [rem, setRem] = useState<Record<string, string>>({}), [page, setPage] = useState(0);
  const rows = db.clearances.filter((c) => (tab === 'ALL' || effClr(c) === tab) && c.status !== 'NOT_REQUIRED')
    .map((c) => ({ c, p: person(db, c.subjectType, c.subjectId) })).filter((r) => r.p && `${r.p.name} ${r.p.code}`.toLowerCase().includes(q.toLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / 15)), cur = Math.min(page, pages - 1);
  const act = (id: string, s: 'APPROVED' | 'REJECTED') => { const r = decide(user, id, s, rem[id] ?? ''); r.ok ? toast.success(s === 'APPROVED' ? 'Safety clearance approved' : 'Safety clearance rejected') : toast.error(r.msg); };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Safety &amp; Clearance</h1>
      <div className="flex flex-wrap gap-2" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setPage(0); }} className={tab === t ? 'btn' : 'btn2'}>{t.charAt(0) + t.slice(1).toLowerCase()}{t === 'PENDING' && ` (${db.clearances.filter((c) => effClr(c) === 'PENDING').length})`}</button>)}
        <input className="input ml-auto w-64" placeholder="Search name or ID" aria-label="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} /></div>
      <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>Person</th><th>Category</th><th>ID</th><th>Status</th><th>Valid until</th><th>Remarks</th><th>Actions</th></tr></thead>
        <tbody>{rows.slice(cur * 15, cur * 15 + 15).map(({ c, p }) => (
          <tr key={c.id}><td>{p!.name}</td><td>{p!.category.replace('_', ' ').toLowerCase()}</td><td>{p!.code}</td><td><Status s={effClr(c)} /></td><td>{c.validUntil ? format(new Date(c.validUntil), 'dd MMM yyyy') : '-'}</td>
            <td><input className="input h-9 w-48" aria-label={`Remarks for ${p!.name}`} placeholder={c.remarks || 'Remarks'} value={rem[c.id] ?? ''} onChange={(e) => setRem({ ...rem, [c.id]: e.target.value })} /></td>
            <td className="space-x-2"><button className="btn h-9" onClick={() => act(c.id, 'APPROVED')}>Approve</button><button className="btn2 h-9" onClick={() => act(c.id, 'REJECTED')}>Reject</button></td></tr>))}</tbody></table>
        {!rows.length && <p className="p-6 text-sub">No clearances match this view.</p>}</div>
      <div className="flex flex-wrap items-center gap-3 text-[13px]"><button className="btn2 h-9" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button>Page {cur + 1} of {pages} · {rows.length} records<button className="btn2 h-9" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button></div>
    </div>
  );
}
