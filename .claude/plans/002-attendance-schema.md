# Plan 002 – Attendance schema (UserTenants, Employees, AttendanceRecords)

**Status:** ✅ Done · 2026-12-04
**Related decisions:** D-008, D-009, D-011, D-014 (update), D-015.

## Approach
- The developer designed and implemented the entities and `AppDbContext` mappings manually; Claude Code acted as read-only reviewer.
- Order chosen by the developer: business entities before demo seeding (plan 001, Step 4 deferred).

## Review rounds
1. **Initial review** – composite keys/FKs and the filtered unique index were correct. Findings:
   - The filtered unique index was the only index on `(TenantId, EmployeeId)`, so EF did not create a full FK index → added `(TenantId, EmployeeId, ClockInAt)`.
   - No guard against clock-out before clock-in → added `CK_AttendanceRecords_ClockOutAfterClockIn`.
   - Duplicate Employees indexes → unique index reordered to `(UserId, TenantId)`.
   - Names duplicated on Employees and AppUser → removed from Employees (D-014).
2. **Second review** – name removal not yet saved on disk; migration generation held back.
3. **Final review** – build 0 warnings/0 errors, no EF model warnings, no pending model changes.

## Result
- Migration `20261204093142_AddAttendanceSchema`: creates only the three tables, their constraints and four indexes; `Down()` drops in dependency order. Reviewed as SQL before applying.
- Applied locally by the developer (`dotnet ef database update`), no errors.

## Next
Clock In / Clock Out implementation (separate plan) – timestamps from the external Europe/Zurich time API only (D-008).
