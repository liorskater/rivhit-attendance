# Implementation Guide

## 1. Mock data versus real data

Everything below appears in the reference images **for illustration only**. None of it may be hardcoded, seeded or used as a fallback in the application.

| Mock value in the references | In the real app |
|---|---|
| Employee "Anna Keller", initials "AK" | Display name of the signed-in employee, from the API. Initials are derived from it |
| "Limmat Logistik AG", "Seefeld Consulting GmbH" | The employee's companies, from the API |
| `anna.keller@limmat-logistik.example` | Whatever the user typed |
| Clock in "08:02:14 CET", "Fri, 4 Dec 2026" | The open shift's clock-in timestamp, from the API |
| Clock out "17:04:51 CET", "9 h 02 min" | The clock-out timestamp from the API; duration derived |
| The six desktop / four mobile history rows | The records the history request returns. The number of rows is whatever the API returns; the design does not set a count |
| "Zurich now 14:36" | Optional display-only clock (see §4.4) |
| "CET (UTC+1)" | Derived for the displayed instant; it is "CEST (UTC+2)" in summer |

Development fixtures are fine in tests or a mock server, but production code paths must contain no attendance records.

## 2. UI behavior versus backend business logic

| The backend decides (do not reimplement) | The frontend decides |
|---|---|
| Whether a Clock In or Clock Out is valid | Which button to enable, based only on the last status the server reported |
| The timestamp of every attendance event (from the external Zurich time source) | How to format a returned timestamp for display |
| Whether a shift is open | Showing the pill, heading and copy that match the reported status |
| Whether the employee may act for a company (403) | Showing the no-access card and disabling actions |
| Conflict detection (409) and time-provider failures (503) | Mapping each response to the state and copy in `STATE_MATRIX.md` |
| Authentication, session lifetime, cookies | Redirecting to Login on 401; sending credentials with requests |

The frontend never validates attendance rules. Disabling a button is a convenience that mirrors the last known server status; the server remains the authority and the UI must handle a 409 even when it believed the action was allowed.

## 3. Data the UI needs

This is a list of **information**, not of endpoints or field names. Find each item in the existing API and map it at the page level. If an item is not available, see §9.

**Required from the API**

| Needed for | Data |
|---|---|
| Session | Whether the user is authenticated; the employee's display name |
| Sign in | A way to submit email and password and to tell success, rejected credentials and failure apart |
| Sign out | A way to end the session |
| Companies | The list of companies the employee belongs to: an identifier and a name for each |
| Shift status | For the selected company: whether a shift is open, and if so its clock-in timestamp |
| Clock In / Clock Out | A way to request each action for the selected company; on success, the confirmed timestamp |
| History | For the selected company: recent records, each with a clock-in timestamp and a clock-out timestamp or none |
| Errors | The HTTP status (401, 403, 409, 503, other) |

**Derived in the frontend for presentation only**

| Shown | Derived from |
|---|---|
| Date text, `HH:mm`, `HH:mm:ss`, CET/CEST | A server timestamp, formatted in `Europe/Zurich` |
| "UTC+1" / "UTC+2" in the timezone label | The same formatter with an offset-style zone name |
| Duration "9 h 06 min" | Clock-out instant minus clock-in instant, both from the server (use a server-provided duration instead if the API returns one) |
| "Open" / "Completed", "In progress", "Not yet" | Whether the record has a clock-out timestamp |
| Avatar initials | The employee's display name |
| Which button is enabled | Shift status and `pending` |
| Which 409 message to show | The attempted action plus the refreshed status (`STATE_MATRIX.md` §3.3 rule 6) |

Never derived in the frontend: any attendance timestamp, whether a shift is open, whether an action succeeded.

## 4. Time handling

### 4.1 Formatting

Format every server timestamp with an explicit `timeZone`. Do not use `toLocaleString()` without it, and do not add or subtract offsets by hand.

```js
const ZONE = 'Europe/Zurich';

const partsOf = (iso, options) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, ...options })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value])
  );

// "Fri, 4 Dec 2026"
const zurichDate = (iso) => {
  const p = partsOf(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
};

// "08:02:14" or "08:02"
const zurichTime = (iso, withSeconds = false) => {
  const p = partsOf(iso, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  return withSeconds ? `${p.hour}:${p.minute}:${p.second}` : `${p.hour}:${p.minute}`;
};

// "CET" in winter, "CEST" in summer
const zurichAbbr = (iso) => partsOf(iso, { timeZoneName: 'short' }).timeZoneName;

// "9 h 06 min" from two server instants
const duration = (inIso, outIso) => {
  const minutes = Math.floor((new Date(outIso) - new Date(inIso)) / 60000);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
};
```

Check `zurichAbbr` in the browsers you support: with the `en-GB` locale it returns `CET`/`CEST`. If a browser returns an offset string instead, map the offset (`+01:00` → CET, `+02:00` → CEST).

### 4.2 Display formats

| Place | Format | Example |
|---|---|---|
| Last confirmed clock in (card) | `HH:mm:ss` + abbreviation, date below | 08:02:14 CET / Fri, 4 Dec 2026 |
| Success and conflict banners | `HH:mm:ss` + abbreviation | Clocked in at 08:02:14 CET |
| History rows | `HH:mm` + abbreviation | 07:58 CET |
| History date | weekday, day, short month, year | Thu, 3 Dec 2026 |
| Duration | hours unpadded, minutes two digits | 9 h 06 min |
| Timezone label | zone, abbreviation, offset | Europe/Zurich · CET (UTC+1) |

24-hour clock throughout. The date of a row is the Zurich calendar date of its clock-in.

### 4.3 Daylight saving

- Each timestamp is formatted on its own, so a clock-in on a CEST day and a clock-out on a CET day each show the right abbreviation.
- Durations are computed from absolute instants, so a shift that spans a clock change is still correct.
- This requires server timestamps that identify an absolute instant (for example ISO 8601 with an offset or `Z`). See §9, assumption A2.

### 4.4 The display clock

"Zurich now 14:36 · display only" is **optional decoration**. If built: it shows the browser's current time formatted in `Europe/Zurich` to the minute, is always labelled "display only", and is never sent in a request, stored, compared with a server time or used in any calculation. It may be omitted entirely without affecting the design's approval.

### 4.5 Forbidden

- `new Date()` or `Date.now()` as the source of any attendance time, duration or "elapsed" value.
- A ticking elapsed-time counter for an open shift.
- Sending a client timestamp with Clock In or Clock Out.
- Showing a time for a pending action before the server responds.

## 5. Request handling

- Send the session cookie with every request (for `fetch`, `credentials: 'include'` or `'same-origin'` as the deployment requires).
- Clock actions can take several seconds. Do not apply a short client timeout that would turn a slow success into state 20; if a timeout is used, make it generous and treat expiry as **unknown result**.
- Never retry a Clock In or Clock Out automatically. The only automatic follow-up is reading the status.
- Guard against stale responses: tag each request with the company it was made for and ignore the response if the selected company has changed.
- Prevent double submission at two levels: the `disabled` attribute on the buttons and an early return in the handler when `pending` is set.
- Log technical error details to the console or a logger; show only the approved copy.

## 6. Suggested implementation order

1. **Foundation.** Add `tokens/tokens.css`, the fonts and a small base stylesheet (page background, body font, focus ring). Add the icons.
2. **Primitives.** Button (primary, secondary, ghost, busy, disabled), Spinner, ProgressBar, StatusPill, Tag, TextField, Card, Skeleton, EmptyState, FeedbackMessage. Check them against `reference/png/07-tokens-components.png`.
3. **Time utilities.** The functions in §4.1, with unit tests for a winter date, a summer date and a shift spanning each clock change.
4. **LoginPage** — static layout for desktop and mobile, then states 1–5.
5. **App shell** — session check, 401 handling, switching between LoginPage and AttendancePage.
6. **Header and TenantSelector** — states 6, 7, 9; desktop and mobile variants.
7. **AttendanceStatusCard and AttendanceActions** — static layout, then states 10 and 12 driven by the real status.
8. **Clock In / Clock Out happy path** — states 11, 13, 14 with the pending lock.
9. **Failure paths** — 15, 16, 17, 18, 19, 20, including refresh-before-re-offering.
10. **AttendanceHistory** — states 21–24, refetch after 12 and 14.
11. **Company switching** — state 8, reset and stale-response guard.
12. **Responsive pass** at 390px and 1440px, then widths in between.
13. **Accessibility pass** — keyboard only, focus order, screen-reader announcements, contrast.
14. **Run the acceptance checklist** in §8.

## 7. Recommended file layout

A suggestion only; adapt to the existing project.

```
src/
  styles/tokens.css
  styles/base.css
  lib/time.js
  components/
    Header.jsx  TenantSelector.jsx
    AttendanceStatusCard.jsx  AttendanceActions.jsx
    AttendanceHistory.jsx  FeedbackMessage.jsx
    ui/ (Button, Spinner, ProgressBar, StatusPill, Tag, TextField, Skeleton, EmptyState, Icon)
  pages/LoginPage.jsx  AttendancePage.jsx
  App.jsx
```

## 8. Acceptance checklist

### Visual fidelity

- [ ] Desktop dashboard at 1440px matches `01-desktop-dashboard.png`
- [ ] Desktop login at 1440px matches `02-desktop-login.png`
- [ ] Mobile attendance at 390px matches `03-mobile-attendance.png`
- [ ] Mobile login at 390px matches `04-mobile-login.png`
- [ ] Colors, type sizes, weights, radii and spacing come from the tokens; no other colors or shadows are introduced
- [ ] Inter and Space Grotesk load; digits in times are tabular
- [ ] No sidebars, charts, dashboard widgets or features beyond those specified

### Desktop

- [ ] Header shows brand, company, avatar + name and "Log out" in one row
- [ ] Content column is centered with a 920px maximum width
- [ ] Clock In and Clock Out sit side by side, Clock In at the left
- [ ] History is a five-column table; the open row is tinted with an "Open" tag

### Mobile

- [ ] Header shows brand and an icon-only log out button with an accessible name
- [ ] Employee name and company appear in the full-width selector row
- [ ] Clock In and Clock Out are full width, 56px tall, Clock In above Clock Out
- [ ] All touch targets are at least 44 × 44px
- [ ] History is a two-line list; nothing scrolls horizontally at 390px
- [ ] Inputs use 16px text so the page does not zoom on focus

### Authentication (states 1–5)

- [ ] 1 Idle form renders with placeholders
- [ ] 2 Submitting disables inputs and button and shows "Signing in…"; a second submit is impossible
- [ ] 3 Rejected credentials show the error banner, keep the email, clear and focus the password
- [ ] 4 A 401 from any authenticated request returns to Login with the session-expired notice
- [ ] 5 Network or server failure shows the error banner, keeps both values, button reads "Try again"
- [ ] Show/hide password toggles the field and its accessible name
- [ ] Account-locked message appears only if the API exposes that case

### Tenant selection (states 6–9)

- [ ] 6 One company: plain text, no control
- [ ] 7 Several companies: selector lists all, current one marked
- [ ] 8 Switching clears the old company's data immediately and shows loading for status and history
- [ ] 8 A late response for the previous company is ignored
- [ ] 9 No companies: empty state with "Log out"; no clock buttons

### Attendance (states 10–20)

- [ ] 10 No open shift: Clock In enabled, Clock Out disabled
- [ ] 11 Clock In pending: both buttons and the selector disabled, spinner and progress bar visible, no time shown
- [ ] 12 Success appears only after the server confirms, with the server's timestamp
- [ ] 13 Clock Out pending: both buttons and the selector disabled
- [ ] 14 Confirmation shows the server's clock-out time and the duration; history updates
- [ ] 15 Clock In conflict: status refreshed, warning shown, Clock Out enabled
- [ ] 16 Clock Out with no shift: status refreshed, warning shown, Clock In enabled
- [ ] 17 Invalid clock-out time: error shown, shift still open, Clock Out enabled after refresh
- [ ] 18 403: no-access card, both buttons disabled, history hidden
- [ ] 19 503: "nothing was recorded" warning with a retry, shown after the status refresh
- [ ] 20 Unknown result: both buttons disabled; only "Refresh status" works; buttons unlock only after it succeeds
- [ ] Clock In is always first and Clock Out always second, in every state and at every width
- [ ] Double-clicking or pressing Enter repeatedly sends exactly one request
- [ ] No raw error text, status code or stack trace is ever shown

### History (states 21–24)

- [ ] 21 Skeleton rows while loading
- [ ] 22 Empty state when there are no records
- [ ] 23 Rows newest first; open and completed shifts are clearly different
- [ ] 24 Error state with "Try again"; clock actions still work

### Time and data integrity

- [ ] Searching the codebase finds no `new Date()` / `Date.now()` used to produce an attendance time or duration
- [ ] With the computer's timezone set to something other than Zurich, every displayed time is unchanged
- [ ] A summer timestamp shows CEST and a winter timestamp shows CET
- [ ] A shift spanning a clock change shows the correct duration
- [ ] An open shift shows "In progress" and no running counter
- [ ] No mock names, companies or attendance records exist in production code

### Accessibility

- [ ] Every control is reachable and operable with the keyboard alone
- [ ] The focus ring is visible on every focusable element
- [ ] Banners are announced (`role="alert"` / `role="status"`)
- [ ] Inputs have labels; icon-only buttons have accessible names
- [ ] Spinner and progress bar slow down under `prefers-reduced-motion`

## 9. Confirmed requirements versus assumptions

### Confirmed (from the product brief and the approved design)

- The eleven rules in `README.md`.
- The 24 states, their copy and their control states.
- HTTP meanings: 401 unauthorized, 403 access denied for the company, 409 attendance conflict, 503 external time provider unavailable.
- Two layouts: 1440px desktop and 390px mobile.
- The visual system in `DESIGN_SPEC.md`.

### Assumptions to verify against the real API

| ID | Assumption | If it does not hold |
|---|---|---|
| A1 | The API can report the current shift status for a company (open or not, and the clock-in time) | The refresh-before-retry rule depends on it. Raise it with the backend owner; do not work around it in the UI |
| A2 | Timestamps identify an absolute instant (ISO 8601 with offset or `Z`) | If they are Zurich wall-clock times without an offset, display them as given and do not compute across them without confirming how the API represents them |
| A3 | Successful Clock In / Clock Out responses include the confirmed timestamp | If not, read it from the status or history request that follows; still never use the browser clock |
| A4 | The API returns a display name for the employee | Fall back to the email address in the header |
| A5 | The frontend tells the API which company an action is for | Use whatever mechanism the backend defines; none is specified here |
| A6 | The three 409 cases can be told apart by attempted action plus refreshed status | Use the API's error detail if it provides a more direct signal |
| A7 | History duration is derived from the two timestamps | Use the API's duration value if one is returned |
| A8 | The company selected after sign-in for a multi-company employee is the first one the API lists | Not defined by the design. Follow the API's order or any default it indicates |
| A9 | A locked account is distinguishable | If not, state 3 covers it; do not build the locked message |
| A10 | The breakpoint is 640px | The design fixes only the 1440 and 390 references; adjust if the project already has a breakpoint convention |

### Not specified by the design — do not invent

- Endpoint paths, HTTP verbs, request bodies, response field names, error body formats.
- Database structures.
- Any business rule beyond those listed (for example shift length limits, breaks, edits or approvals).
- Remembering the selected company between sessions, pagination or filtering of history, password reset, registration, language switching, notifications. None of these is in scope.

### Proposed copy not drawn on the artboards

One line of microcopy is needed that the artboards do not show. It follows the approved wording and may be adjusted:

- Hint under the buttons when **no** shift is open: "Clock Out is available once you're clocked in. Confirmation can take a few seconds."
