import type { User } from '@/types';
export const PRODUCT = { name: 'Premises Access Management', short: 'PAM' };
export const DEMO_PASSWORD = 'Demo@123';
// Demonstration assumptions only - not confirmed client policy.
export const POLICY = {
  clearanceRequired: { GREEN: false, WHITE: true } as Record<'GREEN' | 'WHITE', boolean>,
  crossGateExit: true,
  clearanceValidDays: 90,
};
export const homeFor = (u: Pick<User, 'role'>) => (u.role === 'SECURITY' ? '/gate/dashboard' : '/admin/dashboard');
