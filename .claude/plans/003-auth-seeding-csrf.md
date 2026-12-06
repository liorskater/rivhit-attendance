# Plan 003 – Development seeding, cookie login and CSRF protection

**Status:** ✅ Done · 2026-12-05 → 06 · *Written retroactively on 2026-12-06. The steps were agreed and reviewed in the session, but no plan file was created before implementation.*
**Related decisions:** D-006, D-011, D-012, D-018. Covers Steps 4 and 5 of plan 001.

## Approach
- The developer wrote all code manually in Visual Studio. Claude Code acted as read-only reviewer and verifier, plus documentation writer.

## Steps
1. **Development seeding** (`Data/DevDataSeeder.cs`)
   - Runs only in Development and is idempotent: every tenant, user, membership and employee is checked before it is inserted.
   - Creates two tenants (Zurich Demo AG, Alpine Demo GmbH) and three users (Alice, Bob, Daniel). Daniel belongs to both tenants.
   - Users are created through `UserManager.CreateAsync`. The password comes from the user-secret `Demo:Password`; startup fails if it is missing.
2. **Identity cookie authentication** (`Program.cs`)
   - `AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies()` and `.AddSignInManager()`.
   - Lockout: 7 attempts / 5 minutes. The cookie is HttpOnly, Secure, `SameSite=Strict`, 8-hour expiry, and returns 401/403 instead of redirecting.
3. **Auth endpoints** (`Controllers/AuthController.cs`, `Services/Auth/`)
   - `POST login` rejects inactive users and uses `lockoutOnFailure: true`.
   - `GET me` returns the user and their active tenant memberships (Dapper).
   - `POST logout`.
4. **CSRF** (D-018)
   - `AddAntiforgery` with the `X-CSRF-TOKEN` header, and an anonymous `GET /api/auth/csrf` endpoint.
   - `[ValidateAntiForgeryToken]` on login, logout, clock-in and clock-out.
   - `AddControllersWithViews()` is required for the filter.

## Issues found during review
- The explicit `Microsoft.Data.SqlClient` 8.0.0 reference has no `net8.0` build, which caused `PlatformNotSupportedException` at runtime. The reference was removed; EF Core's transitive SqlClient is used instead.
- `IAuthService.GetCurrentUserAsync` was missing a nullable annotation, which produced warning CS8613. Fixed.
- `[ValidateAntiForgeryToken]` with `AddControllers()` returned 500 on every protected POST. Fixed with `AddControllersWithViews()` (see Findings).

## Verification
- Alice, Bob and Daniel: login → me (correct tenants) → logout → 401.
- Seeding re-run is a no-op.
- CSRF: 32 isolated tests and 19 live checks pass. Missing or invalid tokens return 400, never 500.

## Known limitation
A copy of the cookie taken before logout stays valid until it expires (D-012).
