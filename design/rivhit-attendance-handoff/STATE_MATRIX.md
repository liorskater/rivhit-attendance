# State Matrix

All 24 required states, plus one optional state, with trigger, UI, exact copy, control states and transitions. Visual references: `reference/png/05-states-auth-tenant.png` (1–9) and `reference/png/06-states-attendance-history.png` (10–24).

Conventions:

- `{company}` is the selected company's name. `{HH:mm:ss}`, `{TZ}` and `{date}` are a **server timestamp** formatted in `Europe/Zurich` (see `IMPLEMENTATION_GUIDE.md` §4). `{duration}` is derived from two server timestamps.
- HTTP codes are the ones named in the requirements. How the API signals each case in the response body is not defined here.
- "Status request" means whatever call the API provides to read the current shift status for the selected company.
- Button notation: **P** = enabled primary, **D** = disabled, **B** = busy (disabled, spinner).

## 1. Authentication — LoginPage

| # | State | Trigger | UI | Banner (tone: title — text) | Controls | Next |
|---|---|---|---|---|---|---|
| 1 | Login, idle | App opens with no session; after log out | Empty fields with placeholders | none | Inputs enabled. "Sign In" **P** | Submit → 2 |
| 2 | Login, submitting | Form submitted | Values stay visible | none | Inputs, show/hide toggle and button disabled. Button **B** "Signing in…" | Success → 6, 7 or 9. Rejected → 3 (or locked). Failure → 5 |
| 3 | Invalid credentials | Server rejects the credentials (401) | Email kept, password cleared and focused | error: **Email or password is incorrect.** — Check both and try again. | Inputs enabled. "Sign In" **P** | Submit → 2 |
| 4 | Session expired / unauthorized | Any authenticated request returns 401 | Empty login form | info: **Your session has expired.** — Sign in again to continue. | Inputs enabled. "Sign In" **P** | Submit → 2 |
| 5 | Network or server error | Sign-in request fails to reach the server, times out or returns 5xx | Email and password kept | error: **We couldn't reach the server.** — Check your connection and try again. | Inputs enabled. Button label "Try again" **P** | Submit → 2 |
| + | Account locked (optional) | Only if the API distinguishes a locked account | Email kept, password cleared | warning (lock icon): **This account is temporarily locked.** — Try again later or contact your company administrator. | Inputs enabled. "Sign In" **P** | Submit → 2. If the API does not expose a lockout, show state 3 instead |

Notes:

- The error in state 3 must not reveal which field was wrong.
- State 4 clears all attendance state held in memory before showing the login page.

## 2. Tenant selection — Header, TenantSelector, AttendancePage

| # | State | Trigger | UI | Controls | Next |
|---|---|---|---|---|---|
| 6 | Single company, selected automatically | Employee has exactly one company | Company name shown as plain text with building icon. No chevron, no menu | Nothing to operate | Status and history load for that company → 10 or 12, and 21 → 22/23/24 |
| 7 | Multi-company, selector | Employee has two or more companies | Selector shows the current company with a chevron. Open menu lists all companies; the current one is highlighted (`primary-tint`, 600, check icon) | Selector enabled unless a request is pending | Choosing a different company → 8. Choosing the same company does nothing |
| 8 | Company switch, loading | A different company is selected (also the first load after sign-in) | Selector disabled, spinner, shows the **new** company name. Status card: progress bar, text "Loading attendance for {company}…", two skeleton lines. History card shows state 21 | Clock In **D**, Clock Out **D**, selector disabled | Status loaded → 10 or 12. Access refused → 18. Status request fails → 20. History resolves independently → 22, 23 or 24 |
| 9 | No company access | Employee has no companies | Centered empty state replaces the status card and history: building icon badge, heading **No company access**, text "Your account isn't linked to a company yet. Ask your company administrator to add you." | Secondary button "Log out". No clock buttons are rendered. Header shows no company | Log out → 1 |

Rules for 8: the previous company's status, last clock-in time, history rows and any feedback banner are cleared **immediately** on selection. Nothing from the previous company may be visible under the new company's name. A response that arrives for a company that is no longer selected is ignored.

## 3. Attendance — AttendanceStatusCard, AttendanceActions, FeedbackMessage

### 3.1 What the card shows

| # | State | Pill | Heading | Explanation | Banner (tone: title — text) | Clock In | Clock Out |
|---|---|---|---|---|---|---|---|
| 10 | Not clocked in | Not clocked in | Ready to start | No open shift at {company}. | none | **P** | D |
| 11 | Clock In, request loading | Confirming | Clocking you in… | Getting the official Zurich time. This can take a few seconds. + progress bar | none | **B** "Clocking in…" | D |
| 12 | Clocked in, confirmed | On shift | You're clocked in | Your shift at {company} is open. Clock out when you finish. | success: **Clocked in at {HH:mm:ss} {TZ}** — {date} · confirmed by the server | D | **P** |
| 13 | Clock Out, request loading | Confirming | Clocking you out… | Getting the official Zurich time. This can take a few seconds. + progress bar | none | D | **B** "Clocking out…" |
| 14 | Clocked out, confirmed | Not clocked in | Shift complete | — | success: **Clocked out at {HH:mm:ss} {TZ}** — Shift length {duration}. History is updated. | **P** | D |
| 15 | Already clocked in (409) | On shift | You're clocked in | as 12 | warning: **You're already clocked in.** — Your shift started at {HH:mm:ss} {TZ}. Nothing new was recorded. | D | **P** |
| 16 | Clock Out with no active shift (409) | Not clocked in | Ready to start | as 10 | warning: **There's no open shift to clock out of.** — Nothing was recorded. Clock in to start a new shift. | **P** | D |
| 17 | Invalid Clock Out time (409) | On shift | You're still clocked in | as 12 | error: **Clock out wasn't recorded.** — The official time must be later than your clock in at {HH:mm:ss} {TZ}. Try again in a moment. | D | **P** |
| 18 | Access denied for the selected company (403) | No access | Attendance unavailable | — | error (lock icon): **You don't have access to {company}.** — Choose another company or contact your administrator. | D | D |
| 19 | External time provider unavailable (503) | restored state's pill | restored state's heading | restored state's explanation | warning (triangle icon): **The official time service is unavailable.** — Nothing was recorded. Action button: secondary "Retry Clock In" or "Retry Clock Out" | as restored state | as restored state |
| 20 | Network failure, result unknown | Status unknown | We couldn't confirm that | — | warning (triangle icon): **Your request may or may not have been recorded.** — Check your current status before trying again. Action button: primary "Refresh status" | D | D |

The "Last confirmed clock in" box (large time, abbreviation, date) is shown whenever the shift is open (12, 13, 15, 17, and 19 when the restored state is open) and hidden otherwise.

Hint line under the buttons: when a shift is open, "Clock In is unavailable while a shift is open. Confirmation can take a few seconds." (the approved copy on the dashboard).

### 3.2 Triggers and transitions

| # | Entered when | Leaves to |
|---|---|---|
| 10 | Status request reports no open shift | Clock In pressed → 11 |
| 11 | Clock In pressed in 10, 14, 16 or 19 | Confirmed → 12. 409 → refresh status → 15. 403 → 18. 503 → refresh status → 19. No response / timeout / offline → 20. 401 → 4 |
| 12 | Server confirms Clock In. Also the state on page load when the status request reports an open shift (then without the success banner) | Clock Out pressed → 13 |
| 13 | Clock Out pressed in 12, 15, 17 or 19 | Confirmed → 14. 409 → refresh status → 16 or 17. 403 → 18. 503 → refresh status → 19. No response → 20. 401 → 4 |
| 14 | Server confirms Clock Out | Clock In pressed → 11. History is refetched on entry |
| 15 | Clock In returned 409; status refreshed and reports an open shift | Clock Out pressed → 13 |
| 16 | Clock Out returned 409; status refreshed and reports **no** open shift | Clock In pressed → 11 |
| 17 | Clock Out returned 409; status refreshed and reports the shift is **still open** | Clock Out pressed → 13 |
| 18 | Any attendance or status request for the selected company returns 403 | Selecting another company → 8. History card is hidden while in 18 |
| 19 | Clock In or Clock Out returned 503; status refreshed successfully | "Retry …" repeats the same action → 11 or 13. The normal action button does the same |
| 20 | Clock In or Clock Out got no usable response, **or** a status refresh required by another state failed | "Refresh status" → status request. Success → 10 or 12 (with history refetched). Failure → stays in 20 |

### 3.3 Rules that apply to every attendance state

1. **Pending lock.** From the moment a button is pressed until the state is resolved, both buttons and the company selector are disabled. The busy button keeps its position.
2. **Nothing is shown as recorded until the server says so.** In 11 and 13 no time is displayed for the pending action.
3. **Refresh before re-offering.** After 409, 503 or a network failure the status is reloaded first; the buttons are then enabled according to the refreshed status, not according to what the UI believed before.
4. **If that refresh itself fails, go to 20.** There is no state in which an action is offered on a guessed status.
5. **In 20 there is no retry.** The only control is "Refresh status".
6. **Telling the three 409 cases apart.** Use the API's error detail if it provides one. Otherwise the cases follow from what was attempted and what the refreshed status says: Clock In + 409 → 15; Clock Out + 409 + refreshed status has no open shift → 16; Clock Out + 409 + refreshed status still open → 17.
7. **Times in banners are server values.** The time in 12 and 14 comes from the action's response; the time in 15 and 17 comes from the refreshed status.
8. **A banner is cleared** when a new clock action starts, when "Refresh status" succeeds, and when the company changes.

## 4. History — AttendanceHistory

| # | State | Trigger | UI | Next |
|---|---|---|---|---|
| 21 | Loading / skeleton | First load, company switch, refetch after 14 when no rows are shown yet | Three skeleton rows: two grey lines at the left, a pill-shaped block at the right. `aria-busy="true"` | 22, 23 or 24 |
| 22 | Empty | History request succeeds with no records | Centered: clock icon badge, heading **No attendance yet**, text "Your shifts will appear here after your first clock in." | After a confirmed Clock In → 23 |
| 23 | Populated | History request returns records | Rows newest first. Open shift: tinted row, "Open" tag, "In progress", no duration. Completed shift: clock in, clock out, duration, "Completed" tag | Refetched after 12 and 14 and after "Refresh status" succeeds |
| 24 | Fetch error | History request fails | Centered: red alert icon badge, heading **History couldn't be loaded**, text "Your attendance status above is not affected.", secondary button "Try again" | "Try again" → 21 |

Rules:

- A history failure never disables Clock In or Clock Out and never changes the status card.
- History rows change only as a result of a server response. The UI does not insert or edit a row on its own.
- Each row displays its own timezone abbreviation, so rows on either side of a daylight-saving change are each correct.

## 5. Overall flow

```
1 Login idle ──submit──▶ 2 Submitting ──ok──▶ companies loaded
      ▲                     │                       ├─ none ─────▶ 9 No company access
      │                     ├─ 401 ─▶ 3             ├─ one ──────▶ 6 ─┐
      │                     └─ fail ─▶ 5            └─ several ──▶ 7 ─┤
      │                                                              ▼
      │                                              8 Loading status + history (21)
      │                                                ├─ no open shift ─▶ 10
      │                                                ├─ open shift ────▶ 12 (no banner)
      │                                                ├─ 403 ───────────▶ 18
      │                                                └─ failure ───────▶ 20
      │
      │      10 ──Clock In──▶ 11 ──confirmed──▶ 12 ──Clock Out──▶ 13 ──confirmed──▶ 14 ──Clock In──▶ 11
      │                        │                                   │
      │                        ├─ 409 ▶ refresh ▶ 15               ├─ 409 ▶ refresh ▶ 16 or 17
      │                        ├─ 503 ▶ refresh ▶ 19               ├─ 503 ▶ refresh ▶ 19
      │                        ├─ 403 ▶ 18                         ├─ 403 ▶ 18
      │                        └─ no response ▶ 20                 └─ no response ▶ 20
      │
      └──── 401 on any authenticated request ──▶ 4 Session expired
```
