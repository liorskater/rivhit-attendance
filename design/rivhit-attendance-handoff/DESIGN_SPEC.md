# Design Specification

All values are taken from the approved artboards. Token names refer to `tokens/tokens.css`. Where a value appears only once it is given literally.

## 1. Colors

| Token | Hex | Use |
|---|---|---|
| `--color-bg` | `#F6F7F9` | Page background, inset info boxes, table header row, disabled input background |
| `--color-surface` | `#FFFFFF` | Cards, header, inputs, secondary buttons |
| `--color-border` | `#E3E6EB` | Card borders, dividers, row separators |
| `--color-border-strong` | `#CED3DB` | Input borders, secondary button and selector borders |
| `--color-text` | `#0F1B2D` | Primary text |
| `--color-text-secondary` | `#4A5668` | Supporting text, labels, icons in neutral controls |
| `--color-text-muted` | `#5F6B7C` | Hints, placeholders, timezone abbreviations in rows |
| `--color-disabled-bg` | `#F0F2F5` | Disabled buttons, neutral pill and tag background, ghost-button hover |
| `--color-disabled-text` | `#6B7686` | Disabled button label |
| `--color-skeleton` | `#E3E6EB` | Skeleton blocks |
| `--color-primary` | `#1F5FD1` | Primary buttons, focus ring, brand mark, progress bar |
| `--color-primary-hover` | `#1A4FB0` | Primary hover; text on primary tint |
| `--color-primary-tint` | `#EAF1FD` | Info banner, avatar, "Confirming" pill, selected option |
| `--color-primary-tint-border` | `#BCD2F7` | Info banner border |
| `--color-success` | `#177245` | Status dot on "On shift" / "Open" |
| `--color-success-text` | `#125C37` | Text on success tint, "In progress" |
| `--color-success-tint` | `#E8F5EE` | Success banner, "On shift" pill, "Open" tag |
| `--color-success-tint-border` | `#B5DCC5` | Success banner border |
| `--color-success-row` | `#F4FAF6` | Background of an open history row |
| `--color-danger` | `#8F1D13` | Error banner text and icon |
| `--color-danger-tint` | `#FDECEA` | Error banner background |
| `--color-danger-tint-border` | `#F1B8B0` | Error banner border |
| `--color-warning` | `#7A3D00` | Warning banner and warning pill text |
| `--color-warning-tint` | `#FFF4E5` | Warning banner and warning pill background |
| `--color-warning-tint-border` | `#F0CD9B` | Warning banner border |

Rules:

- Light theme only. No dark theme, no gradients.
- Status is never carried by color alone: every pill, tag and banner has a text label, and banners have an icon.
- All listed text/background pairs meet 4.5:1 contrast. Do not lighten text colors.

## 2. Typography

Families (both bundled in `assets/fonts/`, SIL Open Font License):

- **Inter** — weights 400, 500, 600 — all body text, labels, buttons.
- **Space Grotesk** — weights 500, 600 — brand wordmark, headings, the large clock-in time.

Stacks: `--font-family-body: 'Inter', system-ui, sans-serif` and `--font-family-display: 'Space Grotesk', 'Inter', system-ui, sans-serif`.

| Role | Family / weight | Size / line-height | Extra | Where |
|---|---|---|---|---|
| Status heading | Space Grotesk 600 | 36 / 1.15 desktop, 28 / 1.15 mobile | letter-spacing −0.02em | "You're clocked in" |
| Time value | Space Grotesk 600 | 28 / 1.2 | `font-variant-numeric: tabular-nums` | "08:02:14" |
| Login heading | Space Grotesk 600 | 24 / 1.2 desktop, 28 / 1.15 mobile | letter-spacing −0.01em (−0.02em mobile) | "Sign in" |
| Brand wordmark | Space Grotesk 600 + 500 | 16 in header, 18 on login | "Rivhit" 600 in `text`; "Attendance" 500 in `text-secondary`; letter-spacing −0.01em | Header, login |
| Section heading | Inter 600 | 16 / 1.5 | | "Recent attendance" |
| Lead paragraph | Inter 400 | 16 / 1.5 desktop, 15 / 1.5 mobile | color `text-secondary` | Status explanation |
| Body | Inter 400 | 14 / 1.5 | | Default text, table cells |
| Emphasised body | Inter 500 or 600 | 14 | | Names, dates, selected company |
| Small | Inter 400 | 13 / 1.5 | | Hints, timezone label, sub-lines |
| Label | Inter 600 | 12 | color `text-secondary` | Info-box labels, table headers, pills, tags |
| Field label | Inter 500 | 13 | | "Email", "Password" |
| Button label | Inter 600 | 16 (action desktop), 17 (action and submit, mobile), 15 (login submit desktop), 14 (default) | | |
| Input text | Inter 400 | 15 desktop, 16 mobile | 16 on mobile prevents iOS zoom | |

Use `font-variant-numeric: tabular-nums` on every time, duration and the history list so digits align.

## 3. Spacing and sizing

Spacing scale (px): **4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56**.

| Measure | Desktop | Mobile |
|---|---|---|
| Page side padding | 32 | 16 |
| Header inner max-width | 1120 | full width |
| Header padding | 12 × 32 | 8 right/top/bottom, 16 left |
| Content column max-width | 920 | full width |
| Content padding | 40 top, 32 sides, 56 bottom | 16 all sides |
| Gap between cards | 24 | 16 |
| Status card padding | 32 | 20 |
| Gap between blocks inside status card | 28 | 20 |
| History card header padding | 20 × 24 | 16 × 20 |
| History row padding | 14 × 24 | 14 × 20 |
| Login card max-width | 400, padding 32 | no card; page padding 72 top, 24 sides, 32 bottom |

Control sizes:

| Control | Height | Notes |
|---|---|---|
| Clock In / Clock Out | 52 desktop, 56 mobile | Radius 8 desktop, 10 mobile. Icon 18 (20 mobile), gap 10 |
| Login submit | 48 desktop, 56 mobile | Full width. Radius 8 desktop, 10 mobile |
| Default button, selector, logout | 44 | Radius 8 |
| Text input | 44 desktop, 52 mobile | Radius 8 desktop, 10 mobile. Padding 0 12 (0 14 mobile) |
| Show/hide password button | 40 × 40 desktop, 44 × 44 mobile | Inside the input at the right; radius 6 (8 mobile) |
| Mobile company selector | min-height 60 | Full width, radius 12, padding 8 × 16 |
| Mobile logout icon button | 44 × 44 | Icon only, `aria-label="Log out"` |
| Status pill | 28 | Padding 0 12, radius 999, 8px dot, Inter 600 13 |
| Row tag (Open / Completed) | 24 | Padding 0 10, radius 999, Inter 600 12; "Open" has a 6px dot |
| Avatar | 32 × 32 | Circle, `primary-tint` background, initials Inter 600 12 in `primary-hover` |
| Brand mark | 28 × 28 (32 on login) | `assets/logo-mark.svg`, radius 8 |

Minimum touch target on mobile is 44 × 44.

## 4. Borders, radii and shadows

- All borders are **1px solid**. Cards and dividers use `--color-border`; inputs, selector and secondary buttons use `--color-border-strong`.
- Radii: **8** controls (10 on mobile action buttons and inputs), **12** cards and the mobile company selector, **999** pills and tags, **6** small icon button inside an input.
- **No shadows** on cards, header or buttons. The only shadow is the open company menu: `0 4px 12px rgba(15, 27, 45, 0.08)`.
- Focus ring: `outline: 2px solid #1F5FD1; outline-offset: 2px` on buttons and links, `outline-offset: 1px` on inputs. Apply with `:focus-visible`. Never remove outlines.

## 5. Buttons and interaction states

| Variant | Rest | Hover | Disabled | Busy |
|---|---|---|---|---|
| **Primary** | bg `primary`, text white, no border | bg `primary-hover` | bg `disabled-bg`, text `disabled-text`, `cursor: not-allowed` | Stays `primary` bg and white text at 80% opacity, spinner + "…ing" label, `disabled`, `aria-busy="true"` |
| **Secondary** | bg white, 1px `border-strong`, text `text` | bg `disabled-bg` | same as primary disabled | not used |
| **Ghost** (logout, show password) | transparent, text `text-secondary` | bg `disabled-bg` | — | — |

- A disabled Clock In or Clock Out looks the same whichever one it is: grey background, grey label, same size and position.
- Busy labels: "Signing in…", "Clocking in…", "Clocking out…".
- Spinner: 14 × 14 circle, 2px border `rgba(255,255,255,0.45)` with white top edge, rotating 0.8s linear infinite. On a light background use border `#CED3DB` with `primary` top edge.
- Indeterminate progress bar (states 8, 11, 13): 3px tall, radius 2, track `primary-tint`, a 40%-wide `primary` segment sliding left to right over 1.4s ease-in-out, infinite.
- Motion is limited to the spinner and the progress bar. Under `prefers-reduced-motion: reduce`, slow both to 2.4s. No other transitions or animations are required.
- Active/pressed state is not separately drawn; the hover color is acceptable for `:active`.

## 6. Responsive layout

Two reference layouts were designed: **1440px desktop** and **390px mobile**. The desktop layout is fluid and already wraps gracefully; the mobile layout differs structurally in the places listed below.

**Breakpoint (implementation recommendation):** switch to the mobile layout at `max-width: 640px`. One breakpoint is enough.

| Area | Desktop (> 640px) | Mobile (≤ 640px) |
|---|---|---|
| Header | White bar, bottom border. Left: mark + wordmark. Right: company selector, 1px × 24 divider, avatar + employee name, "Log out" ghost button with icon and text | White bar. Left: mark + wordmark. Right: icon-only log out button. No avatar |
| Employee name and company | In the header | In a full-width selector button directly under the header: building icon, employee name (12, secondary) above company name (15, 600), chevron at the right |
| Status card top row | Pill at left; at right "Europe/Zurich · CET (UTC+1)" with globe icon, divider, "Zurich now 14:36 · display only" | Pill at left; "Europe/Zurich · CET (UTC+1)" at right, 12px. The display clock moves into the hint under the buttons |
| Info boxes | Two side by side: "Last confirmed clock in" and "Recorded by" (`repeat(auto-fit, minmax(min(260px, 100%), 1fr))`, gap 12) | One box: "Last confirmed clock in", with "· server time" appended to the date line |
| Action buttons | Side by side, each `flex: 1 1 220px`, gap 12 | Stacked full width, Clock In above Clock Out, gap 10 |
| History | Five-column grid table: Date, Clock in, Clock out, Duration, Status (`1.4fr 1fr 1fr 1fr 112px`, gap 16), header row on `bg`. Wrapper scrolls horizontally if narrower than 640 | List. Each item has two lines: date (left) with duration or "Open" tag (right); then "In HH:mm · Out HH:mm TZ" (left) with "Completed" or "In progress" (right) |
| Login | Centered column, max-width 400: brand row centered, white card with border, help line below | No card, white page background, content left-aligned from 72px top; help line pinned to the bottom |

Between 641px and 1440px nothing else changes: the header row wraps (`flex-wrap`), the two info boxes collapse to one column when they no longer fit, and the action buttons wrap.

## 7. Screen anatomy

### 7.1 Attendance page (`01`, `03`)

1. **Header** — see §6.
2. **Attendance status card** (white, 1px border, radius 12), top to bottom:
   - Top row: status pill; timezone label; optional display clock.
   - Heading (`<h1>`) and one-sentence explanation.
   - Info box(es) on `bg`, radius 8, padding 16 × 20 (14 × 16 mobile): label, large time + abbreviation, date.
   - Feedback banner when present (see `COMPONENTS.md` → FeedbackMessage). It sits between the explanation and the action buttons.
   - Action buttons, then a 13px (12px mobile) hint line in `text-muted`.
3. **History card** (white, 1px border, radius 12, `overflow: hidden`): header row with "Recent attendance" and "All times in Europe/Zurich" (mobile: "Europe/Zurich"); then the table or list.

Open versus completed rows:

| | Open shift | Completed shift |
|---|---|---|
| Row background | `success-row` | white |
| Date weight | 600 | 500 |
| Clock out | "Not yet" in `text-muted` (mobile: "not clocked out") | time + abbreviation |
| Duration | "In progress" in `success-text`, weight 500 | e.g. "9 h 06 min" |
| Tag | "Open": `success-tint` bg, `success-text`, 6px `success` dot | "Completed": `disabled-bg` bg, `text-secondary` |

### 7.2 Login page (`02`, `04`)

- Brand row: mark (32) + wordmark (18).
- Heading "Sign in"; sub-line "Use your work account to clock in and out."
- "Email" field: `type="email"`, `autocomplete="username"`, placeholder `name@company.com`.
- "Password" field: `type="password"`, `autocomplete="current-password"`, placeholder `Enter your password`, with a show/hide icon button inside the field at the right (`aria-label` "Show password" / "Hide password", `aria-pressed`).
- Primary button "Sign In", full width.
- Help line: "Trouble signing in? Contact your company administrator." (13px, `text-muted`).
- Feedback banner, when present, sits above the Email field (states 3, 4, 5 and the optional locked state).
- Field gap 16, label-to-input gap 6, block gap 24.

## 8. Feedback banner

Inline, never a toast or modal. Layout: `display: flex; gap: 8px; align-items: flex-start`, padding 10 × 12 on the compact tiles — use **12 × 16 with 14px text at full size**. Radius 8, 1px border. A 16px icon, then a bold title line (600) and a regular text line. An optional action button sits on its own line under the text, 8px below it.

| Tone | Background / border / text | Icon | Role |
|---|---|---|---|
| success | `success-tint` / `success-tint-border` / `success-text` | `circle-check` | `status` |
| info | `primary-tint` / `primary-tint-border` / `primary-hover` | `clock` | `status` |
| warning | `warning-tint` / `warning-tint-border` / `warning` | `circle-alert` (conflicts), `triangle-alert` (service or network), `lock` (locked account) | `alert` |
| error | `danger-tint` / `danger-tint-border` / `danger` | `circle-alert`, `triangle-alert` (network), `lock` (403) | `alert` |

## 9. Status pill variants

| Label | Background | Text | Used in states |
|---|---|---|---|
| On shift | `success-tint` | `success-text`, dot `success` | 12, 15, 17 |
| Not clocked in | `disabled-bg` | `text-secondary` | 10, 14, 16, 19 |
| Confirming | `primary-tint` | `primary-hover` | 11, 13 |
| No access | `warning-tint` | `warning` | 18 |
| Status unknown | `warning-tint` | `warning` | 20 |

## 10. Icons and assets

- Icons are from the **Lucide** set: 24 × 24 viewBox, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, round caps and joins. Rendered at 16px by default, 18–20px inside large buttons.
- Either install `lucide-react` and use the names below, or use the SVG files in `assets/icons/` (same names). Both are acceptable.

| Icon | Used for |
|---|---|
| `clock` | Brand mark glyph, empty history, session-expired banner |
| `log-in` | Clock In button |
| `log-out` | Clock Out button, Log out |
| `building-2` | Company selector, no-company empty state |
| `chevron-down` | Company selector |
| `eye` / `eye-off` | Show / hide password (`eye-off` is the pressed state; it is not drawn on the artboards) |
| `circle-alert` | Error and conflict banners, history error |
| `triangle-alert` | Network, server and time-service banners |
| `circle-check` | Success banners |
| `check` | Selected company in the menu |
| `globe` | Timezone label |
| `lock` | Access denied, locked account |

- Decorative icons take `aria-hidden="true"`. Icon-only buttons need an `aria-label`.
- `assets/logo-mark.svg` is a generic clock mark created for this design. It is not Rivhit's official logo; swap in the official asset if one is supplied.
- Fonts: self-host the woff2 files in `assets/fonts/` (keep the licence files alongside) or load the same families and weights from Google Fonts.
- There are no photographs, illustrations or other image assets.
