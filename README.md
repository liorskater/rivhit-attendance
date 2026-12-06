# Rivhit Attendance

A multi-tenant SaaS attendance system: employees clock in and out of the companies they belong to.
Every timestamp comes from an external Europe/Zurich time service, never from the browser or the server clock.

ASP.NET Core 8 Web API · SQL Server · EF Core + Dapper · React 19 + TypeScript

![Attendance dashboard (desktop)](docs/screenshots/desktop-dashboard.png)

<details>
<summary>Mobile layout</summary>

<img src="docs/screenshots/mobile-attendance.png" alt="Attendance screen on a 390 px wide phone" width="300">

</details>

Screenshots show the real React app with fictional demo data.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Architecture](#architecture)
- [Quick start (Windows)](#quick-start-windows)
- [macOS / Linux](#macos--linux)
- [Configuration](#configuration)
- [Tests](#tests)
- [API](#api)
- [Logging](#logging)
- [Known limitations](#known-limitations)
- [Production readiness](#production-readiness)
- [Documentation and AI-assisted development](#documentation-and-ai-assisted-development)

## Features

- **Multi-tenancy.** A user can belong to several companies (tenants). Every business query filters by tenant, and the server checks membership on every request (`403` otherwise).
- **Clock In / Clock Out.**
  - One open shift per employee per company.
  - Conflicts return `409`: already clocked in, no open shift, or an official clock-out time earlier than the clock-in.
- **Official time.** Timestamps come from [timeapi.io](https://timeapi.io) for `Europe/Zurich` and are stored as UTC `DateTimeOffset`.
  - If the service fails, the action fails with `503`. There is no fallback clock.
  - The UI shows times in Zurich local time with the correct CET/CEST abbreviation, and shift lengths are correct across daylight-saving changes.
- **Current shift and paged history** per company, newest first.
- **Authentication:**
  - ASP.NET Core Identity, email + password, HttpOnly `SameSite=Strict` cookie, account lockout.
  - CSRF protection with antiforgery tokens.
  - No public registration. Demo users are seeded in Development only.
- **React UI:**
  - Sign-in screen and attendance screen, desktop and mobile layouts, built from the approved design handoff.
  - No optimistic updates: the UI shows only what the server confirmed.
  - A clear state for every error (`400`, `401`, `403`, `409`, `503`, no response).
- **Structured logging** with Serilog: one line per request; no bodies, cookies or secrets.

## Technology

| Area | Choice |
|---|---|
| API | ASP.NET Core 8 Web API (controllers), single project `Rivhit.Api` |
| Database | Microsoft SQL Server |
| Schema and Identity | EF Core 8 (code-first migrations are the only source of the schema) |
| Business data | Dapper with parameterized SQL |
| Auth | ASP.NET Core Identity cookies + antiforgery tokens |
| Logging | Serilog (console; rolling file in Development) |
| Frontend | React 19, TypeScript (strict), Vite 8, native `fetch`, plain CSS |
| Tests | Vitest + Testing Library, Playwright (Chrome) |

## Architecture

```
 Browser ──► Vite dev server :5173 ──/api proxy──► Rivhit.Api :7131 ──► SQL Server
 (React)     (same origin, no CORS)                 │  Identity cookie, CSRF
                                                    │  Controllers → Services → Dapper / EF Core
                                                    └──► timeapi.io (Europe/Zurich time)
```

```
Rivhit.sln
Rivhit.Api/                      ASP.NET Core API
  Controllers/                   Auth and attendance endpoints
  Services/                      Auth, Attendance (Dapper SQL), Time (external API client)
  Data/                          AppDbContext, DevDataSeeder, Migrations/
  Models/                        DB entities and request/result models
rivhit-web/                      React frontend (see rivhit-web/ARCHITECTURE.md)
design/rivhit-attendance-handoff/  Approved UI design: specs, state matrix, tokens, reference images
docs/screenshots/                README images
DECISIONS.md                     Decision log, findings, AI corrections log
CLAUDE.md, .claude/plans/        Rules and step-by-step plans used for AI-assisted development
```

Details: [DECISIONS.md](DECISIONS.md) for the backend decisions, and [rivhit-web/ARCHITECTURE.md](rivhit-web/ARCHITECTURE.md) for the frontend.

## Quick start (Windows)

### Prerequisites

| Tool | Version | Check |
|---|---|---|
| .NET SDK | 8.0.x | `dotnet --list-sdks` |
| SQL Server | Express, Developer or LocalDB, with Windows authentication | |
| Node.js | 22.22+ or 24.15+ (LTS) | `node --version` |
| Git | any | |
| Google Chrome | current | only for the Playwright tests |

All commands below are PowerShell. Start each one from the repository root unless a step says otherwise.

### A. Clone

```powershell
git clone https://github.com/liorskater/rivhit-attendance.git
cd rivhit-attendance
```

### B. Restore tools and the HTTPS development certificate

```powershell
dotnet tool restore                 # repo-local dotnet-ef 8.0.34
dotnet restore
dotnet dev-certs https --trust      # the API's https profile needs the ASP.NET Core dev certificate
```

### C. Connect to your SQL Server

The connection string is machine-specific and is not committed. Copy the template:

```powershell
Copy-Item Rivhit.Api/appsettings.example.json Rivhit.Api/appsettings.Development.json
```

Open `Rivhit.Api/appsettings.Development.json` and replace `YOUR_MACHINE\\SQLEXPRESS` with your instance. In JSON, the backslash must be written as `\\`. Examples:

| SQL Server | `Server=` value |
|---|---|
| SQL Server Express on this machine | `.\\SQLEXPRESS` |
| LocalDB (installed with Visual Studio) | `(localdb)\\MSSQLLocalDB` |
| Default instance on this machine | `localhost` |

`Trusted_Connection=True` uses your Windows account, so the file holds no password. `TrustServerCertificate=True` is for local development only. `appsettings.Development.json` is ignored by Git.

### D. Choose a demo password (user-secrets)

The three demo users share one password, which **you choose**. It is stored in .NET user-secrets on your machine, never in the repository:

```powershell
dotnet user-secrets set "Demo:Password" "<choose-a-password>" --project Rivhit.Api
```

ASP.NET Core Identity's default rules apply: at least 6 characters, with an uppercase letter, a lowercase letter, a digit and a non-alphanumeric character (for example `Demo#2026pass`, but pick your own).

### E. Create the database

```powershell
dotnet ef database update --project Rivhit.Api
```

This creates the database `RivhitAttendanceDb` if it does not exist and applies all migrations (`InitialCreate`, `AddAttendanceSchema`, `AddAttendanceHistoryIndex`). Migrations are never applied automatically at startup.

### F. Start the API

```powershell
dotnet run --project Rivhit.Api --launch-profile https
```

- The API listens on **https://localhost:7131** (and http://localhost:5148).
- Swagger UI is at https://localhost:7131/swagger (Development only) and opens automatically.
- On every Development start, the seeder creates any missing demo companies, users and memberships. It is idempotent and never changes existing data.
- If `Demo:Password` is missing, or the database has not been migrated, startup stops with an exception.

### G. Start the frontend (second terminal)

```powershell
cd rivhit-web
npm ci
npm run dev
```

Vite serves the app on **http://localhost:5173** and proxies `/api` to `https://localhost:7131` (`rivhit-web/vite.config.ts`). To use a different API address, set `$env:RIVHIT_API_URL` before `npm run dev`.

### H. Open the app

Go to **http://localhost:5173**. The app was tested in Google Chrome.

### I. Sign in with a demo account

Use the password you chose in step D.

| Email | Companies (role) |
|---|---|
| `alice@demo.example` | Zurich Demo AG (Employee) |
| `bob@demo.example` | Alpine Demo GmbH (Employee) |
| `manager@demo.example` (Daniel Weber) | Alpine Demo GmbH (Employee), Zurich Demo AG (Admin) |

Things to try:
- **Clock In, then Clock Out.** Expect a few seconds per action while the server fetches the official Zurich time.
- **Switch company** as `manager@demo.example`; status and history change together.
- **Reload the page.** The session is restored.
- **Log out.**
- **Paging:** the history shows 10 entries per page, with Previous and Next once there are more.

There is no registration. After 7 failed sign-ins an account is locked for 5 minutes.

## macOS / Linux

Not verified by the author; listed as a starting point. Run SQL Server in a container, and put the connection string in user-secrets instead of `appsettings.Development.json`:

```bash
docker run -d --name rivhit-sql -p 1433:1433 \
  -e ACCEPT_EULA=Y -e 'MSSQL_SA_PASSWORD=<choose-a-strong-sa-password>' \
  mcr.microsoft.com/mssql/server:2022-latest

dotnet user-secrets set "ConnectionStrings:DefaultConnection" \
  "Server=localhost,1433;Database=RivhitAttendanceDb;User Id=sa;Password=<the-sa-password>;TrustServerCertificate=True;" \
  --project Rivhit.Api
```

Then continue with steps D–I. User-secrets override `appsettings*.json` in Development. On Linux, `dotnet dev-certs https --trust` is distribution-specific; see the .NET documentation.

## Configuration

| Setting | Where | Required | Notes |
|---|---|---|---|
| `ConnectionStrings:DefaultConnection` | `appsettings.Development.json` (from the example) or user-secrets | yes | Never commit a connection string with a password. |
| `Demo:Password` | user-secrets | Development | Password for the seeded demo users. |
| `ExternalTimeApi:BaseUrl`, `ExternalTimeApi:TimeZone` | `appsettings.json` | preset | `https://timeapi.io/api/`, `Europe/Zurich` |
| `AttendanceHistory:DefaultPageSize` / `MaxPageSize` | `appsettings.json` | preset | 20 / 50 (the UI asks for 10 per page) |
| `Serilog:MinimumLevel` | `appsettings.json` | preset | |
| `RIVHIT_API_URL` | environment, frontend | no | Vite proxy target; default `https://localhost:7131` |

**Development vs Production.** Seeding, Swagger UI and the rolling log file run only when `ASPNETCORE_ENVIRONMENT=Development` (set by the launch profiles). Outside Development there are no demo users. The connection string must then come from environment variables or a secret store (for example `ConnectionStrings__DefaultConnection`). See [Production readiness](#production-readiness).

## Tests

Everything below is committed and runs from `rivhit-web/`. Run `npm ci` first.

| Command | Needs | What it covers |
|---|---|---|
| `npm run typecheck` | – | TypeScript strict check of app, tests and configs |
| `npm test` | – | **Vitest, 46 tests**, API mocked: Zurich formatting (CET/CEST, date boundary, DST-spanning durations); CSRF token lifecycle with a fake `fetch`; sign-in states; every attendance state (200, 409 ×3, 403, 503 + manual retry, 400, no response → refresh, 401); double-click guard; company switch with late answers ignored; paging; session restore |
| `npm run build` | – | Typecheck + production build into `dist/` |
| `npx playwright test e2e/mocked.spec.ts` | Chrome | **18 tests** (9 scenarios × desktop 1440 px and mobile 390 px) in real Chrome. `/api` is answered by `page.route()`. Covers clock in/out, 409, 503 + retry, no response, 403, company switch, paging, sign-in then 401, and layout. Starts Vite automatically; no backend or database needed. |
| `npx playwright test e2e/real-api.spec.ts` | API running (steps E–F), Chrome, `RIVHIT_E2E_PASSWORD` | Against the real API and database. Covers wrong credentials (uses a non-existent account, so nothing gets locked), sign-in, reload keeps the session, logout, tenant isolation (`403` for another company's data), company switch. **Skipped** when `RIVHIT_E2E_PASSWORD` is not set. |
| same, with `RIVHIT_E2E_WRITE=1` | as above | Also records **one real Clock In/Out pair** for alice (Zurich) and bob (Alpine). This **writes to your database** and calls the real time API; nothing is deleted. It expects both users to have no open shift. |

`npm run test:e2e` runs both Playwright files. Provide the demo password only as an environment variable for the current shell:

```powershell
cd rivhit-web
$env:RIVHIT_E2E_PASSWORD = "<the password from step D>"
npx playwright test e2e/real-api.spec.ts
Remove-Item Env:RIVHIT_E2E_PASSWORD
```

Playwright uses the installed Google Chrome (`channel: 'chrome'`). Without Chrome, run `npx playwright install chrome`.

**Backend tests:** the repository has no .NET test project. The backend was verified with a temporary `WebApplicationFactory` harness of 32 tests (not committed), live API checks, and the real-API Playwright tests above. See DECISIONS.md, D-018.

## API

Unauthenticated requests get `401`; a signed-in user without access to the company gets `403`. Timestamps are UTC (`+00:00`).

| Method | Path | CSRF | Result |
|---|---|---|---|
| GET | `/api/auth/csrf` | – | `{ token }`; anonymous |
| POST | `/api/auth/login` | ✔ | body `{ email, password }` → `200` or `401 { message }` |
| POST | `/api/auth/logout` | ✔ | `204` |
| GET | `/api/auth/me` | – | `{ userId, email, firstName, lastName, tenants: [{ tenantId, tenantName, role }] }` |
| GET | `/api/tenants/{tenantId}/attendance/current` | – | open shift, or `attendanceId`/`clockInAt` null |
| POST | `/api/tenants/{tenantId}/attendance/clock-in` | ✔ | `200`; `409` already clocked in; `503` time service unavailable |
| POST | `/api/tenants/{tenantId}/attendance/clock-out` | ✔ | `200`; `409` no open shift / invalid time; `503` |
| GET | `/api/tenants/{tenantId}/attendance/history?page=1&pageSize=20` | – | `{ page, pageSize, totalCount, totalPages, hasMore, items }`, newest first; `pageSize` is capped at 50; `page` or `pageSize` ≤ 0 returns `400` |

**CSRF flow** (D-018):
1. `GET /api/auth/csrf` and keep the token in memory.
2. Send it in the `X-CSRF-TOKEN` header on login.
3. **After login, fetch a new token.** Tokens are bound to the user.
4. Send the token on logout, clock-in and clock-out.
5. After logout, fetch a new token.

A missing or outdated token returns `400`. The React client implements this flow in `rivhit-web/src/api/http.ts`.

## Logging

- **Serilog:** console in every environment. In Development, a rolling file `Rivhit.Api/logs/rivhit-YYYYMMDD.log` (daily, 14 files, 10 MB each; ignored by Git).
- **Per request:** one line with method, path, status, duration, user id and tenant id.
- **Never logged:** query strings, headers, cookies and bodies.
- **Time-service failures** are logged with their cause and returned to the client as a `503` with no internal details.

## Known limitations

- **External time service:** timeapi.io is slow (often 1–8 s) and fails intermittently. `502` responses were observed during testing, including the final verification. Clock actions then return `503` and the user retries manually. No retry or second provider is implemented (by design, D-008).
- **Cancelled requests logged as errors:** when a browser abandons a request (page reload or close), SqlClient reports the cancelled query as a `SqlException`. Serilog then logs it as an unhandled `500`, although no client receives that response. This is log noise, not a functional error; see DECISIONS.md, Findings.
- **Local SQL Server TLS warning:** on some local SQL Server Express setups, SqlClient warns that TLS 1.0 was negotiated. This is accepted for local development only.
- **Locked accounts:** a locked account gets the same "Email or password is incorrect." message, because the API returns `401` in both cases.
- **No "Zurich now" clock:** the design's display-only clock is omitted, because it would need the browser clock.
- **Browser coverage:** tested in Google Chrome only (desktop and mobile viewport). The dev setup relies on the browser accepting `Secure` cookies on `http://localhost`.
- **No .NET test project** (see [Tests](#tests)).
- **Not in scope:** user and company management UI, registration, password reset, 2FA, refresh tokens. Users exist only through the Development seeder.

## Production readiness

Not production-ready as-is. Before going to production:

- **Hosting:** serve the built frontend (`npm run build` → `rivhit-web/dist`) and the API from **one origin** behind a reverse proxy routing `/api`. That keeps `SameSite=Strict` cookies and CSRF working without CORS. HTTPS only.
- **Secrets:** take the connection string from a secret store or environment variables. Use SQL connections with `Encrypt=True` and a trusted certificate, TLS 1.2+ (no `TrustServerCertificate=True`).
- **Data Protection keys:** persist them to a shared key ring (they protect the auth and antiforgery cookies) when running more than one instance or across restarts.
- **Time service:** add one retry with a shorter per-attempt timeout, and consider a more reliable or paid provider.
- **Hardening:** rate limiting on login, health checks, central log shipping, and handling client-cancelled requests as cancellations instead of `500`s.
- **Accounts:** a real user/tenant provisioning process to replace the Development seeder.
- **Quality gates:** a .NET integration-test project and a CI pipeline running build, typecheck, Vitest and the mocked Playwright suite.

## Documentation and AI-assisted development

The project was built with Claude Code under a plan-first workflow: each step was planned in `.claude/plans/`, approved, implemented, verified and committed separately.

- [DECISIONS.md](DECISIONS.md): every design decision (D-001 – D-019), notable findings, and an **AI corrections log** of cases where AI output was wrong or overruled, and how it was caught.
- [CLAUDE.md](CLAUDE.md): architecture and coding rules given to the AI.
- [.claude/plans/](.claude/plans/): the approved implementation plans.
- [rivhit-web/ARCHITECTURE.md](rivhit-web/ARCHITECTURE.md): frontend structure, session/CSRF handling, state rules, testing.
- [design/rivhit-attendance-handoff/](design/rivhit-attendance-handoff/): the approved UI specification and state matrix.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md): icon and font licences.
