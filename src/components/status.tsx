const G = ['ACTIVE', 'APPROVED', 'INSIDE', 'READY_FOR_ENTRY'], A = ['PENDING', 'PENDING_CLEARANCE', 'PENDING_VERIFICATION'], R = ['EXPIRED', 'REJECTED', 'SUSPENDED', 'INACTIVE'];
export function Status({ s }: { s: string }) {
  const c = G.includes(s) ? 'text-ok' : A.includes(s) ? 'text-warn' : R.includes(s) ? 'text-bad' : 'text-sub';
  const dot = G.includes(s) ? 'bg-ok' : A.includes(s) ? 'bg-warn' : R.includes(s) ? 'bg-bad' : 'bg-slate-400';
  return <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${c}`}><span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />{s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (x) => x.toUpperCase())}</span>;
}
