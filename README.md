# Rivhit Attendance

Multi-tenant SaaS attendance system (Clock In / Clock Out).
ASP.NET Core Web API (.NET 8) · Microsoft SQL Server · React (planned).

See [CLAUDE.md](CLAUDE.md) for architecture and coding rules and [DECISIONS.md](DECISIONS.md) for the decision log.

## Prerequisites

- .NET 8 SDK
- SQL Server (Express or Developer) with Windows authentication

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

### 4. Run

```powershell
dotnet run --project Rivhit.Api --launch-profile https
```

Swagger UI: https://localhost:7131/swagger (Development only).
