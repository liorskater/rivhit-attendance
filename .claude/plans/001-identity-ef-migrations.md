# Plan 001 – ASP.NET Core Identity + EF Core Migrations

**Status:** ✅ Done. Steps 0–3 were done under this plan. The attendance schema followed (plan 002). Step 4 (seeding) and Step 5 (login) were implemented later and are recorded retroactively in plan 003.
**Related decisions:** D-003, D-004, D-005, D-006, D-007, D-009 (revised to `int`), D-011, D-013, D-014 (approved); D-010 (done); D-012 (open until the login step).

## Confirmed facts (2026-12-03)

- Solution `Rivhit.sln` with one project `Rivhit.Api` (`net8.0`, Swashbuckle 6.6.2, template `WeatherForecast` code).
- Local SQL Server Express instance, database `RivhitAttendanceDb`.
- `dbo.Tenants` exists (created manually by `database/scripts/001_CreateSchema.sql`) and contains **0 rows**.
- No connection string configured yet; no `dotnet-ef` tool installed; installed SDKs include 8.0.428 and newer.

## Steps

### Step 0 – Repository foundation ✅
- `git init` (branch `main`), `.gitignore` (VS/.NET template + Claude Code local files).
- Commit the existing scaffold unchanged as a baseline.
- Add `CLAUDE.md`, `DECISIONS.md`, this plan.

### Step 1 – Tooling and packages (build only) ✅
- Local tool manifest `dotnet-tools.json` (repo root; SDK 11 default location, discovered by all SDKs) with `dotnet-ef` 8.0.34.
- Packages (all 8.0.34): `Microsoft.AspNetCore.Identity.EntityFrameworkCore`, `Microsoft.EntityFrameworkCore.SqlServer`, `Microsoft.EntityFrameworkCore.Design` (`PrivateAssets=all`).
- Remove `WeatherForecast` template code (separate commit).
- Verify: `dotnet build`.

### Step 2 – Model, DbContext, Identity registration (no migration) ✅
- `Models/Db/Tenant.cs` – `Id int`, `Name string`, `IsActive bool = true`.
- `Models/Db/AppUser.cs` – `AppUser : IdentityUser<int>` with `FirstName`, `LastName`, `IsActive` (D-014).
- `Data/AppDbContext.cs` – `IdentityUserContext<AppUser, int>` (no global roles, D-011), `DbSet<Tenant> Tenants`.
- Tenant mapping: table `Tenants`, `Name` required max 200, `IsActive` `HasDefaultValue(true)` + `ValueGeneratedNever()` (D-007). AppUser: `FirstName`/`LastName` required max 100.
- `appsettings.Development.json` (gitignored, D-013): `ConnectionStrings:DefaultConnection` – Windows auth, `TrustServerCertificate=True`, no secrets. Template: `appsettings.example.json`.
- `Program.cs`: `AddDbContext<AppDbContext>(UseSqlServer)`, `AddIdentityCore<AppUser>(...)` with `RequireUniqueEmail = true` (lockout uses Identity defaults: 5 attempts / 5 min); `.AddEntityFrameworkStores<AppDbContext>()`. No `MapIdentityApi`, no Identity UI. `AddSignInManager()` deferred to Step 5 together with `AddAuthentication(...)` (D-012).
- Verified 2026-12-04: `dotnet build` 0 warnings / 0 errors; API starts and `GET /swagger/v1/swagger.json` returns 200; `dotnet ef dbcontext script` constructs the context without a DB connection and shows `Tenants` + 4 Identity user tables, all keys `int`, no role tables, no EF model warnings.

### Step 3 – InitialCreate migration ✅
- `dotnet ef migrations add InitialCreate --project Rivhit.Api --output-dir Data/Migrations`.
- Review the generated C#, the model snapshot and `dotnet ef migrations script` output **before** touching the DB. Confirm: Tenants columns/types match D-007, no EF sentinel warning, Tenant and Identity keys are `int`.
- Reconcile the existing table per D-010 (recommended: re-check `COUNT(*) = 0`, then the developer drops the empty `dbo.Tenants` with explicit approval).
- Developer runs `dotnet ef database update`.
- Retire `database/scripts/001_CreateSchema.sql`; optionally commit `database/migrations.sql` from `dotnet ef migrations script --idempotent` (not done – the script can be generated on demand, see README).
- **Result (2026-12-04):**
  - 3A: `20261204084158_InitialCreate` generated and reviewed – Tenants + 4 Identity user tables, all `int` keys, cascade FKs from user claims/logins/tokens, `Tenants.IsActive DEFAULT 1`, no role tables, no warnings, `has-pending-model-changes` clean.
  - 3B: applied by the developer with `dotnet ef database update`; six tables present including `__EFMigrationsHistory` (developer-reported).
  - Manual SQL script retired; README documents migration-based setup.
  - Known limitation recorded: SqlClient TLS 1.0 warning against local SQL Server Express (DECISIONS.md → Findings).

### Step 4 – Development seeding
- `Data/DevDataSeeder.cs`, called from `Program.cs` only when `IsDevelopment()`.
- Idempotent: creates 1–2 demo tenants and demo users via `UserManager.CreateAsync` if they do not exist.
- Passwords from user-secrets (`Seed:DemoPassword` or similar); `UserSecretsId` added to the csproj. If missing → log a warning and skip user creation.

### Step 5 – Login endpoint (separate plan)
- Decide D-012 (cookie vs JWT) first; then add `AddAuthentication(...)` and re-add `.AddSignInManager()`.
- Reject users with `AppUser.IsActive = false` (D-014).
- `POST /api/auth/login` using `SignInManager.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true)`.

## Planned commits

1. `chore: add .gitignore ...` ✅
2. `chore: import existing Web API scaffold and manual Tenants schema script` ✅
3. `docs: add CLAUDE.md ...` ✅
4. `docs: add DECISIONS.md ...` ✅
5. `docs: add Identity + EF Core migrations plan` ✅
6. `chore: remove WeatherForecast template code` ✅
7. `build: add EF Core SQL Server, EF Design and Identity EF stores 8.0.34` ✅
7b. `build: add repository-local dotnet-ef 8.0.34 tool manifest` ✅
7c. `chore(config): add appsettings.example.json, ignore machine-specific Development settings, add README` ✅
8. `feat(data): add AppDbContext, Tenant and AppUser (int keys) with Identity registration` ✅
9. `feat(data): add InitialCreate migration (Tenants + Identity user tables, int keys)` ✅
9b. `chore(db): retire manual 001_CreateSchema.sql; document migration-based setup` ✅
10. `feat(dev): seed demo tenants and users from user-secrets in Development`
11. `feat(auth): email/password login endpoint`

## Out of scope for this plan

UserTenants, Employees, AttendanceRecords, external Zurich time API client, Dapper queries, React app, refresh tokens, 2FA, email confirmation, password reset, auto-migration at startup.
