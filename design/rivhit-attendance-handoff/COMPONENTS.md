# Component Architecture

Eight components, two levels deep. Plain React and one stylesheet are enough; no component library, router library or state library is required by the design.

## 1. Hierarchy

```
App                         decides LoginPage vs AttendancePage from the session
├── LoginPage
│   └── FeedbackMessage
└── AttendancePage          owns all attendance state and every API call
    ├── Header
    │   └── TenantSelector
    ├── AttendanceStatusCard
    │   ├── FeedbackMessage
    │   └── AttendanceActions
    └── AttendanceHistory
```

**Principle.** `LoginPage` and `AttendancePage` are the only components that talk to the API. Everything below them is presentational: it receives props and callbacks and holds no server data. This keeps the business rules (pending lock, refresh-before-retry, company reset) in one place.

Prop names below are suggestions that match the design. Field names coming from the API are not defined here; map them at the page level.

## 2. Components

### App

- **Responsibility:** show `LoginPage` when there is no authenticated session and `AttendancePage` when there is. Pass the "session expired" flag to `LoginPage` after a 401.
- **Data:** whether the user is authenticated; the employee's display name.

### LoginPage

- **Renders:** brand row, "Sign in" heading and sub-line, optional `FeedbackMessage`, Email field, Password field with show/hide toggle, Sign In button, help line.
- **Local state:** `email`, `password`, `showPassword`, `submitting`, `error` (`null | 'invalid' | 'network' | 'locked'`).
- **Props:** `notice` (`null | 'sessionExpired'`), `onSignedIn()`.
- **Behavior:**
  - Submit on button click or Enter. Use a real `<form>` with `required` fields.
  - While `submitting`: both inputs, the toggle and the button are disabled; the button shows a spinner and "Signing in…".
  - On invalid credentials: keep the email, clear the password, move focus to the password field.
  - On network or server failure: keep both values; the button label becomes "Try again".
- **States:** 1–5 and the optional account-locked state.

### AttendancePage

- **Responsibility:** load the employee's companies, choose the selected company, load shift status and history for it, run Clock In and Clock Out, map every response to UI state.
- **State:**

  ```
  companies:         [{ id, name }]
  selectedCompanyId: id | null
  shift:             'loading' | 'none' | 'open' | 'unknown' | 'forbidden'
  lastClockIn:       server timestamp | null     (only meaningful when shift is 'open')
  pending:           null | 'clockIn' | 'clockOut'
  feedback:          null | { tone, title, text, action? }
  history:           { status: 'loading' | 'ready' | 'error', rows: [] }
  ```

- **Renders:** `Header`; then either the no-company empty state (state 9), or `AttendanceStatusCard` followed by `AttendanceHistory`. In the `forbidden` state the history card is not rendered.
- **Derived values passed down:**
  - `canClockIn  = shift === 'none' && pending === null`
  - `canClockOut = shift === 'open' && pending === null`
  - `selectorDisabled = pending !== null || shift === 'loading'`

### Header

- **Renders:** brand mark and wordmark; `TenantSelector`; employee name (with initials avatar on desktop); Log out.
- **Props:** `employeeName`, `companies`, `selectedCompanyId`, `onSelectCompany(id)`, `onLogout()`, `disabled`.
- **Responsive:** on mobile the header shows only the brand and an icon-only log out button; the employee name moves into the full-width selector row below the header (see `DESIGN_SPEC.md` §6).

### TenantSelector

- **Renders:**
  - One company → the company name as plain text with the building icon. No chevron, not focusable, no menu.
  - Two or more → a control showing the current company with a chevron. A native `<select>` styled to match is sufficient; a custom listbox is optional.
  - Loading after a switch → disabled, spinner in place of the building icon, shows the newly selected company's name.
- **Props:** `companies`, `selectedId`, `onSelect(id)`, `disabled`, `loading`, and on mobile `employeeName` for the top line.
- **Keyboard:** native select behavior. If a custom listbox is built: Arrow keys move, Enter selects, Escape closes, focus returns to the trigger.
- **States:** 6, 7, 8.

### AttendanceStatusCard

- **Renders:** status pill, timezone label, optional display clock, heading, explanation, "Last confirmed clock in" box (only when a shift is open), `FeedbackMessage` when present, `AttendanceActions`, hint line. While a request is pending, an indeterminate progress bar sits under the explanation.
- **Props:** `shift`, `pending`, `lastClockIn`, `companyName`, `feedback`, `canClockIn`, `canClockOut`, `onClockIn`, `onClockOut`.
- **Content by state:** see the table in `STATE_MATRIX.md` §3. The card never computes whether an action is allowed; it only displays what it is given.
- **States:** 10–20.

### AttendanceActions

- **Renders:** exactly two buttons, always in the order **Clock In**, **Clock Out**.
- **Props:** `canClockIn`, `canClockOut`, `pending`, `onClockIn()`, `onClockOut()`.
- **Rules:**
  - The enabled button is primary (blue). The other is disabled (grey). When neither is allowed, both are grey.
  - When `pending === 'clockIn'`, Clock In shows spinner + "Clocking in…" in its busy style and Clock Out is disabled. Mirror for `clockOut`.
  - Both buttons are real `<button type="button">` elements with the `disabled` attribute set, so a second click or key press cannot fire.
  - Positions, sizes and icons never change between states.

### AttendanceHistory

- **Renders:** card header ("Recent attendance", "All times in Europe/Zurich"), then one of: skeleton rows, empty state, rows, error state.
- **Props:** `status` (`'loading' | 'ready' | 'error'`), `rows`, `onRetry()`.
- **Row data needed:** clock-in timestamp, clock-out timestamp or none. Everything else on the row (date text, HH:mm, abbreviation, duration text, Open/Completed) is derived for display.
- **Order:** newest first, in the order the API returns or sorted by clock-in descending.
- **Responsive:** five-column grid on desktop, two-line list items on mobile.
- **Semantics:** a real `<table>` or, if divs are used, `role="table"`, `role="row"`, `role="columnheader"`, `role="cell"`.
- **States:** 21–24.

### FeedbackMessage

- **Renders:** one inline banner: icon, bold title, text, optional action button underneath.
- **Props:** `tone` (`'success' | 'info' | 'warning' | 'error'`), `title`, `children` (text), `icon` (optional override), `action` (`{ label, onClick, variant }`, optional).
- **Accessibility:** `role="alert"` for warning and error, `role="status"` for success and info, so screen readers announce it when it appears.
- **Never:** a toast, a modal or an auto-dismissing message.

## 3. Reusable UI elements

Small pieces shared across components. They can be plain CSS classes or tiny components.

| Element | Variants | Used by |
|---|---|---|
| `Button` | primary, secondary, ghost; sizes default (44), action (52 / 56), submit (48 / 56); `busy` | everywhere |
| `Spinner` | on-primary (white), on-light (blue) | busy buttons, selector loading |
| `ProgressBar` | indeterminate | status card while pending, company switch |
| `StatusPill` | success, neutral, info, warning | status card |
| `Tag` | open, completed | history rows |
| `TextField` | default, disabled, with trailing icon button | login |
| `Card` | — | status card, history card, login card |
| `Skeleton` | line, pill | history loading, company switch |
| `EmptyState` | neutral icon, danger icon; optional button | states 9, 22, 24 |
| `Icon` | 13 icons | everywhere |

## 4. State coverage by component

| Kind | Where it appears | Spec |
|---|---|---|
| **Loading** | Login submit (2); company switch (8); Clock In (11); Clock Out (13); history (21); first page load (same as 8 and 21) | Buttons busy or disabled, progress bar, skeletons. Nothing from a previous company or request is shown as current |
| **Empty** | No company access (9); no history (22) | Centered 40px round icon badge, 18px Space Grotesk 600 heading, one sentence in `text-secondary`; state 9 adds a secondary "Log out" button |
| **Error** | Login (3, 5, optional locked); attendance (15–20); history (24) | `FeedbackMessage` inside the affected card. History errors stay inside the history card and do not affect the status card |
| **Disabled** | Login inputs and button while submitting; both actions while pending, while loading, in 18 and in 20; the action that does not match the current shift; company selector while pending or loading | `disabled` attribute plus the disabled style. Disabled buttons keep their position and size |

## 5. Accessibility requirements

- Every interactive element is reachable by Tab in visual order and shows the focus ring.
- Inputs have visible `<label>` elements bound with `for`/`id`.
- The disabled Clock In or Clock Out button is explained by the hint line under the buttons; link it with `aria-describedby`.
- Busy buttons set `aria-busy="true"`. The explanation text in pending states uses `role="status"`.
- The status card heading is the page `<h1>`; "Recent attendance" is an `<h2>`.
- After a clock action completes or fails, focus stays where it was; the banner is announced through its role.
