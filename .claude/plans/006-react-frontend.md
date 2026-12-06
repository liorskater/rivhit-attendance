# Plan 006 – React frontend (rivhit-web)

**Status:** Done · approved by the developer 2026-12-06 (single GO for the whole plan), implemented and verified 2026-12-06
**Related:** design handoff `design/rivhit-attendance-handoff/`, D-008, D-012, D-016, D-018.

## Scope
- Two screens from the approved handoff: Login and Attendance (header, company selector, status card, Clock In / Clock Out, history).
- 24 UI states from `STATE_MATRIX.md`, desktop and mobile layouts (breakpoint 640px).
- **Approved addition:** compact Previous / Page X of Y / Next controls for history. The handoff lists pagination as out of scope; the developer approved it explicitly, built only from existing handoff styles.
- **Left out:** the optional "Zurich now · display only" clock, so that no browser clock is used anywhere.
- **Backend is unchanged.** It is the authority for every API contract and business rule.

## Architecture
- Vite + React + TypeScript (strict). Native `fetch`; no router, state library, UI kit or icon package.
- `src/api`: the only place that knows URLs, the CSRF header and status codes. It throws `ApiError(status)`.
- `src/pages`: `LoginPage` and `AttendancePage` are the only components that call the API. They hold screen state.
- `src/components`: presentational only, driven by props and callbacks.
- `src/utils/dateTime.ts`: Europe/Zurich formatting with `Intl.DateTimeFormat`.
- Vite dev proxy `/api` → `https://localhost:7131`, so requests are same-origin and need no CORS. Backend cookie settings are unchanged.

## CSRF lifecycle
1. Anonymous token before login.
2. Login with `X-CSRF-TOKEN`.
3. New token after login.
4. That token is used for clock-in, clock-out and logout.
5. The token is cleared after logout.
6. On reload: `/me`, then a token for the restored session.
- The token is kept only in memory.

## Attendance rules (from the handoff)
- One request at a time: both buttons and the selector are locked while a request is pending.
- No optimistic success: a time is shown only after the server returns it.
- 409 / 503 / 400 → reload the status first, then show the matching state.
- Network failure or 5xx → "unknown result": the only control is "Refresh status".
- Never retry a clock action automatically.
- Company switch clears everything; responses for a company that is no longer selected are ignored.

## Testing
- **Vitest + Testing Library:** time formatting (CET/CEST, durations across DST), CSRF lifecycle, session restore and 401, company switch and stale responses, each clock outcome, pagination.
- **Playwright (Chrome):** real-backend flows, plus faked failure responses inside the browser for cases that must not write data.
- **Claude in Chrome:** manual verification. Desktop at 1440 and mobile at 390 compared with the handoff PNGs.
- **Real database writes:** at most one clock-in/clock-out pair per relevant tenant, recorded. Nothing is deleted.

## Commits (branch `feature/react-frontend`)
Design handoff, plan, scaffold, API layer, login, attendance page, tests, e2e, docs.

## Result (2026-12-06)
- **Implemented:** sign-in (states 1–5), attendance screen (states 6–24), history paging, desktop and mobile layouts. Architecture: `rivhit-web/ARCHITECTURE.md`.
- **Vitest:** 5 files, 46 tests pass. `npm run typecheck` and `npm run build` are clean.
- **Playwright in Chrome:**
  - `mocked.spec.ts`: 9 scenarios × desktop 1440 / mobile 390 = 18 pass.
  - `real-api.spec.ts`, read-only: 4 pass.
  - `real-api.spec.ts`, write pair with `RIVHIT_E2E_WRITE=1`: 2 pass.
- **Claude in Chrome:** sign-in screen against the real API. The unknown account gets the generic error; the password is cleared and focused. Network: `GET /api/auth/csrf` 200 → `POST /api/auth/login` 401, so the CSRF cookie and header work through the Vite proxy over `http://localhost`, and local HTTPS was not needed. No console errors.
- **Visual check:** screenshots at 1440 and 390 compared with `reference/png/01` and `03`. They match, except for the intentionally omitted "Zurich now" clock.
- **Real database writes:** attendance id 5 (Zurich Demo AG, alice) and id 6 (Alpine Demo GmbH, bob), one closed Clock In/Out pair each, timestamps from the real time API. Nothing was deleted.
- **Backend:** unchanged.
