'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Status } from '@/components/status';
import { PersonnelEditor } from '@/components/personnel-editor';
import { activeSession, effCard, effClr } from '@/lib/rules';
import { useApp } from '@/stores/app-store';
import type { Personnel } from '@/types';

function ManpowerContent() {
  const db = useApp((s) => s), searchParams = useSearchParams();
  const [query, setQuery] = useState(''), [contractorId, setContractorId] = useState(searchParams.get('contractor') ?? 'ALL');
  const [departmentId, setDepartmentId] = useState('ALL'), [areaId, setAreaId] = useState('ALL');
  const [clearanceStatus, setClearanceStatus] = useState('ALL'), [siteStatus, setSiteStatus] = useState('ALL');
  const [adding, setAdding] = useState(false), [editing, setEditing] = useState<Personnel | undefined>(), [page, setPage] = useState(0);
  const workers = useMemo(() => db.personnel.filter((p) => p.personnelType === 'CONTRACTOR_WORKER').map((p) => ({
    p, card: db.cards.find((c) => c.personnelId === p.id),
    clearance: db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id),
    inside: !!activeSession(db, 'PERSONNEL', p.id),
  })).filter(({ p, card, clearance, inside }) => {
    const company = db.contractors.find((c) => c.id === p.contractorId);
    const text = `${p.fullName} ${p.personnelCode} ${p.mobileNumber} ${company?.companyName ?? ''} ${p.designation} ${card?.cardNumber ?? ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase())
      && (contractorId === 'ALL' || p.contractorId === contractorId)
      && (departmentId === 'ALL' || p.departmentId === departmentId)
      && (areaId === 'ALL' || p.workAreaId === areaId)
      && (clearanceStatus === 'ALL' || effClr(clearance) === clearanceStatus)
      && (siteStatus === 'ALL' || (siteStatus === 'INSIDE' ? inside : !inside));
  }).sort((a, b) => a.p.fullName.localeCompare(b.p.fullName)), [db, query, contractorId, departmentId, areaId, clearanceStatus, siteStatus]);
  const totals = db.personnel.filter((p) => p.personnelType === 'CONTRACTOR_WORKER');
  const active = totals.filter((p) => p.status === 'ACTIVE').length;
  const inside = totals.filter((p) => !!activeSession(db, 'PERSONNEL', p.id)).length;
  const pending = totals.filter((p) => effClr(db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id)) === 'PENDING').length;
  const pageSize = 15, pageCount = Math.max(1, Math.ceil(workers.length / pageSize)), current = Math.min(page, pageCount - 1);
  const shown = workers.slice(current * pageSize, (current + 1) * pageSize);
  const closeEditor = () => { setAdding(false); setEditing(undefined); };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Contractor Manpower</h1><p className="mt-1 text-sm text-sub">Workforce visibility sourced from the personnel directory.</p></div>
      <button className="btn h-11" type="button" onClick={() => { setEditing(undefined); setAdding(true); }}>Add worker</button>
    </div>
    <section className="panel grid grid-cols-2 divide-x divide-line sm:grid-cols-4" aria-label="Manpower summary">
      <Metric label="Total workers" value={totals.length} /><Metric label="Active workers" value={active} /><Metric label="Currently inside" value={inside} /><Metric label="Pending clearance" value={pending} />
    </section>
    <section className="panel overflow-x-auto">
      <h2 className="p-4 text-base font-semibold">Contractor overview</h2>
      <table className="tbl"><thead><tr><th>Contractor</th><th>Total workers</th><th>Active workers</th><th>Currently inside</th><th>Pending clearance</th></tr></thead>
        <tbody>{db.contractors.map((contractor) => {
          const assigned = totals.filter((p) => p.contractorId === contractor.id);
          const onsite = assigned.filter((p) => !!activeSession(db, 'PERSONNEL', p.id)).length;
          const pendingClearance = assigned.filter((p) => effClr(db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id)) === 'PENDING').length;
          return <tr key={contractor.id}><td>{contractor.companyName}<div className="text-xs text-sub">{contractor.contractorCode ?? contractor.id} · <Status s={contractor.status} /></div></td>
            <td>{assigned.length}</td><td>{assigned.filter((p) => p.status === 'ACTIVE').length}</td><td>{onsite}</td><td>{pendingClearance}</td></tr>;
        })}</tbody>
      </table>
    </section>
    {(adding || editing) && <PersonnelEditor key={editing?.id ?? 'new-worker'} existing={editing} defaultPersonnelType="CONTRACTOR_WORKER" onCancel={closeEditor} onSaved={(code) => { closeEditor(); setQuery(code); setPage(0); }} />}
    <div className="flex flex-wrap gap-2">
      <input className="input w-full sm:max-w-xs" aria-label="Search workers" placeholder="Search worker, code, contractor or card" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
      <select className="input w-auto min-w-40" aria-label="Contractor" value={contractorId} onChange={(e) => { setContractorId(e.target.value); setPage(0); }}>
        <option value="ALL">All contractors</option>{db.contractors.map((c) => <option key={c.id} value={c.id}>{c.companyName}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Department" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(0); }}>
        <option value="ALL">All departments</option>{db.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Work area" value={areaId} onChange={(e) => { setAreaId(e.target.value); setPage(0); }}>
        <option value="ALL">All work areas</option>{db.workAreas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Clearance" value={clearanceStatus} onChange={(e) => { setClearanceStatus(e.target.value); setPage(0); }}>
        <option value="ALL">All clearances</option>{['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'NOT_REQUIRED'].map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}
      </select>
      <select className="input w-auto min-w-32" aria-label="On-site status" value={siteStatus} onChange={(e) => { setSiteStatus(e.target.value); setPage(0); }}>
        <option value="ALL">All site statuses</option><option value="INSIDE">Inside</option><option value="OUTSIDE">Outside</option>
      </select>
    </div>
    <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>Worker</th><th>Contractor</th><th>Trade</th><th>Department / work area</th><th>Card</th><th>Clearance</th><th>On site</th><th>Worker status</th><th>Actions</th></tr></thead>
      <tbody>{shown.map(({ p, card, clearance, inside: isInside }) => <tr key={p.id}>
        <td><div className="font-medium">{p.fullName}</div><div className="text-xs text-sub">{p.personnelCode} · {p.mobileNumber}</div></td>
        <td>{db.contractors.find((c) => c.id === p.contractorId)?.companyName ?? 'Unassigned'}</td>
        <td>{p.designation}</td>
        <td>{db.departments.find((d) => d.id === p.departmentId)?.name ?? '—'}<div className="text-xs text-sub">{db.workAreas.find((a) => a.id === p.workAreaId)?.name ?? '—'}</div></td>
        <td>{card?.cardNumber ?? '—'}<div className="text-xs text-sub">{card?.cardCategory ?? ''} · {effCard(card)}</div></td>
        <td><Status s={effClr(clearance)} /></td><td><Status s={isInside ? 'INSIDE' : 'OUTSIDE'} /></td><td><Status s={p.status} /></td>
        <td><button className="btn2 h-9" type="button" onClick={() => { setAdding(false); setEditing(p); }}>Edit worker</button></td>
      </tr>)}</tbody>
    </table>{!shown.length && <p className="p-6 text-sm text-sub">{query ? 'No workers match these filters.' : 'No contractor workers are available.'}</p>}</div>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button className="btn2 h-9" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {pageCount} · {workers.length} workers</span>
      <button className="btn2 h-9" type="button" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>Next</button>
    </div>
  </div>;
}

export function ManpowerManagement() {
  return <Suspense fallback={<div className="p-6 text-sub" role="status">Loading manpower records…</div>}><ManpowerContent /></Suspense>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="border-b border-line p-4 last:border-b-0 sm:border-b-0"><div className="text-2xl font-semibold tabular-nums">{value}</div><div className="mt-1 text-xs text-sub">{label}</div></div>;
}
