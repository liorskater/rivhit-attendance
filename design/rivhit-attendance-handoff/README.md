# Rivhit Attendance — Frontend Design Handoff

This package is the complete, approved UI design for the Rivhit Attendance React frontend. It is self-contained: everything needed to build the UI is here, with no access to the original design canvas or any earlier conversation.

**Status:** final, approved. This is an implementation handoff, not a design brief. Do not redesign, restyle or add features.

## What you are building

A two-screen employee attendance app:

1. **Login** — email, password, Sign In.
2. **Attendance** — one page with a header (brand, employee, company, log out), an attendance status card with Clock In and Clock Out, and a recent attendance history list.

Product context (given, not to be changed by this work):

- React frontend, ASP.NET Core 8 backend, SQL Server, cookie-based authentication.
- Multi-tenant: an employee belongs to one or more companies.
- First customer is in Zurich. Clock In and Clock Out timestamps are fetched **by the backend** from an external time API for `Europe/Zurich`.
- The backend performs all attendance validation. No payroll features.

**Scope of the frontend work:** UI only. Do not modify backend code, database schemas, controllers, authentication or migrations. Consume the existing API as it is.

## Read in this order

| # | File | What it gives you |
|---|------|-------------------|
| 1 | `README.md` | This overview, the non-negotiable rules, the package map |
| 2 | `DESIGN_SPEC.md` | Tokens, typography, spacing, buttons, responsive layout, exact measurements per screen |
| 3 | `COMPONENTS.md` | Component tree, responsibilities, props, reusable elements |
| 4 | `STATE_MATRIX.md` | All 24 states: trigger, UI, exact copy, button states, transitions |
| 5 | `IMPLEMENTATION_GUIDE.md` | Mock vs real data, API data needs, time formatting, build order, acceptance checklist, assumptions |

## Package map

```
README.md
DESIGN_SPEC.md
COMPONENTS.md
STATE_MATRIX.md
IMPLEMENTATION_GUIDE.md
tokens/
  tokens.css            CSS custom properties, ready to import
  tokens.json           The same values as JSON
reference/
  png/                  Exported images of the 7 approved artboards (2x)
  html/                 The same 7 artboards as static HTML + CSS (exact markup and styles)
assets/
  logo-mark.svg         Brand mark used next to the "Rivhit Attendance" wordmark
  icons/                13 stroke icons (Lucide-compatible, 24x24, currentColor)
  fonts/                Inter 400/500/600 and Space Grotesk 500/600 (woff2, SIL OFL) + licences
```

### The seven approved artboards

| File stem (`reference/png/*.png`, `reference/html/*.html`) | Artboard | Reference size |
|---|---|---|
| `01-desktop-dashboard` | Attendance dashboard, desktop | 1440 × 1060 |
| `02-desktop-login` | Login, desktop | 1440 × 900 |
| `03-mobile-attendance` | Attendance, mobile | 390 × 1060 |
| `04-mobile-login` | Login, mobile | 390 × 844 |
| `05-states-auth-tenant` | States 1–9 and optional account-locked state | 1440 × 1420 |
| `06-states-attendance-history` | States 10–24 | 1440 × 1780 |
| `07-tokens-components` | Tokens and component summary | 1440 × 1660 |

**How to use the references.** The PNGs are the visual truth. The HTML files contain the exact inline styles and class rules the PNGs were rendered from, so copy measurements and colors from them rather than estimating from the image. Open them directly in a browser; they load fonts from `assets/fonts/`.

Screens `01`–`04` are full-fidelity. Boards `05`–`06` show each state as a **compact tile** (smaller type, 40px buttons) so that 24 states fit on two boards. Build every state at the full-size measurements from `DESIGN_SPEC.md`; use the tiles for content, tone, copy and which controls are enabled.

## Non-negotiable rules

These are confirmed requirements. Every one must hold in the finished build.

1. **Server-authoritative timestamps.** Every attendance timestamp on screen is a value the server returned. The browser clock is never used to create, send, store or display an attendance time.
2. **No success before confirmation.** Never show "clocked in" or "clocked out" until the server response confirms it. No optimistic updates.
3. **Zurich time everywhere.** All timestamps are displayed in `Europe/Zurich` with the correct abbreviation for that instant: CET in winter, CEST in summer. The viewer's own timezone must not affect what is shown.
4. **Fixed button positions.** Clock In is always first (left on desktop, top on mobile) and Clock Out is always second. Only the enabled/disabled/busy state changes. Buttons never swap, hide or move.
5. **One request at a time.** While a Clock In or Clock Out request is pending, both action buttons and the company selector are disabled. Requests may take several seconds.
6. **Refresh before re-offering.** After any failed or ambiguous attendance request, reload the current shift status before enabling an action again.
7. **Unknown result locks the actions.** After a network failure where the outcome is unknown, both actions stay disabled and the only available control is "Refresh status". They unlock only when a status request succeeds.
8. **No live elapsed timer.** An open shift shows "In progress", never a running duration, because a ticking counter would depend on the browser clock.
9. **Company switch resets the page.** Selecting another company immediately clears status, history and feedback, then loads both for the new company.
10. **Readable errors.** Show the copy from `STATE_MATRIX.md`. Never show raw exceptions, stack traces or status codes to the employee.
11. **Accessible.** Keyboard operable, visible focus ring, real `<button>`/`<input>`/`<label>` elements, text contrast at least 4.5:1 (the token colors already meet this).

## What is mock and what is real

All names, companies, dates and times in the reference images are **design mock data** (Anna Keller, Limmat Logistik AG, Seefeld Consulting GmbH, the December 2026 shifts). None of it may be hardcoded. The real app renders only what the API returns. See `IMPLEMENTATION_GUIDE.md` §1.

## What this package does not define

API endpoints, request and response shapes, error body formats and database structures are **not specified here** and must not be invented. Read them from the backend source. `IMPLEMENTATION_GUIDE.md` §3 lists exactly which pieces of data the UI needs so you can map them to whatever the API provides, and §9 lists every assumption that needs checking against the real API.

## Finalisation notes

Two corrections were made when exporting, neither of which changes the approved look:

- The frames of boards `05` and `07` were made taller so their bottom rows are no longer cut off.
- In state 20 the "Refresh status" button now sits on its own line under the message, matching the retry button in state 19.
