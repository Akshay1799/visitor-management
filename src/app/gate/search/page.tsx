'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { toast } from 'sonner';
import { Status } from '@/components/status';
import { activeSession, cardFor, clrFor, effCard, effClr, entryReasons, person } from '@/lib/rules';
import { useUser } from '@/hooks/use-session';
import { useApp } from '@/stores/app-store';
import type { SubjectType } from '@/types';

interface Hit { type: SubjectType; id: string; name: string; code: string; category: string; mobile: string; visitorId?: string; }

function SearchInner() {
  const db = useApp((s) => s), user = useUser()!, { recordEntry, recordExit, registerVisit } = useApp.getState();
  const [q, setQ] = useState(useSearchParams().get('q') ?? ''), [sel, setSel] = useState<Hit | null>(null), [confirm, setConfirm] = useState(false), [purpose, setPurpose] = useState('Returning visit');
  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const out: Hit[] = [];
    for (const p of db.personnel) {
      const card = cardFor(db, p.id);
      if ([p.fullName, p.personnelCode, p.mobileNumber, card?.cardNumber ?? ''].some((x) => x.toLowerCase().includes(t))) out.push({ type: 'PERSONNEL', id: p.id, name: p.fullName, code: p.personnelCode, category: p.personnelType, mobile: p.mobileNumber });
    }
    for (const v of db.visitors) {
      if (v.archivedAt) continue;
      if (![v.fullName, v.mobileNumber, v.visitorCode].some((x) => x.toLowerCase().includes(t))) continue;
      const last = db.visits.filter((x) => x.visitorId === v.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (last) out.push({ type: 'VISITOR', id: last.id, name: v.fullName, code: v.visitorCode, category: 'VISITOR', mobile: v.mobileNumber, visitorId: v.id });
    }
    const exact = (h: Hit) => (h.code.toLowerCase() === t || h.mobile === t ? 0 : 1);
    return out.sort((a, b) => exact(a) - exact(b)).slice(0, 25);
  }, [db, q]);

  const view = () => {
    if (!sel) return null;
    const { type, id } = sel, p = person(db, type, id), card = type === 'PERSONNEL' ? cardFor(db, id) : undefined, cl = clrFor(db, type, id), s = activeSession(db, type, id);
    const visit = type === 'VISITOR' ? db.visits.find((v) => v.id === id) : undefined;
    const reasons = entryReasons(db, type, id);
    const outcome = s ? 'Ready for Exit' : reasons.length ? 'Entry Restricted' : 'Authorized for Entry';
    const act = (r: { ok: boolean; msg: string }, ok: string) => { r.ok ? toast.success(ok) : toast.error(r.msg); setConfirm(false); };
    const gname = (g: string) => db.gates.find((x) => x.id === g)?.name;
    return (
      <section className="panel space-y-3 p-5" aria-live="polite">
        <div className="flex items-start justify-between"><div><h2 className="text-lg font-semibold">{p?.name}</h2><p className="text-sub">{p?.code} · {p?.category.replace('_', ' ').toLowerCase()} · {sel.mobile}</p></div>
          <div className={`rounded-md border px-3 py-1.5 text-[13px] font-semibold ${outcome === 'Entry Restricted' ? 'border-bad text-bad' : 'border-ok text-ok'}`}>{outcome === 'Entry Restricted' ? '✕ ' : '✓ '}{outcome}</div></div>
        {card && <p>Card <b>{card.cardNumber}</b> ({card.cardCategory.toLowerCase()}) · <Status s={effCard(card)} /> · valid until {format(new Date(card.validUntil), 'dd MMM yyyy')}</p>}
        <p>Safety clearance: <Status s={effClr(cl)} />{cl?.validUntil && ` · until ${format(new Date(cl.validUntil), 'dd MMM yyyy')}`}</p>
        <p>On site: {s ? <>Inside since {format(new Date(s.entryTime), 'dd MMM HH:mm')} via {gname(s.entryGateId)} ({formatDistanceToNowStrict(new Date(s.entryTime))})</> : 'Outside'}</p>
        {!s && reasons.length > 0 && <ul className="list-disc pl-5 text-bad">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
        {s ? <button className="btn h-12" onClick={() => act(recordExit(user, type, id), `Exit recorded at ${gname(user.assignedGateId!)}`)}>Record exit</button> : (
          <>{visit?.status === 'EXITED' && sel.visitorId ? (
            <div className="flex flex-wrap gap-2"><input className="input min-w-0 flex-1" aria-label="Visit purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              <button className="btn" onClick={() => { const r = registerVisit(user, { fullName: p!.name, mobileNumber: sel.mobile, address: '', visitPurpose: purpose }, sel.visitorId); r.ok ? toast.success('Returning visit created') : toast.error(r.msg); setSel(null); }}>New visit</button></div>
          ) : (<>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="h-5 w-5" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />I have manually verified this person’s identity (no biometric check in this demo)</label>
            <button className="btn h-12" disabled={!confirm || reasons.length > 0} onClick={() => act(recordEntry(user, type, id), `Entry recorded at ${gname(user.assignedGateId!)}`)}>Record entry</button></>)}</>
        )}
      </section>
    );
  };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Search &amp; entry / exit</h1>
      <input className="input h-12 text-base" aria-label="Search people" placeholder="Name, mobile, visitor ID, employee/worker code, card number" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }} autoFocus />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th>Name</th><th>ID</th><th>Category</th><th>On site</th><th /></tr></thead>
          <tbody>{hits.map((h) => <tr key={h.type + h.id}><td>{h.name}</td><td>{h.code}</td><td>{h.category.replace('_', ' ').toLowerCase()}</td><td><Status s={activeSession(db, h.type, h.id) ? 'INSIDE' : 'EXITED'} /></td><td><button className="btn2 h-9" onClick={() => { setSel(h); setConfirm(false); }}>Verify</button></td></tr>)}</tbody></table>
          {!hits.length && <p className="p-6 text-sub">{q ? 'No matching people. Check the spelling or register a new visitor.' : 'Type to search visitors, employees and contractor workers.'}</p>}</div>
        {view()}
      </div>
    </div>
  );
}
export default function SearchPage() { return <Suspense fallback={null}><SearchInner /></Suspense>; }
