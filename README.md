# Premises Access Management

A frontend-only visitor, personnel-card, contractor manpower, and gate operations demonstration. It uses Next.js App Router, TypeScript, Tailwind CSS, Zustand, Zod, and date-fns. No backend or external service is required.

## Requirements and run

- Node.js 18.18 or newer (Node 20 LTS recommended).
- npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Other checks:

```bash
npm run lint
npm run typecheck
npm run build
```

## Demo accounts

All accounts use the demonstration password `Demo@123`.

| Role | Email |
| --- | --- |
| Super Admin | `superadmin@demo.example` |
| Administrator | `admin@demo.example` |
| Gate 1 Security | `gate1@demo.example` |
| Gate 2 Security | `gate2@demo.example` |
| Inactive Security | `inactive@demo.example` |

New users created through User Management also use the shared demo password.

## Routes

- `/` — redirects an active session to its role-specific dashboard, otherwise to Login.
- `/login`
- `/admin/dashboard`
- `/admin/visitors`
- `/admin/employees`
- `/admin/safety-clearance`
- `/admin/contractors`
- `/admin/manpower`
- `/admin/gate-activity`
- `/admin/reports`
- `/admin/users`
- `/gate/dashboard`
- `/gate/register-visitor`
- `/gate/search` — unified search, verification, entry, and exit.
- `/gate/history`

## Data, sessions, and synchronization

- `src/stores/app-store.ts` is the canonical persisted business store. It seeds synthetic records once, validates mutations, appends audit events, and persists the resulting state in `localStorage` under `pam-data`.
- Authentication is stored separately in `sessionStorage` under `pam-session`, allowing different roles in separate tabs.
- Business-data updates are broadcast between same-origin tabs using `BroadcastChannel`, with storage-event and tab-visibility rehydration fallbacks. Authentication is not synchronized.
- The Super Admin can restore the seed dataset from User Management. Resetting removes demo changes in this browser origin and notifies other open tabs.
- `src/lib/rules.ts` contains effective card, clearance, and entry eligibility rules. Demonstration policy assumptions are centralized in `src/config/app.ts`; they are not confirmed client policy.
- Responsive layouts include a mobile navigation drawer, single-column forms at narrow widths, and horizontally scrollable table containers.

## Demonstration limitations

Authentication and permissions are simulated frontend behavior, not production security. Data synchronization is limited to compatible tabs in the same browser profile and website origin; there is no cross-device synchronization. Data and images are synthetic; the app does not process real identity documents, biometric data, physical gate controls, or external integrations. Card, clearance, and cross-gate rules are configurable demonstration assumptions, not confirmed operational policy.
