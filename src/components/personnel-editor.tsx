'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useUser } from '@/hooks/use-session';
import { useApp, type PersonnelForm } from '@/stores/app-store';
import type { Personnel } from '@/types';

const schema = z.object({
  personnelCode: z.string().trim().min(1, 'Personnel code is required.'),
  fullName: z.string().trim().min(2, 'Enter a name with at least 2 characters.'),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.'),
  personnelType: z.enum(['EMPLOYEE', 'CONTRACTOR_WORKER']),
  contractorId: z.string().nullable(),
  departmentId: z.string().min(1, 'Select a department.'),
  workAreaId: z.string().nullable(),
  designation: z.string().trim().min(1, 'Designation is required.'),
  supervisor: z.string(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  cardNumber: z.string().trim().min(1, 'Card number is required.'),
  cardCategory: z.enum(['GREEN', 'WHITE']),
  validFrom: z.string().min(1, 'Select the valid-from date.'),
  validUntil: z.string().min(1, 'Select the valid-until date.'),
}).superRefine((form, ctx) => {
  if (form.personnelType === 'CONTRACTOR_WORKER' && !form.contractorId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['contractorId'], message: 'Select a contractor.' });
  if (form.personnelType === 'EMPLOYEE' && form.contractorId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['contractorId'], message: 'Employees cannot be assigned to a contractor.' });
  if (form.validFrom && form.validUntil && form.validUntil < form.validFrom) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['validUntil'], message: 'Expiry must be on or after the valid-from date.' });
});

const dateValue = (value?: string) => value?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);

export function PersonnelEditor({ existing, onCancel, onSaved, defaultPersonnelType = 'EMPLOYEE' }: {
  existing?: Personnel; onCancel?: () => void; onSaved?: (personnelCode: string) => void; defaultPersonnelType?: Personnel['personnelType'];
}) {
  const user = useUser()!;
  const savePersonnel = useApp((s) => s.savePersonnel);
  const departments = useApp((s) => s.departments);
  const workAreas = useApp((s) => s.workAreas);
  const contractors = useApp((s) => s.contractors);
  const initialCard = existing ? useApp.getState().cards.find((x) => x.personnelId === existing.id) : undefined;
  const [form, setForm] = useState<PersonnelForm>(() => ({
    id: existing?.id,
    personnelCode: existing?.personnelCode ?? '',
    fullName: existing?.fullName ?? '',
    mobileNumber: existing?.mobileNumber ?? '',
    personnelType: existing?.personnelType ?? defaultPersonnelType,
    contractorId: existing?.contractorId ?? null,
    departmentId: existing?.departmentId ?? departments[0]?.id ?? '',
    workAreaId: existing?.workAreaId ?? null,
    designation: existing?.designation ?? '',
    supervisor: existing?.supervisor ?? '',
    status: existing?.status ?? 'ACTIVE',
    cardNumber: initialCard?.cardNumber ?? '',
    cardCategory: initialCard?.cardCategory ?? 'GREEN',
    validFrom: dateValue(initialCard?.validFrom),
    validUntil: dateValue(initialCard?.validUntil ?? new Date(Date.now() + 365 * 864e5).toISOString()),
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const availableAreas = useMemo(() => workAreas.filter((x) => x.departmentId === form.departmentId), [workAreas, form.departmentId]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setErrors({});
    const result = savePersonnel(user, { ...parsed.data, id: form.id });
    if (!result.ok) {
      toast.error(result.msg);
      return;
    }
    toast.success(existing ? 'Personnel and card updated.' : 'Personnel and card added.');
    onSaved?.(parsed.data.personnelCode);
  };

  return (
    <form className="panel grid min-w-0 gap-4 p-4 sm:p-5 md:grid-cols-2" onSubmit={submit} noValidate>
      <h2 className="text-base font-semibold md:col-span-2">{existing ? 'Edit personnel and card' : 'Add personnel and card'}</h2>
      <Field label="Personnel code" name="personnelCode" value={form.personnelCode} error={errors.personnelCode} onChange={(v) => setForm({ ...form, personnelCode: v })} />
      <Field label="Full name" name="fullName" value={form.fullName} error={errors.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
      <Field label="Mobile number" name="mobileNumber" value={form.mobileNumber} error={errors.mobileNumber} onChange={(v) => setForm({ ...form, mobileNumber: v })} inputMode="numeric" />
      <div>
        <label className="label" htmlFor="personnelType">Personnel type</label>
        <select id="personnelType" className="input" value={form.personnelType} onChange={(e) => setForm({ ...form, personnelType: e.target.value as PersonnelForm['personnelType'], contractorId: e.target.value === 'EMPLOYEE' ? null : form.contractorId })}>
          <option value="EMPLOYEE">Employee</option><option value="CONTRACTOR_WORKER">Contractor worker</option>
        </select>
      </div>
      {form.personnelType === 'CONTRACTOR_WORKER' && <div>
        <label className="label" htmlFor="contractorId">Contractor <span className="text-bad">*</span></label>
        <select id="contractorId" className="input" value={form.contractorId ?? ''} onChange={(e) => setForm({ ...form, contractorId: e.target.value || null })}>
          <option value="">Select contractor</option>{contractors.map((x) => <option key={x.id} value={x.id}>{x.companyName}{x.status === 'INACTIVE' ? ' (inactive)' : ''}</option>)}
        </select>{errors.contractorId && <ErrorText>{errors.contractorId}</ErrorText>}
      </div>}
      <div>
        <label className="label" htmlFor="departmentId">Department <span className="text-bad">*</span></label>
        <select id="departmentId" className="input" value={form.departmentId} onChange={(e) => {
          const departmentId = e.target.value;
          const nextArea = workAreas.find((x) => x.departmentId === departmentId)?.id ?? null;
          setForm({ ...form, departmentId, workAreaId: nextArea });
        }}>
          {departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>{errors.departmentId && <ErrorText>{errors.departmentId}</ErrorText>}
      </div>
      <div>
        <label className="label" htmlFor="workAreaId">Work area</label>
        <select id="workAreaId" className="input" value={form.workAreaId ?? ''} onChange={(e) => setForm({ ...form, workAreaId: e.target.value || null })}>
          <option value="">Not assigned</option>{availableAreas.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <Field label="Designation / trade" name="designation" value={form.designation} error={errors.designation} onChange={(v) => setForm({ ...form, designation: v })} />
      <Field label="Supervisor" name="supervisor" value={form.supervisor} onChange={(v) => setForm({ ...form, supervisor: v })} required={false} />
      <div>
        <label className="label" htmlFor="personnelStatus">Personnel status</label>
        <select id="personnelStatus" className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PersonnelForm['status'] })}>
          <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
        </select>
      </div>
      <div className="border-t border-line pt-4 md:col-span-2"><h3 className="mb-3 text-sm font-semibold">Assigned card</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Card number" name="cardNumber" value={form.cardNumber} error={errors.cardNumber} onChange={(v) => setForm({ ...form, cardNumber: v })} />
          <div><label className="label" htmlFor="cardCategory">Card category</label>
            <select id="cardCategory" className="input" value={form.cardCategory} onChange={(e) => setForm({ ...form, cardCategory: e.target.value as PersonnelForm['cardCategory'] })}>
              <option value="GREEN">Green</option><option value="WHITE">White</option>
            </select></div>
          <Field label="Valid from" name="validFrom" type="date" value={form.validFrom} error={errors.validFrom} onChange={(v) => setForm({ ...form, validFrom: v })} />
          <Field label="Valid until" name="validUntil" type="date" value={form.validUntil} error={errors.validUntil} onChange={(v) => setForm({ ...form, validUntil: v })} />
          {errors.cardCategory && <ErrorText>{errors.cardCategory}</ErrorText>}
        </div>
        <p className="mt-3 text-xs text-sub">White Card records are created with pending safety clearance; entry eligibility is evaluated by the configured demo rules.</p>
      </div>
      <div className="flex flex-wrap gap-2 md:col-span-2">
        <button className="btn h-11" type="submit">{existing ? 'Save changes' : 'Add personnel'}</button>
        {onCancel && <button className="btn2 h-11" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function Field({ label, name, value, onChange, error, type = 'text', inputMode, required = true }: {
  label: string; name: string; value: string; onChange: (value: string) => void; error?: string;
  type?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; required?: boolean;
}) {
  return <div>
    <label className="label" htmlFor={name}>{label}{required && <span className="text-bad"> *</span>}</label>
    <input id={name} name={name} className="input h-11" type={type} inputMode={inputMode} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} />
    {error && <ErrorText>{error}</ErrorText>}
  </div>;
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs text-bad" role="alert">{children}</p>;
}
