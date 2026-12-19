export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'SECURITY';
export type SubjectType = 'VISITOR' | 'PERSONNEL'; // for VISITOR, subjectId is the visit id
export interface User { id: string; fullName: string; email: string; role: Role; assignedGateId: string | null; status: 'ACTIVE' | 'INACTIVE'; createdAt?: string; updatedAt?: string; lastLoginAt?: string | null; }
export interface Gate { id: string; name: string; code?: string; status?: 'ACTIVE' | 'INACTIVE'; description?: string; }
export interface Visitor { id: string; visitorCode: string; fullName: string; mobileNumber: string; address: string; createdAt: string; updatedAt?: string; archivedAt?: string | null; idProofType?: string; maskedIdProofNumber?: string; photoReference?: string | null; }
export type VisitStatus = 'REGISTERED' | 'PENDING_CLEARANCE' | 'READY_FOR_ENTRY' | 'INSIDE' | 'EXITED' | 'CANCELLED';
export interface Visit { id: string; visitorId: string; visitPurpose: string; registrationGateId: string; status: VisitStatus; createdAt: string; updatedAt?: string; registeredBy?: string; clearanceId?: string; }
export interface Personnel { id: string; personnelCode: string; fullName: string; mobileNumber: string; personnelType: 'EMPLOYEE' | 'CONTRACTOR_WORKER'; contractorId: string | null; departmentId: string; designation: string; status: 'ACTIVE' | 'INACTIVE'; workAreaId?: string | null; supervisor?: string; photoReference?: string | null; createdAt?: string; updatedAt?: string; }
export type CardStatus = 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'PENDING_VERIFICATION' | 'REJECTED';
export interface Card { id: string; personnelId: string; cardNumber: string; cardCategory: 'GREEN' | 'WHITE'; status: CardStatus; validUntil: string; issuedAt?: string; validFrom?: string; createdAt?: string; updatedAt?: string; }
export interface Contractor { id: string; companyName: string; status: 'ACTIVE' | 'INACTIVE'; contractorCode?: string; contactPerson?: string; contactNumber?: string; email?: string; address?: string; createdAt?: string; updatedAt?: string; }
export interface Department { id: string; name: string; code?: string; }
export interface WorkArea { id: string; name: string; departmentId: string; description?: string; }
export type ClearanceStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'NOT_REQUIRED';
export interface Clearance { id: string; subjectType: SubjectType; subjectId: string; status: ClearanceStatus; validUntil: string | null; remarks: string; approvedBy: string | null; approvedAt: string | null; inductionCompleted?: boolean; inductionDate?: string | null; requiredDocumentReceived?: boolean; updatedAt?: string; }
export interface Session { id: string; subjectType: SubjectType; subjectId: string; entryGateId: string; entryTime: string; entryBy: string; exitGateId: string | null; exitTime: string | null; exitBy: string | null; status: 'INSIDE' | 'EXITED'; visitId?: string; verificationMethod?: 'MANUAL' | 'CARD_LOOKUP'; createdAt?: string; updatedAt?: string; }
export interface Audit { id: string; actorName: string; action: string; description: string; gateId: string | null; createdAt: string; actorId?: string; entityType?: string; entityId?: string; }
export interface DB { users: User[]; gates: Gate[]; visitors: Visitor[]; visits: Visit[]; personnel: Personnel[]; cards: Card[]; contractors: Contractor[]; departments: Department[]; workAreas: WorkArea[]; clearances: Clearance[]; sessions: Session[]; audit: Audit[]; rev: number; }
export interface Res { ok: boolean; msg: string; dup?: boolean; }
