'use client';

import { useMemo, useState } from 'react';
import { format, isToday } from 'date-fns';
import { toast } from 'sonner';
import { z } from 'zod';
import { Status } from '@/components/status';
import { activeSession, effClr } from '@/lib/rules';
import { useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';
import type { Visitor } from '@/types';

const visitorSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter a name with at least 2 characters.'),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.'),
  address: z.string().trim(),
  visitPurpose: z.string().trim().min(2, 'Visit purpose is required.'),
});

type ViewFilter = 'ALL' | 'INSIDE' | 'OUTSIDE' | 'ARCHIVED';

export function VisitorManagement() {
  const db = useApp((s) => s), user = useUser()!;
  const registerVisit = useApp((s) => s.registerVisit), saveVisitor = useApp((s) => s.saveVisitor), archiveVisitor = useApp((s) => s.archiveVisitor);
  const [query, setQuery] = useState(''), [filter, setFilter] = useState<ViewFilter>('ALL');
  const [gateFilter, setGateFilter] = useState('ALL'), [clearanceFilter, setClearanceFilter] = useState('ALL');
  const [visitKind, setVisitKind] = useState('ALL'), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null), [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false), [duplicate, setDuplicate] = useState('');
  const [form, setForm] = useState({ fullName: '', mobileNumber: '', address: '', visitPurpose: '' });
  const [returnPurpose, setReturnPurpose] = useState('Returning visit'), [error, setError] = useState(''), [page, setPage] = useState(0);

  const visitorRows = useMemo(() => db.visitors.map((visitor) => {
    const visits = db.visits.filter((visit) => visit.visitorId === visitor.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const latest = visits[0];
    const inside = visits.some((visit) => !!activeSession(db, 'VISITOR', visit.id));
    const clearance = latest ? db.clearances.find((c) => c.subjectType === 'VISITOR' && c.subjectId === latest.id) : undefined;
    return { visitor, visits, latest, inside, clearance };
  }).filter(({ visitor, visits, latest, inside, clearance }) => {
    const archived = !!visitor.archivedAt;
    const matchFilter = filter === 'ARCHIVED' ? archived : !archived && (filter === 'ALL' || (filter === 'INSIDE' ? inside : !inside));
    const text = `${visitor.fullName} ${visitor.mobileNumber} ${visitor.visitorCode} ${latest?.visitPurpose ?? ''}`.toLowerCase();
    const day = latest?.createdAt.slice(0, 10) ?? visitor.createdAt.slice(0, 10);
    const count = visits.length;
    return matchFilter && text.includes(query.trim().toLowerCase())
      && (gateFilter === 'ALL' || latest?.registrationGateId === gateFilter)
      && (clearanceFilter === 'ALL' || effClr(clearance) === clearanceFilter)
      && (visitKind === 'ALL' || (visitKind === 'RETURNING' ? count > 1 : count <= 1))
      && (!from || day >= from) && (!to || day <= to);
  }).sort((a, b) => (b.latest?.createdAt ?? b.visitor.createdAt).localeCompare(a.latest?.createdAt ?? a.visitor.createdAt)), [db, query, filter, gateFilter, clearanceFilter, visitKind, from, to]);
  const pageSize = 15, pageCount = Math.max(1, Math.ceil(visitorRows.length / pageSize)), currentPage = Math.min(page, pageCount - 1);
  const visibleRows = visitorRows.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const selected = visitorRows.find((row) => row.visitor.id === selectedId)
    ?? db.visitors.filter((x) => x.id === selectedId).map((visitor) => ({
      visitor, visits: db.visits.filter((visit) => visit.visitorId === visitor.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      latest: db.visits.filter((visit) => visit.visitorId === visitor.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0],
      inside: db.visits.some((visit) => visit.visitorId === visitor.id && !!activeSession(db, 'VISITOR', visit.id)),
      clearance: undefined,
    }))[0];
  const totalInside = db.visitors.filter((v) => !v.archivedAt).filter((v) => db.visits.some((visit) => visit.visitorId === v.id && !!activeSession(db, 'VISITOR', visit.id))).length;
  const todayCount = db.visitors.filter((v) => !v.archivedAt && isToday(new Date(v.createdAt))).length;
  const returningCount = db.visitors.filter((v) => db.visits.filter((visit) => visit.visitorId === v.id).length > 1).length;

  const beginEdit = (visitor: Visitor) => {
    setSelectedId(visitor.id);
    setEditingId(visitor.id);
    setForm({ fullName: visitor.fullName, mobileNumber: visitor.mobileNumber, address: visitor.address, visitPurpose: '' });
    setCreating(false);
    setDuplicate('');
    setError('');
  };
  const startCreate = () => {
    setForm({ fullName: '', mobileNumber: '', address: '', visitPurpose: '' });
    setSelectedId(null);
    setEditingId(null);
    setCreating(true);
    setDuplicate('');
    setError('');
  };
  const saveProfile = () => {
    if (!selectedId) return;
    const visitor = db.visitors.find((v) => v.id === selectedId);
    if (!visitor) return;
    const result = saveVisitor(user, selectedId, { fullName: form.fullName, mobileNumber: form.mobileNumber, address: form.address });
    result.ok ? (toast.success('Visitor profile updated.'), setEditingId(null)) : setError(result.msg);
  };
  const createVisit = (force = false) => {
    const parsed = visitorSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the visitor details.');
      return;
    }
    setError('');
    const result = registerVisit(user, parsed.data, undefined, force);
    if (result.dup) {
      setDuplicate(result.msg);
      return;
    }
    if (!result.ok) {
      setError(result.msg);
      return;
    }
    toast.success('Visitor registered and visit created.');
    setCreating(false);
    setDuplicate('');
    setForm({ fullName: '', mobileNumber: '', address: '', visitPurpose: '' });
  };
  const createReturningVisit = (visitorId: string) => {
    const visitor = db.visitors.find((v) => v.id === visitorId);
    if (!visitor) return;
    if (returnPurpose.trim().length < 2) {
      toast.error('Enter a visit purpose.');
      return;
    }
    const result = registerVisit(user, { fullName: visitor.fullName, mobileNumber: visitor.mobileNumber, address: visitor.address, visitPurpose: returnPurpose }, visitor.id);
    result.ok ? (toast.success('Returning visit created.'), setReturnPurpose('Returning visit')) : toast.error(result.msg);
  };
  const archive = (visitor: Visitor) => {
    if (!window.confirm(`Archive ${visitor.fullName}? Their visit and access history will be retained.`)) return;
    const result = archiveVisitor(user, visitor.id);
    result.ok ? (toast.success('Visitor archived.'), setSelectedId(null)) : toast.error(result.msg);
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Visitors</h1><p className="mt-1 text-sm text-sub">{db.visitors.filter((v) => !v.archivedAt).length} active visitor profiles</p></div>
      <button className="btn h-11" type="button" onClick={startCreate}>Register visitor</button>
    </div>
    <section className="panel grid grid-cols-2 divide-x divide-line sm:grid-cols-4" aria-label="Visitor summary">
      <Metric label="Profiles" value={db.visitors.filter((v) => !v.archivedAt).length} />
      <Metric label="Registered today" value={todayCount} />
      <Metric label="Currently inside" value={totalInside} />
      <Metric label="Returning visitors" value={returningCount} />
    </section>
    {creating && <section className="panel space-y-4 p-4 sm:p-5" aria-labelledby="create-visitor-title">
      <h2 id="create-visitor-title" className="text-base font-semibold">Register a visitor and create a visit</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Full name" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
        <FormField label="Mobile number" value={form.mobileNumber} onChange={(v) => setForm({ ...form, mobileNumber: v })} inputMode="numeric" />
        <FormField label="Visit purpose" value={form.visitPurpose} onChange={(v) => setForm({ ...form, visitPurpose: v })} />
        <FormField label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} required={false} />
      </div>
      <p className="text-xs text-sub">New visits start with pending safety clearance. Possible duplicate mobile numbers are flagged; you can inspect existing profiles before deciding.</p>
      {duplicate && <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm" role="alert">
        Possible duplicate: {duplicate}
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn2 h-9" type="button" onClick={() => { setCreating(false); setFilter('ALL'); setQuery(form.mobileNumber); }}>Find existing profile</button>
          <button className="btn h-9" type="button" onClick={() => createVisit(true)}>Create a separate profile</button>
        </div>
      </div>}
      {error && <p className="text-sm text-bad" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2"><button className="btn h-11" type="button" onClick={() => createVisit()}>Create visit</button><button className="btn2 h-11" type="button" onClick={() => setCreating(false)}>Cancel</button></div>
    </section>}
    <div className="flex flex-wrap gap-2">
      <input className="input w-full sm:max-w-sm" aria-label="Search visitors" placeholder="Search name, mobile or visitor ID" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
      <select className="input w-auto min-w-36" aria-label="Visitor filter" value={filter} onChange={(e) => { setFilter(e.target.value as ViewFilter); setPage(0); }}>
        <option value="ALL">Active visitors</option><option value="INSIDE">Currently inside</option><option value="OUTSIDE">Outside</option><option value="ARCHIVED">Archived</option>
      </select>
      <select className="input w-auto min-w-36" aria-label="Gate filter" value={gateFilter} onChange={(e) => { setGateFilter(e.target.value); setPage(0); }}>
        <option value="ALL">All gates</option>{db.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Clearance filter" value={clearanceFilter} onChange={(e) => { setClearanceFilter(e.target.value); setPage(0); }}>
        <option value="ALL">All clearance states</option>{['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'NOT_REQUIRED'].map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}
      </select>
      <select className="input w-auto min-w-36" aria-label="Visitor history filter" value={visitKind} onChange={(e) => { setVisitKind(e.target.value); setPage(0); }}>
        <option value="ALL">All visitor types</option><option value="FIRST">First-time</option><option value="RETURNING">Returning</option>
      </select>
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-2 text-xs text-sub">From<input className="input w-auto" aria-label="From date" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></label>
        <label className="flex items-center gap-2 text-xs text-sub">To<input className="input w-auto" aria-label="To date" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></label>
      </div>
    </div>
    <div className="panel overflow-x-auto">
      <table className="tbl"><thead><tr><th>Visitor</th><th>Latest visit</th><th>Registration</th><th>Latest gate</th><th>Clearance</th><th>On site</th><th>Actions</th></tr></thead>
        <tbody>{visibleRows.map(({ visitor, latest, inside, clearance, visits }) => (
          <tr key={visitor.id}>
            <td><div className="font-medium">{visitor.fullName}</div><div className="text-xs text-sub">{visitor.visitorCode} · {visitor.mobileNumber}</div></td>
            <td>{latest?.visitPurpose ?? 'No visits'}</td>
            <td>{latest ? format(new Date(latest.createdAt), 'dd MMM yyyy, HH:mm') : format(new Date(visitor.createdAt), 'dd MMM yyyy')}</td>
            <td>{latest ? db.gates.find((g) => g.id === latest.registrationGateId)?.name ?? '—' : '—'}</td>
            <td><Status s={effClr(clearance)} /></td><td><Status s={inside ? 'INSIDE' : 'OUTSIDE'} /></td>
            <td><div className="flex flex-wrap gap-2">
              <button className="btn2 h-9" type="button" onClick={() => { setSelectedId(visitor.id); setEditingId(null); setCreating(false); }}>View ({visits.length})</button>
              <button className="btn2 h-9" type="button" onClick={() => beginEdit(visitor)} disabled={!!visitor.archivedAt}>Edit</button>
              {!visitor.archivedAt && <button className="btn2 h-9" type="button" onClick={() => { setSelectedId(visitor.id); setEditingId(null); setCreating(false); setReturnPurpose('Returning visit'); }}>New visit</button>}
              {!visitor.archivedAt && <button className="btn2 h-9" type="button" onClick={() => archive(visitor)} disabled={inside}>Archive</button>}
            </div></td>
          </tr>
        ))}</tbody>
      </table>
      {!visitorRows.length && <p className="p-6 text-sm text-sub">{query ? 'No visitors match these filters.' : 'No visitor records in this view.'}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button className="btn2 h-9" type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
      <span>Page {currentPage + 1} of {pageCount} · {visitorRows.length} visitors</span>
      <button className="btn2 h-9" type="button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
    </div>
    {selected && <section className="panel space-y-4 p-4 sm:p-5" aria-labelledby="visitor-detail-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 id="visitor-detail-title" className="text-lg font-semibold">{editingId ? 'Edit visitor' : selected.visitor.fullName}</h2><p className="text-sm text-sub">{selected.visitor.visitorCode} · {selected.visitor.mobileNumber}</p></div>
        <button className="btn2 h-9" type="button" onClick={() => { setSelectedId(null); setEditingId(null); }}>Close</button>
      </div>
      {editingId ? <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Full name" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
        <FormField label="Mobile number" value={form.mobileNumber} onChange={(v) => setForm({ ...form, mobileNumber: v })} inputMode="numeric" />
        <FormField label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} required={false} />
        {error && <p className="text-sm text-bad md:col-span-2" role="alert">{error}</p>}
        <div className="flex gap-2 md:col-span-2"><button className="btn h-10" type="button" onClick={saveProfile}>Save profile</button><button className="btn2 h-10" type="button" onClick={() => setEditingId(null)}>Cancel</button></div>
      </div> : <>
        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <p><span className="text-sub">Address:</span> {selected.visitor.address || '—'}</p>
          <p><span className="text-sub">Current status:</span> <Status s={selected.inside ? 'INSIDE' : 'OUTSIDE'} /></p>
          <p><span className="text-sub">Created:</span> {format(new Date(selected.visitor.createdAt), 'dd MMM yyyy')}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-full sm:max-w-sm"><label className="label" htmlFor="return-purpose">Returning visit purpose</label><input id="return-purpose" className="input" value={returnPurpose} onChange={(e) => setReturnPurpose(e.target.value)} /></div>
          <button className="btn h-10" type="button" onClick={() => createReturningVisit(selected.visitor.id)} disabled={!!selected.inside || !!selected.visitor.archivedAt}>Create returning visit</button>
        </div>
        <div className="overflow-x-auto">
          <h3 className="mb-2 text-sm font-semibold">Visit history</h3>
          <table className="tbl"><thead><tr><th>Visit purpose</th><th>Registered</th><th>Gate</th><th>Clearance</th><th>Status</th></tr></thead>
            <tbody>{selected.visits.map((visit) => <tr key={visit.id}>
              <td>{visit.visitPurpose}</td><td>{format(new Date(visit.createdAt), 'dd MMM yyyy, HH:mm')}</td>
              <td>{db.gates.find((g) => g.id === visit.registrationGateId)?.name ?? '—'}</td>
              <td><Status s={effClr(db.clearances.find((c) => c.subjectType === 'VISITOR' && c.subjectId === visit.id))} /></td>
              <td><Status s={activeSession(db, 'VISITOR', visit.id) ? 'INSIDE' : visit.status} /></td>
            </tr>)}</tbody>
          </table>
          {!selected.visits.length && <p className="text-sm text-sub">No visits have been recorded.</p>}
        </div>
      </>}
    </section>}
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="border-b border-line p-4 last:border-b-0 sm:border-b-0"><div className="text-2xl font-semibold tabular-nums">{value}</div><div className="mt-1 text-xs text-sub">{label}</div></div>;
}

function FormField({ label, value, onChange, required = true, inputMode }: {
  label: string; value: string; onChange: (value: string) => void; required?: boolean; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  return <div><label className="label" htmlFor={id}>{label}{required && <span className="text-bad"> *</span>}</label>
    <input id={id} className="input h-11" value={value} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} /></div>;
}
