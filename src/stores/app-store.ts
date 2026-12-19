import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { buildSeed } from '@/data/seed';
import { POLICY } from '@/config/app';
import { activeSession, entryReasons, person } from '@/lib/rules';
import type { Audit, CardStatus, ClearanceStatus, DB, Personnel, Res, Role, SubjectType, User, Visit, Visitor } from '@/types';

const KEY = 'pam-data';
export const pickDB = (s: DB): DB => ({ users: s.users, gates: s.gates, visitors: s.visitors, visits: s.visits, personnel: s.personnel, cards: s.cards, contractors: s.contractors, departments: s.departments, workAreas: s.workAreas, clearances: s.clearances, sessions: s.sessions, audit: s.audit, rev: s.rev });
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const log = (d: DB, u: User, action: string, description: string, gateId: string | null): Audit[] => [{ id: uid(), actorId: u.id, actorName: u.fullName, action, description, gateId, createdAt: now() }, ...d.audit];
const OPEN = ['REGISTERED', 'PENDING_CLEARANCE', 'READY_FOR_ENTRY', 'INSIDE'];

export interface VisitForm { fullName: string; mobileNumber: string; address: string; visitPurpose: string; }
export interface PersonnelForm {
  id?: string;
  personnelCode: string;
  fullName: string;
  mobileNumber: string;
  personnelType: Personnel['personnelType'];
  contractorId: string | null;
  departmentId: string;
  workAreaId: string | null;
  designation: string;
  supervisor: string;
  status: Personnel['status'];
  cardNumber: string;
  cardCategory: 'GREEN' | 'WHITE';
  validFrom: string;
  validUntil: string;
}
export interface ContractorForm {
  id?: string;
  contractorCode: string;
  companyName: string;
  contactPerson: string;
  contactNumber: string;
  email: string;
  address: string;
  status: 'ACTIVE' | 'INACTIVE';
}
export interface UserForm {
  id?: string;
  fullName: string;
  email: string;
  role: Role;
  assignedGateId: string | null;
  status: User['status'];
}
interface Actions {
  registerVisit: (u: User, f: VisitForm, visitorId?: string, force?: boolean) => Res;
  saveVisitor: (u: User, visitorId: string, fields: Pick<Visitor, 'fullName' | 'mobileNumber' | 'address'>) => Res;
  archiveVisitor: (u: User, visitorId: string) => Res;
  savePersonnel: (u: User, form: PersonnelForm) => Res;
  updateCardStatus: (u: User, cardId: string, status: CardStatus) => Res;
  saveContractor: (u: User, form: ContractorForm) => Res;
  saveUser: (u: User, form: UserForm) => Res;
  updateUserStatus: (u: User, userId: string, status: User['status']) => Res;
  recordLogin: (userId: string) => Res;
  decideClearance: (u: User, id: string, status: 'APPROVED' | 'REJECTED', remarks: string) => Res;
  recordEntry: (u: User, t: SubjectType, id: string) => Res;
  recordExit: (u: User, t: SubjectType, id: string) => Res;
  resetDemo: (u: User) => Res;
}
type Store = DB & Actions;

const activeAdmin = (d: DB, u: User) => {
  const current = d.users.find((x) => x.id === u.id);
  return current?.status === 'ACTIVE' && current.role !== 'SECURITY' ? current : undefined;
};

let channel: BroadcastChannel | null = null;
let refresh: () => void = () => {};

export const useApp = create<Store>()(
  persist(
    (set, get) => {
      // Validate against the hydrated in-memory state, persist once, and notify other tabs.
      const commit = (fn: (d: DB) => DB | string): Res => {
        const cur = pickDB(get());
        const out = fn(cur);
        if (typeof out === 'string') return out.startsWith('DUP:') ? { ok: false, msg: out.slice(4), dup: true } : { ok: false, msg: out };
        try { set({ ...out, rev: cur.rev + 1 }); channel?.postMessage('u'); return { ok: true, msg: '' }; }
        catch { return { ok: false, msg: 'Unable to save changes because browser storage is unavailable.' }; }
      };
      return {
        ...buildSeed(),
        registerVisit: (u, f, visitorId, force) => commit((d) => {
          const actor = d.users.find((x) => x.id === u.id && x.status === 'ACTIVE');
          if (!actor) return 'Your account is inactive or no longer exists.';
          if (actor.role === 'SECURITY' && (!actor.assignedGateId || !d.gates.some((g) => g.id === actor.assignedGateId))) return 'No valid gate is assigned to this user.';
          if (f.fullName.trim().length < 2) return 'Enter a visitor name with at least 2 characters.';
          if (!/^[6-9]\d{9}$/.test(f.mobileNumber.trim())) return 'Enter a valid 10-digit mobile number.';
          if (f.visitPurpose.trim().length < 2) return 'Visit purpose is required.';
          const gate = actor.assignedGateId ?? 'g1';
          let visitor: Visitor | undefined = visitorId ? d.visitors.find((x) => x.id === visitorId) : undefined;
          if (visitorId && !visitor) return 'Visitor not found';
          if (visitor?.archivedAt) return 'Archived visitor profiles cannot be used for a new visit.';
          const isNew = !visitor;
          if (!visitor) {
            const dup = d.visitors.find((x) => !x.archivedAt && x.mobileNumber === f.mobileNumber.trim());
            if (dup && !force) return `DUP:${dup.fullName} (${dup.visitorCode}) already uses this mobile number.`;
            visitor = { id: uid(), visitorCode: `VIS-${String(d.visitors.length + 1).padStart(4, '0')}`, fullName: f.fullName.trim(), mobileNumber: f.mobileNumber.trim(), address: f.address.trim(), createdAt: now() };
          }
          const vid = visitor.id;
          if (d.visits.some((x) => x.visitorId === vid && OPEN.includes(x.status))) return 'This visitor already has an open visit.';
          const visit: Visit = { id: uid(), visitorId: vid, visitPurpose: f.visitPurpose.trim(), registrationGateId: gate, status: 'PENDING_CLEARANCE', createdAt: now(), registeredBy: actor.fullName };
          return { ...d, visitors: isNew ? [...d.visitors, visitor] : d.visitors, visits: [...d.visits, visit],
            clearances: [...d.clearances, { id: uid(), subjectType: 'VISITOR', subjectId: visit.id, status: 'PENDING', validUntil: null, remarks: '', approvedBy: null, approvedAt: null }],
            audit: log(d, actor, isNew ? 'VISITOR_REGISTERED' : 'RETURNING_VISIT', `${visitor.fullName} (${visitor.visitorCode}): ${f.visitPurpose}`, gate) };
        }),
        saveVisitor: (u, visitorId, fields) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to manage visitors.';
          const current = d.visitors.find((x) => x.id === visitorId);
          if (!current || current.archivedAt) return 'Visitor not found or already archived.';
          const name = fields.fullName.trim(), mobile = fields.mobileNumber.trim();
          if (name.length < 2) return 'Full name must contain at least 2 characters.';
          if (!/^[6-9]\d{9}$/.test(mobile)) return 'Enter a valid 10-digit mobile number.';
          const visitor = { ...current, ...fields, fullName: name, mobileNumber: mobile, address: fields.address.trim(), updatedAt: now() };
          return { ...d, visitors: d.visitors.map((x) => x.id === visitorId ? visitor : x), audit: log(d, actor, 'VISITOR_UPDATED', `${visitor.fullName} (${visitor.visitorCode})`, null) };
        }),
        archiveVisitor: (u, visitorId) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to archive visitors.';
          const visitor = d.visitors.find((x) => x.id === visitorId);
          if (!visitor || visitor.archivedAt) return 'Visitor not found or already archived.';
          const visits = d.visits.filter((x) => x.visitorId === visitorId);
          if (visits.some((v) => !!activeSession(d, 'VISITOR', v.id))) return 'A visitor who is currently inside cannot be archived.';
          return { ...d, visitors: d.visitors.map((x) => x.id === visitorId ? { ...x, archivedAt: now(), updatedAt: now() } : x),
            audit: log(d, actor, 'VISITOR_ARCHIVED', `${visitor.fullName} (${visitor.visitorCode})`, null) };
        }),
        savePersonnel: (u, form) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to manage personnel or cards.';
          const existing = form.id ? d.personnel.find((x) => x.id === form.id) : undefined;
          if (form.id && !existing) return 'Personnel record not found.';
          const fullName = form.fullName.trim(), personnelCode = form.personnelCode.trim(), cardNumber = form.cardNumber.trim();
          if (fullName.length < 2 || !personnelCode || !cardNumber || !form.designation.trim()) return 'Name, personnel code, designation, and card number are required.';
          if (!/^[6-9]\d{9}$/.test(form.mobileNumber.trim())) return 'Enter a valid 10-digit mobile number.';
          if (d.personnel.some((x) => x.id !== form.id && x.personnelCode.toLowerCase() === personnelCode.toLowerCase())) return 'This personnel code is already assigned.';
          if (d.cards.some((x) => x.personnelId !== form.id && x.cardNumber.toLowerCase() === cardNumber.toLowerCase())) return 'This card number is already assigned.';
          if (form.personnelType === 'CONTRACTOR_WORKER' && (!form.contractorId || !d.contractors.some((x) => x.id === form.contractorId))) return 'Select an existing contractor for this worker.';
          if (form.personnelType === 'EMPLOYEE' && form.contractorId) return 'Employees cannot be assigned to a contractor.';
          if (form.departmentId && !d.departments.some((x) => x.id === form.departmentId)) return 'Select a valid department.';
          if (form.workAreaId && !d.workAreas.some((x) => x.id === form.workAreaId && x.departmentId === form.departmentId)) return 'Select a work area in the chosen department.';
          const from = Date.parse(form.validFrom), until = Date.parse(form.validUntil);
          if (!Number.isFinite(from) || !Number.isFinite(until) || until < from) return 'Card expiry must be on or after the valid-from date.';
          const id = existing?.id ?? uid(), timestamp = now();
          const personnel: Personnel = {
            id, personnelCode, fullName, mobileNumber: form.mobileNumber.trim(), personnelType: form.personnelType,
            contractorId: form.personnelType === 'CONTRACTOR_WORKER' ? form.contractorId : null,
            departmentId: form.departmentId, workAreaId: form.workAreaId, supervisor: form.supervisor.trim(),
            designation: form.designation.trim(), status: form.status,
            createdAt: existing?.createdAt ?? timestamp, updatedAt: timestamp,
          };
          const oldCard = d.cards.find((x) => x.personnelId === id);
          const card = {
            id: oldCard?.id ?? uid(), personnelId: id, cardNumber, cardCategory: form.cardCategory,
            status: oldCard?.status ?? 'ACTIVE' as const, validFrom: form.validFrom, validUntil: form.validUntil,
            issuedAt: oldCard?.issuedAt ?? timestamp, createdAt: oldCard?.createdAt ?? timestamp, updatedAt: timestamp,
          };
          const currentClearance = d.clearances.find((x) => x.subjectType === 'PERSONNEL' && x.subjectId === id);
          const clearances = !currentClearance
            ? [...d.clearances, {
              id: uid(), subjectType: 'PERSONNEL' as const, subjectId: id,
              status: form.cardCategory === 'WHITE' ? 'PENDING' as const : 'NOT_REQUIRED' as const,
              validUntil: null, remarks: '', approvedBy: null, approvedAt: null, updatedAt: timestamp,
            }]
            : form.cardCategory === 'WHITE' && currentClearance.status === 'NOT_REQUIRED'
              ? d.clearances.map((x) => x.id === currentClearance.id ? { ...x, status: 'PENDING' as const, validUntil: null, updatedAt: timestamp } : x)
              : d.clearances;
          return {
            ...d,
            personnel: existing ? d.personnel.map((x) => x.id === id ? personnel : x) : [...d.personnel, personnel],
            cards: oldCard ? d.cards.map((x) => x.id === oldCard.id ? card : x) : [...d.cards, card],
            clearances,
            audit: log(d, actor, existing ? 'PERSONNEL_UPDATED' : 'PERSONNEL_CREATED', `${fullName} (${personnelCode})`, null),
          };
        }),
        updateCardStatus: (u, cardId, status) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to modify employee cards.';
          const card = d.cards.find((x) => x.id === cardId);
          if (!card) return 'Card not found.';
          if (status === 'ACTIVE' && Date.parse(card.validUntil) < Date.now()) return 'An expired card cannot be reactivated.';
          if (status === 'ACTIVE' && card.validFrom && Date.parse(card.validFrom) > Date.now()) return 'A card cannot be activated before its valid-from date.';
          const personnel = d.personnel.find((x) => x.id === card.personnelId);
          return { ...d, cards: d.cards.map((x) => x.id === cardId ? { ...x, status, updatedAt: now() } : x),
            audit: log(d, actor, 'CARD_STATUS_CHANGED', `${card.cardNumber} for ${personnel?.fullName ?? 'Unknown'}: ${status}`, null) };
        }),
        saveContractor: (u, form) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to manage contractors.';
          const existing = form.id ? d.contractors.find((x) => x.id === form.id) : undefined;
          if (form.id && !existing) return 'Contractor not found.';
          const companyName = form.companyName.trim(), contractorCode = form.contractorCode.trim();
          if (companyName.length < 2 || !contractorCode) return 'Company name and contractor code are required.';
          if (d.contractors.some((x) => x.id !== form.id && x.contractorCode?.toLowerCase() === contractorCode.toLowerCase())) return 'This contractor code is already assigned.';
          if (form.contactNumber && !/^[6-9]\d{9}$/.test(form.contactNumber.trim())) return 'Enter a valid 10-digit contact number.';
          if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Enter a valid email address.';
          const timestamp = now(), contractor = {
            ...form, id: existing?.id ?? uid(), companyName, contractorCode,
            contactPerson: form.contactPerson.trim(), contactNumber: form.contactNumber.trim(),
            email: form.email.trim(), address: form.address.trim(),
            createdAt: existing?.createdAt ?? timestamp, updatedAt: timestamp,
          };
          return { ...d, contractors: existing ? d.contractors.map((x) => x.id === contractor.id ? contractor : x) : [...d.contractors, contractor],
            audit: log(d, actor, existing ? 'CONTRACTOR_UPDATED' : 'CONTRACTOR_CREATED', `${companyName} (${contractorCode})`, null) };
        }),
        saveUser: (u, form) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to manage users.';
          const existing = form.id ? d.users.find((x) => x.id === form.id) : undefined;
          if (form.id && !existing) return 'User not found.';
          if (actor.role !== 'SUPER_ADMIN' && (existing?.role === 'SUPER_ADMIN' || form.role === 'SUPER_ADMIN')) return 'Only a Super Admin can manage Super Admin accounts.';
          const fullName = form.fullName.trim(), email = form.email.trim().toLowerCase();
          if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a name and a valid email address.';
          if (d.users.some((x) => x.id !== form.id && x.email.toLowerCase() === email)) return 'A user with this email already exists.';
          if (form.role === 'SECURITY' && (!form.assignedGateId || !d.gates.some((x) => x.id === form.assignedGateId))) return 'A valid gate assignment is required for Security users.';
          if (form.role !== 'SECURITY' && form.assignedGateId) return 'Only Security users can be assigned to a gate.';
          if (existing?.id === actor.id && form.status === 'INACTIVE') return 'You cannot deactivate your own account.';
          if (existing?.role === 'SUPER_ADMIN' && existing.status === 'ACTIVE' && form.status === 'INACTIVE' && d.users.filter((x) => x.role === 'SUPER_ADMIN' && x.status === 'ACTIVE').length <= 1) return 'The last active Super Admin cannot be deactivated.';
          const timestamp = now(), next: User = {
            id: existing?.id ?? uid(), fullName, email, role: form.role, assignedGateId: form.role === 'SECURITY' ? form.assignedGateId : null,
            status: form.status, createdAt: existing?.createdAt ?? timestamp, updatedAt: timestamp, lastLoginAt: existing?.lastLoginAt ?? null,
          };
          return { ...d, users: existing ? d.users.map((x) => x.id === next.id ? next : x) : [...d.users, next],
            audit: log(d, actor, existing ? 'USER_UPDATED' : 'USER_CREATED', `${fullName} (${email})`, next.assignedGateId) };
        }),
        updateUserStatus: (u, userId, status) => commit((d) => {
          const actor = activeAdmin(d, u), target = d.users.find((x) => x.id === userId);
          if (!actor) return 'You are not authorized to manage users.';
          if (!target) return 'User not found.';
          if (actor.role !== 'SUPER_ADMIN' && target.role === 'SUPER_ADMIN') return 'Only a Super Admin can modify a Super Admin account.';
          if (actor.id === userId && status === 'INACTIVE') return 'You cannot deactivate your own account.';
          if (target.role === 'SUPER_ADMIN' && target.status === 'ACTIVE' && status === 'INACTIVE' && d.users.filter((x) => x.role === 'SUPER_ADMIN' && x.status === 'ACTIVE').length <= 1) return 'The last active Super Admin cannot be deactivated.';
          return { ...d, users: d.users.map((x) => x.id === userId ? { ...x, status, updatedAt: now() } : x),
            audit: log(d, actor, 'USER_STATUS_CHANGED', `${target.fullName}: ${status}`, target.assignedGateId) };
        }),
        recordLogin: (userId) => commit((d) => {
          const user = d.users.find((x) => x.id === userId && x.status === 'ACTIVE');
          if (!user) return 'This account is inactive or no longer exists.';
          const timestamp = now();
          return { ...d, users: d.users.map((x) => x.id === userId ? { ...x, lastLoginAt: timestamp, updatedAt: timestamp } : x),
            audit: log(d, user, 'LOGIN', `${user.fullName} signed in.`, user.assignedGateId) };
        }),
        decideClearance: (u, id, status, remarks) => commit((d) => {
          const actor = activeAdmin(d, u);
          if (!actor) return 'You are not authorized to perform this action.';
          if (status === 'REJECTED' && !remarks.trim()) return 'Remarks are required to reject a clearance.';
          const c = d.clearances.find((x) => x.id === id);
          if (!c) return 'Clearance not found';
          const approved = status === 'APPROVED';
          const upd = { ...c, status: status as ClearanceStatus, remarks: remarks.trim(), approvedBy: actor.fullName, approvedAt: now(), validUntil: approved ? new Date(Date.now() + POLICY.clearanceValidDays * 864e5).toISOString() : null, updatedAt: now() };
          const p = person(d, c.subjectType, c.subjectId);
          return { ...d, clearances: d.clearances.map((x) => (x.id === id ? upd : x)),
            visits: d.visits.map((v) => (approved && c.subjectType === 'VISITOR' && v.id === c.subjectId && v.status === 'PENDING_CLEARANCE' ? { ...v, status: 'READY_FOR_ENTRY' as const } : v)),
            audit: log(d, actor, approved ? 'CLEARANCE_APPROVED' : 'CLEARANCE_REJECTED', `${p?.name ?? 'Unknown'} (${p?.code ?? '-'})`, null) };
        }),
        recordEntry: (u, t, id) => commit((d) => {
          const actor = d.users.find((x) => x.id === u.id && x.status === 'ACTIVE');
          if (!actor || actor.role !== 'SECURITY' || !actor.assignedGateId || !d.gates.some((g) => g.id === actor.assignedGateId)) return 'You are not authorized to perform this action.';
          const why = entryReasons(d, t, id);
          if (why.length) return why[0] === 'Already inside the premises' ? 'This person already has an active entry.' : `Entry restricted: ${why.join(', ')}.`;
          const p = person(d, t, id)!, g = actor.assignedGateId;
          return { ...d, sessions: [...d.sessions, { id: uid(), subjectType: t, subjectId: id, entryGateId: g, entryTime: now(), entryBy: actor.fullName, exitGateId: null, exitTime: null, exitBy: null, status: 'INSIDE' }],
            visits: d.visits.map((v) => (t === 'VISITOR' && v.id === id ? { ...v, status: 'INSIDE' as const } : v)),
            audit: log(d, actor, 'ENTRY', `${p.name} (${p.code}) entered`, g) };
        }),
        recordExit: (u, t, id) => commit((d) => {
          const actor = d.users.find((x) => x.id === u.id && x.status === 'ACTIVE');
          if (!actor || actor.role !== 'SECURITY' || !actor.assignedGateId || !d.gates.some((g) => g.id === actor.assignedGateId)) return 'You are not authorized to perform this action.';
          const s = activeSession(d, t, id);
          if (!s) return 'No active entry was found.';
          if (!POLICY.crossGateExit && s.entryGateId !== actor.assignedGateId) return 'Exit must be recorded at the entry gate.';
          const p = person(d, t, id)!, g = actor.assignedGateId;
          return { ...d, sessions: d.sessions.map((x) => (x.id === s.id ? { ...x, exitGateId: g, exitTime: now(), exitBy: actor.fullName, status: 'EXITED' as const } : x)),
            visits: d.visits.map((v) => (t === 'VISITOR' && v.id === id ? { ...v, status: 'EXITED' as const } : v)),
            audit: log(d, actor, 'EXIT', `${p.name} (${p.code}) exited`, g) };
        }),
        resetDemo: (u) => {
          if (u.role !== 'SUPER_ADMIN') return { ok: false, msg: 'Only a Super Admin can reset demo data.' };
          return commit((d) => {
            const actor = d.users.find((x) => x.id === u.id && x.role === 'SUPER_ADMIN' && x.status === 'ACTIVE');
            if (!actor) return 'Only an active Super Admin can reset demo data.';
            const seed = buildSeed();
            return { ...seed, rev: d.rev + 1, audit: log(seed, actor, 'DEMO_RESET', 'Demo data was reset to the original seed dataset.', null) };
          });
        },
      };
    },
    {
      name: KEY,
      version: 2,
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => pickDB(s) as Store,
      merge: (persistedState, currentState) => {
        const saved = persistedState as Partial<DB> | undefined;
        if (typeof saved?.rev === 'number' && saved.rev <= currentState.rev) return currentState;
        return { ...currentState, ...saved };
      },
      migrate: (persistedState) => {
        const seed = buildSeed();
        const saved = persistedState && typeof persistedState === 'object' ? persistedState as Partial<DB> : {};
        const sourceContractors = Array.isArray(saved.contractors) ? saved.contractors : seed.contractors;
        const contractors = sourceContractors.map((contractor, index) => ({
          ...seed.contractors[index],
          ...contractor,
          contractorCode: contractor.contractorCode ?? `CTR-${String(index + 1).padStart(3, '0')}`,
        }));
        return pickDB({
          ...seed,
          users: Array.isArray(saved.users) ? saved.users : seed.users,
          gates: Array.isArray(saved.gates) ? saved.gates : seed.gates,
          visitors: Array.isArray(saved.visitors) ? saved.visitors : seed.visitors,
          visits: Array.isArray(saved.visits) ? saved.visits : seed.visits,
          personnel: Array.isArray(saved.personnel) ? saved.personnel : seed.personnel,
          cards: Array.isArray(saved.cards) ? saved.cards : seed.cards,
          contractors,
          departments: Array.isArray(saved.departments) ? saved.departments : seed.departments,
          workAreas: Array.isArray(saved.workAreas) ? saved.workAreas : seed.workAreas,
          clearances: Array.isArray(saved.clearances) ? saved.clearances : seed.clearances,
          sessions: Array.isArray(saved.sessions) ? saved.sessions : seed.sessions,
          audit: Array.isArray(saved.audit) ? saved.audit : seed.audit,
          rev: typeof saved.rev === 'number' && Number.isFinite(saved.rev) ? saved.rev : seed.rev,
        }) as Store;
      },
    },
  ),
);
refresh = () => void useApp.persist.rehydrate();

/** Cross-tab sync: BroadcastChannel + storage-event fallback + refresh on tab focus. Returns cleanup. */
export function startSync() {
  channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('pam-sync') : null;
  if (channel) channel.onmessage = refresh;
  const onStorage = (e: StorageEvent) => { if (!channel && e.key === KEY) refresh(); };
  const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
  window.addEventListener('storage', onStorage);
  document.addEventListener('visibilitychange', onVis);
  return () => { channel?.close(); channel = null; window.removeEventListener('storage', onStorage); document.removeEventListener('visibilitychange', onVis); };
}
