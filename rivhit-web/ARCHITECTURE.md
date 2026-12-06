# rivhit-web – frontend architecture

React 19 + TypeScript (strict) + Vite. Two screens (sign-in and attendance), one stylesheet,
native `fetch`, no router, no state library, no UI kit. The visual design and every user-facing
sentence come from [`design/rivhit-attendance-handoff/`](../design/rivhit-attendance-handoff/).

## Folders

```
src/
  api/          the only code that talks to the server
    http.ts          fetch wrapper, ApiError, in-memory CSRF token
    authApi.ts       login / me / logout
    attendanceApi.ts current / history / clock-in / clock-out
  types/        TypeScript mirrors of the API's JSON models
  utils/        dateTime.ts – Europe/Zurich formatting of server timestamps
  components/   presentational pieces; they receive props and never call the API
    attendanceCopy.ts  all status/banner wording, as pure functions (STATE_MATRIX.md)
  pages/        LoginPage, AttendancePage – own state and API calls
  App.tsx       session state: checking → signedOut | signedIn
  styles/       tokens.css (unchanged from the handoff) + global.css
  test/         Vitest setup and shared fixtures
e2e/            Playwright specs (mocked API and real API)
```

Data flows one way: `App` → page → components. Only `App`, `LoginPage` and `AttendancePage`
import from `api/`.

## Session and authentication

- Authentication is the API's HttpOnly cookie. JavaScript never reads it; requests use
  `credentials: 'same-origin'`.
- During development the browser only talks to `http://localhost:5173`. Vite proxies `/api` to
  `https://localhost:7131` (`vite.config.ts`). So the cookie is same-origin and no CORS
  configuration is needed in the API. Chrome treats `localhost` as a secure context, so the
  API's `Secure` cookies work over the proxy unchanged.
- On start, `App` calls `GET /api/auth/me`. If the answer is 200, the session is restored after a
  reload. If it is 401, the sign-in screen is shown.
- When any authenticated call returns 401, the app goes back to sign-in with the
  "Your session has expired." notice.
- There is no registration UI; accounts are created by the backend.

## CSRF (antiforgery)

The API validates an `X-CSRF-TOKEN` header on login, logout, clock-in and clock-out. The token
is bound to the user, so `http.ts` manages its lifecycle:

| Moment | Action |
|---|---|
| Before login | `GET /api/auth/csrf` (anonymous token) |
| After login | `GET /api/auth/csrf` again (token for the signed-in user) |
| Session restored after reload | `GET /api/auth/csrf` |
| Any POST without a token | fetch one first |
| Logout / session expired | drop the token |
| Clock action answered 400 | fetch a new token, refresh the status, show "Your request wasn't accepted." |

The token lives only in a module variable, never in `localStorage`.

## Attendance rules (from the handoff) and where they live

All in `pages/AttendancePage.tsx`:

- **The server decides.** "On shift" / "Ready to start" is set only from `GET …/current`, or from
  a 200 clock result that carries the server timestamp. Nothing is shown optimistically.
- **No browser clock.** No code reads `Date.now()` or `new Date()` without an argument, and there
  is no live timer. Clock requests have no body. Times are formatted with
  `Intl.DateTimeFormat({ timeZone: 'Europe/Zurich' })`, so the viewer's own time zone never
  changes what is shown.
- **One request at a time.** While a clock action is pending, both buttons and the company
  selector are disabled. A ref also blocks a second click that arrives before React re-renders.
- **After 409, 503 or 400 the status is reloaded** before a banner and buttons are shown. The
  refreshed status, not the earlier assumption, decides what the user may do next.
- **Unknown outcome** (no response, other 5xx): both actions stay locked; only
  "Refresh status" is offered.
- **No automatic retries** of clock actions. After a 503, "Retry Clock In/Out" is a user action.
- **Company switch** clears status, banner and history at once. A late answer for the previous
  company is ignored (`selectedTenantRef`, and a request counter for history).
- **Fixed button order:** Clock In, then Clock Out. Only enabled or disabled state changes.

| API answer | What the user sees |
|---|---|
| 200 | "Clocked in at 08:02:14 CET" / "Clocked out at … · Shift length …" |
| 409 (clock in) | status refreshed → "You're already clocked in." |
| 409 (clock out) | status refreshed → "There's no open shift…" or "Clock out wasn't recorded." |
| 403 | "You don't have access to {company}." and history hidden |
| 503 | "The official time service is unavailable. Nothing was recorded." + manual retry |
| 400 | new CSRF token, status refreshed → "Your request wasn't accepted." |
| 401 | back to sign-in with the session-expired notice |
| no response / other | "Your request may or may not have been recorded." + "Refresh status" only |

## Responsive layout

- One breakpoint: `max-width: 640px`. Reference widths are 1440 (desktop) and 390 (mobile).
- Where the two layouts differ (header selector or mobile row, history table or list), both
  versions are rendered and CSS shows one (`.desktop-only` / `.mobile-only`). This keeps the
  components free of JavaScript media queries. Hidden copies use `display: none`, so they are
  also hidden from screen readers.
- The company selector is a styled box covered by a transparent native `<select>`. The browser
  provides the menu, keyboard support and accessibility.

## History paging

`GET …/history?page=&pageSize=10`, newest first. The page shows Previous, "Page X of Y" and Next
when there is more than one page. After a clock action, the list reloads page 1.

## Testing

| Layer | Tool | What |
|---|---|---|
| Unit / component | Vitest + Testing Library (jsdom) | Zurich formatting incl. DST; CSRF lifecycle with a fake `fetch`; sign-in states; every attendance state (409 ×3, 403, 503 + retry, 400, unknown → refresh, 401), double-click guard, company switch with stale answers, paging |
| End-to-end (mocked) | Playwright in Chrome, `page.route()` | The same states in a real browser at 1440 and 390 px, plus layout checks |
| End-to-end (real) | Playwright in Chrome via the Vite proxy | Sign in, reload, log out, tenant isolation (403), company switch. One real Clock In/Out pair per company, only with `RIVHIT_E2E_WRITE=1` |

Failure states are tested with mocks only. The real external time provider is never disabled,
and no database rows are deleted.
