# Plan 005 – Logging with Serilog

**Status:** ✅ Done · 2026-12-06 · *Written retroactively. The developer gave the requirements and scope directly in the session; Claude Code implemented this step, which is limited to logging infrastructure.*
**Related decision:** D-017.

## Scope
Logging infrastructure only. No changes to business rules, SQL, tenant checks, authentication behaviour, migrations or API responses.

## Steps
1. Package `Serilog.AspNetCore` 8.0.3. It targets net8.0 and brings Serilog 3.1.1 and the Console and File sinks.
2. `Program.cs`:
   - `UseSerilog`, with minimum levels read from configuration.
   - Console output in all environments.
   - In Development only, a daily rolling file `logs/rivhit-.log`: 14 files kept, 10 MB per file.
3. `UseSerilogRequestLogging`: one line per request, enriched with `UserId` and `TenantId`.
4. `appsettings.json`: the `Serilog:MinimumLevel` section. `Microsoft` and `System` are at Warning, so EF SQL, HttpClient and MVC messages are not written.
5. `ExternalTimeService`: a logger and one warning with the underlying exception at each failure path. What it throws is unchanged.
6. `.gitignore`: `**/logs/`.

## Verification
- Build: 0 warnings and 0 errors.
- Startup writes the log file, with one line per request.
- A leak scan of the log file found no demo password, cookie name or value, `Authorization` header, query string, connection string or login e-mail.
- The time-provider failure paths (502, invalid JSON, wrong zone, timeout) were checked with a stub HTTP handler in a throwaway harness.
