import type { Card, Clearance, ClearanceStatus, DB, SubjectType } from '@/types';
import { POLICY } from '@/config/app';

export const effCard = (c?: Card): string => {
  if (!c) return 'NONE';
  if (c.status !== 'ACTIVE') return c.status;
  if (c.validFrom && Number.isFinite(Date.parse(c.validFrom)) && Date.parse(c.validFrom) > Date.now()) return 'PENDING_VERIFICATION';
  if (Number.isFinite(Date.parse(c.validUntil)) && Date.parse(c.validUntil) < Date.now()) return 'EXPIRED';
  return c.status;
};
export const effClr = (c?: Clearance): ClearanceStatus | 'NONE' => {
  if (!c) return 'NONE';
  if (c.status === 'APPROVED' && c.validUntil && Number.isFinite(Date.parse(c.validUntil)) && Date.parse(c.validUntil) < Date.now()) return 'EXPIRED';
  return c.status;
};
export const clrFor = (db: DB, t: SubjectType, id: string) => db.clearances.find((c) => c.subjectType === t && c.subjectId === id);
export const cardFor = (db: DB, pid: string) => db.cards.find((c) => c.personnelId === pid);
export const activeSession = (db: DB, t: SubjectType, id: string) => db.sessions.find((s) => s.status === 'INSIDE' && s.subjectType === t && s.subjectId === id);

export function person(db: DB, t: SubjectType, id: string) {
  if (t === 'PERSONNEL') {
    const p = db.personnel.find((x) => x.id === id);
    return p ? { name: p.fullName, code: p.personnelCode, category: p.personnelType as string, contractorId: p.contractorId } : undefined;
  }
  const v = db.visits.find((x) => x.id === id), vi = v && db.visitors.find((x) => x.id === v.visitorId);
  return vi ? { name: vi.fullName, code: vi.visitorCode, category: 'VISITOR', contractorId: null as string | null } : undefined;
}

/** Reasons that restrict a NEW entry. Empty array = authorized. Exit is never restricted by these. */
export function entryReasons(db: DB, t: SubjectType, id: string): string[] {
  if (activeSession(db, t, id)) return ['Already inside the premises'];
  const r: string[] = [], cl = effClr(clrFor(db, t, id));
  if (t === 'PERSONNEL') {
    const p = db.personnel.find((x) => x.id === id);
    if (!p) return ['Record not found'];
    if (p.status !== 'ACTIVE') r.push('Personnel inactive');
    if (p.contractorId && db.contractors.find((c) => c.id === p.contractorId)?.status !== 'ACTIVE') r.push('Contractor inactive');
    const card = cardFor(db, p.id), cs = effCard(card);
    if (cs !== 'ACTIVE') r.push(cs === 'NONE' ? 'No card assigned' : `Card ${cs.toLowerCase().replace('_', ' ')}`);
    const need = card ? POLICY.clearanceRequired[card.cardCategory] : true;
    const blocked = need ? cl !== 'APPROVED' : cl === 'REJECTED' || cl === 'EXPIRED';
    if (blocked) r.push(`Safety clearance ${cl.toLowerCase()}`);
  } else {
    const v = db.visits.find((x) => x.id === id);
    const visitor = v && db.visitors.find((x) => x.id === v.visitorId);
    if (!v || v.status === 'CANCELLED' || v.status === 'EXITED' || visitor?.archivedAt) r.push('No valid visit record');
    if (cl !== 'APPROVED' && cl !== 'NOT_REQUIRED') r.push(`Safety clearance ${cl.toLowerCase()}`);
  }
  return r;
}
