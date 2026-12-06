# Rivhit Attendance

Multi-tenant SaaS attendance system (Clock In / Clock Out).
ASP.NET Core Web API (.NET 8) · Microsoft SQL Server · React 19 + TypeScript (`rivhit-web/`).

See [CLAUDE.md](CLAUDE.md) for architecture and coding rules and [DECISIONS.md](DECISIONS.md) for the decision log.

## Prerequisites

- .NET 8 SDK
- SQL Server (Express or Developer) with Windows authentication
- Node.js 22 and npm (frontend)
- Google Chrome (end-to-end tests)

## Local setup

### 1. Restore tools and packages

```powershell
dotnet tool restore
dotnet restore
```

### 2. Configure the connection string

The connection string is machine-specific and is **not committed**. `Rivhit.Api/appsettings.Development.json` is ignored by Git; a template is provided.

```powershell
Copy-Item Rivhit.Api/appsettings.example.json Rivhit.Api/appsettings.Development.json
```

Edit `Rivhit.Api/appsettings.Development.json` and replace `YOUR_MACHINE\\SQLEXPRESS` with your SQL Server instance, for example:

```json
"ConnectionStrings": {
  "DefaultConnection": "Server=MY-PC\\SQLEXPRESS;Database=RivhitAttendanceDb;Trusted_Connection=True;TrustServerCertificate=True;"
}
```

Notes:
- In JSON the backslash in the instance name must be escaped (`\\`).
- `Trusted_Connection=True` uses Windows authentication, so the file contains no password.
- `TrustServerCertificate=True` is for local development only.
- Never put passwords or API keys in any `appsettings*.json` file. Use user-secrets instead:
  `dotnet user-secrets set "<Key>" "<Value>" --project Rivhit.Api`

### 3. Database

The schema is managed exclusively by EF Core Migrations (`Rivhit.Api/Data/Migrations`). Do not create or alter tables manually.

Create the database and apply all migrations:

```powershell
dotnet ef database update --project Rivhit.Api
```

To review the SQL first (or apply it manually in SSMS), generate an idempotent script:

```powershell
dotnet ef migrations script --idempotent --project Rivhit.Api --output migrations.sql
```

Known limitation: on some local SQL Server Express setups, Microsoft.Data.SqlClient logs a security warning that TLS 1.0 was negotiated. This is accepted for local development only; see the Findings section in [DECISIONS.md](DECISIONS.md).

Migrations are **never** applied automatically at startup. Run `dotnet ef database update` again whenever new migrations are pulled. The current migrations are `InitialCreate`, `AddAttendanceSchema` and `AddAttendanceHistoryIndex`.

### 4. Demo users (Development only)

In Development, startup seeds two tenants and three demo users. The seeding is idempotent: it only creates what is missing. All three users share one password, which is read from user-secrets and never stored in the repository. Set it once:

```powershell
dotnet user-secrets set "Demo:Password" "<choose-a-password>" --project Rivhit.Api
```

The password must satisfy the ASP.NET Core Identity defaults: at least 6 characters, with an uppercase letter, a lowercase letter, a digit and a non-alphanumeric character. If the secret is missing, or the database has not been migrated, Development startup fails with an exception.

| User | Tenants (role) |
|---|---|
| `alice@demo.example` | Zurich Demo AG (Employee) |
| `bob@demo.example` | Alpine Demo GmbH (Employee) |
| `manager@demo.example` | Zurich Demo AG (Admin), Alpine Demo GmbH (Employee) |

There is no registration endpoint; users exist only through seeding.

### 5. Run

```powershell
dotnet run --project Rivhit.Api --launch-profile https
```

The API listens on https://localhost:7131 and http://localhost:5148.
Swagger UI: https://localhost:7131/swagger (Development only).

### 6. Frontend (`rivhit-web/`)

React 19 + TypeScript (strict) + Vite. Design source: [`design/rivhit-attendance-handoff/`](design/rivhit-attendance-handoff/). Architecture: [`rivhit-web/ARCHITECTURE.md`](rivhit-web/ARCHITECTURE.md).

With the API running (step 5), in a second terminal:

```powershell
cd rivhit-web
npm ci
npm run dev        # http://localhost:5173
```

Open http://localhost:5173 and sign in with a demo user from step 4. Vite proxies `/api` to `https://localhost:7131`. To use another API address, set `RIVHIT_API_URL` before `npm run dev`.

| Command (in `rivhit-web/`) | What it does |
|---|---|
| `npm run typecheck` | TypeScript strict check (app, tests, configs) |
| `npm test` | Vitest unit and component tests (jsdom, API mocked) |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run test:e2e` | Playwright end-to-end tests in installed Google Chrome (starts Vite if it is not running) |

End-to-end tests:

- `e2e/mocked.spec.ts`: the real UI in Chrome at 1440 px and 390 px. `/api` is answered by `page.route()`, covering success, 409, 503, no response, 403, paging, company switch and 401. No backend is needed.
- `e2e/real-api.spec.ts`: against the running API and database. It is skipped unless the demo password is provided **as an environment variable at run time**. The password is never written to a file. PowerShell example, reading it from user-secrets:

  ```powershell
  $secrets = "$env:APPDATA\Microsoft\UserSecrets\2e978e58-8a95-4d06-96f0-2d861b78b4a9\secrets.json"
  $env:RIVHIT_E2E_PASSWORD = (Get-Content $secrets -Raw | ConvertFrom-Json).'Demo:Password'
  npx playwright test e2e/real-api.spec.ts
  Remove-Item Env:RIVHIT_E2E_PASSWORD
  ```

  It covers sign-in, reload, log out, tenant isolation (403) and company switch. Set `RIVHIT_E2E_WRITE=1` to also record **one real Clock In / Clock Out pair per demo company**. This calls the real Zurich time API and adds rows to the development database; nothing is deleted.

Known frontend limitations:

- A locked-out account gets the same "Email or password is incorrect." message, because the API answers `401` for both.
- There is no live "Zurich now" clock in the header. The design shows one, but it would have to come from the browser clock, which the rules forbid. Only server-confirmed times are shown.
- The app is served by the Vite dev server only. Production hosting (static files plus reverse proxy) is out of scope.

## API overview

Authentication uses the ASP.NET Core Identity cookie: HttpOnly, Secure, `SameSite=Strict`, session cookie, 8-hour expiry. Unauthenticated requests get `401`; authenticated users without access to a tenant get `403`.

| Method | Path | CSRF token | Notes |
|---|---|---|---|
| GET | `/api/auth/csrf` | – | Anonymous. Returns `{ "token": "..." }` and sets the antiforgery cookie. |
| POST | `/api/auth/login` | required | Body `{ "email", "password" }`. `200` with an empty body, or `401 { "message" }`. |
| POST | `/api/auth/logout` | required | `204`. |
| GET | `/api/auth/me` | – | The user and their tenants: `{ userId, email, firstName, lastName, tenants: [{ tenantId, tenantName, role }] }`. |
| POST | `/api/tenants/{tenantId}/attendance/clock-in` | required | `200`, `409` when a shift is already open, `503` when the time provider is unavailable. |
| POST | `/api/tenants/{tenantId}/attendance/clock-out` | required | `200`, `409` when there is no open shift, `503` when the time provider is unavailable. |
| GET | `/api/tenants/{tenantId}/attendance/current` | – | The open shift; `attendanceId` and `clockInAt` are null when there is none. |
| GET | `/api/tenants/{tenantId}/attendance/history?page=1&pageSize=20` | – | Newest first. `pageSize` defaults to 20 and is capped at 50 (`AttendanceHistory` in `appsettings.json`). Invalid values return `400`. |

All timestamps are UTC (`DateTimeOffset`, `+00:00`). They come from the external Europe/Zurich time API only (D-008).

### CSRF flow for the frontend

State-changing endpoints require an antiforgery token in the `X-CSRF-TOKEN` header (see D-018):

1. `GET /api/auth/csrf` → keep `token` in memory.
2. `POST /api/auth/login` with header `X-CSRF-TOKEN: <token>`.
3. **After a successful login, call `GET /api/auth/csrf` again.** Tokens are bound to the user, so the anonymous token is rejected once the user is logged in.
4. Send the current token on logout, clock-in and clock-out.
5. After logout, fetch a new anonymous token before logging in again.

A missing, invalid or outdated token returns `400`. GET endpoints do not need a token.

In development, the React app calls the API through the Vite dev-server proxy (`rivhit-web/vite.config.ts`), so browser requests stay same-origin and no CORS is needed. `rivhit-web/src/api/http.ts` implements the flow above.

## Logging

The API uses Serilog (see D-017 in [DECISIONS.md](DECISIONS.md)):

- **Console:** all environments.
- **Rolling file (Development only):** `Rivhit.Api/logs/rivhit-YYYYMMDD.log`. Rolls daily, keeps 14 files, maximum 10 MB per file. The folder is ignored by Git.
- **Requests:** one line per request (method, path, status code, duration, user id, tenant id).
- **Not logged:** query strings, headers, cookies and bodies.
- **Levels:** change `Serilog:MinimumLevel` in `appsettings.json`.
