# Plan 004 – Attendance API: clock in/out, current shift, history

**Status:** ✅ Done · 2026-12-05 → 06 · *Written retroactively on 2026-12-06. The design was reviewed in the session before the code was written, but no plan file was created.*
**Related decisions:** D-005, D-008, D-015, D-016.

## Approach
- The developer wrote the service, controller and migration manually. Claude Code did read-only design and concurrency reviews and the end-to-end verification.

## Steps
1. **`AttendanceService`** (Dapper, every query filtered by `TenantId`)
   - The employee check joins `Employees`, `UserTenants`, `AspNetUsers` and `Tenants`, and requires all of them to be active.
   - **Clock in:**
     - Rejects the request if a shift is already open.
     - Gets the time from `IExternalTimeService` (Europe/Zurich → UTC).
     - Inserts the record. A duplicate-key error (2601/2627) from the filtered unique index is mapped to `AlreadyClockedIn`, which closes the race between two parallel clock-ins.
   - **Clock out:** a conditional `UPDATE … WHERE Id AND TenantId AND EmployeeId AND ClockOutAt IS NULL` with `OUTPUT`, so of two concurrent clock-outs only one can succeed.
   - Returns `AttendanceResultModel` + `EAttendanceStatus` (D-016).
2. **Read endpoints**
   - `current`: the open shift, or nulls when there is none.
   - `history`: paged, newest first. `AttendanceHistory:DefaultPageSize` is 20 and `MaxPageSize` is 50, both in `appsettings.json`. The response includes `TotalCount`, `TotalPages` and `HasMore`.
3. **`AttendanceController`** – `api/tenants/{tenantId:int}/attendance`
   - Status codes: 200, 400 (pagination), 401, 403 (no employee in this tenant), 409 (already clocked in / no open shift / invalid clock-out time).
   - 503 when the time provider fails (`TimeServiceUnavailableException`).
4. **Migration `AddAttendanceHistoryIndex`**
   - `IX_AttendanceRecords_History (TenantId, EmployeeId, ClockInAt DESC, Id DESC) INCLUDE (ClockOutAt)`.
   - Applied by the developer with `dotnet ef database update`.

## Verification (2026-12-06, local Development database)
- **Alice:** current → clock-in 200 → second clock-in 409 → clock-out 200 → second clock-out 409. History paging was checked with `pageSize=1` over two records.
- **Tenant isolation:** Alice using the Alpine tenant → 403 on all four endpoints. Daniel's two tenants are independent.
- **Pagination:** invalid parameters → 400; `pageSize=1000` is capped at 50.
- **Timestamps:** stored and returned unchanged, 7 decimal places, UTC.
- **Time-provider outage:** a real timeapi.io 502 during testing exposed the missing 503 mapping. It was added afterwards.

## Not done / limitations
- No automated integration tests in the repository.
- Concurrency was verified by design and by the database constraints; there was no load test.
- The older index `(TenantId, EmployeeId, ClockInAt)` is now covered by the history index and could be dropped in a later migration.
