# Booking API

Laravel JSON API for **Sistem Peminjaman Ruang FSM UNDIP**. The API owns authentication, room reservation, proposal storage, the three-step approval workflow, room management, booking policy, calendar data, and QR verification. The React client lives in [`../booking-web`](../booking-web/README.md).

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
| Database | SQLite (local and tests), MySQL (common local setup), PostgreSQL 16 (staging and production) |
| PHP extensions | `mbstring`, `pdo_sqlite`, `sqlite3`, `bcmath`, `intl`, `zip`, `gd`; `pdo_pgsql` for PostgreSQL |
| QR images | `gd` works; `imagick` is optional. Without `imagick` the API serves QR codes as SVG. |
| Object storage | Optional. S3 or MinIO for private files; a local private disk works for development. |

## Setup

```bash
cd booking-api
composer install
cp .env.example .env
php artisan key:generate
```

Configure the database in `.env`, then run the migrations and seeders:

```bash
php artisan migrate:fresh --seed
php artisan serve
```

`migrate:fresh` drops every table. Use `php artisan migrate --seed` on an existing database.

The API is available at `http://127.0.0.1:8000`. `php artisan serve` uses port 8000, and the root `dev.sh` binds the same host and port by default.

Seeding behavior:

- `ProductionSeeder` always runs: roles, units, booking policy, the `UMUM` workflow, classroom rooms, and special rooms.
- `UserSeeder` runs only when `APP_ENV` is `local` or `testing`. It creates the six demo accounts listed in the [root README](../README.md#demo-accounts).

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
| `APP_URL` | `http://localhost` | Public base URL of the API. |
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
| `AUTH_LOCAL_LOGIN` | `off` | `off`, `admin`, or `all`. Controls `POST /api/login`. |
| `AUTH_DEV_LOGIN` | `false` | Enables `/api/dev/*` for loopback requests in `local`/`development` only. |
| `AUTH_DEV_LOGIN_ALLOW_REMOTE` | `false` | Allows dev login from non-loopback addresses. Never enable outside an isolated development machine. |
| `SSO_CLIENT_ID` | empty | Client ID registered with the FSM SSO service. |
| `SSO_CLIENT_SECRET` | empty | Client secret. |
| `SSO_API_URL` | `https://apps-fsm.undip.ac.id/sso_api` | Token validation endpoint base. |
| `SSO_LOGIN_URL` | `https://apps-fsm.undip.ac.id/sso/` | SSO login portal. |
| `SSO_REDIRECT_URI` | empty | Callback registered with SSO, normally `<APP_URL>/auth/sso`. |
| `FRONTEND_URL` | `http://localhost:3000` | Comma-separated origins allowed by CORS. |
| `FRONTEND_APP_URL` | falls back to `FRONTEND_URL` | Frontend base URL used for SSO redirects and QR verification links. May include a path. |
| `SANCTUM_STATEFUL_DOMAINS` | empty | Only needed for cookie-based Sanctum usage; the SPA uses bearer tokens. |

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
| `SESSION_DRIVER` | `database` | `array` is used by tests and E2E. |
| `SESSION_PATH`, `SESSION_DOMAIN`, `SESSION_SECURE_COOKIE`, `SESSION_SAME_SITE`, `SESSION_COOKIE` | framework defaults | Relevant behind the staging gateway. See `DEPLOYMENT.md`. |
| `CACHE_STORE` | `database` | `array` in tests. |
| `QUEUE_CONNECTION` | `database` | The current code dispatches no queued jobs; `sync` also works. |
| `MAIL_MAILER` | `log` | Password reset and verification mail exist but are not part of the reservation flow. |
| `LOG_CHANNEL`, `LOG_STACK`, `LOG_LEVEL` | `stack`, `daily`, `warning` | Production should not log SSO payloads; see `DEPLOYMENT.md`. |

## Storage

The `private` disk stores proposal PDFs and room images:

- Proposal PDFs: `documents/proposals/...`
- Room images: `rooms/...`

Proposal PDFs are never exposed as public URLs; they are streamed through an authorized API route. Room photos are served by room ID and path, without authentication:

- `GET /api/documents/{id}/file/{type}` — currently only `type=proposal`; requires an authorized viewer.
- `GET /api/rooms/{id}/image?path=...` — room photo; public.

For local development without S3 or MinIO:

```dotenv
FILESYSTEM_DISK=local
PRIVATE_FILESYSTEM_DRIVER=local
```

Files then live under `storage/app/private`. No `php artisan storage:link` is needed because the API serves the files itself.

For S3 or MinIO, set the driver to `s3` and fill the `AWS_*` variables. The bucket must allow private objects. MinIO usually needs `AWS_ENDPOINT` and `AWS_USE_PATH_STYLE_ENDPOINT=true`.

## Authentication and Authorization

The primary login is SSO FSM UNDIP. `POST /api/login` is only a local fallback and is disabled by default.

### SSO flow

1. The frontend redirects the browser to `SSO_LOGIN_URL` with `client_id` and `redirect_uri`.
2. SSO calls `GET /auth/sso` with the SSO token in the `Authorization` header.
3. The API validates the token against `SSO_API_URL/users/me`, creates or updates the local user, and returns `{ "callback_url": "/redirect?token=..." }`.
4. Depending on the flow, the browser lands on either:
   - `GET /auth/sso/redirect?token=...` (app-initiated flow), which redirects to `FRONTEND_APP_URL/sso/callback?token=...`, or
   - `FRONTEND_APP_URL/redirect?token=...` (portal-initiated flow).
5. The frontend stores the Sanctum token and calls `GET /api/user`.

The API issues a Sanctum personal access token. It does not issue JWTs.

Role rules on first SSO login:

- SSO role `admin` or `superadmin` → local `admin`.
- SSO role `mahasiswa` → local `peminjam`.
- SSO role `dosen` → local `dosen`.
- Any other SSO role → no local role until an admin assigns one.

Users without a role can still read their profile, update it, and list units for the profile form. Every other API route requires an assigned role.

### Roles

| Role | Slug | Main responsibilities |
| --- | --- | --- |
| Admin | `admin` | Full access, manual bookings, policy, users, rooms, dashboard. |
| Wakil Dekan 2 | `wadek2` | Final approval, room management. |
| Manajer Tata Usaha | `manajer-tata-usaha` | Second approval, room management. |
| Supervisor Sumberdaya | `spv-sumberdaya` | First approval, room management. |
| Mahasiswa | `peminjam` | Create and manage own reservations. |
| Dosen | `dosen` | Create and manage own reservations. |

`admin` middleware accepts an optional list of extra roles, for example `admin:wadek2,manajer-tata-usaha,spv-sumberdaya`.

### Local and dev login

```dotenv
# Enable email/password login for every seeded account.
AUTH_LOCAL_LOGIN=all

# Enable the loopback-only dev endpoints.
AUTH_DEV_LOGIN=true
```

`POST /api/login` returns a Sanctum token when local login is enabled. `GET /api/dev/session` lists one account per role, and `POST /api/dev/login` accepts an optional `user_id`. Dev tokens last seven days. `APP_ENV=production` always returns 404 for `/api/dev/*`, even when the flag is on.

### Registration

Public registration is closed. Accounts are created on first SSO login or by an administrator.

## Application Architecture

```text
app/
├── Console/Commands/        app:assign-role, app:verify-environment, bookings:complete, reservations:expire
├── Http/
│   ├── Controllers/         thin HTTP layer, grouped by domain
│   ├── Middleware/          admin, role.assigned, dev-login guard
│   └── Requests/            validation per endpoint
├── Models/                  User, Role, Unit, Document, Workflow, Room, RoomBooking, BookingPolicy, ...
├── Services/                business logic (see below)
└── Support/                 shared helpers
```

Request flow: route → middleware (`auth:sanctum`, `role.assigned`, optional `admin`) → FormRequest validation → controller → service → model.

Core services:

| Service | Responsibility |
| --- | --- |
| `ReservationService` | Create reservations, validate modes and slots, detect conflicts, update proposals, cancel. |
| `BookingRuleService` | Date-level rules: closed days, room windows, minimum lead time. |
| `BookingPolicyService` | Active policy, deadline tiers, preview, audit, recalculation. |
| `ProposalCompletenessService` | Required proposal fields and PDF presence. |
| `DocumentService` | Listing, access control, submit/approve/reject/revise, file streaming. |
| `WorkflowEngine` | Step progression, approver lookup, final booking confirmation. |
| `ReservationExpiryService` | Expire stale drafts and release slots. |
| `BookingCompletionService` | Mark past approved bookings as completed. |
| `RoomService` | Room CRUD, images, availability, schedule. |
| `RoomBookingService` | Booking lists, statistics, weekly report, receipts, completion. |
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

- Sunday: closed.
- Monday–Friday: 09:00 until the room's `weekday_max_end_time` (default 16:30).
- Saturday: 09:00–17:00, for every active room.
- Weekday bookings require `is_bookable_weekday = true` on the room.
- Inactive or maintenance rooms cannot be booked.

### Default booking policy

Seeded by `BookingPolicySeeder`; admins can replace it from the UI or API.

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

1. Verifikasi Supervisor Sumberdaya
2. Persetujuan Manajer Tata Usaha
3. Persetujuan Wakil Dekan II

The approver is the first user in the `FAKULTAS` unit holding the step's target role. If no such user exists, submit or approval fails with an explicit error.

### QR verification

Approved and completed bookings can produce a receipt and a QR code. The QR points to `FRONTEND_APP_URL/verifikasi/{bookingId}?token=...`. The token is an HMAC derived by the model; the public API endpoint validates it and returns only non-sensitive booking data.

### Admin manual bookings

An admin can create a reservation with `intent=submit`; the document and all booking rows are immediately marked `APPROVED`. This is intended for bookings made outside the normal request flow.

## API Reference

All routes below are prefixed with `/api` unless noted. "Authenticated" means `auth:sanctum` plus `role.assigned`.

### Health and public routes

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/up` | Public | Health check used by `dev.sh` and Playwright. No `/api` prefix. |
| `GET` | `/rooms/{id}/image` | Public | Streams a room photo; requires `path` query parameter. |
| `GET` | `/room-bookings/{id}/verify` | Public | QR verification; requires `token`; throttled 30/min. |

### SSO routes (no `/api` prefix)

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/auth/sso` | SSO callback; validates the SSO token and returns `callback_url`. |
| `GET` | `/auth/sso/redirect` | Redirects to `FRONTEND_APP_URL/sso/callback?token=...`. |

### Authentication and profile

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/login` | Public, gated | Email/password login; disabled unless `AUTH_LOCAL_LOGIN` is `admin` or `all`. |
| `POST` | `/logout` | Sanctum | Revokes the current token. |
| `GET` | `/user` | Sanctum | Current user with role and unit. |
| `PATCH` | `/user/profile` | Sanctum | Update `name` and `nim_nip`. |
| `GET` | `/dev/session` | Dev only | Lists one account per role, preferring seeded accounts. |
| `POST` | `/dev/login` | Dev only | Issues a seven-day token; optional `user_id`. |
| `POST` | `/forgot-password` | Public | Sends a reset link. |
| `POST` | `/reset-password` | Public | Resets a password. |
| `GET` | `/verify-email/{id}/{hash}` | Signed | Email verification. |
| `POST` | `/email/verification-notification` | Authenticated | Resends verification mail. |

### Admin

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/admin/dashboard/stats` | Admin | Dashboard counters. |
| `GET` | `/admin/booking-policy` | Admin | Active policy with tiers. |
| `PUT` | `/admin/booking-policy` | Admin | Replace the active policy. |
| `POST` | `/admin/booking-policy/preview` | Admin | Preview deadline outcomes without saving. |
| `GET` | `/admin/booking-policy/audits` | Admin | Policy change history. |
| `POST` | `/admin/booking-policy/recalculate` | Admin | Recompute deadlines; supports dry run. |

### Workflows

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/workflows` | Authenticated | List workflows. |
| `GET` | `/workflows/{id}` | Authenticated | Workflow with steps. |
| `PUT` | `/workflows/{id}` | Admin | Update workflow metadata. |
| `POST` | `/workflows/{id}/steps` | Admin | Add a step. |
| `PUT` | `/workflows/{workflowId}/steps/{stepId}` | Admin | Update a step. |
| `DELETE` | `/workflows/{workflowId}/steps/{stepId}` | Admin | Delete a step. |

### Documents

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/documents` | Authenticated | Categorized lists: `my_documents`, `pending_documents`, `processed_documents`. |
| `GET` | `/documents/{id}` | Authorized viewer | Creator, current holder, past actor, or admin. |
| `POST` | `/documents/{id}/submit` | Creator | Requires a complete proposal and an unexpired deadline. |
| `POST` | `/documents/{id}/approve` | Current holder | Advances to the next step or finalizes. |
| `POST` | `/documents/{id}/reject` | Current holder | Requires a note. |
| `POST` | `/documents/{id}/revise` | Current holder | Returns the document to the creator. |
| `GET` | `/documents/{id}/file/{type}` | Authorized viewer | Streams `proposal`. |

### Users, roles, and units

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/users` | Authenticated | Paginated list; non-admin users see only their own unit. |
| `GET` | `/users/{id}` | Authenticated | Detail. |
| `POST` | `/users` | Admin | Create a user. |
| `PUT` | `/users/{id}` | Admin | Update a user. |
| `DELETE` | `/users/{id}` | Admin | Delete a user. |
| `GET` | `/roles` | Authenticated | Read-only list. |
| `GET` | `/roles/{id}` | Authenticated | Read-only detail. |
| `GET` | `/units` | Authenticated; also for users without a role | Unit list; non-admins see their own unit and its children. |
| `GET` | `/units/{id}` | Authenticated | Unit detail. |
| `POST` | `/units` | Admin | Create a unit. |
| `PUT` | `/units/{id}` | Admin | Update a unit. |
| `DELETE` | `/units/{id}` | Admin | Delete a unit. |

### Reservations and rules

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/booking-rules?date=YYYY-MM-DD` | Authenticated | Open rooms, time limits, and applicable policy for a date. |
| `POST` | `/reservations` | `peminjam`, `dosen`, `admin` | Create a reservation. |
| `PUT` | `/reservations/{document}/proposal` | Creator or admin | Update proposal fields and upload the PDF. |
| `POST` | `/reservations/{document}/cancel` | Creator or admin | Cancel and release slots. |
| `GET` | `/reservations/{document}/summary` | Authorized viewer | Slots, completeness, deadline, timeline. |
| `POST` | `/rooms/check-availability-batch` | Authenticated | Batch availability check for a list of slots. |

### Rooms

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/rooms` | Authenticated | List with filters. |
| `GET` | `/rooms/{id}` | Authenticated | Detail. |
| `POST` | `/rooms` | Room managers | Create. |
| `PUT` | `/rooms/{id}` | Room managers | Update. |
| `DELETE` | `/rooms/{id}` | Room managers | Soft delete. |
| `POST` | `/rooms/{id}/upload-image` | Room managers | Upload one image. |
| `DELETE` | `/rooms/{id}/images` | Room managers | Delete an image. |
| `POST` | `/rooms/{id}/check-availability` | Authenticated | Check one room for a time range. |
| `GET` | `/rooms/{id}/schedule?start_date=...&end_date=...` | Authenticated | Room schedule. |

Room managers are `admin`, `wadek2`, `manajer-tata-usaha`, and `spv-sumberdaya`.

### Room bookings

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/room-bookings` | Authenticated | Filters: `my_bookings`, `my_unit_bookings`, `document_id`, `room_id`, `status`, `date_from`, `date_to`, `per_page`. |
| `GET` | `/room-bookings/statistics` | Authenticated | Booking counters. |
| `GET` | `/room-bookings/weekly-report?week_start=YYYY-MM-DD` | Authenticated | Room usage per week. |
| `GET` | `/room-bookings/{id}` | Authorized viewer | Booking detail. |
| `POST` | `/room-bookings/{id}/complete` | Room managers | Mark an approved booking as completed. |
| `GET` | `/room-bookings/{id}/receipt` | Authorized viewer | Receipt data. |
| `GET` | `/room-bookings/{id}/qrcode` | Authorized viewer | PNG or SVG QR code. |

### Calendar

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD&room_id=` | Authenticated | Aggregated events; maximum range 366 days. |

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

Tests use SQLite `:memory:` from `phpunit.xml`, so they do not touch local data. The feature suite covers authentication, SSO, reservations, multi-slot conflicts, proposals, approvals, policy versioning, expiry, room management, and route caching.

Run the same suite against PostgreSQL 16:

```bash
DB_CONNECTION=pgsql DB_HOST=127.0.0.1 DB_PORT=5432 \
DB_DATABASE=booking_test DB_USERNAME=postgres DB_PASSWORD=postgres \
php artisan test
```

CI runs both database configurations, `composer audit --locked --no-dev`, and a `route:cache`/`config:cache` smoke test.

## Deployment

See [`../DEPLOYMENT.md`](../DEPLOYMENT.md) for the full staging and production procedure. The backend essentials are:

1. Copy `.env.staging.example` (not `.env.example`) and fill the secrets.
2. Run `composer install --no-dev --optimize-autoloader`.
3. On staging, run `php artisan app:verify-environment` and stop on any error. The command is hard-coded for staging values.
4. Run `php artisan migrate --force`.
5. Run `php artisan db:seed --class=ProductionSeeder --force`.
6. Have the first admin log in through SSO once, then assign the role with `app:assign-role`.
7. Cache configuration, routes, and views.
8. Run the scheduler and point the web server at `public/`.
9. Keep `AUTH_LOCAL_LOGIN=off` and `AUTH_DEV_LOGIN=false`.

`serve.sh` starts PHP's built-in server on `0.0.0.0:20082` by default for simple deployments behind a reverse proxy. Production should use PHP-FPM and a real web server.

## Troubleshooting

**403 "Akun Anda menunggu penetapan role oleh admin"** — the user authenticated but has no local role. Assign one with `app:assign-role`, then ask the user to log in again.

**Submit fails with "Approver ... tidak ditemukan"** — no user in the `FAKULTAS` unit holds the step's target role. Seed the demo accounts or assign the role to a real user.

**Proposal or room image upload fails** — the `private` disk is misconfigured. Set `PRIVATE_FILESYSTEM_DRIVER=local` plus `FILESYSTEM_DISK=local`, or provide valid S3/MinIO credentials and bucket.

**SQLite "database does not exist"** — create `database/database.sqlite` with `touch database/database.sqlite`, or set `DB_DATABASE` to an absolute path.

**CORS or 401 in the browser** — check `FRONTEND_URL` contains the exact origin (scheme, host, and port), and that the client sends `Authorization: Bearer <token>`. A 401 clears the stored token client-side.

**SSO redirects to the wrong place** — `FRONTEND_APP_URL` must be the frontend base including any path, and `SSO_REDIRECT_URI` must match the callback registered with SSO.

**Reservations never expire** — the scheduler is not running. Start `php artisan schedule:work` locally or configure cron/PM2 on the server.
