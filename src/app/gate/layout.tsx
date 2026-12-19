import { History, LayoutDashboard, Search, UserPlus } from 'lucide-react';
import { Shell } from '@/components/shell';
const nav = [
  { href: '/gate/dashboard', label: 'Gate Dashboard', icon: <LayoutDashboard size={16} /> },
  { href: '/gate/register-visitor', label: 'Register Visitor', icon: <UserPlus size={16} /> },
  { href: '/gate/search', label: 'Search & Entry / Exit', icon: <Search size={16} /> },
  { href: '/gate/history', label: 'Gate History', icon: <History size={16} /> },
];
export default function GateLayout({ children }: { children: React.ReactNode }) {
  return <Shell nav={nav} roles={['SECURITY']}>{children}</Shell>;
}
