# Sistem Peminjaman Ruang FSM UNDIP

Room reservation and approval system for the Faculty of Science and Mathematics (FSM), Universitas Diponegoro. Students and lecturers reserve rooms, complete a PDF proposal, and follow a three-step approval chain. Approvers, room managers, and administrators work from the same web application.

The repository is a monorepo with two deployable applications:

| Directory | Application | Stack |
| --- | --- | --- |
| [`booking-api/`](booking-api/README.md) | JSON API, authentication, workflow, storage | Laravel 12, PHP 8.3+ |
| [`booking-web/`](booking-web/README.md) | Web client | React 19, TypeScript, Vite 7 |

## Overview

A reservation immediately holds its room slots, so two applicants cannot claim the same room and time. The applicant then has until a policy-defined deadline to complete the proposal. Submitting sends the request to Supervisor Sumberdaya, then Manajer Tata Usaha, then Wakil Dekan 2. Final approval confirms the room bookings; rejection, cancellation, or expiry releases them.

The system distinguishes two sources of truth:

- `documents` — the approval aggregate: applicant, current approver, status, deadline, proposal content, and proposal PDF.
- `room_bookings` — one row per reserved slot. This table decides conflicts and availability.

## Architecture

```mermaid
flowchart LR
    B[Browser] --> W["booking-web<br/>React SPA"]
    W -->|"JSON API + bearer token"| A["booking-api<br/>Laravel"]
    A --> D[("Database<br/>PostgreSQL 16")]
    A --> F[("Private storage<br/>S3 / MinIO / local disk")]
    A <-->|"token validation"| S["SSO FSM UNDIP"]
    W --> V["Public verification page<br/>/verifikasi/:bookingId"]
```

- The SPA is served under `/peminjaman-ruang/` and talks to the API under a separate path such as `/peminjaman-ruang-api`.
- Login uses SSO FSM. The API issues a Sanctum personal access token, not a JWT.
- Proposal PDFs and room images are stored on a private disk and served by the API. Proposal files require an authorized viewer; room photos are served by room ID.

## Features

- **SSO authentication** with six business roles and a profile-completion step.
- **Multi-slot reservations** in two modes: one room on many dates, or one date in many rooms.
- **Conflict checking** against pending, approved, and completed bookings.
- **Buka Sekat** — combine adjacent rooms for one event.
- **Versioned booking policy** — minimum lead time, per-room and per-date limits, and deadline tiers.
- **Proposal workflow** — structured fields plus a PDF, with completeness validation.
- **Three-step approval** — Supervisor Sumberdaya → Manajer Tata Usaha → Wakil Dekan 2.
- **Automatic expiry** — incomplete reservations release their slots after the deadline.
- **Calendar and room schedules** with day-level booking rules.
- **Room management** — photos, capacity, facilities, weekday availability, maintenance status.
- **Receipts and QR verification** for approved bookings.
- **Admin tools** — dashboard, manual bookings, users, units, workflows, policy editor and audit.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Laravel 12.73, PHP 8.3+, Laravel Sanctum 4 |
| Database | PostgreSQL 16 for staging and production; SQLite for tests and quick local setup; MySQL also works locally |
| Private files | S3 or MinIO in deployment; local private disk for development |
| QR codes | `simplesoftwareio/simple-qrcode` |
| Frontend | React 19, TypeScript 5.9, Vite 7 |
| Routing and state | TanStack Router, TanStack Query |
| UI | Tailwind CSS 4, shadcn/ui, Radix primitives, FullCalendar |
| Backend tests | PHPUnit 11 (`php artisan test`) |
| Frontend tests | Vitest, Playwright |
| CI | GitHub Actions |

## Repository Layout

```text
.
├── booking-api/          Laravel API
│   ├── app/              controllers, middleware, models, services, commands
│   ├── database/         migrations and seeders
│   ├── routes/           api.php, auth.php, web.php, console.php
│   └── tests/            feature and unit tests
├── booking-web/          React SPA
│   ├── e2e/              Playwright specs
│   └── src/              routes, features, services, components
├── dev.sh                runs API and web together
├── TESTING.md            backend, frontend, E2E, audit, UAT notes
├── DEPLOYMENT.md         staging and production deployment
└── .github/workflows/    CI pipeline
```

Each application has its own README with setup, environment variables, and architecture details.

## Quick Start

### Prerequisites

| Tool | Version |
| --- | --- |
| PHP | 8.3+ with `mbstring`, `pdo_sqlite`, `sqlite3`, `bcmath`, `intl`, `zip`, `gd` |
| Composer | 2.x |
| Node.js | 22.12+ (CI uses 24) |
| Database | SQLite, MySQL, or PostgreSQL 16 |
| Optional | S3-compatible storage such as MinIO |

### Install dependencies

```bash
(cd booking-api && composer install)
(cd booking-web && npm install)
cp booking-api/.env.example booking-api/.env
cp booking-web/.env.example booking-web/.env
(cd booking-api && php artisan key:generate)
```

### Configure local development

The current `.env.example` files do not contain every local-development key. Add the missing values explicitly.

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

FRONTEND_URL=http://localhost:20081,http://127.0.0.1:20081
FRONTEND_APP_URL=http://localhost:20081/peminjaman-ruang
```

For SQLite, create the database file first:

```bash
touch booking-api/database/database.sqlite
```

`FILESYSTEM_DISK=local` and `PRIVATE_FILESYSTEM_DRIVER=local` keep proposal PDFs and room images under `booking-api/storage/app/private`. Without them, the API expects S3 or MinIO credentials.

`booking-web/.env`:

```dotenv
VITE_API_URL=http://localhost:8000/api
VITE_BASE_PATH=/peminjaman-ruang/
VITE_LOCAL_LOGIN=true
VITE_DEV_LOGIN=true
```

SSO variables can stay empty for local development. Dev login and email/password login cover the seeded accounts.

### Prepare the database

```bash
(cd booking-api && php artisan migrate:fresh --seed)
```

`migrate:fresh` drops all tables. Use `php artisan migrate --seed` on an existing database.

### Run both applications

```bash
npm run dev
# or
./dev.sh
```

| Service | URL |
| --- | --- |
| Web | `http://localhost:20081/peminjaman-ruang/` |
| API | `http://127.0.0.1:8000` |

`dev.sh` starts the Laravel built-in server and Vite, checks that both ports are free, and stops both on Ctrl-C. It does not run migrations and only warns when the configured database port is unreachable. If you use SQLite, it may still print a MySQL/MariaDB warning because it probes `DB_HOST:DB_PORT` unconditionally; that warning is harmless for SQLite.

Optional overrides:

```bash
API_PORT=8001 WEB_PORT=20082 ./dev.sh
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
| Wakil Dekan 2 | `wadek2` | `wadek2@fsm.undip.ac.id` |
| Manajer Tata Usaha | `manajer-tata-usaha` | `tu@fsm.undip.ac.id` |
| Supervisor Sumberdaya | `spv-sumberdaya` | `spv@fsm.undip.ac.id` |
| Mahasiswa | `peminjam` | `mahasiswa@student.undip.ac.id` |
| Dosen | `dosen` | `dosen@undip.ac.id` |

Demo accounts are never created in staging or production. There, accounts are created on first SSO login, roles are assigned by an administrator, and the first admin is set with:

```bash
(cd booking-api && php artisan app:assign-role --email=admin@fsm.undip.ac.id --role=admin)
```

## Dev Login

Local development can bypass SSO:

```dotenv
# booking-api/.env
AUTH_DEV_LOGIN=true

# booking-web/.env
VITE_DEV_LOGIN=true
```

After restarting both servers, the top bar shows **Ganti akun**. The switcher lists one account per role (seeded accounts preferred) and issues a new token. On the landing page, the app also signs in automatically as the default Admin when no token exists. Logging out disables that auto-login for the current tab so the SSO flow can be tested; **Masuk sebagai Admin** on the landing page re-enables it.

Guards:

- `AUTH_DEV_LOGIN` must be explicitly enabled.
- `APP_ENV` must be `local` or `development`.
- Requests must come from `127.0.0.1` or `::1`, unless `AUTH_DEV_LOGIN_ALLOW_REMOTE=true`.
- `APP_ENV=production` always returns 404, even when the flag is on.

Built previews (`npm run preview`) only show the switcher when built with `VITE_DEV_LOGIN=true`.

## Configuration

Only the most important variables are listed here. The component READMEs contain the full tables.

| Variable | Application | Purpose |
| --- | --- | --- |
| `DB_CONNECTION` | API | `sqlite`, `mysql`, or `pgsql`. |
| `FILESYSTEM_DISK` | API | Default disk; `local` avoids object storage. |
| `PRIVATE_FILESYSTEM_DRIVER` | API | Driver for proposal PDFs and room images: `local` or `s3`. |
| `AUTH_LOCAL_LOGIN` | API | `off`, `admin`, or `all`. Controls email/password login. |
| `AUTH_DEV_LOGIN` | API | Enables loopback-only dev login. |
| `FRONTEND_URL` | API | Comma-separated origins allowed by CORS. |
| `FRONTEND_APP_URL` | API | Frontend base URL for SSO redirects and QR links. |
| `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET`, `SSO_REDIRECT_URI` | API | SSO client credentials. |
| `VITE_API_URL` | Web | API base URL including `/api`. |
| `VITE_BASE_PATH` | Web | Public base path; must start and end with `/`. |
| `VITE_LOCAL_LOGIN` | Web | Shows the email/password form. |
| `VITE_DEV_LOGIN` | Web | Shows the dev account switcher. |
| `VITE_SSO_CLIENT_ID`, `VITE_SSO_REDIRECT_URI` | Web | SSO client settings for the browser redirect. |

## Environment Matrix

| Concern | Local development | Tests and E2E | CI | Staging and production |
| --- | --- | --- | --- | --- |
| Database | SQLite or MySQL | SQLite `:memory:`; `booking-api/database/e2e.sqlite` | SQLite and PostgreSQL 16 | PostgreSQL 16 |
| Private files | `local` or MinIO | `local` | `local` | S3/MinIO or local, per deployment |
| Authentication | Dev login and/or local login | Dev login for E2E; test helpers for feature tests | Test suite | SSO only; local and dev login off |
| Scheduler | `php artisan schedule:work` | Not required | Not run | Cron or process manager every minute |
| Frontend | Vite dev server on 20081 | Vite on 20181, API on 18000 | Lint, unit test, build, E2E | Built `dist/` behind the gateway |

## Reservation Flow

1. **Create** — the applicant chooses a mode, room slots, purpose, and person in charge. Slots are stored as `PENDING`, the document as `DRAFT`, and the proposal deadline is computed from the active policy.
2. **Complete the proposal** — event details, person in charge, equipment, and a PDF. The API reports missing fields.
3. **Submit** — the deadline must not have passed, the proposal must be complete, and the slots must still be free. The document moves to `IN_PROGRESS` and the first approver becomes the current holder.
4. **Approve** — Supervisor Sumberdaya, then Manajer Tata Usaha, then Wakil Dekan 2. An approver can also reject or return the document for revision.
5. **Finalize** — final approval re-checks every slot and marks the bookings `APPROVED`. Receipts and QR codes become available.

Separately:

- A `DRAFT` or `REVISION` document whose deadline passes becomes `EXPIRED`, and its pending bookings are cancelled.
- The creator or an admin can cancel an active reservation; all pending bookings are released.
- An approved booking becomes `COMPLETED` after its date passes or when a room manager marks it complete.

## Common Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run API and web together. |
| `(cd booking-api && php artisan serve)` | Run only the API. |
| `(cd booking-web && npm run dev)` | Run only the web client. |
| `(cd booking-api && php artisan migrate:fresh --seed)` | Rebuild the local database. |
| `(cd booking-api && php artisan schedule:work)` | Run scheduled tasks locally. |
| `(cd booking-api && php artisan reservations:expire --dry-run)` | Count expiring reservations. |
| `(cd booking-api && php artisan bookings:complete)` | Mark past bookings as completed. |
| `(cd booking-api && php artisan app:assign-role --email=... --role=...)` | Assign a role after SSO login. |
| `(cd booking-api && php artisan test)` | Backend test suite. |
| `(cd booking-web && npm test)` | Frontend unit tests. |
| `(cd booking-web && npm run lint)` | ESLint. |
| `(cd booking-web && npm run build)` | Type-check and build. |
| `(cd booking-web && npm run test:e2e)` | Playwright end-to-end suite. |

## Testing

| Scope | Command | Notes |
| --- | --- | --- |
| Backend | `(cd booking-api && php artisan test)` | SQLite `:memory:`; no local data touched. |
| Backend on PostgreSQL | See [`TESTING.md`](TESTING.md) | Same suite with PostgreSQL 16 credentials. |
| Frontend unit | `(cd booking-web && npm test)` | Vitest; pure logic, no browser. |
| End-to-end | `(cd booking-web && npm run test:e2e)` | Starts API on 18000 and Vite on 20181, uses `booking-api/database/e2e.sqlite`. |
| Lint and build | `(cd booking-web && npm run lint && npm run build)` | Same checks as CI. |

CI runs four jobs for pull requests and pushes to `main`:

- `backend` — PHP 8.4, SQLite, `composer audit`, cache smoke test, test suite.
- `backend-pgsql` — PHP 8.3 with PostgreSQL 16.
- `web` — lint, unit tests, production dependency audit, build.
- `e2e` — Playwright after `backend` and `web` pass.

See [`TESTING.md`](TESTING.md) for the full testing and UAT notes.

## Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the complete procedure. The short version:

1. Build the frontend with the production `VITE_API_URL` and `VITE_BASE_PATH`.
2. Deploy the API release with `composer install --no-dev --optimize-autoloader`.
3. Use `booking-api/.env.staging.example` as the starting point; do not copy the local `.env.example`.
4. On staging, run `php artisan app:verify-environment` (it validates staging-specific values), then migrate and seed `ProductionSeeder`.
5. Have the first admin log in through SSO once, then assign the role with `app:assign-role`.
6. Cache configuration, routes, and views.
7. Serve the SPA under the same base path and proxy API requests to the backend.
8. Run the scheduler every minute. A queued worker is not required by the current code, but the scheduler is.
9. Keep `AUTH_LOCAL_LOGIN=off` and `AUTH_DEV_LOGIN=false`.

## Troubleshooting

**The API cannot connect to the database** — check the service and `DB_CONNECTION`. For SQLite, create `booking-api/database/database.sqlite`. `dev.sh` only warns; it does not start the database.

**Proposal upload or room photo fails** — the private disk is misconfigured. Set `FILESYSTEM_DISK=local` and `PRIVATE_FILESYSTEM_DRIVER=local`, or configure S3/MinIO credentials and bucket.

**Login succeeds but every request returns 403** — the account has no role yet. Assign one with `app:assign-role`, then log in again.

**The demo accounts are missing** — `UserSeeder` only runs for `local` and `testing`. Check `APP_ENV` and run `php artisan migrate:fresh --seed`.

**Approval cannot find the next approver** — no user in the `FAKULTAS` unit holds the required role. Seed the demo accounts or assign the role.

**CORS errors or immediate 401** — `FRONTEND_URL` must contain the exact frontend origin, including scheme and port. The client sends `Authorization: Bearer <token>`; a 401 clears the stored token.

**Blank page after deployment** — `VITE_BASE_PATH`, the gateway path, and the SPA fallback must match. Rebuild after changing the base path.

**Reservations never expire** — the scheduler is not running. Use `php artisan schedule:work` locally or cron/PM2 in deployment.

## Documentation

- [API README](booking-api/README.md) — setup, environment, domain rules, API reference, commands.
- [Web README](booking-web/README.md) — setup, routes, authentication flow, build, testing.
- [Testing Guide](TESTING.md) — backend, frontend, E2E, audits, and UAT notes.
- [Deployment Guide](DEPLOYMENT.md) — staging and production procedure.

## Contributing

1. Branch from `main` and keep changes scoped.
2. Use conventional commit messages, for example `feat(booking): ...` or `fix(auth): ...`.
3. Run the relevant checks before opening a pull request:
   ```bash
   (cd booking-api && php artisan test)
   (cd booking-web && npm run lint && npm test && npm run build)
   ```
4. Open a pull request against `main`. Make sure the `backend`, `backend-pgsql`, `web`, and `e2e` jobs pass.

## License

This project is proprietary and confidential. All rights reserved.
