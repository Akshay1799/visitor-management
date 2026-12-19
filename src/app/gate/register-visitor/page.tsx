'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  address: z.string().trim(),
  visitPurpose: z.string().trim().min(2, 'Visit purpose is required'),
});

export default function Register() {
  const user = useUser()!, register = useApp((s) => s.registerVisit), gate = useApp((s) => s.gates.find((g) => g.id === user.assignedGateId)?.name);
  const [f, setF] = useState({ fullName: '', mobileNumber: '', address: '', visitPurpose: '' });
  const [errs, setErrs] = useState<Record<string, string>>({}), [dup, setDup] = useState(''), [done, setDone] = useState(''), busy = useRef(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = (force = false) => {
    if (busy.current) return; // blocks double submissions
    const p = schema.safeParse(f);
    if (!p.success) return setErrs(Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrs({}); busy.current = true;
    const r = register(user, p.data, undefined, force);
    busy.current = false;
    if (r.dup) return setDup(r.msg);
    if (!r.ok) return toast.error(r.msg);
    toast.success('Visitor registered successfully'); setDup(''); setDone(f.mobileNumber); setF({ fullName: '', mobileNumber: '', address: '', visitPurpose: '' });
  };
  const fld = (k: keyof typeof f, label: string, req = true) => (
    <div><label className="label" htmlFor={k}>{label}{req && <span className="text-bad"> *</span>}</label>
      <input id={k} className="input h-11" value={f[k]} onChange={set(k)} aria-invalid={!!errs[k]} />{errs[k] && <p className="mt-1 text-[12px] text-bad" role="alert">{errs[k]}</p>}</div>
  );
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Register visitor</h1>
      <form className="panel grid gap-4 p-5 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        {fld('fullName', 'Full name')}{fld('mobileNumber', 'Mobile number')}{fld('visitPurpose', 'Visit purpose')}
        <div><span className="label">Registration gate</span><div className="input flex items-center bg-slate-50">{gate}</div></div>
        <div className="md:col-span-2">{fld('address', 'Address', false)}</div>
        <p className="text-[13px] text-sub md:col-span-2">Safety clearance will be created as Pending. An administrator must approve it before entry. Photo capture is not part of this build.</p>
        {dup && <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-[13px] md:col-span-2" role="alert">Possible duplicate: {dup}
          <div className="mt-2 flex gap-2"><Link className="btn2 h-9" href={`/gate/search?q=${f.mobileNumber}`}>Inspect existing record</Link><button type="button" className="btn h-9" onClick={() => submit(true)}>Register as new visitor</button></div></div>}
        <div className="flex gap-2 md:col-span-2"><button className="btn h-11">Register visitor</button>{done && <Link className="btn2 h-11" href={`/gate/search?q=${done}`}>Proceed to verification</Link>}</div>
      </form>
    </div>
  );
}
