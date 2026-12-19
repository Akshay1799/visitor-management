'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Download, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { downloadCsv } from '@/lib/csv';
import { activeSession, cardFor, effCard, effClr, person } from '@/lib/rules';
import { useApp } from '@/stores/app-store';

type ReportType = 'VISITORS' | 'ENTRY_EXIT' | 'GATE_ACTIVITY' | 'INSIDE' | 'CARDS' | 'MANPOWER' | 'CLEARANCE' | 'AUDIT';
interface ReportData { headers: string[]; rows: string[][]; }

const REPORTS: { value: ReportType; label: string }[] = [
  { value: 'VISITORS', label: 'Visitor Activity' },
  { value: 'ENTRY_EXIT', label: 'Entry & Exit' },
  { value: 'INSIDE', label: 'Currently Inside' },
  { value: 'GATE_ACTIVITY', label: 'Gate Activity' },
  { value: 'CARDS', label: 'Employee Cards' },
  { value: 'MANPOWER', label: 'Contractor Manpower' },
  { value: 'CLEARANCE', label: 'Safety Clearance' },
  { value: 'AUDIT', label: 'Audit Activity' },
];

export function ReportsManagement() {
  const db = useApp((s) => s);
  const [type, setType] = useState<ReportType>('GATE_ACTIVITY');
  const [query, setQuery] = useState(''), [gateId, setGateId] = useState('ALL');
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [page, setPage] = useState(0);
  const report = useMemo<ReportData>(() => {
    const text = query.trim().toLowerCase();
    const dateMatches = (value?: string | null) => {
      if (!value) return !from && !to;
      const day = value.slice(0, 10);
      return (!from || day >= from) && (!to || day <= to);
    };
    const gateName = (id?: string | null) => db.gates.find((g) => g.id === id)?.name ?? '—';
    const matchesText = (...values: (string | null | undefined)[]) => values.join(' ').toLowerCase().includes(text);

    switch (type) {
      case 'VISITORS': {
        const rows = db.visits.filter((v) => {
          const visitor = db.visitors.find((x) => x.id === v.visitorId);
          return dateMatches(v.createdAt) && (gateId === 'ALL' || v.registrationGateId === gateId)
            && matchesText(visitor?.fullName, visitor?.visitorCode, visitor?.mobileNumber, v.visitPurpose);
        }).map((v) => {
          const visitor = db.visitors.find((x) => x.id === v.visitorId);
          const clearance = db.clearances.find((c) => c.subjectType === 'VISITOR' && c.subjectId === v.id);
          return [visitor?.visitorCode ?? '—', visitor?.fullName ?? 'Unknown', visitor?.mobileNumber ?? '—', v.visitPurpose,
            gateName(v.registrationGateId), formatDate(v.createdAt), effClr(clearance), v.status];
        });
        return { headers: ['Visitor ID', 'Visitor name', 'Mobile', 'Visit purpose', 'Registration gate', 'Registered at', 'Clearance', 'Visit status'], rows };
      }
      case 'ENTRY_EXIT':
      case 'INSIDE': {
        const filtered = db.sessions.filter((s) => {
          const p = person(db, s.subjectType, s.subjectId);
          const dateMatch = type === 'INSIDE' ? dateMatches(s.entryTime) : dateMatches(s.entryTime) || dateMatches(s.exitTime);
          return (type !== 'INSIDE' || s.status === 'INSIDE') && dateMatch
            && (gateId === 'ALL' || s.entryGateId === gateId || s.exitGateId === gateId)
            && matchesText(p?.name, p?.code, p?.category, s.entryBy, s.exitBy);
        }).sort((a, b) => b.entryTime.localeCompare(a.entryTime));
        const rows = filtered.map((s) => {
          const p = person(db, s.subjectType, s.subjectId);
          return [p?.name ?? 'Unknown', p?.code ?? '—', p?.category ?? '—', gateName(s.entryGateId), formatDate(s.entryTime),
            gateName(s.exitGateId), formatDate(s.exitTime), s.status, s.entryBy, s.exitBy ?? '—'];
        });
        return { headers: ['Person', 'ID', 'Category', 'Entry gate', 'Entry time', 'Exit gate', 'Exit time', 'Status', 'Entry recorded by', 'Exit recorded by'], rows };
      }
      case 'GATE_ACTIVITY': {
        const events = db.sessions.flatMap((session) => {
          const p = person(db, session.subjectType, session.subjectId);
          const entries = [{ action: 'Entry', gateId: session.entryGateId, time: session.entryTime, by: session.entryBy }];
          const exits = session.exitTime ? [{ action: 'Exit', gateId: session.exitGateId, time: session.exitTime, by: session.exitBy }] : [];
          return [...entries, ...exits].filter((event) => dateMatches(event.time) && (gateId === 'ALL' || event.gateId === gateId)
            && matchesText(p?.name, p?.code, p?.category, event.action, event.by))
            .map((event) => ({
              time: event.time,
              row: [p?.name ?? 'Unknown', p?.code ?? '—', p?.category ?? '—', event.action, gateName(event.gateId), formatDate(event.time), event.by ?? '—'],
            }));
        }).sort((a, b) => b.time.localeCompare(a.time)).map((event) => event.row);
        return { headers: ['Person', 'ID', 'Category', 'Action', 'Gate', 'Timestamp', 'Recorded by'], rows: events };
      }
      case 'CARDS': {
        const rows = db.personnel.filter((p) => {
          const card = cardFor(db, p.id);
          return dateMatches(card?.validUntil) && matchesText(p.fullName, p.personnelCode, p.mobileNumber, card?.cardNumber, card?.cardCategory, p.designation);
        }).map((p) => {
          const card = cardFor(db, p.id);
          const department = db.departments.find((d) => d.id === p.departmentId)?.name ?? '—';
          const clearance = db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id);
          return [p.personnelCode, p.fullName, p.personnelType, card?.cardNumber ?? '—', card?.cardCategory ?? '—',
            effCard(card), card?.validUntil ? formatDate(card.validUntil) : '—', department, effClr(clearance), p.status];
        });
        return { headers: ['Personnel ID', 'Name', 'Type', 'Card number', 'Card category', 'Card status', 'Valid until', 'Department', 'Clearance', 'Personnel status'], rows };
      }
      case 'MANPOWER': {
        const rows = db.personnel.filter((p) => p.personnelType === 'CONTRACTOR_WORKER').filter((p) => {
          const contractor = db.contractors.find((c) => c.id === p.contractorId);
          const area = db.workAreas.find((a) => a.id === p.workAreaId);
          return matchesText(p.fullName, p.personnelCode, p.designation, contractor?.companyName, area?.name);
        }).map((p) => {
          const contractor = db.contractors.find((c) => c.id === p.contractorId);
          const card = cardFor(db, p.id);
          const clearance = db.clearances.find((c) => c.subjectType === 'PERSONNEL' && c.subjectId === p.id);
          return [p.personnelCode, p.fullName, contractor?.companyName ?? 'Unassigned', p.designation,
            db.departments.find((d) => d.id === p.departmentId)?.name ?? '—', db.workAreas.find((a) => a.id === p.workAreaId)?.name ?? '—',
            card?.cardCategory ?? '—', effCard(card), effClr(clearance), activeSession(db, 'PERSONNEL', p.id) ? 'INSIDE' : 'OUTSIDE'];
        });
        return { headers: ['Worker ID', 'Name', 'Contractor', 'Trade', 'Department', 'Work area', 'Card category', 'Card status', 'Clearance', 'On-site status'], rows };
      }
      case 'CLEARANCE': {
        const rows = db.clearances.filter((c) => {
          const p = person(db, c.subjectType, c.subjectId);
          const related = c.subjectType === 'VISITOR' ? db.visits.find((v) => v.id === c.subjectId) : undefined;
          return dateMatches(c.updatedAt ?? c.approvedAt) && matchesText(p?.name, p?.code, p?.category, c.remarks, c.approvedBy)
            && (!related || related.status !== 'CANCELLED');
        }).map((c) => {
          const p = person(db, c.subjectType, c.subjectId);
          return [p?.name ?? 'Unknown', p?.code ?? '—', c.subjectType, effClr(c), c.validUntil ? formatDate(c.validUntil) : '—',
            c.approvedBy ?? '—', c.approvedAt ? formatDate(c.approvedAt) : '—', c.remarks];
        });
        return { headers: ['Person', 'ID', 'Subject type', 'Clearance', 'Valid until', 'Approved by', 'Approved at', 'Remarks'], rows };
      }
      case 'AUDIT': {
        const rows = db.audit.filter((a) => dateMatches(a.createdAt) && (gateId === 'ALL' || a.gateId === gateId)
          && matchesText(a.actorName, a.action, a.description)).map((a) => [
          formatDate(a.createdAt), a.actorName, a.action, a.entityType ?? '—', a.description, gateName(a.gateId),
        ]);
        return { headers: ['Timestamp', 'Acting user', 'Action', 'Entity', 'Description', 'Gate'], rows };
      }
    }
  }, [db, type, query, gateId, from, to]);

  const pageSize = 20, pageCount = Math.max(1, Math.ceil(report.rows.length / pageSize)), current = Math.min(page, pageCount - 1);
  const displayed = report.rows.slice(current * pageSize, (current + 1) * pageSize);
  const exportReport = () => {
    const name = `pam-${type.toLowerCase()}-${format(new Date(), 'yyyyMMdd-HHmm')}.csv`;
    downloadCsv(name, [report.headers, ...report.rows]);
    toast.success(`Exported ${report.rows.length} matching records.`);
  };
  const resetFilters = () => { setQuery(''); setGateId('ALL'); setFrom(''); setTo(''); setPage(0); };
  const usesGate = ['VISITORS', 'ENTRY_EXIT', 'GATE_ACTIVITY', 'INSIDE', 'AUDIT'].includes(type);
  const usesDates = ['VISITORS', 'ENTRY_EXIT', 'GATE_ACTIVITY', 'INSIDE', 'CARDS', 'CLEARANCE', 'AUDIT'].includes(type);

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Reports &amp; Activity</h1><p className="mt-1 text-sm text-sub">Explore current records and append-only demo activity.</p></div>
    <section className="panel space-y-4 p-4 sm:p-5" aria-label="Report filters">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div><label className="label" htmlFor="report-type">Report</label><select id="report-type" className="input" value={type} onChange={(e) => { setType(e.target.value as ReportType); setPage(0); }}>
          {REPORTS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select></div>
        {usesGate && <div><label className="label" htmlFor="report-gate">Gate</label><select id="report-gate" className="input" value={gateId} onChange={(e) => { setGateId(e.target.value); setPage(0); }}>
          <option value="ALL">All gates</option>{db.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select></div>}
        {usesDates && <div><label className="label" htmlFor="report-from">From</label><input id="report-from" className="input" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></div>}
        {usesDates && <div><label className="label" htmlFor="report-to">To</label><input id="report-to" className="input" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></div>}
      </div>
      {from && to && from > to && <p className="text-sm text-bad" role="alert">The start date must be on or before the end date.</p>}
      <div className="flex flex-wrap gap-2">
        <input className="input w-full sm:max-w-sm" aria-label="Search report" placeholder="Search matching records" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
        <button className="btn2 h-10" type="button" onClick={resetFilters}><RotateCcw size={14} />Reset filters</button>
        <button className="btn h-10 sm:ml-auto" type="button" onClick={exportReport}><Download size={14} />Export CSV ({report.rows.length})</button>
      </div>
    </section>
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold">{REPORTS.find((r) => r.value === type)?.label}</h2>
      <span className="text-sm text-sub">{report.rows.length} matching records</span>
    </div>
    <div className="panel overflow-x-auto"><table className="tbl"><thead><tr>{report.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
      <tbody>{displayed.map((row, i) => <tr key={`${current}-${i}`}>{row.map((cell, j) => <td key={j}>{cell || '—'}</td>)}</tr>)}</tbody>
    </table>{!displayed.length && <p className="p-6 text-sm text-sub">No records match this report and filter set.</p>}</div>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button className="btn2 h-9" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {pageCount} · {report.rows.length} records</span>
      <button className="btn2 h-9" type="button" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>Next</button>
    </div>
  </div>;
}

function formatDate(value: string | null) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? format(date, 'dd MMM yyyy, HH:mm') : '—';
}
