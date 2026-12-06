# Decisions

Log of design decisions for the Rivhit attendance system.
Each entry: context, decision, alternatives considered, consequences. Status is **Approved**, **Approved in principle**, **Proposed** (awaiting approval) or **Open**.

---

## D-001 – Technology stack
**Status:** Approved · 2026-12-03

- **Decision:** ASP.NET Core Web API on .NET 8 (LTS), Microsoft SQL Server, React frontend.
- **Consequences:** Single solution `Rivhit.sln` with one backend project `Rivhit.Api`.

## D-002 – Single API project, no layered architecture
**Status:** Approved · 2026-12-03

- **Context:** Small take-home scope; reviewers must be able to read and debug the code quickly.
- **Decision:** One Web API project organised by folders. No Clean Architecture projects, MediatR, generic repositories or Unit of Work.
- **Alternatives:** Clean Architecture (Domain / Application / Infrastructure / Api) – rejected as overengineering for this scope.
- **Consequences:** Less indirection, easier Visual Studio debugging. A test project may be added later.

## D-003 – EF Core Migrations are the single source of truth for the schema
**Status:** Approved · 2026-12-03

- **Context:** `dbo.Tenants` was initially created manually with `database/scripts/001_CreateSchema.sql`. Two schema sources (manual SQL + EF) would drift.
- **Decision:** All schema changes go through EF Core Migrations. Every table, including tables read/written only by Dapper, is modelled in `AppDbContext`. The manual script was retired after `InitialCreate` was applied (2026-12-04); it remains in Git history (commit `6d8cc49`). Migrations are applied explicitly (never automatically at startup).
- **Alternatives:** (a) Manual SQL scripts only (e.g. DbUp) – rejected: Identity schema is easiest to manage with EF. (b) Mixed manual SQL + EF – rejected: drift and ambiguity.
- **Consequences:** A reviewer can recreate the database with `dotnet ef database update` or a generated idempotent script.

## D-004 – Keep the existing database `RivhitAttendanceDb`
**Status:** Approved · 2026-12-03

- **Context:** The local database already exists with an empty `dbo.Tenants` table (verified: 0 rows).
- **Decision:** Keep the existing database name rather than creating a new one.
- **Alternatives:** Point EF at a new, empty database and leave the old one as a backup – proposed by Claude, not chosen.
- **Consequences:** The existing `dbo.Tenants` must be reconciled with the first EF migration – see D-010.

## D-005 – Data access: EF Core for Identity, Dapper for business data
**Status:** Approved · 2026-12-03

- **Decision:** EF Core is used for ASP.NET Core Identity stores and migrations. Dapper with explicit, parameterized SQL is used for business data (tenants, employees, attendance).
- **Alternatives:** EF Core everywhere – rejected in favour of explicit SQL for business queries.
- **Consequences:** EF entity classes for business tables exist mainly to describe the schema; tenant isolation is enforced explicitly in SQL, not with EF global query filters.

## D-006 – Authentication: ASP.NET Core Identity, email + password, no public registration
**Status:** Approved · 2026-12-03

- **Decision:** ASP.NET Core Identity with email/password login (`UserName = Email`, unique email, lockout on failed attempts). No registration endpoint or UI. Development/demo users are seeded in Development only, with passwords read from user-secrets.
- **Alternatives:** `MapIdentityApi()` (.NET 8 Identity endpoints) – rejected because it always exposes a public `/register` endpoint. Identity default Razor UI – not needed for a React SPA. Seeding users via `HasData` – rejected because password hashes would be committed inside migrations.
- **Consequences:** A small custom login endpoint is needed (separate step).

## D-007 – Tenants table model
**Status:** Approved · 2026-12-03

- **Decision:** `Tenants(Id INT IDENTITY PK, Name NVARCHAR(200) NOT NULL, IsActive BIT NOT NULL DEFAULT 1)`. *(Originally `BIGINT`; changed to `INT` together with D-009.)*
- **Consequences:** In EF, `IsActive` needs care: `HasDefaultValue(true)` alone on a `bool` makes EF treat `false` as "not set", omit the column from the INSERT and let the DB default store `1`. Implemented mapping: C# initializer `= true`, `HasDefaultValue(true)` (keeps the DB default for Dapper inserts) and `ValueGeneratedNever()` (EF always sends the value, so `false` is saved). To be re-verified in the generated migration.
- **Note:** the earlier manually created `dbo.Tenants` had `Id BIGINT`; it was replaced by the EF-created `INT` table per D-010.

## D-008 – Attendance timestamps come from an external Europe/Zurich time API
**Status:** Approved · 2026-12-03

- **Decision:** Every Clock In / Clock Out uses a timestamp fetched from an external time API for `Europe/Zurich`. The browser clock, the API server clock and the SQL Server clock are never used as the attendance time.
- **Consequences:** If the time API is unavailable, the clock action fails with a clear error (no silent fallback to a local clock).
- **Implementation (2026-12-04):** Provider `timeapi.io` (`GET Time/current/zone?timeZone=Europe/Zurich`), typed `HttpClient` with a 10 s timeout, configured under `ExternalTimeApi` (`BaseUrl`, `TimeZone`). `ExternalTimeService` validates the response (zone name, unspecified-kind local `dateTime`, `dstActive` present), rejects non-existent local times (spring-forward gap) and resolves the repeated fall-back hour with `dstActive`.
- **Storage format: UTC.** The service converts the Zurich local time to UTC and returns a `DateTimeOffset` with offset `+00:00`; `ClockInAt`/`ClockOutAt` are stored in UTC. Reasons: one unambiguous representation, simple comparisons and durations, no mixed offsets in the table. Conversion to Europe/Zurich happens only for display/reporting.
- **Alternative:** store the Zurich offset (`+01:00`/`+02:00`) – same instant, but mixed offsets in one column add no value for this system.

## D-009 – Primary key type: `int` for users and tenants
**Status:** Approved · 2026-12-03 – **revised by the developer** from the originally approved `long` before any migration existed.

- **Decision:** `AppUser : IdentityUser<int>` and `Tenant.Id int` (`INT IDENTITY`). All future foreign keys (`UserId`, `TenantId`) are `int`.
- **Why `int` over `long`:** ~2.1 billion ids is far beyond this system's scale; `int` is smaller, simpler to work with in C#/Dapper, and is the common default.
- **Alternatives:** `long` (BIGINT) – the original choice, unnecessary range. Default `string` (GUID in `nvarchar(450)`) key – wider indexes/foreign keys; its only advantage (id known before insert) is not needed.
- **Consequences:** All Identity generics must use `int` consistently (mismatches fail at runtime); claims still carry the id as a string, so a small `GetUserId(): int` helper is needed; sequential ids are guessable, so every endpoint must authorize by tenant membership anyway. Changing the key type after the first migration is expensive.

## D-010 – Reconciling the existing empty `dbo.Tenants` table with the first migration
**Status:** Done · 2026-12-04 – option (a). The developer applied `InitialCreate` manually with `dotnet ef database update`; `dbo.Tenants` is now the EF-created table. (Reported by the developer; Claude did not connect to the database to verify.)

- **Context:** `InitialCreate` will contain `CREATE TABLE Tenants`; applying it to a database where the table already exists fails.
- **Options:**
  - (a) **Recommended:** Because the table has 0 rows, drop the empty table manually (with explicit approval, after re-checking the row count) immediately before the first `dotnet ef database update`, and let `InitialCreate` recreate it. No data can be lost; fresh and existing databases end up identical.
  - (b) Baseline: put Tenants in its own first migration and manually insert that migration's row into `__EFMigrationsHistory`. **No longer viable** since D-009 changed the key to `INT`: the existing table has `Id BIGINT`, so the EF model and the database would disagree. (It also added complexity with no data to protect and a differently named default constraint.)
- **Consequences:** `database/scripts/001_CreateSchema.sql` was retired right after `InitialCreate` was committed and applied.

## D-011 – No global Identity roles
**Status:** Approved · 2026-12-03

- **Decision:** Use `IdentityUserContext<AppUser, int>` without roles. A user's role (e.g. tenant admin / employee) is tenant-scoped and will be handled later through the future `UserTenants` table.
- **Alternatives:** `IdentityDbContext<AppUser, IdentityRole<int>, int>` with global roles – adds three tables whose meaning would conflict with tenant-scoped roles.
- **Consequences:** If a global super-admin is ever needed, roles can be added with an additive migration.

## D-012 – SPA authentication mechanism (cookie vs JWT)
**Status:** Approved · 2026-12-05 (closed – implemented)

- **Decision:** ASP.NET Core Identity application cookie. `AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies()` with `AddIdentityCore<AppUser>().AddSignInManager()`. Custom endpoints `POST /api/auth/login`, `POST /api/auth/logout` and `GET /api/auth/me`; no `MapIdentityApi`, so there is no `/register` endpoint (D-006).
- **Cookie:** HttpOnly, `SecurePolicy.Always`, `SameSite=Strict`, session cookie (`isPersistent: false`), 8-hour expiry. The redirect events return `401` / `403` instead of redirecting to a login page.
- **Login rules:** inactive users (`AppUser.IsActive = false`) are rejected before the password check. Lockout after 7 failed attempts for 5 minutes, also for new users (`lockoutOnFailure: true`). Every failure returns the same message.
- **CSRF:** `SameSite=Strict` plus antiforgery tokens on every state-changing endpoint (D-018).
- **Alternative:** JWT bearer. It has no CSRF exposure, but the SPA must store, refresh and expire tokens, and an XSS bug could steal them. Rejected because an HttpOnly cookie keeps the credential out of JavaScript, and the SPA is served same-origin through the Vite proxy.
- **Known limitation:** logout clears the browser cookie, but a copy of the cookie taken before logout stays valid until it expires (8 hours), because cookie authentication is stateless. Possible mitigation, not implemented: call `UpdateSecurityStampAsync` on logout and shorten `SecurityStampValidatorOptions.ValidationInterval`.

## D-013 – Local configuration: machine-specific settings are not committed
**Status:** Approved · 2026-12-03

- **Decision:** `appsettings.json` holds only shared, non-secret settings. The local SQL Server connection string (Windows authentication, no password) lives in `appsettings.Development.json`, which is gitignored. `appsettings.example.json` is the committed template; README explains the setup. Secrets (passwords, API keys) go to user-secrets only.
- **Alternatives:** Commit `appsettings.Development.json` with the connection string – rejected: exposes the machine name and breaks on other machines. User-secrets for the connection string – possible, but less visible/debuggable for a non-secret value.
- **Consequences:** A fresh clone must copy the example file before running.

## D-014 – User profile fields on `AppUser`
**Status:** Approved · 2026-12-03 (developer decision)

- **Decision:** `AppUser` has `FirstName` and `LastName` (`NVARCHAR(100) NOT NULL`) and `IsActive` (`BIT NOT NULL`, no DB default; EF always sends the value).
- **Consequences:** Identity's sign-in does **not** check `IsActive`; the login step must reject inactive users explicitly.
- **Update 2026-12-04:** Employee names are stored **only on `AppUser`**. `Employees` has no name columns (an earlier draft had them; removed during review before the migration). Display names are read by joining `Employees.UserId` → `AspNetUsers`.

## D-015 – Attendance schema: UserTenants, Employees, AttendanceRecords
**Status:** Approved and applied · 2026-12-04 (entities designed and written by the developer; reviewed with Claude Code)

- **UserTenants** – membership of a user in a tenant. PK `(UserId, TenantId)`; FKs to `AspNetUsers` and `Tenants`; `Role NVARCHAR(30) NOT NULL` (tenant-scoped role, D-011; C# default `"Employee"`, no DB check constraint).
- **Employees** – `Id INT IDENTITY` PK, `TenantId`, `UserId`, `IsActive BIT NOT NULL`. Composite FK `(UserId, TenantId)` → `UserTenants`, so an employee must be a member of the same tenant. Unique `(UserId, TenantId)`: at most one employee per membership (this index also serves the FK). Alternate key `(TenantId, Id)` exists so attendance can reference employees tenant-safely.
- **AttendanceRecords** – `Id INT IDENTITY` PK, `TenantId`, `EmployeeId`, `ClockInAt DATETIMEOFFSET NOT NULL`, `ClockOutAt DATETIMEOFFSET NULL` (values stored in UTC, offset `+00:00`; source is the external Europe/Zurich time API, D-008). Composite FK `(TenantId, EmployeeId)` → `Employees (TenantId, Id)`: a record can never point to another tenant's employee.
- **Safeguards:** `CHECK ([ClockOutAt] IS NULL OR [ClockOutAt] >= [ClockInAt])`; filtered unique index `(TenantId, EmployeeId) WHERE ClockOutAt IS NULL` – at most one open record per employee, which also blocks concurrent double clock-in at the DB level; non-filtered index `(TenantId, EmployeeId, ClockInAt)` for history queries and FK checks.
- **Delete behaviour:** all business FKs are `ON DELETE NO ACTION` (Restrict) – no cascading deletes of attendance data, no multiple-cascade-path issues.
- **Alternatives considered during review:** relying on the filtered unique index alone for the FK (rejected: closed records unindexed → scans); unique index as `(TenantId, UserId)` (rejected: EF added a second, duplicate FK index); direct `TenantId` FKs on Employees/AttendanceRecords are technically implied by the composite FKs but kept for clarity.
- **Consequences:** EF treats `Employee.TenantId` as immutable (part of an alternate key). Clock-out code should update with `WHERE ClockOutAt IS NULL` so concurrent clock-outs cannot both succeed. Filtered indexes require `QUOTED_IDENTIFIER ON` (default for SqlClient/Dapper).
- **Migration:** `20261204093142_AddAttendanceSchema` – applied locally by the developer.

## D-016 – Attendance service returns business result types, not entities
**Status:** Approved · 2026-12-04 (developer decision) – implemented 2026-12-05

- **Decision:** `ClockInAsync` and `ClockOutAsync` return a business result type instead of the database entity.
- **As implemented:** a single shared type, `AttendanceResultModel` (`AttendanceId`, `Status`, `ClockInAt`, `ClockOutAt`). `Status` is the enum `EAttendanceStatus`: `Success`, `EmployeeNotFound`, `AlreadyClockedIn`, `NoOpenShift`, `InvalidClockOutTime`. The originally planned names, `ClockInResult` / `ClockOutResult`, were replaced by the developer during implementation: one type covers both actions, and the `Model` suffix follows the project's naming convention for result models. The controller maps the statuses to HTTP codes: `Success` → 200, `EmployeeNotFound` → 403, `AlreadyClockedIn` / `NoOpenShift` / `InvalidClockOutTime` → 409.
- **Alternative:** return the `AttendanceRecord` entity directly – suggested by another AI assistant, rejected: it couples the service contract to the persistence model and cannot represent business outcomes (see AI corrections log).
- **Consequences:** The endpoints map each outcome to an HTTP status explicitly; the database entity stays internal to data access.

## D-017 – Logging with Serilog
**Status:** Implemented · 2026-12-06 (implemented by Claude Code at the developer's request; scope: logging infrastructure only)

- **Decision:** `Serilog.AspNetCore` 8.0.3, wired with `builder.Host.UseSerilog(...)`, so code keeps using the standard `ILogger<T>`.
- **Sinks:** console in every environment. In Development only, a daily rolling text file `Rivhit.Api/logs/rivhit-YYYYMMDD.log`: 14 files kept, 10 MB per file (rolls over at that size). `logs/` is ignored by Git.
- **Levels:** set in `appsettings.json` (`Serilog:MinimumLevel`). The default is Information; `Microsoft` and `System` are Warning, except `Microsoft.Hosting.Lifetime`, which stays at Information for startup messages. As a result, EF SQL commands, HttpClient request logs and MVC/routing messages are not written.
- **Request logging:** `UseSerilogRequestLogging` writes one line per request: method, path, status code and duration. It adds `UserId` and the route `TenantId`. 5xx responses and unhandled exceptions are logged as Error, with the exception. Query strings, headers, cookies and request or response bodies are never logged.
- **External time API failures:** `ExternalTimeService` logs a Warning with the underlying exception before throwing `TimeServiceUnavailableException`. This covers HTTP errors (with the status code), invalid JSON, timeouts and unexpected response fields. The client still receives only the generic 503 ProblemDetails.
- **Not logged:** passwords, cookies, `Authorization` headers, tokens, connection strings, request bodies, SQL queries, and successful business operations, which the request line already records.
- **Alternatives:** the built-in `Microsoft.Extensions.Logging` console provider has no rolling file sink. Structured JSON files with a log server (Seq, Elastic, Application Insights) are the production next step and were not needed here.
- **Limitations:** exceptions that happen during startup, before the host is built, are not written by Serilog; for example a missing `Demo:Password` or an unreachable database while seeding. The .NET runtime still prints them to the console. In Development, ASP.NET Core also logs unhandled exceptions through its developer exception page, so these appear twice.

## D-018 – CSRF protection: SameSite=Strict plus antiforgery tokens
**Status:** Approved · 2026-12-06 (implemented by the developer)

- **Context:** with cookie authentication (D-012), the browser attaches the auth cookie to every request it sends to the API. Clock-in, clock-out and logout take no request body, so without protection they could be triggered by a form or script on another site.
- **Decision:** two layers.
  1. All cookies are `SameSite=Strict`, so browsers do not send them on cross-site requests.
  2. ASP.NET Core antiforgery tokens, via `[ValidateAntiForgeryToken]` on `POST /api/auth/login`, `POST /api/auth/logout`, `POST …/attendance/clock-in` and `POST …/attendance/clock-out`.
- **Token flow:**
  - `GET /api/auth/csrf` is anonymous and returns `{ "token" }`. It also sets the antiforgery cookie (HttpOnly, Secure, `SameSite=Strict`) and sends `Cache-Control: no-store`.
  - The SPA sends the token in the `X-CSRF-TOKEN` header.
  - Tokens are bound to the user, so the SPA must fetch a new token after login and after logout.
  - A missing, invalid, mismatched or outdated token returns `400`; the action never runs.
  - GET endpoints do not require a token.
- **Why login too:** this prevents *login CSRF*, where another site silently logs the victim into the attacker's account.
- **Implementation note:** `[ValidateAntiForgeryToken]` needs MVC services that `AddControllers()` does not register; they come with `AddControllersWithViews()`. With `AddControllers()`, every protected endpoint returned `500` (see Findings, 2026-12-06).
- **Alternatives:**
  - SameSite only: weaker on older browsers and for same-site subdomains.
  - A custom-header check such as `X-Requested-With`: simpler, but not a standard token.
  - `AutoValidateAntiforgeryTokenAttribute` as a global filter: equivalent; explicit attributes were chosen so the protected endpoints are visible in the controllers.
- **Verification (2026-12-06):** 32 isolated `WebApplicationFactory` tests with fake services (a throwaway harness outside the repository; there is no test project yet), plus 19 live checks against the real Identity cookie on the Development database (no attendance writes).

## D-019 – React frontend: minimal stack, server-confirmed state only
**Status:** Approved · 2026-12-06 (plan 006)

- **Decision:** `rivhit-web/` is a separate Vite + React 19 + TypeScript (strict) project in the same repository.
  - Native `fetch`, one stylesheet built on the handoff tokens.
  - No router, state library, UI kit, icon package or CSS framework.
  - Design source: `design/rivhit-attendance-handoff/`.
- **API access:** the Vite dev proxy sends `/api` to the API, so the browser stays same-origin. Backend cookies (`Secure`, `SameSite=Strict`, HttpOnly) and CORS are unchanged. Local HTTPS for Vite was not needed: Chrome treats `localhost` as a secure context.
- **CSRF:** the token is kept in memory and follows the lifecycle in D-018. On a `400` from a clock action, the app fetches a new token and refreshes the status; it does not retry the action.
- **State rules:**
  - Attendance status comes only from the server: no optimistic UI, no browser clock, no live timer.
  - After `409`, `503` or `400`, the status is reloaded before an action is offered again.
  - When the outcome is unknown, only "Refresh status" is offered.
  - Answers for a company that is no longer selected are ignored.
- **Scope changes, approved by the developer:**
  - History paging (Previous / Page X of Y / Next) was added, built from existing styles.
  - The handoff's optional "Zurich now · display only" clock was left out, because it would need the browser clock.
- **Testing:**
  - Vitest + Testing Library for logic and components.
  - Playwright in installed Chrome: one suite fully mocked with `page.route()` for failure states; one suite against the real API.
  - The real-API suite writes only with an explicit flag.
- **Alternatives:**
  - React Router / TanStack Query: unnecessary for two screens and four endpoints.
  - axios: native `fetch` is enough.
  - CORS with a separate origin: it would need changes to the API's cookie or CORS policy.


---

# Findings

Noteworthy facts discovered while working on the project (not decisions, not AI corrections).

| Date | Finding | Action |
|---|---|---|
| 2026-12-03 | The solution folder was **not a Git repository**, although full commit history is a hard requirement. | Git initialized as the first action of Step 0, before any code change; the existing scaffold was committed unchanged as a baseline. |
| 2026-12-03 | With SDK 11 installed (default SDK, no `global.json`), `dotnet new tool-manifest` writes `dotnet-tools.json` to the repository root instead of `.config/`. | Kept in the root: both locations are discovered by every SDK, and `dotnet tool restore` / `dotnet ef` work from the solution folder. Tool pinned to `dotnet-ef` 8.0.34 to match the EF Core runtime packages. |
| 2026-12-03 | Step 2 review: the API **fails at startup** (`builder.Build()` → `AggregateException`: *Unable to resolve service for type 'System.TimeProvider'*). `AddIdentityCore().AddSignInManager()` registers the security-stamp validators, which need `TimeProvider`; in .NET 8 that is registered by `AddAuthentication()`, which is not called yet. Development enables DI validation on build, so startup fails; `dotnet ef` cannot create the DbContext either. | Resolved 2026-12-04 – developer removed `.AddSignInManager()`; it returns in the login step together with `AddAuthentication(...)`. Startup and `dotnet ef` context creation verified. |
| 2026-12-04 | **Known infrastructure limitation:** when applying `InitialCreate` to the local SQL Server Express instance, Microsoft.Data.SqlClient logged a security warning that the connection negotiated **TLS 1.0**, an insecure protocol that is supported only for backward compatibility (TLS 1.2+ is recommended). The local connection string also uses `TrustServerCertificate=True`. | **Open – accepted for local development only; must be investigated before production.** (Same warning is expected for every connection to this instance, e.g. when `AddAttendanceSchema` was applied – not re-recorded.) To check: the SQL Server version/patch level and its TLS 1.2 support, OS (Schannel) protocol settings, and the server certificate. Production requirements: TLS 1.2+ only, `Encrypt=True` with a trusted certificate, no `TrustServerCertificate=True`. |
| 2026-12-04 | **Known reliability limitation – external time API (`timeapi.io`):** during testing of `ExternalTimeService` (about 12 real calls), timeapi.io failed twice – once with an SSL handshake error (`HttpRequestException: The SSL connection could not be established`) and once with **502 Bad Gateway** – and successful calls took **3.5–7.9 s**. Because every Clock In / Clock Out depends on this API (D-008), these failures directly block attendance actions, and the recorded time is when the API answered, not when the user clicked. | **Partly resolved (2026-12-06):** failures (HTTP error, timeout, invalid JSON, unexpected response) now raise `TimeServiceUnavailableException`. Clock In / Clock Out return `503` ProblemDetails without internal details, and the underlying exception is logged (D-017). A live timeapi.io 502 was observed again during end-to-end testing on 2026-12-06. Still open: a single request with a 10 s `HttpClient.Timeout`, no retry, no fallback clock (by design, D-008). Before production, consider one retry on transient errors with a shorter per-attempt timeout; evaluate a more reliable or paid time provider (a second provider would also be an external source, so it stays consistent with D-008). |
| 2026-12-06 | **CSRF filter not registered:** after `[ValidateAntiForgeryToken]` was added, every protected POST (login, logout, clock-in, clock-out) returned **500**: `No service for type '…ValidateAntiforgeryTokenAuthorizationFilter' has been registered`. `Program.cs` used `AddControllers()`, which does not register the MVC view-feature services that provide this filter. The build was clean, so only a runtime request exposed it. | **Resolved 2026-12-06:** developer changed `AddControllers()` to `AddControllersWithViews()`. Found by Claude Code's isolated `WebApplicationFactory` tests and reproduced on the live API with an unknown e-mail (no data written). After the fix: 32/32 isolated tests and 19/19 live checks pass. |
| 2026-12-06 | **Client-cancelled requests are logged as `500`.** When a browser abandons a request (reload, closed tab), ASP.NET Core cancels `RequestAborted`. Dapper/SqlClient then throws `SqlException` ("A severe error occurred… Operation cancelled by user") or `TaskCanceledException`, and it is logged as an unhandled exception with status 500. No client receives this response. Found during the clean-clone verification, where Playwright reloads and closes pages; all six 500s in that run had this cause. | **Open – accepted (log noise, no functional impact).** Not changed, because backend logic was frozen for the submission. Fix later: treat exceptions raised while `HttpContext.RequestAborted.IsCancellationRequested` is true as a cancellation (for example, an exception handler that writes status 499 and logs at Information). |
| 2026-12-06 | **Clean-clone verification (public submission):** a fresh clone, a fresh database `RivhitAttendanceDb_CleanCheck` on the same SQL Server instance, `dotnet ef database update` (all 3 migrations), Development seeding, the API and the frontend all worked following the README. During the real write tests, timeapi.io returned `502` on 4 of 7 clock calls. The API answered `503`, and the UI showed the "time service unavailable" state as designed. | Documented under Known limitations in README. The throwaway database was left in place for the developer to drop. |

---

# AI corrections log

Cases where AI output was wrong, incomplete or overruled by the developer, and how each was caught. **Source** names where the suggestion came from: **Claude Code** (this repository's sessions) or **another AI assistant** (used by the developer outside Claude Code). **Status** separates changes already in the code from decisions not yet implemented.

| Date | Area | Source | AI suggestion | Outcome / correction | How it was caught | Status |
|---|---|---|---|---|---|---|
| 2026-12-03 | Database | Claude Code | Point EF at a **new** database and keep the old one as a backup. | Overruled: keep `RivhitAttendanceDb`; table verified empty, so reconciliation handled per D-010. | Developer review of the plan. | Done (D-004, D-010) |
| 2026-12-03 → 04 | DI / Identity (Step 2) | Another AI assistant | Register `.AddSignInManager()` on `AddIdentityCore<AppUser>()` before authentication was configured. | The application compiled but **failed at startup** (`TimeProvider` cannot be resolved; it is registered by `AddAuthentication()`). The developer removed the registration manually; SignInManager will be configured together with authentication in the login step (plan 001, Step 5). | Claude Code's Step 2 review reproduced the startup crash (see Findings). After the developer's fix, startup was re-verified (API serves `swagger.json`; `dotnet ef` creates the context). | Done – removed in `649533a`; re-added together with `AddAuthentication(...)` in the login step (D-012) |
| 2026-12-04 | Schema (attendance) | Initial entity draft (not generated by Claude Code) | `FirstName` and `LastName` on both `AppUser` and `Employee`. | Reviewed together; decided that names belong **only on `AppUser`**, because every `Employee` requires a user (D-014). The developer removed the duplicate properties and their EF mappings manually before `AddAttendanceSchema` was generated. | Claude Code's schema review flagged the duplication against D-014. | Code change done (migration `AddAttendanceSchema`) |
| 2026-12-04 | Migrations (Step 3A) | Claude Code | Generated the review SQL with `dotnet ef migrations script --no-build` immediately after `dotnet ef migrations add`. The build output was stale (it did not yet contain the new `InitialCreate` class), so the script contained only the `__EFMigrationsHistory` table – an empty, misleading review artifact. | Regenerated without `--no-build` (93-line script with all five tables) before the review was reported; the incident was disclosed in the Step 3A report. Lesson: never use `--no-build` right after adding or changing a migration. | Claude noticed the script was only 10 lines long and checked the file sizes. | Done |
| 2026-12-04 | Documentation (Step 3 close-out) | Claude Code | Edited `DECISIONS.md` with an exact-match replacement whose search text was reconstructed from memory ("…modelled in `AppDbContext` so migrations cover it…"), which did not exist in the file. | The edit script asserted on the match, aborted before writing, and changed nothing; Claude re-read the actual lines and re-applied the edits against the real text. Lesson: re-read the current file before an exact-match edit. | The script's assertion failed; confirmed with `git status` (clean) and `grep`. | Done |
| 2026-12-04 | Attendance service design | Another AI assistant | Return the database entity `AttendanceRecord` directly from `ClockInAsync` and `ClockOutAsync`. | Overruled by the developer: it couples the service contract to the persistence model and does not express business outcomes such as *AlreadyClockedIn* or *NoOpenShift*. Decision: dedicated result types `ClockInResult` and `ClockOutResult` (no `Model` suffix) – D-016. | Developer design review. | Done – implemented as `AttendanceResultModel` + `EAttendanceStatus` (D-016) |
| 2026-12-06 | Frontend e2e tests | Claude Code | Installed the Playwright API mock with the glob `**/api/**`. In the Vite dev server this also matches the app's own source modules (`/src/api/http.ts`, …), so the mock answered them with 404 and the page never rendered. Every mocked e2e test timed out. | The route now matches on `url.pathname.startsWith('/api/')`. All 18 mocked e2e tests then passed. | Claude loaded the page in Chrome with request logging, saw the real app render correctly without the mock, and compared the URLs the glob matched. | Done |
| 2026-12-06 | Frontend e2e tests | Claude Code | The real-API test assumed the manager's companies come in id order (Zurich first). | `/api/auth/me` returns them ordered by name (Alpine first). The test now asserts the API order and switches between both companies, instead of assuming which one is selected first. | The first real-API run failed (`expected "1", received "2"`). | Done |
