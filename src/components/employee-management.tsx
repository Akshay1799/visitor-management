'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PersonnelEditor } from '@/components/personnel-editor';
import { Status } from '@/components/status';
import { cardFor, effCard, effClr, activeSession } from '@/lib/rules';
import { useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';
import type { Personnel } from '@/types';

type CategoryFilter = 'ALL' | 'GREEN' | 'WHITE';

export function EmployeeManagement() {
  const db = useApp((s) => s), user = useUser()!, updateCardStatus = useApp((s) => s.updateCardStatus);
  const [query, setQuery] = useState(''), [category, setCategory] = useState<CategoryFilter>('ALL');
  const [status, setStatus] = useState('ALL'), [type, setType] = useState('ALL'), [editing, setEditing] = useState<Personnel | undefined>(), [adding, setAdding] = useState(false), [page, setPage] = useState(0);
  const [departmentId, setDepartmentId] = useState('ALL'), [clearanceStatus, setClearanceStatus] = useState('ALL'), [siteStatus, setSiteStatus] = useState('ALL');
  const rows = useMemo(() => db.personnel.map((p) => ({ p, card: cardFor(db, p.id) })).filter(({ p, card }) => {
    const text = `${p.fullName} ${p.personnelCode} ${p.mobileNumber} ${card?.cardNumber ?? ''}`.toLowerCase();
    const clearance = effClr(db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id));
    const inside = !!activeSession(db, 'PERSONNEL', p.id);
    return text.includes(query.trim().toLowerCase())
      && (category === 'ALL' || card?.cardCategory === category)
      && (status === 'ALL' || effCard(card) === status)
      && (type === 'ALL' || p.personnelType === type)
      && (departmentId === 'ALL' || p.departmentId === departmentId)
      && (clearanceStatus === 'ALL' || clearance === clearanceStatus)
      && (siteStatus === 'ALL' || (siteStatus === 'INSIDE' ? inside : !inside));
  }).sort((a, b) => a.p.fullName.localeCompare(b.p.fullName)), [db, query, category, status, type, departmentId, clearanceStatus, siteStatus]);
  const pageSize = 15, pageCount = Math.max(1, Math.ceil(rows.length / pageSize)), currentPage = Math.min(page, pageCount - 1);
  const visible = rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const total = db.personnel.length;
  const green = db.cards.filter((c) => c.cardCategory === 'GREEN').length;
  const white = db.cards.filter((c) => c.cardCategory === 'WHITE').length;
  const expired = db.cards.filter((c) => effCard(c) === 'EXPIRED').length;
  const suspended = db.cards.filter((c) => effCard(c) === 'SUSPENDED').length;

  const closeEditor = () => { setAdding(false); setEditing(undefined); };
  const changeCardStatus = (id: string, next: 'ACTIVE' | 'SUSPENDED') => {
    const result = updateCardStatus(user, id, next);
    result.ok ? toast.success(`Card ${next.toLowerCase()}.`) : toast.error(result.msg);
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Employees &amp; Cards</h1><p className="mt-1 text-sm text-sub">Manage personnel records and assigned access cards.</p></div>
      <button className="btn h-11" type="button" onClick={() => { setEditing(undefined); setAdding(true); }}>Add personnel</button>
    </div>
    <section className="panel grid grid-cols-2 divide-x divide-line sm:grid-cols-3 lg:grid-cols-5" aria-label="Personnel summary">
      <Metric label="Total personnel" value={total} /><Metric label="Green Cards" value={green} /><Metric label="White Cards" value={white} /><Metric label="Expired cards" value={expired} /><Metric label="Suspended cards" value={suspended} />
    </section>
    {(adding || editing) && <PersonnelEditor key={editing?.id ?? 'new'} existing={editing} onCancel={closeEditor} onSaved={(code) => { closeEditor(); setQuery(code); setPage(0); }} />}
    <div className="flex flex-wrap items-center gap-2">
      <input className="input w-full sm:max-w-xs" aria-label="Search personnel" placeholder="Search name, code, mobile or card" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
      <select className="input w-auto min-w-32" aria-label="Card category" value={category} onChange={(e) => { setCategory(e.target.value as CategoryFilter); setPage(0); }}>
        <option value="ALL">All card types</option><option value="GREEN">Green Card</option><option value="WHITE">White Card</option>
      </select>
      <select className="input w-auto min-w-36" aria-label="Card status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
        <option value="ALL">All card statuses</option>{['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED', 'PENDING_VERIFICATION', 'REJECTED'].map((x) => <option key={x} value={x}>{x.replaceAll('_', ' ')}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Personnel type" value={type} onChange={(e) => { setType(e.target.value); setPage(0); }}>
        <option value="ALL">All personnel</option><option value="EMPLOYEE">Employees</option><option value="CONTRACTOR_WORKER">Contractor workers</option>
      </select>
      <select className="input w-auto min-w-36" aria-label="Department" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(0); }}>
        <option value="ALL">All departments</option>{db.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Clearance status" value={clearanceStatus} onChange={(e) => { setClearanceStatus(e.target.value); setPage(0); }}>
        <option value="ALL">All clearance states</option>{['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'NOT_REQUIRED'].map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="On-site status" value={siteStatus} onChange={(e) => { setSiteStatus(e.target.value); setPage(0); }}>
        <option value="ALL">All site statuses</option><option value="INSIDE">Inside</option><option value="OUTSIDE">Outside</option>
      </select>
    </div>
    <div className="panel overflow-x-auto">
      <table className="tbl"><thead><tr><th>Personnel</th><th>Type</th><th>Designation</th><th>Card</th><th>Category</th><th>Department / work area</th><th>Clearance</th><th>On site</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{visible.map(({ p, card }) => {
          const department = db.departments.find((x) => x.id === p.departmentId)?.name ?? '-';
          const area = db.workAreas.find((x) => x.id === p.workAreaId)?.name;
          const inside = !!activeSession(db, 'PERSONNEL', p.id);
          const cardStatus = effCard(card);
          return <tr key={p.id}>
            <td><div className="font-medium">{p.fullName}</div><div className="text-xs text-sub">{p.personnelCode} · {p.mobileNumber}</div></td>
            <td>{p.personnelType === 'EMPLOYEE' ? 'Employee' : 'Contractor worker'}</td><td>{p.designation}</td>
            <td>{card?.cardNumber ?? '—'}</td><td>{card?.cardCategory ?? '—'}</td>
            <td>{department}{area && <div className="text-xs text-sub">{area}</div>}</td>
            <td><Status s={effClr(db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id))} /></td>
            <td><Status s={inside ? 'INSIDE' : 'OUTSIDE'} /></td><td><Status s={p.status} />{card && <div className="mt-1"><Status s={cardStatus} /></div>}</td>
            <td><div className="flex flex-wrap gap-2">
              <button className="btn2 h-9" type="button" onClick={() => { setAdding(false); setEditing(p); }}>Edit</button>
              {card && cardStatus === 'ACTIVE' && <button className="btn2 h-9" type="button" onClick={() => changeCardStatus(card.id, 'SUSPENDED')}>Suspend card</button>}
              {card && ['SUSPENDED', 'INACTIVE'].includes(cardStatus) && Date.parse(card.validUntil) >= Date.now() && <button className="btn2 h-9" type="button" onClick={() => changeCardStatus(card.id, 'ACTIVE')}>Reactivate</button>}
            </div></td>
          </tr>;
        })}</tbody>
      </table>
      {!visible.length && <p className="p-6 text-sm text-sub">{query ? 'No personnel match these filters.' : 'No personnel records are available.'}</p>}
    </div>
    <Pagination current={currentPage} count={pageCount} total={rows.length} onChange={setPage} />
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="border-b border-line p-4 last:border-b-0 sm:border-b-0"><div className="text-2xl font-semibold tabular-nums">{value}</div><div className="mt-1 text-xs text-sub">{label}</div></div>;
}

function Pagination({ current, count, total, onChange }: { current: number; count: number; total: number; onChange: (page: number) => void }) {
  return <div className="flex flex-wrap items-center gap-3 text-sm">
    <button className="btn2 h-9" type="button" disabled={current === 0} onClick={() => onChange(current - 1)}>Previous</button>
    <span>Page {current + 1} of {count} · {total} records</span>
    <button className="btn2 h-9" type="button" disabled={current >= count - 1} onClick={() => onChange(current + 1)}>Next</button>
  </div>;
}
