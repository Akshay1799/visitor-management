import type { Card, Clearance, DB, Personnel, Session, Visit, Visitor, WorkArea } from '@/types';
const FIRST = ['Aarav', 'Vivaan', 'Rohan', 'Amit', 'Suresh', 'Ramesh', 'Priya', 'Anita', 'Sunita', 'Kavita', 'Deepak', 'Manoj', 'Neha', 'Pooja', 'Rahul', 'Sanjay'];
const LAST = ['Sharma', 'Verma', 'Patel', 'Singh', 'Yadav', 'Mishra', 'Gupta', 'Joshi', 'Nair', 'Reddy', 'Kumar', 'Chouhan'];
const DESIG = ['Operator', 'Technician', 'Supervisor', 'Clerk', 'Engineer', 'Fitter'];
const TRADES = ['Welder', 'Electrician', 'Rigger', 'Scaffolder', 'Helper', 'Painter'];
const PURPOSE = ['Vendor meeting', 'Equipment delivery', 'Audit', 'Interview', 'Site inspection'];

export function buildSeed(): DB {
  let s = 7;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const name = () => `${pick(FIRST)} ${pick(LAST)}`;
  const phone = () => `9${String(Math.floor(r() * 1e9)).padStart(9, '0')}`;
  const now = Date.now(), H = 36e5, D = 864e5;
  const iso = (t: number) => new Date(t).toISOString();
  const gname = (g: string) => (g === 'g1' ? 'Gate 1 Security' : 'Gate 2 Security');
  const departmentNames = ['Production', 'Maintenance', 'Quality', 'Stores', 'Safety', 'Administration'];
  const departments = departmentNames.map((name, i) => ({ id: `d${i + 1}`, name, code: `D${String(i + 1).padStart(2, '0')}` }));
  const workAreas: WorkArea[] = [
    { id: 'w1', name: 'Production Line A', departmentId: 'd1' },
    { id: 'w2', name: 'Production Line B', departmentId: 'd1' },
    { id: 'w3', name: 'Plant Maintenance', departmentId: 'd2' },
    { id: 'w4', name: 'Workshop', departmentId: 'd2' },
    { id: 'w5', name: 'Quality Lab', departmentId: 'd3' },
    { id: 'w6', name: 'Central Stores', departmentId: 'd4' },
    { id: 'w7', name: 'Safety Office', departmentId: 'd5' },
    { id: 'w8', name: 'Administration Block', departmentId: 'd6' },
  ];

  const personnel: Personnel[] = [], cards: Card[] = [], clearances: Clearance[] = [], sessions: Session[] = [];
  for (let i = 0; i < 450; i++) {
    const worker = i >= 365;
    const departmentId = `d${(i % 6) + 1}`;
    const workAreaId = workAreas.find((area) => area.departmentId === departmentId)?.id;
    personnel.push({ id: `p${i}`, personnelCode: worker ? `CW-${1001 + i - 365}` : `EMP-${1001 + i}`, fullName: name(), mobileNumber: phone(),
      personnelType: worker ? 'CONTRACTOR_WORKER' : 'EMPLOYEE', contractorId: worker ? `c${(i % 5) + 1}` : null, departmentId, workAreaId,
      designation: worker ? pick(TRADES) : pick(DESIG), status: i % 53 === 0 ? 'INACTIVE' : 'ACTIVE' });
    const cat = i < 400 ? 'GREEN' : 'WHITE';
    const expired = i % 23 === 5;
    cards.push({ id: `k${i}`, personnelId: `p${i}`, cardNumber: `${cat === 'GREEN' ? 'GC' : 'WC'}-${String(10001 + i)}`, cardCategory: cat,
      status: i % 31 === 7 ? 'SUSPENDED' : i % 41 === 9 ? 'PENDING_VERIFICATION' : 'ACTIVE', validUntil: iso(expired ? now - 30 * D : now + (60 + r() * 300) * D) });
    const pending = cat === 'WHITE' && i % 3 === 0;
    clearances.push({ id: `cl-p${i}`, subjectType: 'PERSONNEL', subjectId: `p${i}`, status: cat === 'GREEN' ? 'NOT_REQUIRED' : pending ? 'PENDING' : 'APPROVED',
      validUntil: cat === 'WHITE' && !pending ? iso(now + 120 * D) : null, remarks: '', approvedBy: cat === 'WHITE' && !pending ? 'Administrator' : null, approvedAt: null });
  }

  const visitors: Visitor[] = [], visits: Visit[] = [];
  for (let v = 0; v < 50; v++) visitors.push({ id: `v${v}`, visitorCode: `VIS-${String(v + 1).padStart(4, '0')}`, fullName: name(), mobileNumber: phone(), address: 'Demo address, Madhya Pradesh', createdAt: iso(now - 6 * D) });
  for (let j = 0; j < 72; j++) {
    const gate = `g${(j % 2) + 1}`, created = now - (j * 2 + 1) * 1.5 * H;
    const status = j < 8 ? 'PENDING_CLEARANCE' : j < 12 ? 'INSIDE' : 'EXITED';
    visits.push({ id: `vt${j}`, visitorId: `v${j % 50}`, visitPurpose: pick(PURPOSE), registrationGateId: gate, status, createdAt: iso(created) });
    clearances.push({ id: `cl-vt${j}`, subjectType: 'VISITOR', subjectId: `vt${j}`, status: j < 8 ? 'PENDING' : 'APPROVED', validUntil: j < 8 ? null : iso(now + 30 * D), remarks: '', approvedBy: j < 8 ? null : 'Administrator', approvedAt: null });
    if (j >= 8) {
      const entry = j < 12 ? now - r() * 5 * H : created + 0.5 * H;
      const out = j < 12 ? null : entry + (0.5 + r() * 3) * H;
      sessions.push({ id: `s-v${j}`, subjectType: 'VISITOR', subjectId: `vt${j}`, entryGateId: gate, entryTime: iso(entry), entryBy: gname(gate), exitGateId: out ? `g${((j + 1) % 2) + 1}` : null, exitTime: out ? iso(out) : null, exitBy: out ? gname(`g${((j + 1) % 2) + 1}`) : null, status: out ? 'EXITED' : 'INSIDE' });
    }
  }
  for (let k = 0; k < 440; k++) {
    const g = `g${(k % 2) + 1}`, g2 = `g${((k + (k % 5 === 0 ? 1 : 0)) % 2) + 1}`;
    const entry = now - 14 * H - r() * 6 * D, out = entry + (1 + r() * 8) * H;
    sessions.push({ id: `s-p${k}`, subjectType: 'PERSONNEL', subjectId: `p${(k * 7 + 3) % 450}`, entryGateId: g, entryTime: iso(entry), entryBy: gname(g), exitGateId: g2, exitTime: iso(out), exitBy: gname(g2), status: 'EXITED' });
  }
  for (let k = 0; k < 20; k++) {
    const g = `g${(k % 2) + 1}`;
    sessions.push({ id: `s-a${k}`, subjectType: 'PERSONNEL', subjectId: `p${(k * 21 + 5) % 450}`, entryGateId: g, entryTime: iso(now - r() * 5 * H), entryBy: gname(g), exitGateId: null, exitTime: null, exitBy: null, status: 'INSIDE' });
  }

  return {
    users: [
      { id: 'u1', fullName: 'Super Administrator', email: 'superadmin@demo.example', role: 'SUPER_ADMIN', assignedGateId: null, status: 'ACTIVE' },
      { id: 'u2', fullName: 'Administrator', email: 'admin@demo.example', role: 'ADMIN', assignedGateId: null, status: 'ACTIVE' },
      { id: 'u3', fullName: 'Gate 1 Security', email: 'gate1@demo.example', role: 'SECURITY', assignedGateId: 'g1', status: 'ACTIVE' },
      { id: 'u4', fullName: 'Gate 2 Security', email: 'gate2@demo.example', role: 'SECURITY', assignedGateId: 'g2', status: 'ACTIVE' },
      { id: 'u5', fullName: 'Inactive Staff', email: 'inactive@demo.example', role: 'SECURITY', assignedGateId: 'g1', status: 'INACTIVE' },
    ],
    gates: [{ id: 'g1', name: 'Gate 1' }, { id: 'g2', name: 'Gate 2' }],
    visitors, visits, personnel, cards, clearances, sessions,
    contractors: ['Apex Industrial Services', 'Northfield Engineering', 'Bluepeak Maintenance', 'Sterling Fabricators', 'Orion Site Works'].map((companyName, i) => ({ id: `c${i + 1}`, contractorCode: `CTR-${String(i + 1).padStart(3, '0')}`, companyName, status: 'ACTIVE' as const })),
    departments, workAreas,
    audit: [{ id: 'a0', actorName: 'System', action: 'SEED', description: 'Demo dataset initialised', gateId: null, createdAt: iso(now) }],
    rev: 1,
  };
}
