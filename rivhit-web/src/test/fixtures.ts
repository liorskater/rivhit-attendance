// Shared test data. Names and emails are fictional; no real credentials are used anywhere.
import type { AttendanceHistoryPage, AttendanceResult, CurrentShift } from '../types/attendance';
import type { CurrentUser } from '../types/auth';

export const ZURICH_TENANT = { tenantId: 1, tenantName: 'Zurich Demo AG', role: 'Employee' };
export const ALPINE_TENANT = { tenantId: 2, tenantName: 'Alpine Demo GmbH', role: 'Employee' };

export const singleTenantUser: CurrentUser = {
  userId: 1,
  email: 'alice@example.test',
  firstName: 'Alice',
  lastName: 'Example',
  tenants: [ZURICH_TENANT],
};

export const twoTenantUser: CurrentUser = {
  userId: 3,
  email: 'daniel@example.test',
  firstName: 'Daniel',
  lastName: 'Example',
  tenants: [ZURICH_TENANT, ALPINE_TENANT],
};

// 4 Dec 2026 (winter, CET = UTC+1): 08:02:14 → 17:08:40 Zurich time, 9 h 06 min.
export const CLOCK_IN_AT = '2026-12-04T07:02:14+00:00';
export const CLOCK_OUT_AT = '2026-12-04T16:08:40+00:00';

export function noShift(tenantId = 1): CurrentShift {
  return { tenantId, attendanceId: null, clockInAt: null };
}

export function openShift(tenantId = 1, clockInAt = CLOCK_IN_AT): CurrentShift {
  return { tenantId, attendanceId: 42, clockInAt };
}

export function clockInResult(): AttendanceResult {
  return { attendanceId: 42, status: 10, clockInAt: CLOCK_IN_AT, clockOutAt: null };
}

export function clockOutResult(): AttendanceResult {
  return { attendanceId: 42, status: 10, clockInAt: CLOCK_IN_AT, clockOutAt: CLOCK_OUT_AT };
}

export function historyPage(overrides: Partial<AttendanceHistoryPage> = {}): AttendanceHistoryPage {
  return {
    tenantId: 1,
    page: 1,
    pageSize: 10,
    totalCount: 1,
    totalPages: 1,
    hasMore: false,
    items: [{ attendanceId: 7, clockInAt: CLOCK_IN_AT, clockOutAt: CLOCK_OUT_AT }],
    ...overrides,
  };
}

export function emptyHistory(tenantId = 1): AttendanceHistoryPage {
  return { tenantId, page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasMore: false, items: [] };
}

/** A promise the test resolves or rejects by hand, to hold a request "in flight". */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
