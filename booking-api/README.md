# Booking App

Laravel + Inertia application for **Sistem Peminjaman Ruang FSM UNDIP**. It owns authentication, room reservation, proposal storage, the three-step approval workflow, room management, booking policy, calendar data, and QR verification. The React frontend lives in `resources/js` and is rendered through Inertia; there is no separate client application.

## Overview

A reservation is built around two central tables:

- `documents` — the approval aggregate. It holds the applicant, current approver, status, deadline, proposal fields, and proposal PDF path.
- `room_bookings` — one row per reserved slot. This table is the source of truth for conflicts and room availability.

Creating a reservation immediately holds each slot as `PENDING`. The applicant completes a proposal, submits it before the policy deadline, and the document moves through three approvers. The final approval flips every pending booking to `APPROVED`. Rejection, cancellation, or expiry releases the slots.

## Requirements

| Requirement | Version / notes |
| --- | --- |
| PHP | 8.3+ (`composer.json` platform is 8.3.6; CI runs 8.3 and 8.4) |
| Composer | 2.x |
| Node.js | 22.12+ (CI uses 24), for Vite and the frontend tests |
| Database | SQLite (local and tests), MySQL (common local setup), PostgreSQL 16 (staging and production) |
| PHP extensions | `mbstring`, `pdo_sqlite`, `sqlite3`, `bcmath`, `intl`, `zip`, `gd`; `pdo_pgsql` for PostgreSQL |
| QR images | `gd` works; `imagick` is optional. Without `imagick` the app serves QR codes as SVG. |
| Object storage | Optional. S3 or MinIO for private files; a local private disk works for development. |

## Setup

```bash
cd booking-api
composer install
npm install
cp .env.example .env
php artisan key:generate
```

Configure the database in `.env`, then run the migrations and seeders:

```bash
php artisan migrate:fresh --seed
```

`migrate:fresh` drops every table. Use `php artisan migrate --seed` on an existing database.

Start Laravel and Vite together from the repository root with `npm run dev` (or `./dev.sh`), then open `http://localhost:8000`. Running only `php artisan serve` works after `npm run build`, because Laravel then serves the built assets from `public/build`.

Seeding behavior:

- `ProductionSeeder` always runs: roles, units, booking policy, the `UMUM` workflow, classroom rooms, and special rooms.
- `UserSeeder` runs only when `APP_ENV` is `local` or `testing`. It creates the eight demo accounts listed in the [root README](../README.md#demo-accounts).

Run the scheduler in a separate terminal during development:

```bash
php artisan schedule:work
```

The scheduler expires stale reservations and completes finished bookings. Without it, those transitions only happen when the commands are run manually.

## Environment Variables

Values below reflect `config/*.php` and `.env.example`. The example file does not yet contain every key, so add the missing ones manually when needed.

### Application

| Variable | Default | Notes |
| --- | --- | --- |
| `APP_NAME` | `Laravel` | Set a descriptive name in deployed environments. |
| `APP_ENV` | `local` | `local`, `testing`, `staging`, or `production`. |
| `APP_KEY` | empty | Generate with `php artisan key:generate`. |
| `APP_DEBUG` | `true` | Must be `false` outside local development. |
| `APP_URL` | `http://localhost` | Public base URL of the app, including the gateway prefix. |
| `ASSET_URL` | empty | Base URL for built assets; set it to the same prefixed URL behind the gateway. Read by `npm run build`. |
| `APP_TIMEZONE` | `Asia/Jakarta` | Booking dates and deadlines use this timezone. |
| `APP_LOCALE` | `id` | UI messages and date formatting. |

### Database

| Variable | Notes |
| --- | --- |
| `DB_CONNECTION` | `sqlite`, `mysql`, or `pgsql`. |
| `DB_HOST`, `DB_PORT` | Ignored by SQLite. |
| `DB_DATABASE` | For SQLite, an absolute path or `database/database.sqlite`. Create the file first with `touch database/database.sqlite`. |
| `DB_USERNAME`, `DB_PASSWORD` | Database credentials. |

### Authentication and SSO

| Variable | Default | Notes |
| --- | --- | --- |
| `AUTH_LOCAL_LOGIN` | `off` | `off`, `admin`, or `all`. Controls `POST /login`. |
| `AUTH_DEV_LOGIN` | `false` | Enables `/api/dev/*` for loopback requests in `local`/`development` only. |
| `AUTH_DEV_LOGIN_RATE` | `30` | Dev login requests per minute per IP. E2E uses 1000. |
| `AUTH_DEV_LOGIN_ALLOW_REMOTE` | `false` | Allows dev login from non-loopback addresses. Never enable outside an isolated development machine. |
| `SSO_CLIENT_ID` | empty | Client ID registered with the FSM SSO service. |
| `SSO_CLIENT_SECRET` | empty | Client secret. |
| `SSO_API_URL` | `https://apps-fsm.undip.ac.id/sso_api` | Token validation endpoint base. |
| `SSO_LOGIN_URL` | `https://apps-fsm.undip.ac.id/sso/` | SSO login portal. |
| `SSO_REDIRECT_URI` | empty | Callback registered with SSO, normally `<APP_URL>/auth/sso`. |
| `FRONTEND_URL` | `http://localhost:3000` | Comma-separated origins allowed by CORS (`config/cors.php`). The app itself is same-origin. |
| `FRONTEND_APP_URL` | falls back to `FRONTEND_URL` | Base URL for QR verification links and password reset links. Normally equal to `APP_URL`. |
| `SANCTUM_STATEFUL_DOMAINS` | empty | Read by `config/sanctum.php` only; has no effect because no route uses Sanctum. Removed together with the package. |

### Frontend build

`VITE_*` values are compiled into the bundle by `npm run dev` and `npm run build`. Changing them needs a rebuild.

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_LOCAL_LOGIN` | `false` | Shows the email/password form in the login dialog, together with `AUTH_LOCAL_LOGIN`. |
| `VITE_SSO_CLIENT_ID` | empty | SSO client ID for the browser redirect. Empty makes the SSO button show "Konfigurasi SSO belum lengkap". |
| `VITE_SSO_REDIRECT_URI` | empty | Callback URL sent to the SSO portal. Empty has the same effect. |
| `VITE_SSO_LOGIN_URL` | `https://apps-fsm.undip.ac.id/sso/` | SSO portal; falls back to the default when empty. |

### Storage

| Variable | Default | Notes |
| --- | --- | --- |
| `FILESYSTEM_DISK` | `s3` in code and `.env.example` | Default disk. Set `local` to avoid object storage. |
| `PRIVATE_FILESYSTEM_DRIVER` | `s3` | Driver for the `private` disk: `s3` or `local`. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | empty | S3/MinIO credentials. |
| `AWS_DEFAULT_REGION` | `us-east-1` | S3 region. |
| `AWS_BUCKET` | `pkl` in `.env.example` | Bucket for private files. |
| `AWS_ENDPOINT` | `http://127.0.0.1:9000` in `.env.example` | MinIO or custom S3 endpoint. |
| `AWS_URL` | empty | Optional public URL prefix. |
| `AWS_USE_PATH_STYLE_ENDPOINT` | `true` in `.env.example` | Required by most MinIO setups. |

### Session, cache, queue, mail

| Variable | Default | Notes |
| --- | --- | --- |
| `SESSION_DRIVER` | `database` | Tests use `array`; E2E uses `file`. |
| `SESSION_PATH`, `SESSION_DOMAIN`, `SESSION_SECURE_COOKIE`, `SESSION_SAME_SITE`, `SESSION_COOKIE` | framework defaults | Relevant behind the staging gateway. See `DEPLOYMENT.md`. |
| `CACHE_STORE` | `database` | `array` in tests, `file` in E2E. The SSO exchange code lives in the cache. |
| `QUEUE_CONNECTION` | `database` | The current code dispatches no queued jobs; `sync` also works. |
| `MAIL_MAILER` | `log` | Password reset and verification mail exist but are not part of the reservation flow. |
| `LOG_CHANNEL`, `LOG_STACK`, `LOG_LEVEL` | `stack`, `daily`, `warning` | Production should not log SSO payloads; see `DEPLOYMENT.md`. |

## Storage

The `private` disk stores proposal PDFs and room images:

- Proposal PDFs: `documents/proposals/...`
- Room images: `rooms/...`

Proposal PDFs are never exposed as public URLs; they are streamed through an authorized route. Room photos are served by room ID and path, without authentication:

- `GET /documents/{id}/file/{type}` — currently only `type=proposal`; requires a session and an authorized viewer.
- `GET /api/rooms/{id}/image?path=...` — room photo; public.

For local development without S3 or MinIO:

```dotenv
FILESYSTEM_DISK=local
PRIVATE_FILESYSTEM_DRIVER=local
```

Files then live under `storage/app/private`. No `php artisan storage:link` is needed because Laravel serves the files itself.

For S3 or MinIO, set the driver to `s3` and fill the `AWS_*` variables. The bucket must allow private objects. MinIO usually needs `AWS_ENDPOINT` and `AWS_USE_PATH_STYLE_ENDPOINT=true`.

## Authentication and Authorization

The primary login is SSO FSM UNDIP. Every login method ends in a Laravel session cookie; the browser never holds a bearer token. `POST /login` (email/password) is a local fallback and is disabled by default.

### SSO flow

1. The login dialog redirects the browser to `VITE_SSO_LOGIN_URL` with `client_id` and `redirect_uri`.
2. The SSO engine calls `GET /auth/sso` with the SSO token in the `Authorization` header.
3. Laravel validates the token against `SSO_API_URL/users/me`, creates or updates the local user, stores a one-time exchange code in the cache for two minutes, and returns `{ "callback_url": "/redirect?code=..." }`.
4. The browser lands on `/auth/sso/redirect?code=...` or `/redirect?code=...`. Laravel exchanges the code for a session and redirects to the role's home page.
5. A missing, expired, or reused code redirects to the landing page with a flash error. An existing session is left untouched.

Role rules on first SSO login:

- SSO role `admin` or `superadmin` → local `admin`.
- SSO role `mahasiswa` → local `peminjam`.
- SSO role `dosen` → local `dosen`.
- Any other SSO role → no local role until an admin assigns one.

Users without a role land on `/menunggu-role` and can complete their profile (`PATCH /profile`). Every other page requires an assigned role (`role.assigned`): page visits (GET/HEAD that do not expect JSON, including Inertia visits) redirect to `/menunggu-role`; actions (POST/PUT/DELETE) answer 403 and JSON requests answer 403 JSON.

### Roles

| Role | Slug | Home | Main responsibilities |
| --- | --- | --- | --- |
| Admin | `admin` | `/admin` | Full access, manual bookings, policy, users, units, workflows, rooms, dashboard. |
| Staff Akademik | `staff-akademik` | `/peminjam` | First approval, room management. |
| Supervisor Akademik | `spv-akademik` | `/peminjam` | Second approval, room management. |
| Wakil Dekan 1 | `wadek1` | `/peminjam` | Final approval, room management. |
| Supervisor Sumberdaya | `spv-sumberdaya` | `/peminjam` | Cancels approved bookings that have not started, room management. |
| Mahasiswa | `peminjam` | `/peminjam` | Create and manage own reservations. |
| Dosen | `dosen` | `/peminjam` | Create and manage own reservations. |

Login redirects follow `App\Support\RoleHome`. Approvers land on `/peminjam` and open their queue at `/{role}`. Route groups use `role:<slug,...>` (`EnsureHasRole`), which accepts exactly the listed roles. A page visit by another role redirects to that role's home (`/admin` for admin, `/peminjam` otherwise), matching the old SPA route guards; actions and JSON requests answer 403. If the home itself rejects the role (unknown slug), the answer is 403 instead of a redirect loop. Approvers and admins can also use the `/peminjam` pages.

### Local and dev login

```dotenv
# Enable email/password login for every seeded account.
AUTH_LOCAL_LOGIN=all

# Enable the loopback-only dev endpoints.
AUTH_DEV_LOGIN=true
```

`POST /login` starts a session when local login is enabled. The form appears only when both the frontend is built with `VITE_LOCAL_LOGIN=true` and `AUTH_LOCAL_LOGIN` is not `off`. `GET /api/dev/session` lists one account per role, and `POST /api/dev/login` (optional `user_id`) starts a session. The top bar shows **Masuk sebagai Admin** and **Ganti akun** when dev login is active. `APP_ENV=production` always returns 404 for `/api/dev/*`, even when the flag is on.

### Registration

Public registration is closed. Accounts are created on first SSO login or by an administrator.

## Application Architecture

```text
app/
├── Console/Commands/        app:assign-role, app:verify-environment, bookings:complete, reservations:expire
├── Http/
│   ├── Controllers/Web/     Inertia pages and form actions, grouped by role (Admin, Peminjam, approval)
│   ├── Controllers/Auth/    SSO, session login, dev login, password reset, email verification
│   ├── Controllers/         JSON endpoints that remain (booking rules, availability, QR verify, room image)
│   ├── Middleware/          role, role.assigned, dev-login guard, HandleInertiaRequests
│   └── Requests/            validation per action
├── Models/                  User, Role, Unit, Document, Workflow, Room, RoomBooking, BookingPolicy, ...
├── Services/                business logic (see below)
└── Support/                 shared helpers (RoleHome, FrontendOrigins, ...)
resources/js/
├── pages/                   one Inertia page per route
├── layouts/                 RoleLayout, TopBar, sidebar
├── components/, features/   shared UI and feature components
└── hooks/, lib/, types/     client helpers and prop types
```

Request flow: route → middleware (`auth`, `role.assigned`, `role:<slugs>`) → FormRequest validation → controller → service → model → `Inertia::render` with props, or a redirect with a flash message. `HandleInertiaRequests` shares `auth.user`, flash messages, the role's sidebar navigation, and `app` settings (base path, asset base, dev and local login flags) with every page.

Core services:

| Service | Responsibility |
| --- | --- |
| `ReservationService` | Create reservations, validate modes and slots, detect conflicts, update proposals, cancel. |
| `BookingRuleService` | Date-level rules: closed days, room windows, minimum lead time. |
| `BookingPolicyService` | Active policy, deadline tiers, preview, audit, recalculation. |
| `ProposalCompletenessService` | Required proposal fields and PDF presence. |
| `DocumentService` | Listing, access control, submit/approve/reject/revise. |
| `WorkflowEngine` | Step progression, approver lookup, final booking confirmation. |
| `WorkflowService` | Workflow and step administration. |
| `UserService` | User administration and profile updates. |
| `ReservationExpiryService` | Expire stale drafts and release slots. |
| `BookingCompletionService` | Mark past approved bookings as completed. |
| `RoomService` | Room CRUD and images. |
| `RoomBookingService` | Booking lists, completion, receipts, QR codes, public verification. |
| `CalendarService` | Aggregated calendar events. |

## Domain Model and Business Rules

### Reservation modes

| Mode | Rule |
| --- | --- |
| `one_room_many_dates` | One room, several dates. Dates must differ. Limited by `max_dates_per_room`. |
| `one_date_many_rooms` | One date, several rooms. Rooms must differ. Limited by `max_rooms_per_date`. |

Each mode accepts one or more time slots. Slots within the same request may not overlap.

`buka_sekat` is only valid with `one_date_many_rooms`. All selected rooms must share the same `adjacent_group` and have consecutive `adjacent_position` values.

### Time windows

- Monday–Friday: 09:00 until the room's `weekday_max_end_time` (default 16:30).
- Saturday and Sunday: 09:00–17:00, for every active room.
- Weekday bookings require `is_bookable_weekday = true` on the room.
- Inactive or maintenance rooms cannot be booked.

### Default booking policy

Seeded by `BookingPolicySeeder`; admins can replace it from `/admin/kebijakan-peminjaman`.

| Setting | Default |
| --- | --- |
| Minimum lead time | H-1 |
| Maximum dates per room | 10 |
| Maximum rooms per date | 5 |
| Maximum total room hours | unlimited |
| Deadline tiers | H-15 → 14 days, H-10 → 9, H-6 → 5, H-1 → 1 |

The deadline is computed from the earliest slot date and snapshotted on the document, so later policy changes do not silently move existing deadlines unless an admin runs a recalculation.

### Proposal completeness

A proposal is complete when these `content` fields are filled and a PDF exists on the private disk:

- `event_name`, `event_nature`, `event_form`
- `objectives`, `benefits`, `target_audience`
- `ketua_pelaksana_nama`
- `ketua_pelaksana_identitas` — 10, 14, or 18 digits (NIM/NIP)
- `ketua_pelaksana_hp` — 12–13 digits
- `slots`
- `file_proposal`

Only the event fields (`event_name`, `event_nature`, `event_form`, `objectives`, `benefits`, `target_audience`), `equipment_items`, and the PDF can be edited after the reservation is created. Slots, rooms, and person-in-charge fields are immutable.

### Document lifecycle

```text
DRAFT ──submit──> IN_PROGRESS ──final approval──> APPROVED
  │                   │
  │                   ├──reject──> REJECTED
  │                   └──revise──> REVISION ──resubmit──> IN_PROGRESS
  ├──deadline passed──> EXPIRED
  └──cancel──> CANCELLED
```

- Only the creator can submit. The creator or an admin can cancel.
- Only the current holder can approve, reject, or return a document.
- Rejection marks all pending bookings as rejected.
- Returning for revision resets the document to step 1 and hands it back to the creator.
- Expiry applies to `DRAFT` and `REVISION` documents whose `reservation_deadline` has passed.
- Final approval re-checks every pending booking; if a slot was taken meanwhile, approval fails and the approver must return the document for revision or reject it.

### Approval chain

`WorkflowSeeder` creates one workflow, `Peminjaman Ruang Umum`, with `applies_to_category = UMUM`:

1. Verifikasi Staff Akademik
2. Persetujuan Supervisor Akademik
3. Persetujuan Wakil Dekan I

Documents still `IN_PROGRESS` under the old chain (Supervisor Sumberdaya, Manajer Tata Usaha, Wakil Dekan II) are moved to step 1 of the new chain with `php artisan workflow:reroute-in-progress` (`--dry-run` first; idempotent).

The approver is the first user in the `FAKULTAS` unit holding the step's target role. If no such user exists, submit or approval fails with an explicit error.

### QR verification

Approved and completed bookings can produce a receipt and a QR code. The QR points to `FRONTEND_APP_URL/verifikasi/{bookingId}?token=...`. The token is an HMAC derived by the model; the public `/verifikasi` page (and `GET /api/room-bookings/{id}/verify`) validates it and shows only non-sensitive booking data.

### Admin manual bookings

An admin can create a reservation with `intent=submit`; the document and all booking rows are immediately marked `APPROVED`. This is intended for bookings made outside the normal request flow.

## Routes

Pages are Inertia responses; form actions redirect back with a flash message. Every role route requires `auth` and `role.assigned`. `php artisan route:list` is the source of truth.

### Public and authentication

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/` | Landing page with the login dialog; signed-in users are redirected to their home. |
| `GET` | `/up` | Health check used by `dev.sh`, Playwright, and monitoring. |
| `GET` | `/verifikasi/{bookingId}` | Public QR verification page; requires `token`; throttled 30/min. |
| `GET` | `/auth/sso` | SSO engine callback; validates the SSO token and returns `callback_url`. |
| `GET` | `/auth/sso/redirect`, `/redirect` | Exchange the one-time code for a session. |
| `POST` | `/login` | Email/password login; gated by `AUTH_LOCAL_LOGIN`; throttled 5/min. |
| `POST` | `/logout` | Ends the session. |
| `GET` | `/menunggu-role` | Waiting page for users without a role. |
| `PATCH` | `/profile` | Update `nim_nip`; the name follows SSO. |
| `POST` | `/forgot-password`, `/reset-password` | Password reset (no UI page yet; see follow-ups). |
| `GET` | `/verify-email/{id}/{hash}` | Signed email verification. |
| `POST` | `/email/verification-notification` | Resends verification mail. |

### Applicant (`/peminjam`)

Roles: `peminjam`, `dosen`, `admin`, `spv-sumberdaya`, `staff-akademik`, `spv-akademik`, `wadek1`.

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/peminjam` | Dashboard with calendar. |
| `GET` | `/peminjam/pinjam` | Own reservations. |
| `GET`, `POST` | `/peminjam/pinjam/baru`, `/peminjam/pinjam` | Reservation wizard and create. |
| `GET` | `/peminjam/pinjam/{id}`, `/peminjam/pinjam/{id}/ringkasan` | Detail and summary. |
| `GET`, `PUT` | `/peminjam/pinjam/{id}/proposal` | Proposal form and update (PDF upload). |
| `POST` | `/peminjam/pinjam/{id}/submit`, `/peminjam/pinjam/{id}/cancel` | Submit for approval or cancel. |

### Approvers (`/staff-akademik`, `/spv-akademik`, `/wadek1`)

Each approver role has the same routes under its own prefix.

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/{role}` | Approval queue. |
| `GET` | `/{role}/riwayat` | Processed documents. |
| `GET` | `/{role}/{documentId}` | Document detail. |
| `POST` | `/{role}/{documentId}/approve`, `/reject`, `/revise` | Approval actions; reject and revise require a note. |

### Cancellation (`/spv-sumberdaya`)

Roles: `spv-sumberdaya`, `admin`. Only `APPROVED` documents with no completed booking whose first slot has not started can be cancelled.

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/spv-sumberdaya` | Approved bookings that can still be cancelled. |
| `GET` | `/spv-sumberdaya/{documentId}` | Document detail; `cancellable` tells whether cancellation is allowed. |
| `POST` | `/spv-sumberdaya/{documentId}/cancel-approved` | Cancel the document and all its bookings; requires `reason`. |

### Admin (`/admin`)

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| `GET` | `/admin` | `admin` | Dashboard with calendar and counters. |
| `GET`, `PUT` | `/admin/kebijakan-peminjaman` | `admin` | Booking policy and its audit history. |
| `POST` | `/admin/kebijakan-peminjaman/recalculate` | `admin` | Recompute deadlines; supports dry run. |
| `GET` | `/admin/peminjaman` | `admin` | All bookings. |
| `GET`, `POST` | `/admin/peminjaman/baru`, `/admin/peminjaman` | `admin` | Manual booking. |
| `POST` | `/admin/peminjaman/{id}/complete` | `admin` | Mark an approved booking as completed. |
| `GET`, `POST`, `PUT`, `DELETE` | `/admin/users`, `/admin/units` | `admin` | User and unit administration. |
| `GET` | `/admin/workflows` | `admin` | Workflow list. |
| `PUT` | `/admin/workflows/{id}` | `admin` | Update a workflow (only `UMUM`). |
| `POST` | `/admin/workflows/{id}/steps` | `admin` | Add a step. |
| `PUT`, `DELETE` | `/admin/workflows/{id}/steps/{stepId}` | `admin` | Update or delete a step. |
| `GET`, `POST`, `PUT`, `DELETE` | `/admin/rooms`, `/admin/rooms/{id}/images` | room managers | Rooms and room photos. |

Room managers are `admin`, `staff-akademik`, `spv-akademik`, `wadek1`, and `spv-sumberdaya`.

### Files and JSON endpoints

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/documents/{id}/file/{type}` | Authorized viewer | Streams the proposal PDF. |
| `GET` | `/room-bookings/{id}/qrcode` | Authorized viewer | PNG or SVG QR code. |
| `GET` | `/room-bookings/{id}/receipt` | Authorized viewer | Receipt data (JSON). |
| `GET` | `/booking-rules?date=YYYY-MM-DD` | Session, role | Open rooms and limits for a date; used by the wizard. `throttle:api` (60/min per user). |
| `POST` | `/rooms/check-availability-batch` | Session, role | Availability for a list of slots; used by the wizard. `throttle:api`. |
| `GET` | `/api/rooms/{id}/image?path=...` | Public | Room photo. |
| `GET` | `/api/room-bookings/{id}/verify` | Public | QR verification JSON; requires `token`; throttled 30/min. |
| `GET`, `POST` | `/api/dev/session`, `/api/dev/login` | Dev only | Dev account list and login. |

## Artisan Commands and Scheduler

| Command | Purpose |
| --- | --- |
| `php artisan app:assign-role --email=user@example.com --role=admin` | Assign a role after the user has logged in through SSO at least once. |
| `php artisan app:verify-environment` | Validate staging settings: `APP_ENV=staging`, PostgreSQL, staging database, private bucket, no dev/local login. |
| `php artisan reservations:expire --dry-run` | Count expiring reservations without changing data. |
| `php artisan reservations:expire` | Expire stale drafts and cancel their pending bookings. |
| `php artisan bookings:complete` | Mark past approved bookings as completed. |

Scheduled tasks (`routes/console.php`, timezone `Asia/Jakarta`):

| Command | Schedule |
| --- | --- |
| `reservations:expire` | Daily at 00:05 |
| `bookings:complete` | Daily at 00:10 |

On a server, run `php artisan schedule:run` every minute from cron or a process manager.

## Testing

```bash
php artisan test
```

Tests use SQLite `:memory:` from `phpunit.xml`, so they do not touch local data. The feature suite covers authentication, SSO, reservations, multi-slot conflicts, proposals, approvals, policy versioning, expiry, room management, Inertia pages and props, removed legacy routes, and route caching.

Run the same suite against PostgreSQL 16:

```bash
DB_CONNECTION=pgsql DB_HOST=127.0.0.1 DB_PORT=5432 \
DB_DATABASE=booking_test DB_USERNAME=postgres DB_PASSWORD=postgres \
php artisan test
```

CI runs both database configurations, `composer audit --locked --no-dev`, and a `route:cache`/`config:cache` smoke test.

Frontend checks run from this directory:

```bash
npm test            # Vitest, resources/js/**/*.test.{ts,tsx}
npm run lint
npm run build
npm run budget      # per-page bundle limits in scripts/bundle-budget.json
npm run test:e2e    # Playwright, Laravel on 127.0.0.1:18100
```

See [`../TESTING.md`](../TESTING.md) for the bundle budget rules and the E2E environment.

## Deployment

See [`../DEPLOYMENT.md`](../DEPLOYMENT.md) for the full staging and production procedure. The backend essentials are:

1. Copy `.env.staging.example` (not `.env.example`) and fill the secrets.
2. Run `composer install --no-dev --optimize-autoloader`, then `npm ci && npm run build` once `.env` is in place (the build reads `ASSET_URL` and `VITE_*`).
3. On staging, run `php artisan app:verify-environment` and stop on any error. The command is hard-coded for staging values.
4. Run `php artisan migrate --force`.
5. Run `php artisan db:seed --class=ProductionSeeder --force`.
6. Have the first admin log in through SSO once, then assign the role with `app:assign-role`.
7. Cache configuration, routes, and views.
8. Run the scheduler and point the web server at `public/`.
9. Keep `AUTH_LOCAL_LOGIN=off` and `AUTH_DEV_LOGIN=false`.

`serve.sh` starts PHP's built-in server on `0.0.0.0:20082` by default for simple deployments behind a reverse proxy. Staging runs `artisan serve` under PM2 (see `DEPLOYMENT.md`). Production should eventually use PHP-FPM and a real web server.

## Troubleshooting

**Redirect to `/menunggu-role`, or 403 "Akun Anda menunggu penetapan role oleh admin" for actions/JSON** — the user authenticated but has no local role. Assign one with `app:assign-role`, then ask the user to reload.

**Submit fails with "Approver ... tidak ditemukan"** — no user in the `FAKULTAS` unit holds the step's target role. Seed the demo accounts or assign the role to a real user.

**Proposal or room image upload fails** — the `private` disk is misconfigured. Set `PRIVATE_FILESYSTEM_DRIVER=local` plus `FILESYSTEM_DISK=local`, or provide valid S3/MinIO credentials and bucket.

**SQLite "database does not exist"** — create `database/database.sqlite` with `touch database/database.sqlite`, or set `DB_DATABASE` to an absolute path.

**Signed out right after login** — the session cookie does not reach the app. `SESSION_PATH` must match the gateway prefix (`/` locally), `SESSION_COOKIE` must be unique per environment on the same host, and `SESSION_SECURE_COOKIE=true` requires HTTPS.

**SSO login returns to the landing page with "Kode login SSO tidak valid"** — the two-minute exchange code expired or was reused.

**SSO redirects to the wrong place** — `SSO_REDIRECT_URI` and `VITE_SSO_REDIRECT_URI` must match the callback registered with SSO. Rebuild the frontend after changing `VITE_*` values.

**Reservations never expire** — the scheduler is not running. Start `php artisan schedule:work` locally or configure cron/PM2 on the server.

## Follow-ups after the migration

Known gaps that the one-to-one port from the SPA did not fix:

- **Password reset link** points to `FRONTEND_APP_URL/password-reset/{token}` (`AppServiceProvider`), but no page serves that path.
- **Email verification** redirects to `FRONTEND_APP_URL/dashboard?verified=1` (`VerifyEmailController`) and `redirect()->intended('/dashboard')` (`EmailVerificationNotificationController`), but `/dashboard` is not a route. The `verified` middleware alias and `EnsureEmailIsVerified` are unused.
- **Auth routes moved from the `api` group to `web`**: they now use CSRF and no longer share the global 60/min limiter. No UI calls them yet.
- **Sanctum**: `laravel/sanctum`, `config/sanctum.php`, and the `personal_access_tokens` table are still installed although nothing authenticates with tokens. Add a negative test that a bearer token is rejected before removing them.
- **Dev login**: the `dev-login` limiter runs before `EnsureDevLoginEnabled`, so in production the 31st request per minute gets 429 instead of 404. The `app.devLogin` prop does not check loopback, so the button can appear for a non-loopback visitor and then fail.
- **CSRF exemption for `api/dev/*`** (`bootstrap/app.php`) allows login CSRF in local development. Send the XSRF header from `layouts/TopBar.tsx` and `e2e/helpers/auth.ts`, then remove the exemption.
- **CORS** (`config/cors.php`) still allows credentials for `api/*`, `sanctum/csrf-cookie`, `login`, `logout`, and `register` from `FRONTEND_URL`. The app is same-origin, so this can be narrowed.
- **Availability batch** (`/rooms/check-availability-batch`) has no upper bound on the number of `slots`.
- **ESLint** does not ignore `playwright-report/`, `test-results/`, and `blob-report/`.
- **PHP-FPM**: staging and production still run PHP's built-in server.
