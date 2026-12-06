# Plan 007 – Public GitHub submission

**Status:** Done · approved by the developer 2026-12-06 (explicit authorization to publish to https://github.com/liorskater/rivhit-attendance)

## Scope
- No new features, and no backend or frontend logic changes.
- Changes are limited to documentation, licence notices, README screenshots and the Node engine declaration in `rivhit-web/package.json`.

## Steps
1. **Inspect:** repository, history, configuration, migrations, seeder and docs. Confirm that a fresh database works: `InitialCreate` creates every table, including `Tenants`.
2. **Security review of tracked files and the full Git history:**
   - The demo password appears in no blob and no commit message.
   - No connection strings with credentials, secrets, logs, build output or `node_modules`.
   - `appsettings.Development.json` was committed once, in the initial scaffold, and held only the default logging template.
3. **Licences:** fonts are SIL OFL, with their licence files committed. Lucide icons are ISC; the notice was added in `THIRD_PARTY_NOTICES.md`.
4. **README** rewritten for a new developer: quick start A–I, configuration, a precise test matrix, limitations and production readiness.
5. **Clean-clone verification** in an isolated checkout:
   - A fresh throwaway database `RivhitAttendanceDb_CleanCheck`; the developer's database was not touched.
   - Settings supplied through environment variables, so the developer's user-secrets were not modified.
   - A throwaway demo password.
6. **Final checks:** `dotnet build`, `npm ci`, typecheck, Vitest, build, and the Playwright suites.
7. **Publish:**
   - Fast-forward local `main` to the verified `feature/react-frontend`. No history rewrite, no force push.
   - Add `origin`, push `main`, and verify the result on GitHub.

## Result
See the final handover report; key facts are recorded in DECISIONS.md (Findings, 2026-12-06).
