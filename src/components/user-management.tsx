'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { z } from 'zod';
import { Status } from '@/components/status';
import { DEMO_PASSWORD } from '@/config/app';
import { useUser } from '@/hooks/use-session';
import { useApp, type UserForm } from '@/stores/app-store';
import type { User } from '@/types';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter a name with at least 2 characters.'),
  email: z.string().trim().email('Enter a valid email address.'),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'SECURITY']),
  assignedGateId: z.string().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
}).superRefine((form, ctx) => {
  if (form.role === 'SECURITY' && !form.assignedGateId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['assignedGateId'], message: 'Select a gate for security users.' });
  if (form.role !== 'SECURITY' && form.assignedGateId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['assignedGateId'], message: 'Only security users can have a gate assignment.' });
});

export function UserManagement() {
  const db = useApp((s) => s), actor = useUser()!;
  const saveUser = useApp((s) => s.saveUser), updateStatus = useApp((s) => s.updateUserStatus), resetDemo = useApp((s) => s.resetDemo);
  const [editing, setEditing] = useState<User | null>(null), [form, setForm] = useState<UserForm | null>(null), [error, setError] = useState('');
  const [query, setQuery] = useState(''), [page, setPage] = useState(0);
  const rows = db.users.filter((u) => `${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
  const pageSize = 15, pageCount = Math.max(1, Math.ceil(rows.length / pageSize)), current = Math.min(page, pageCount - 1);
  const visible = rows.slice(current * pageSize, (current + 1) * pageSize);

  const startNew = () => {
    setEditing(null);
    setForm({ fullName: '', email: '', role: 'SECURITY', assignedGateId: db.gates[0]?.id ?? null, status: 'ACTIVE' });
    setError('');
  };
  const startEdit = (user: User) => {
    setEditing(user);
    setForm({ id: user.id, fullName: user.fullName, email: user.email, role: user.role, assignedGateId: user.assignedGateId, status: user.status });
    setError('');
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the user details.');
      return;
    }
    const result = saveUser(actor, { ...parsed.data, id: form.id });
    if (!result.ok) {
      setError(result.msg);
      return;
    }
    toast.success(editing ? 'User updated.' : `User added. Demo password: ${DEMO_PASSWORD}`);
    setForm(null);
    setEditing(null);
  };
  const toggleStatus = (user: User) => {
    const next = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const result = updateStatus(actor, user.id, next);
    result.ok ? toast.success(`User ${next.toLowerCase()}.`) : toast.error(result.msg);
  };
  const handleReset = () => {
    if (actor.role !== 'SUPER_ADMIN') return;
    if (!window.confirm('Reset all persisted demo records to the original synthetic dataset? All demo changes will be lost across open tabs.')) return;
    const result = resetDemo(actor);
    result.ok ? toast.success('Demo data reset across this browser origin.') : toast.error(result.msg);
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">User Management</h1><p className="mt-1 text-sm text-sub">Manage simulated accounts and role-based workspaces.</p></div>
      <div className="flex flex-wrap gap-2">
        {actor.role === 'SUPER_ADMIN' && <button className="btn2 h-11" type="button" onClick={handleReset}>Reset demo data</button>}
        <button className="btn h-11" type="button" onClick={startNew}>Add user</button>
      </div>
    </div>
    <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Demonstration only: new accounts use the shared demo password <strong>{DEMO_PASSWORD}</strong>. This frontend does not provide production credential security.</p>
    {form && <form className="panel grid gap-4 p-4 sm:p-5 md:grid-cols-2" onSubmit={submit} noValidate>
      <h2 className="text-base font-semibold md:col-span-2">{editing ? 'Edit user' : 'Add user'}</h2>
      <Field label="Full name" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
      <Field label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} type="email" />
      <div><label className="label" htmlFor="user-role">Role</label><select id="user-role" className="input" value={form.role} onChange={(e) => {
        const role = e.target.value as UserForm['role'];
        setForm({ ...form, role, assignedGateId: role === 'SECURITY' ? form.assignedGateId ?? db.gates[0]?.id ?? null : null });
      }}>
        <option value="SECURITY">Security</option><option value="ADMIN">Administrator</option>{actor.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">Super Admin</option>}
      </select></div>
      {form.role === 'SECURITY' && <div><label className="label" htmlFor="assigned-gate">Assigned gate</label><select id="assigned-gate" className="input" value={form.assignedGateId ?? ''} onChange={(e) => setForm({ ...form, assignedGateId: e.target.value || null })}>
        <option value="">Select gate</option>{db.gates.map((gate) => <option key={gate.id} value={gate.id}>{gate.name}</option>)}
      </select></div>}
      <div><label className="label" htmlFor="user-status">Status</label><select id="user-status" className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as UserForm['status'] })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
      {error && <p className="text-sm text-bad md:col-span-2" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2 md:col-span-2"><button className="btn h-11" type="submit">{editing ? 'Save changes' : 'Add user'}</button><button className="btn2 h-11" type="button" onClick={() => { setForm(null); setEditing(null); }}>Cancel</button></div>
    </form>}
    <input className="input w-full sm:max-w-sm" aria-label="Search users" placeholder="Search name, email or role" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
    <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>User</th><th>Role</th><th>Assigned gate</th><th>Status</th><th>Created</th><th>Last login</th><th>Actions</th></tr></thead>
      <tbody>{visible.map((target) => {
        const protectedTarget = target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN';
        const lastSuperAdmin = target.role === 'SUPER_ADMIN' && target.status === 'ACTIVE' && db.users.filter((x) => x.role === 'SUPER_ADMIN' && x.status === 'ACTIVE').length <= 1;
        const self = target.id === actor.id;
        return <tr key={target.id}><td><div className="font-medium">{target.fullName}{self && <span className="ml-1 text-xs text-sub">(you)</span>}</div><div className="text-xs text-sub">{target.email}</div></td>
          <td>{target.role.replace(/_/g, ' ').toLowerCase()}</td><td>{db.gates.find((g) => g.id === target.assignedGateId)?.name ?? '—'}</td><td><Status s={target.status} /></td>
          <td>{target.createdAt ? format(new Date(target.createdAt), 'dd MMM yyyy') : '—'}</td><td>{target.lastLoginAt ? format(new Date(target.lastLoginAt), 'dd MMM yyyy, HH:mm') : '—'}</td>
          <td><div className="flex flex-wrap gap-2"><button className="btn2 h-9" type="button" disabled={protectedTarget} onClick={() => startEdit(target)}>Edit</button>
            <button className="btn2 h-9" type="button" disabled={protectedTarget || self && target.status === 'ACTIVE' || lastSuperAdmin} onClick={() => toggleStatus(target)}>{target.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button></div></td>
        </tr>;
      })}</tbody>
    </table>{!rows.length && <p className="p-6 text-sm text-sub">No users match this search.</p>}</div>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button className="btn2 h-9" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {pageCount} · {rows.length} users</span>
      <button className="btn2 h-9" type="button" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>Next</button>
    </div>
  </div>;
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  return <div><label className="label" htmlFor={id}>{label}<span className="text-bad"> *</span></label><input id={id} className="input h-11" type={type} value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}
