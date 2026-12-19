import { Activity, Building2, ClipboardCheck, CreditCard, FileText, HardHat, LayoutDashboard, UserCog, Users } from 'lucide-react';
import { Shell } from '@/components/shell';
const nav = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
  { href: '/admin/visitors', label: 'Visitors', icon: <Users size={16} /> },
  { href: '/admin/employees', label: 'Employees & Cards', icon: <CreditCard size={16} /> },
  { href: '/admin/contractors', label: 'Contractors', icon: <Building2 size={16} /> },
  { href: '/admin/manpower', label: 'Contractor Manpower', icon: <HardHat size={16} /> },
  { href: '/admin/safety-clearance', label: 'Safety & Clearance', icon: <ClipboardCheck size={16} /> },
  { href: '/admin/gate-activity', label: 'Gate Activity', icon: <Activity size={16} /> },
  { href: '/admin/reports', label: 'Reports & Activity', icon: <FileText size={16} /> },
  { href: '/admin/users', label: 'User Management', icon: <UserCog size={16} /> },
];
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Shell nav={nav} roles={['SUPER_ADMIN', 'ADMIN']}>{children}</Shell>;
}
