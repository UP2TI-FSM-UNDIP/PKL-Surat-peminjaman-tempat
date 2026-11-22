# Booking Web

React single-page application for **Sistem Peminjaman Ruang FSM UNDIP**. It consumes the Laravel API in [`../booking-api`](../booking-api/README.md) and provides the reservation wizard, approval queues, calendar, room management, admin policy editor, and public QR verification page.

## Overview

The app is a role-based SPA served under `/peminjaman-ruang/` (configurable). It has no server-side rendering. Authentication is handled by the FSM SSO service; the API returns a Sanctum token that the client stores and sends as a bearer token.

Main areas:

- **Peminjam / Dosen** — create reservations, complete proposals, track status, cancel, view receipts and QR codes.
- **Supervisor Sumberdaya, Manajer Tata Usaha, Wakil Dekan 2** — approval queues, detail pages, history.
- **Admin** — dashboard, manual bookings, rooms, units, users, workflows, booking policy.
- **Public** — QR verification page at `/verifikasi/$bookingId`.

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI | React 19, TypeScript 5.9 |
| Build | Vite 7, SWC React plugin |
| Routing | TanStack Router (file-based routes, generated route tree) |
| Server state | TanStack Query 5 |
| HTTP | Axios |
| Styling | Tailwind CSS 4, shadcn/ui components on Radix primitives |
| Calendar | FullCalendar 6 |
| Unit tests | Vitest |
| E2E | Playwright (Chromium) |

## Requirements

- Node.js 22.12+ (CI uses Node 24)
- npm (bundled with Node)
- A running API instance; see the [API README](../booking-api/README.md)

## Setup

```bash
cd booking-web
npm install
cp .env.example .env
```

Fill `.env`:

```dotenv
VITE_API_URL=http://localhost:8000/api
VITE_BASE_PATH=/peminjaman-ruang/
VITE_LOCAL_LOGIN=true
VITE_DEV_LOGIN=true
```

Start the dev server:

```bash
npm run dev
```

The app runs at `http://localhost:20081/peminjaman-ruang/`. The port and base path come from `vite.config.ts` and `VITE_BASE_PATH`.

If you use the root `dev.sh`, it starts both the API and this Vite server with the same defaults.

## Environment Variables

Vite exposes only variables prefixed with `VITE_`. Values are baked in at build time, so restart or rebuild after changing them.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | none | API base URL including `/api`, for example `http://localhost:8000/api`. |
| `VITE_BASE_PATH` | No | `/peminjaman-ruang/` | Public base path. Must start and end with `/`; the build fails otherwise. |
| `VITE_LOCAL_LOGIN` | No | `false` | `true` shows the email/password form. The API must also allow local login. |
| `VITE_DEV_LOGIN` | No | `false` | Forces the "Ganti akun" account switcher in production builds. The dev server enables it automatically. |
| `VITE_SSO_CLIENT_ID` | For SSO | empty | Client ID registered with FSM SSO. |
| `VITE_SSO_REDIRECT_URI` | For SSO | empty | Callback registered with SSO, normally the API's `/auth/sso` URL. |
| `VITE_SSO_LOGIN_URL` | No | `https://apps-fsm.undip.ac.id/sso/` | SSO login portal. |

The current `.env.example` only lists four of these keys. Add `VITE_BASE_PATH`, `VITE_LOCAL_LOGIN`, and `VITE_DEV_LOGIN` manually when needed.

SSO is optional for local development. Without it, use dev login or local email/password login:

```dotenv
# booking-api/.env
AUTH_DEV_LOGIN=true
AUTH_LOCAL_LOGIN=all
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 20081. |
| `npm run route:generate` | Regenerate `src/routeTree.gen.ts` from `src/routes`. |
| `npm run build` | Generate routes, type-check, and build to `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run lint` | Run ESLint. |
| `npm test` | Run Vitest once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run test:e2e` | Run Playwright against a fresh API and dev server. |
| `npm run test:e2e:report` | Open the last Playwright HTML report. |

## Project Structure

```text
booking-web/
├── e2e/                    Playwright specs and helpers
├── public/                 Static icons and manifest
├── src/
│   ├── components/
│   │   ├── Auth/           Login modal, profile completion
│   │   ├── common/         Shared pages and layout pieces
│   │   ├── dev/            Dev account switcher and bootstrap
│   │   └── ui/             shadcn/ui primitives
│   ├── constants/          Document statuses and actions
│   ├── features/
│   │   ├── admin-peminjaman/
│   │   ├── admin-policy/
│   │   ├── approvals/
│   │   ├── bookings/
│   │   └── rooms/
│   ├── hooks/              Shared React hooks
│   ├── layouts/            Sidebar, top bar, menu configuration
│   ├── lib/                Axios instance, base path, role routes, pure rules and tests
│   ├── routes/             TanStack file-based routes
│   ├── services/           One API client per domain
│   ├── types/              Shared TypeScript types
│   └── utils/              Document utilities
├── playwright.config.ts
├── vite.config.ts
└── vitest.config.ts
```

Route files are generated into `src/routeTree.gen.ts`. Do not edit that file manually; run `npm run route:generate` or any command that triggers the Vite plugin.

## Routes and Access

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing page and login. |
| `/redirect` | Public | Portal-initiated SSO callback. |
| `/sso/callback` | Public | App-initiated SSO callback. |
| `/menunggu-role` | Authenticated without a role | Waiting page for accounts pending role assignment. |
| `/verifikasi/$bookingId` | Public | QR receipt verification. |
| `/peminjam/` | `peminjam`, `dosen` | Applicant dashboard. |
| `/peminjam/pinjam/` | `peminjam`, `dosen` | Reservation list. |
| `/peminjam/pinjam/baru` | `peminjam`, `dosen` | Multi-slot reservation wizard. |
| `/peminjam/pinjam/$documentId` | `peminjam`, `dosen` | Reservation detail. |
| `/peminjam/pinjam/$documentId/proposal` | `peminjam`, `dosen` | Proposal form and PDF upload. |
| `/peminjam/pinjam/$documentId/ringkasan` | `peminjam`, `dosen` | Summary and timeline. |
| `/spv-sumberdaya/` | `spv-sumberdaya` | Approval queue. |
| `/spv-sumberdaya/$documentId` | `spv-sumberdaya` | Approval detail. |
| `/spv-sumberdaya/riwayat` | `spv-sumberdaya` | Approval history. |
| `/manajer-tata-usaha/...` | `manajer-tata-usaha` | Queue, detail, history. |
| `/wadek2/...` | `wadek2` | Queue, detail, history. |
| `/admin/` | `admin` | Dashboard. |
| `/admin/peminjaman/` | `admin` | All bookings. |
| `/admin/peminjaman/baru` | `admin` | Manual booking. |
| `/admin/rooms/` | `admin` and room managers | Room management. Room managers are `wadek2`, `manajer-tata-usaha`, and `spv-sumberdaya`. |
| `/admin/units/` | `admin` | Unit management. |
| `/admin/users/` | `admin` | User management. |
| `/admin/workflows/` | `admin` | Workflow and step management. |
| `/admin/kebijakan-peminjaman` | `admin` | Booking policy editor, preview, simulator, audit. |

Each role layout redirects unauthenticated users to `/` and users with a different role to their own home. The `/admin` layout also admits room managers on `/admin/rooms`. `ROLE_HOME` in `src/lib/roleRoutes.ts` is the single source of truth for role landing pages.

## Authentication Flow

### SSO login

The login modal redirects the browser to the SSO portal with `client_id` and `redirect_uri`. SSO then calls the API, which validates the token and returns a callback URL.

Two callback paths exist:

- **App-initiated (Flow A):** SSO calls `/auth/sso`; the API validates the token and returns a callback URL. SSO sends the browser to `/auth/sso/redirect?token=...`, which redirects to `FRONTEND_APP_URL/sso/callback?token=...`.
- **Portal-initiated (Flow B):** SSO redirects the browser directly to `FRONTEND_APP_URL/redirect?token=...`.

Both pages store the token, fetch `GET /api/user`, persist the user profile, and redirect by role. If the profile is incomplete, the global `ProfileCompletionModal` takes over.

### Session storage

| Key | Content |
| --- | --- |
| `token` | Sanctum bearer token |
| `userId`, `userEmail`, `userName`, `userNim` | Basic profile |
| `role`, `roleName`, `roleId` | Role data |
| `unitId`, `userUnit` | Unit data |
| `isProfileCompleted` | Profile completion flag |

`src/lib/axios.ts` attaches the token to every request. On a `401` response it removes the token and redirects to the app base path, so the user can log in again.

### Dev login

The API must have `AUTH_DEV_LOGIN=true`. Under `npm run dev`, the app enables the dev UI automatically; a production build needs `VITE_DEV_LOGIN=true` at build time. The top bar then shows "Ganti akun". The switcher calls `GET /api/dev/session` and `POST /api/dev/login`, then replaces the stored token. It only works against a local API from loopback.

At the landing page, the app also signs in automatically as the default Admin when no token exists. Logging out opts the current tab out of auto-login so the SSO flow can be tested; "Masuk sebagai Admin" re-enables it.

### Local login

When `VITE_LOCAL_LOGIN=true` and the API has `AUTH_LOCAL_LOGIN=all` (or `admin`), the login modal shows the email/password form. The default seeded password is `password`.

## Data Fetching

- `src/services/*` contains one client per domain: auth, users, roles, units, workflows, documents, reservations, bookings, rooms, policy, dashboard, and files.
- Components use TanStack Query for caching, loading states, and invalidation after mutations.
- Pure business helpers live in `src/lib` and `src/features/bookings` and are unit-tested with Vitest: slot rules, policy rules, proposal completeness, base path, role routing, calendar status.

## Base Path and Build

The app is deployed under a subpath, not at the domain root:

```dotenv
VITE_BASE_PATH=/peminjaman-ruang/
```

`vite.config.ts` validates that the value starts and ends with `/` and uses it as Vite's `base`. The router receives `import.meta.env.BASE_URL` through `routerBasePath()`.

Build with:

```bash
npm run build
```

The output is `dist/`. The reverse proxy must:

1. Serve assets under the same base path.
2. Fall back to `index.html` for client-side routes.
3. Keep the API on a separate path, for example `/peminjaman-ruang-api`.

If the base path differs between build, gateway, and API redirect URL, the app loads but assets or callbacks return 404. `VITE_BASE_PATH` is fixed at build time, so rebuild after changing it.

## Testing

### Unit tests

```bash
npm test
```

Vitest covers pure logic and does not need a browser or API. Test files sit next to the code they test, for example `src/lib/slotRules.test.ts` and `src/lib/policyRules.test.ts`.

### End-to-end tests

```bash
npx playwright install chromium
npm run test:e2e
npm run test:e2e:report
```

Playwright runs Chromium with one worker and starts both servers itself:

- API at `http://127.0.0.1:18000`, using `booking-api/database/e2e.sqlite`.
- Vite at `http://127.0.0.1:20181/peminjaman-ruang/`.

The API server is migrated and seeded from scratch for every run; the local development database is not touched. The suite covers authentication, dev login, role access, reservations, multi-slot and multi-room bookings, proposals, approval branches, cancellation, calendar, rooms, policy, admin writes, uploads, profile, sidebar, and motion.

In CI, Playwright retries once and uploads the report on failure.

## Troubleshooting

**Blank page or 404 for `/assets/...`** — the gateway base path does not match `VITE_BASE_PATH`. Rebuild with the production value and check the proxy rules.

**API calls go to the wrong host or return 404** — `VITE_API_URL` must include the `/api` suffix and the correct port. Restart Vite after editing `.env`.

**CORS errors** — add the exact frontend origin to `FRONTEND_URL` in `booking-api/.env`, including scheme and port.

**Login redirects back to the landing page** — the stored token is invalid or expired. The axios interceptor clears it on 401. Log in again; check that the API is reachable.

**"Ganti akun" is missing** — `AUTH_DEV_LOGIN=true` is required, and the request must come from loopback. In a built preview, also build with `VITE_DEV_LOGIN=true`. Restart both servers after changing API env values.

**Route not found after adding a page** — regenerate the route tree with `npm run route:generate`. The Vite plugin also regenerates it on dev start.

**Port 20081 already in use** — stop the other process or run the root `dev.sh` with `WEB_PORT=20082`.

**Playwright cannot start the API** — ensure `booking-api/vendor` exists and PHP has `pdo_sqlite`. The E2E config creates `database/e2e.sqlite` automatically.
