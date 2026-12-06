// Mirrors the C# models in Rivhit.Api/Models/Results (JSON is camelCase).
// Every timestamp is an ISO 8601 string with an offset (the API sends UTC, "+00:00").
// Timestamps are always created by the server from the external Europe/Zurich time API.

/** GET /api/tenants/{tenantId}/attendance/current – CurrentShiftResultModel */
export interface CurrentShift {
  tenantId: number;
  /** null when there is no open shift */
  attendanceId: number | null;
  /** null when there is no open shift */
  clockInAt: string | null;
}

/**
 * POST …/clock-in and …/clock-out – AttendanceResultModel.
 * Returned with 200 on success and with 409 on a conflict.
 * `status` is the numeric EAttendanceStatus (10 Success, 30 AlreadyClockedIn,
 * 40 NoOpenShift, 50 InvalidClockOutTime). The UI does not need it: the HTTP status
 * plus a status refresh decide what is shown (see AttendancePage).
 */
export interface AttendanceResult {
  attendanceId: number | null;
  status: number;
  clockInAt: string | null;
  clockOutAt: string | null;
}

/** One row of GET …/history – AttendanceHistoryItemModel */
export interface AttendanceHistoryItem {
  attendanceId: number;
  clockInAt: string;
  /** null while the shift is still open */
  clockOutAt: string | null;
}

/** GET …/history?page=&pageSize= – AttendanceHistoryResultModel (newest first) */
export interface AttendanceHistoryPage {
  tenantId: number;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasMore: boolean;
  items: AttendanceHistoryItem[];
}
