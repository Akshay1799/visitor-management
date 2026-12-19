'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Status } from '@/components/status';
import { useUser } from '@/hooks/use-session';
import { activeSession, effClr } from '@/lib/rules';
import { useApp, type ContractorForm } from '@/stores/app-store';
import type { Contractor } from '@/types';

const schema = z.object({
  contractorCode: z.string().trim().min(1, 'Contractor code is required.'),
  companyName: z.string().trim().min(2, 'Company name must contain at least 2 characters.'),
  contactPerson: z.string(),
  contactNumber: z.string(),
  email: z.string(),
  address: z.string(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

export function ContractorManagement() {
  const db = useApp((s) => s), user = useUser()!, saveContractor = useApp((s) => s.saveContractor);
  const [query, setQuery] = useState(''), [editing, setEditing] = useState<Contractor | null>(null), [form, setForm] = useState<ContractorForm | null>(null), [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const rows = useMemo(() => db.contractors.map((contractor) => {
    const workers = db.personnel.filter((p) => p.contractorId === contractor.id);
    const inside = workers.filter((worker) => !!activeSession(db, 'PERSONNEL', worker.id));
    const pending = workers.filter((worker) => effClr(db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === worker.id)) === 'PENDING');
    return { contractor, workers, inside, pending };
  }).filter(({ contractor }) => `${contractor.companyName} ${contractor.contractorCode ?? ''} ${contractor.contactPerson ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.contractor.companyName.localeCompare(b.contractor.companyName)), [db, query]);
  const pageSize = 15, pageCount = Math.max(1, Math.ceil(rows.length / pageSize)), current = Math.min(page, pageCount - 1);
  const visible = rows.slice(current * pageSize, (current + 1) * pageSize);
  const active = db.contractors.filter((c) => c.status === 'ACTIVE').length;
  const workers = db.personnel.filter((p) => p.personnelType === 'CONTRACTOR_WORKER').length;
  const inside = db.personnel.filter((p) => p.personnelType === 'CONTRACTOR_WORKER' && !!activeSession(db, 'PERSONNEL', p.id)).length;

  const startNew = () => {
    setEditing(null);
    setForm({ contractorCode: `CTR-${String(db.contractors.length + 1).padStart(3, '0')}`, companyName: '', contactPerson: '', contactNumber: '', email: '', address: '', status: 'ACTIVE' });
    setError('');
  };
  const startEdit = (contractor: Contractor) => {
    const index = db.contractors.findIndex((x) => x.id === contractor.id) + 1;
    setEditing(contractor);
    setForm({
      id: contractor.id, contractorCode: contractor.contractorCode ?? `CTR-${String(index).padStart(3, '0')}`,
      companyName: contractor.companyName, contactPerson: contractor.contactPerson ?? '', contactNumber: contractor.contactNumber ?? '',
      email: contractor.email ?? '', address: contractor.address ?? '', status: contractor.status,
    });
    setError('');
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check contractor details.');
      return;
    }
    const result = saveContractor(user, { ...parsed.data, id: form.id });
    if (!result.ok) {
      setError(result.msg);
      return;
    }
    toast.success(editing ? 'Contractor updated.' : 'Contractor added.');
    setForm(null);
    setEditing(null);
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Contractors</h1><p className="mt-1 text-sm text-sub">Manage companies and assigned contractor manpower.</p></div>
      <button className="btn h-11" type="button" onClick={startNew}>Add contractor</button>
    </div>
    <section className="panel grid grid-cols-2 divide-x divide-line sm:grid-cols-4" aria-label="Contractor summary">
      <Metric label="Contractors" value={db.contractors.length} /><Metric label="Active contractors" value={active} /><Metric label="Contractor workers" value={workers} /><Metric label="Workers inside" value={inside} />
    </section>
    {form && <form className="panel grid gap-4 p-4 sm:p-5 md:grid-cols-2" onSubmit={submit} noValidate>
      <h2 className="text-base font-semibold md:col-span-2">{editing ? 'Edit contractor' : 'Add contractor'}</h2>
      <Field label="Contractor code" value={form.contractorCode} onChange={(v) => setForm({ ...form, contractorCode: v })} />
      <Field label="Company name" value={form.companyName} onChange={(v) => setForm({ ...form, companyName: v })} />
      <Field label="Contact person" value={form.contactPerson} onChange={(v) => setForm({ ...form, contactPerson: v })} required={false} />
      <Field label="Contact number" value={form.contactNumber} onChange={(v) => setForm({ ...form, contactNumber: v })} required={false} inputMode="numeric" />
      <Field label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required={false} type="email" />
      <Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} required={false} />
      <div><label className="label" htmlFor="contractor-status">Status</label><select id="contractor-status" className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ContractorForm['status'] })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
      {error && <p className="text-sm text-bad md:col-span-2" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2 md:col-span-2"><button className="btn h-11" type="submit">{editing ? 'Save changes' : 'Add contractor'}</button><button className="btn2 h-11" type="button" onClick={() => { setForm(null); setEditing(null); }}>Cancel</button></div>
    </form>}
    <input className="input w-full sm:max-w-sm" aria-label="Search contractors" placeholder="Search company, code or contact" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
    <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>Contractor</th><th>Contact</th><th>Workers</th><th>Active workers</th><th>Inside</th><th>Pending clearance</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>{visible.map(({ contractor, workers: assigned, inside: onSite, pending }) => <tr key={contractor.id}>
        <td><div className="font-medium">{contractor.companyName}</div><div className="text-xs text-sub">{contractor.contractorCode ?? contractor.id}</div></td>
        <td>{contractor.contactPerson ?? '—'}<div className="text-xs text-sub">{contractor.contactNumber ?? contractor.email ?? ''}</div></td>
        <td>{assigned.length}</td><td>{assigned.filter((p) => p.status === 'ACTIVE').length}</td><td>{onSite.length}</td><td>{pending.length}</td><td><Status s={contractor.status} /></td>
        <td><div className="flex flex-wrap gap-2">
          <button className="btn2 h-9" type="button" onClick={() => startEdit(contractor)}>Edit</button>
          <Link className="btn2 inline-flex h-9 items-center px-3 text-[13px]" href={`/admin/manpower?contractor=${encodeURIComponent(contractor.id)}`}>View workers</Link>
        </div></td>
      </tr>)}</tbody>
    </table>{!rows.length && <p className="p-6 text-sm text-sub">No contractors match this search.</p>}</div>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button className="btn2 h-9" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {pageCount} · {rows.length} contractors</span>
      <button className="btn2 h-9" type="button" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>Next</button>
    </div>
    <p className="text-xs text-sub">Contractors with assigned personnel are deactivated rather than deleted. Their workers may still record an exit if they are already inside.</p>
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="border-b border-line p-4 last:border-b-0 sm:border-b-0"><div className="text-2xl font-semibold tabular-nums">{value}</div><div className="mt-1 text-xs text-sub">{label}</div></div>;
}

function Field({ label, value, onChange, required = true, type = 'text', inputMode }: {
  label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  return <div><label className="label" htmlFor={id}>{label}{required && <span className="text-bad"> *</span>}</label><input id={id} className="input h-11" value={value} type={type} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} /></div>;
}
