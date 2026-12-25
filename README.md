# Sistem Peminjaman Ruang FSM UNDIP

This is a room reservation and approval system for the Faculty of Science and Mathematics (FSM), Universitas Diponegoro. Students and lecturers reserve rooms, complete a proposal (event details plus a PDF), and follow a three-step approval chain. Approvers, room managers, and administrators work from the same web application.

The repository contains one deployable application:

| Directory | Application | Stack |
| --- | --- | --- |
| [`booking-api/`](booking-api/README.md) | Laravel application with an Inertia (React) frontend: pages, authentication, workflow, storage | Laravel 12, PHP 8.3+, Inertia 2, React 19, TypeScript, Vite 7 |

Inertia connects Laravel to React pages: the server passes page data to them as props.

## Overview

A reservation immediately holds its room slots, so two applicants cannot claim the same room and time. A slot is a reserved room and time. The applicant then has until a policy-defined deadline to complete the proposal.

Submitting sends the request to these approvers in order:

1. Staff Akademik (academic staff)
2. Supervisor Akademik (academic supervisor)
3. Wakil Dekan 1 (Vice Dean 1)

Final approval confirms the room bookings. Rejection, cancellation, or expiry releases them.

The system distinguishes two sources of truth:

- `documents`: the approval aggregate. It holds the applicant, current approver, status, deadline, proposal content, and proposal PDF.
- `room_bookings`: one row per reserved slot. This table decides conflicts and availability.

A document has one of these statuses: DRAFT, IN_PROGRESS, REVISION, APPROVED, REJECTED, CANCELLED, or EXPIRED. Bookings have their own statuses, such as `PENDING`, `APPROVED`, and `COMPLETED`. The [Reservation Flow](#reservation-flow) section shows when they change.

## Architecture

Login uses SSO (single sign-on) from FSM. MinIO, shown in the diagram, is S3-compatible object storage.

```mermaid
flowchart LR
    B[Browser] -->|"HTML + Inertia page props, session cookie"| A["booking-api<br/>Laravel + Inertia"]
    A --> D[("Database<br/>PostgreSQL 16")]
    A --> F[("Private storage<br/>S3 / MinIO / local disk")]
    A <-->|"SSO token validation"| S["SSO FSM UNDIP"]
    B --> V["Public verification page<br/>/verifikasi/{bookingId}"]
```

- One Laravel process serves the pages, the remaining JSON endpoints, and the built assets in `public/build`.
- Behind the gateway (the server that forwards requests to the app) the app lives under one prefix such as `/peminjaman-ruang/`.
- Page data arrives as Inertia props.
- The browser calls JSON in these cases:
  - The reservation wizard calls `/booking-rules` and `/rooms/check-availability-batch`.
  - The proposal form calls `/rooms/check-availability-batch` when a submit fails on a slot conflict.
  - The local dev tools call `/api/dev/*`.
- Login uses SSO FSM and ends in a Laravel session cookie. There are no bearer tokens in the browser.
- Proposal PDFs and room images are stored on a private disk and served by Laravel. Proposal files require an authorized viewer. Room photos are served by room ID.

## Features

- **SSO authentication**: seven business roles and a profile-completion step.
- **Multi-slot reservations**: two modes, which are one room on many dates, or one date in many rooms.
- **Conflict checking**: against pending, approved, and completed bookings.
- **Buka Sekat** (literally "open the partition"): combine adjacent rooms for one event.
- **Versioned booking policy**: minimum lead time, per-room and per-date limits, and deadline tiers.
- **Proposal workflow**: structured fields plus a PDF, with completeness validation.
- **Three-step approval**: Staff Akademik → Supervisor Akademik → Wakil Dekan 1.
- **Automatic expiry**: incomplete reservations release their slots after the deadline. A DRAFT, REVISION, or IN_PROGRESS document also expires when a still-pending booking reaches its start time.
- **Calendar and room schedules**: with day-level booking rules.
- **Room management**: photos, capacity, facilities, weekday availability, maintenance status.
- **Receipts and QR verification**: for approved bookings.
- **Admin tools**: dashboard, manual bookings, users, units, workflows, policy editor and audit.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Laravel 12, PHP 8.3+, Inertia Laravel 2 |
| Database | PostgreSQL 16 for staging and production; SQLite for tests and quick local setup; MySQL also works locally |
| Private files | S3 or MinIO in deployment; local private disk for development |
| QR codes | `simplesoftwareio/simple-qrcode` |
| Frontend | React 19, TypeScript 5.9, Vite 7, `@inertiajs/react` 2 |
| Forms | Inertia `useForm`, React Hook Form |
| UI | Tailwind CSS 4, shadcn/ui, Radix primitives, FullCalendar |
| Backend tests | PHPUnit 11 (`php artisan test`) |
| Frontend tests | Vitest, Node test runner, Playwright |
| CI | GitHub Actions |

`laravel/sanctum` is still installed but no route uses it. Removing it is a listed follow-up.

## Repository Layout

```text
.
├── booking-api/            Laravel + Inertia application
│   ├── app/                controllers, middleware, models, services, commands
│   ├── database/           migrations and seeders
│   ├── resources/js/       Inertia pages, layouts, components, hooks
│   ├── routes/             web.php, api.php (machine endpoints), console.php
│   ├── e2e/                Playwright specs
│   ├── scripts/            bundle budget gate, production prefix proxy
│   └── tests/              feature and unit tests
├── dev.sh                  runs Laravel and Vite together
├── TESTING.md              backend, frontend, E2E, budget, audit, UAT notes
├── DEPLOYMENT.md           staging and production deployment
└── .github/workflows/      CI pipeline
```

UAT means user acceptance testing. `booking-api/README.md` has setup, environment variables, and domain details.

## Quick Start

### Prerequisites

| Tool | Version |
| --- | --- |
| PHP | 8.3+ with `mbstring`, `pdo_sqlite`, `sqlite3`, `bcmath`, `intl`, `zip`, `gd` |
| Composer | 2.x |
| Node.js | 22.12+ (CI uses 24) |
| Database | SQLite, MySQL, or PostgreSQL 16 |
| `curl` | Required by `dev.sh` |
| Optional | S3-compatible storage such as MinIO |

### Install dependencies

```bash
(cd booking-api && composer install && npm install)
cp booking-api/.env.example booking-api/.env
(cd booking-api && php artisan key:generate)
```

### Configure local development

`booking-api/.env.example` does not contain every local-development key. Add the missing values explicitly.

`booking-api/.env`:

```dotenv
APP_ENV=local
DB_CONNECTION=sqlite
# DB_CONNECTION=mysql
# DB_HOST=127.0.0.1
# DB_PORT=3306
# DB_DATABASE=peminjaman_ruang
# DB_USERNAME=root
# DB_PASSWORD=

FILESYSTEM_DISK=local
PRIVATE_FILESYSTEM_DRIVER=local

AUTH_DEV_LOGIN=true
AUTH_LOCAL_LOGIN=all

APP_URL=http://localhost:8000
FRONTEND_APP_URL=http://localhost:8000
```

For SQLite, create the database file first:

```bash
touch booking-api/database/database.sqlite
```

`FILESYSTEM_DISK=local` and `PRIVATE_FILESYSTEM_DRIVER=local` keep proposal PDFs and room images under `booking-api/storage/app/private`. Without them, the API expects S3 or MinIO credentials.

Set `VITE_LOCAL_LOGIN=true` (together with `AUTH_LOCAL_LOGIN`) to show the email/password form. `VITE_*` values are read when Vite starts or builds, so restart `npm run dev` after changing them.

SSO variables can stay empty for local development. Dev login and email/password login cover the seeded accounts.

### Prepare the database

```bash
(cd booking-api && php artisan migrate:fresh --seed)
```

`migrate:fresh` drops all tables. Use `php artisan migrate --seed` on an existing database.

### Run the application

```bash
npm run dev
# or
./dev.sh
```

Open `http://localhost:8000`. Laravel serves the pages. Vite (port 5173) only serves hot-reloaded assets.

`dev.sh` starts the Laravel built-in server and Vite, checks that both ports are free, and stops both on Ctrl-C. It does not run migrations and only warns when the configured database port is unreachable. If you use SQLite, it may still print a MySQL/MariaDB warning because it probes `DB_HOST:DB_PORT` unconditionally. That warning is harmless for SQLite.

Optional overrides:

```bash
API_PORT=8001 WEB_PORT=5174 ./dev.sh
```

To run the scheduler during development, use a separate terminal:

```bash
(cd booking-api && php artisan schedule:work)
```

Without the scheduler, expired reservations and completed bookings are only processed when their commands are run manually.

## Demo Accounts

`UserSeeder` creates these accounts only when `APP_ENV` is `local` or `testing`. The password is `password` for all of them.

| Role | Slug | Email |
| --- | --- | --- |
| Admin | `admin` | `admin@fsm.undip.ac.id` |
| Staff Akademik | `staff-akademik` | `staff.akademik@fsm.undip.ac.id` |
| Supervisor Akademik | `spv-akademik` | `spv.akademik@fsm.undip.ac.id` |
| Wakil Dekan 1 | `wadek1` | `wadek1@fsm.undip.ac.id` |
| Supervisor Sumberdaya | `spv-sumberdaya` | `spv@fsm.undip.ac.id` |
| Mahasiswa | `peminjam` | `mahasiswa@student.undip.ac.id` |
| Mahasiswi | `peminjam` | `mahasiswi@student.undip.ac.id` |
| Dosen | `dosen` | `dosen@undip.ac.id` |

Supervisor Sumberdaya is the resources supervisor. Mahasiswa and Mahasiswi are a male and a female student. Dosen means lecturer. The `peminjam` slug means borrower.

Demo accounts are never created in staging or production. There, accounts are created on first SSO login or by an administrator on the users page. SSO roles `mahasiswa`, `dosen`, and `admin`/`superadmin` map to local roles automatically. Other roles are assigned by an administrator.

The first admin can also be set with the command below. `app:assign-role` works only for an account that already exists. In staging and production, the person must have logged in through SSO once.

```bash
(cd booking-api && php artisan app:assign-role --email=admin@fsm.undip.ac.id --role=admin)
```

## Dev Login

Local development can bypass SSO:

```dotenv
# booking-api/.env
AUTH_DEV_LOGIN=true
```

After restarting the server, the top bar shows **Masuk sebagai Admin** when signed out and **Ganti akun** when signed in. The switcher lists all seeded demo accounts, plus one account for each role that has no seeded account. Both the button and the switcher start a normal Laravel session through `POST /api/dev/login`.

Guards:

- `AUTH_DEV_LOGIN` must be explicitly enabled.
- `APP_ENV` must be `local` or `development`.
- Requests must come from `127.0.0.1` or `::1`, unless `AUTH_DEV_LOGIN_ALLOW_REMOTE=true`.
- `APP_ENV=production` always returns 404, even when the flag is on.

## Configuration

Only the most important variables are listed here. `booking-api/README.md` has the full table.

| Variable | Purpose |
| --- | --- |
| `DB_CONNECTION` | `sqlite`, `mysql`, or `pgsql`. |
| `FILESYSTEM_DISK` | Default disk; `local` avoids object storage. |
| `PRIVATE_FILESYSTEM_DRIVER` | Driver for proposal PDFs and room images: `local` or `s3`. |
| `AUTH_LOCAL_LOGIN` | `off`, `admin`, or `all`. Controls email/password login. |
| `AUTH_DEV_LOGIN` | Enables loopback-only dev login. |
| `APP_URL`, `ASSET_URL` | Public URL of the app and its assets, including the gateway prefix. |
| `SESSION_PATH`, `SESSION_COOKIE` | Session cookie path and name. `SESSION_PATH` must match the gateway prefix. `SESSION_COOKIE` must be unique per environment on the same host. |
| `FRONTEND_APP_URL` | Base URL for QR verification links and password reset links. |
| `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET`, `SSO_REDIRECT_URI` | SSO client credentials. |
| `VITE_SSO_CLIENT_ID`, `VITE_SSO_REDIRECT_URI`, `VITE_SSO_LOGIN_URL` | SSO settings for the browser redirect; read at build time. |
| `VITE_LOCAL_LOGIN` | Shows the email/password form together with `AUTH_LOCAL_LOGIN`; read at build time. |

## Environment Matrix

| Concern | Local development | Tests and E2E | CI | Staging and production |
| --- | --- | --- | --- | --- |
| Database | SQLite or MySQL | SQLite `:memory:`; `booking-api/database/e2e-inertia.sqlite` | SQLite and PostgreSQL 16 | PostgreSQL 16 |
| Private files | `local` or MinIO | `local` | `local` | S3/MinIO or local, per deployment |
| Authentication | Dev login and/or local login | Dev login for E2E; test helpers for feature tests | Test suite | SSO only; local and dev login off |
| Scheduler | `php artisan schedule:work` | Not required | Not run | Cron or process manager every minute |
| Frontend | Vite hot server on 5173 behind Laravel on 8000 | Production build, Laravel on 18100 | Lint, unit test, audit, build, bundle budget, E2E | `public/build` served by Laravel behind the gateway |

## Reservation Flow

1. **Create**: the applicant chooses a mode, room slots, purpose, and person in charge. The person in charge cannot be changed after creation. Slots are stored as `PENDING` and the document as `DRAFT`. The proposal deadline is computed from the active policy.
2. **Complete the proposal**: the applicant adds event details, equipment, and a PDF. The server reports missing fields.
3. **Submit**: the deadline must not have passed, the proposal must be complete, and the slots must still be free. The document moves to `IN_PROGRESS` and the first approver becomes the current holder.
4. **Approve**: Staff Akademik, then Supervisor Akademik, then Wakil Dekan 1. A step is skipped when its approver is the applicant. An approver can also reject or return the document for revision.
5. **Finalize**: final approval re-checks every slot and marks the bookings `APPROVED`. Receipts and QR codes become available.

Separately:

- A `DRAFT` or `REVISION` document whose deadline passes becomes `EXPIRED`, and its pending bookings are cancelled.
- A `DRAFT`, `REVISION`, or `IN_PROGRESS` document that still has a pending booking whose start time has arrived also becomes `EXPIRED`, and its pending bookings are cancelled.
- The creator or an admin can cancel a document in `DRAFT`, `REVISION`, or `IN_PROGRESS`. All pending bookings are released.
- Approved reservations are cancelled only by Supervisor Sumberdaya, before the first slot starts.
- An approved booking becomes `COMPLETED` once its end time passes, or when an admin marks it complete.

## Common Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run Laravel and Vite together. |
| `(cd booking-api && php artisan migrate:fresh --seed)` | Rebuild the local database. |
| `(cd booking-api && php artisan schedule:work)` | Run scheduled tasks locally. |
| `(cd booking-api && php artisan reservations:expire --dry-run)` | Count expiring reservations. |
| `(cd booking-api && php artisan bookings:complete)` | Mark past bookings as completed. |
| `(cd booking-api && php artisan app:assign-role --email=... --role=...)` | Assign a role after SSO login. |
| `(cd booking-api && php artisan test)` | Backend test suite. |
| `(cd booking-api && npm test)` | Frontend unit tests (Vitest), then the prefix proxy test (Node). |
| `(cd booking-api && npm run lint)` | ESLint. |
| `(cd booking-api && npm run build)` | Type-check and build. |
| `(cd booking-api && npm run budget)` | Per-page bundle size gate (after build). |
| `(cd booking-api && npm run test:e2e)` | Playwright end-to-end suite. |

## Testing

| Scope | Command | Notes |
| --- | --- | --- |
| Backend | `(cd booking-api && php artisan test)` | SQLite `:memory:`; no local data touched. |
| Backend on PostgreSQL | See [`TESTING.md`](TESTING.md) | Same suite with PostgreSQL 16 credentials. |
| Frontend unit | `(cd booking-api && npm test)` | Vitest (`resources/js/**/*.test.{ts,tsx}` only), then the Node test `scripts/prefix-proxy.test.mjs`. |
| End-to-end | `(cd booking-api && npm run test:e2e)` | Builds assets, starts Laravel on 18100, uses `booking-api/database/e2e-inertia.sqlite`. |
| Lint, build, budget | `(cd booking-api && npm run lint && npm run build && npm run budget)` | Same checks as CI. |

CI runs five jobs for pull requests that target `main`, pushes to `main`, and manual dispatch:

- `audit`: `composer audit` and `npm audit` for production dependencies. No other job waits for it, so an advisory does not hide test results, but it still has to pass.
- `backend`: PHP 8.4, SQLite, cache smoke test, test suite.
- `backend-pgsql`: PHP 8.3 with PostgreSQL 16.
- `frontend`: lint, unit tests, build, bundle budget.
- `e2e`: Playwright, split into three shards on separate runners. It does not wait for the other jobs.

See [`TESTING.md`](TESTING.md) for the full testing and UAT notes.

## Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the complete procedure. The short version:

1. Use `booking-api/.env.staging.example` as the starting point. Do not copy the local `.env.example`.
2. Deploy the release with `composer install --no-dev --optimize-autoloader`.
3. Build the frontend in `booking-api` with `npm ci && npm run build` after `.env` is in place, because the build reads `ASSET_URL` and the `VITE_*` keys.
4. On staging, run `php artisan app:verify-environment` (it validates staging-specific values), then migrate and seed `ProductionSeeder`.
5. Have the first admin log in through SSO once, then assign the role with `app:assign-role`.
6. Cache configuration, routes, and views.
7. Set up the gateway proxy. The Laravel process serves pages and assets.
   - On staging, one gateway prefix is proxied straight to the Laravel process.
   - In production, the gateway does not strip the prefix, so `booking-api/scripts/prefix-proxy.mjs` runs in front of Laravel. See [`DEPLOYMENT.md`](DEPLOYMENT.md) for details.
8. Run the scheduler every minute. A queued worker is not required by the current code, but the scheduler is.
9. Keep `AUTH_LOCAL_LOGIN=off` and `AUTH_DEV_LOGIN=false`.

## Troubleshooting

**The API cannot connect to the database**: check the service and `DB_CONNECTION`. For SQLite, create `booking-api/database/database.sqlite`. `dev.sh` only warns. It does not start the database.

**Proposal upload or room photo fails**: the private disk is misconfigured. Set `FILESYSTEM_DISK=local` and `PRIVATE_FILESYSTEM_DRIVER=local`, or configure S3/MinIO credentials and bucket.

**Login succeeds but the app shows "menunggu role"** (waiting for a role): the account has no role yet. Assign one with `app:assign-role`, then reload.

**The demo accounts are missing**: `UserSeeder` only runs for `local` and `testing`. Check `APP_ENV` and run `php artisan migrate:fresh --seed`.

**Approval cannot find the next approver**: no user in the `FAKULTAS` unit holds the required role. Seed the demo accounts or assign the role.

**Signed out right after login**: the session cookie does not reach the app. `SESSION_PATH` must match the gateway prefix (`/` locally), and `SESSION_SECURE_COOKIE=true` requires HTTPS.

**Blank page or missing assets after deployment**: `ASSET_URL` must include the gateway prefix, and the build must run after `.env` is in place. Rebuild after changing it.

**Reservations never expire**: the scheduler is not running. Use `php artisan schedule:work` locally or cron/PM2 in deployment.

## Documentation

- [Application README](booking-api/README.md): setup, environment, domain rules, routes, commands.
- [Testing Guide](TESTING.md): backend, frontend, E2E, audits, and UAT notes.
- [Deployment Guide](DEPLOYMENT.md): staging and production procedure.

## Contributing

1. Branch from `main` and keep changes scoped.
2. Use conventional commit messages, for example `feat(booking): ...` or `fix(auth): ...`.
3. Run the relevant checks before opening a pull request:
   ```bash
   (cd booking-api && php artisan test)
   (cd booking-api && npm run lint && npm test && npm run build && npm run budget)
   ```
4. Open a pull request against `main`. Make sure the `audit`, `backend`, `backend-pgsql`, `frontend`, and `e2e` jobs pass.

## License

This project is proprietary and confidential. All rights reserved.
