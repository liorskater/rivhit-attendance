# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

## Project

Multi-tenant SaaS attendance system (Clock In / Clock Out), built as a Senior Backend take-home assignment.
Development is done with Claude Code; every step is planned, approved, committed and documented.

- Backend: ASP.NET Core Web API, .NET 8 (`Rivhit.Api`)
- Database: Microsoft SQL Server (local SQL Server Express, database `RivhitAttendanceDb`)
- Frontend: React 19 + TypeScript + Vite (`rivhit-web/`, see `rivhit-web/ARCHITECTURE.md`)

## Repository layout

```
Rivhit.sln
Rivhit.Api/                  Web API project (the only backend project)
Rivhit.Api/Data/Migrations/  EF Core migrations – the only source of truth for the schema
rivhit-web/                  React frontend (Vite dev proxy /api -> https://localhost:7131)
design/rivhit-attendance-handoff/  Approved UI design handoff (source of truth for UI and copy)
.claude/plans/               Approved implementation plans, one file per step (NNN-topic.md)
CLAUDE.md                    This file
DECISIONS.md                 Decision log + AI corrections log
```

## Working agreement

1. **Plan first, then wait.** Every implementation step starts as a plan in `.claude/plans/` and is implemented only after explicit approval.
2. **One step at a time.** Do not start the next step, install packages, change the database or run migrations without approval for that specific step.
3. **Small, meaningful commits.** Conventional prefixes (`feat`, `fix`, `chore`, `build`, `docs`, `refactor`, `test`). One logical change per commit.
4. **Record decisions.** Any approved design decision goes into `DECISIONS.md`. When Claude's suggestion is wrong or overruled, add an entry to the *AI corrections log* there.
5. **Report honestly.** After each step, list files changed, commands executed, and anything skipped or failing.

## Architecture rules

- **Single API project.** No Clean Architecture layering, no extra class-library projects, no MediatR, no generic repository / Unit of Work. Use folders (`Data/`, `Domain/`, `Features/` or similar). A test project may be added later.
- **EF Core Migrations are the single source of truth for the schema.** Never create or alter tables by hand. Every table (including tables accessed only via Dapper) is modelled in `AppDbContext` so migrations cover it.
- **Data access:** EF Core is used for ASP.NET Core Identity and for migrations. **Dapper** is used for business data (tenants, employees, attendance).
- **Authentication:** ASP.NET Core Identity, email + password login. **No public registration** endpoint or UI (do not use `MapIdentityApi`, it exposes `/register`). Demo users are seeded in Development only, with passwords read from user-secrets.
- **Multi-tenancy:** every business table carries `TenantId`; every business query filters by the current user's tenant explicitly (`WHERE TenantId = @TenantId`). Never trust a tenant id sent by the client without checking the user's membership.
- **Attendance time source:** each Clock In / Clock Out timestamp comes from an **external time API for `Europe/Zurich`**. Never use the browser clock, `DateTime.Now`, `DateTime.UtcNow` or the SQL Server clock as the attendance time. If the external API is unavailable, the clock action fails with a clear error – no silent fallback.
- **No automatic migrations at startup.** Migrations are applied explicitly with `dotnet ef database update` (or a generated idempotent script).

## Coding rules

- Keep code minimal, readable and easy to step through in the Visual Studio debugger: plain classes, explicit code, no clever abstractions or reflection-based magic.
- Nullable reference types are enabled; do not suppress warnings without a reason.
- Async all the way for I/O; pass `CancellationToken` through endpoints and data access.
- Dapper SQL is always parameterized. No string concatenation of user input into SQL.
- No secrets in the repository: connection strings in `appsettings.Development.json` use Windows authentication only; passwords and API keys go to user-secrets.
- Return proper HTTP status codes and `ProblemDetails` for errors; do not leak exception details outside Development.
- Do not add packages that are not needed for the current step.

## Commands

```powershell
# Build / run
dotnet build Rivhit.sln
dotnet run --project Rivhit.Api --launch-profile https

# EF Core (repo-local dotnet-ef 8.0.34, defined in dotnet-tools.json)
dotnet tool restore
dotnet ef migrations add <Name> --project Rivhit.Api --output-dir Data/Migrations
dotnet ef migrations script --idempotent --project Rivhit.Api
dotnet ef database update --project Rivhit.Api

# Secrets (Development)
dotnet user-secrets set "<Key>" "<Value>" --project Rivhit.Api
```

## Out of scope unless explicitly approved

Refresh tokens, 2FA, email confirmation, password reset, external login providers, EF global query filters for tenancy, custom Identity table names, separate DB schemas, auto-migration on startup.
