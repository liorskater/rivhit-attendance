import type { AttendanceHistoryPage, AttendanceResult, CurrentShift } from '../types/attendance';
import { getJson, postJson } from './http';

// The tenant is part of the URL; the server checks that the signed-in user is an
// active employee of that tenant and answers 403 otherwise.
function attendanceUrl(tenantId: number, path: string): string {
  return `/api/tenants/${tenantId}/attendance/${path}`;
}

export function getCurrentShift(tenantId: number): Promise<CurrentShift> {
  return getJson<CurrentShift>(attendanceUrl(tenantId, 'current'));
}

export function getAttendanceHistory(tenantId: number, page: number, pageSize: number): Promise<AttendanceHistoryPage> {
  return getJson<AttendanceHistoryPage>(attendanceUrl(tenantId, `history?page=${page}&pageSize=${pageSize}`));
}

/** No body and no timestamp are sent: the server takes the time from the external Zurich time API. */
export function clockIn(tenantId: number): Promise<AttendanceResult> {
  return postJson<AttendanceResult>(attendanceUrl(tenantId, 'clock-in'));
}

export function clockOut(tenantId: number): Promise<AttendanceResult> {
  return postJson<AttendanceResult>(attendanceUrl(tenantId, 'clock-out'));
}
