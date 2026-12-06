import type { Page, Route } from '@playwright/test';

// A small in-test stand-in for the API, installed with page.route(). It answers like the real
// endpoints (same paths, status codes and JSON shapes) so failure states can be shown in real
// Chrome without touching the real time provider or the database.

export interface MockShift {
  attendanceId: number | null;
  clockInAt: string | null;
}

export interface MockReply {
  status: number;
  body?: unknown;
}

/** Return a reply, 'abort' for "no response" (network failure), or undefined for the default. */
export type Override = (route: Route) => MockReply | 'abort' | undefined;

export const USER_TWO_TENANTS = {
  userId: 3,
  email: 'daniel@example.test',
  firstName: 'Daniel',
  lastName: 'Example',
  tenants: [
    { tenantId: 1, tenantName: 'Zurich Demo AG', role: 'Admin' },
    { tenantId: 2, tenantName: 'Alpine Demo GmbH', role: 'Employee' },
  ],
};

export const CLOCK_IN_AT = '2026-12-04T07:02:14+00:00';
export const CLOCK_OUT_AT = '2026-12-04T16:08:40+00:00';

export class MockApi {
  signedIn = true;
  shifts = new Map<number, MockShift>([
    [1, { attendanceId: null, clockInAt: null }],
    [2, { attendanceId: null, clockInAt: null }],
  ]);
  historyTotal = 3;
  overrides = new Map<string, Override>(); // key: "POST clock-in", "GET current", …
  requests: string[] = [];

  async install(page: Page) {
    // Match on the path prefix: a glob like '**/api/**' would also catch Vite's /src/api/*.ts modules.
    await page.route((url) => url.pathname.startsWith('/api/'), (route) => this.handle(route));
  }

  private async handle(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const tenantMatch = /^\/api\/tenants\/(\d+)\/attendance\/([a-z-]+)$/.exec(path);
    const key = `${request.method()} ${tenantMatch ? tenantMatch[2] : path}`;
    this.requests.push(`${key}${url.search}`);

    const override = this.overrides.get(key)?.(route);
    if (override === 'abort') return route.abort('connectionreset');
    if (override) return reply(route, override);

    if (path === '/api/auth/csrf') return reply(route, { status: 200, body: { token: 'test-token' } });
    if (path === '/api/auth/me') return reply(route, this.signedIn ? { status: 200, body: USER_TWO_TENANTS } : { status: 401 });
    if (path === '/api/auth/login') {
      this.signedIn = true;
      return reply(route, { status: 200 });
    }
    if (path === '/api/auth/logout') {
      this.signedIn = false;
      return reply(route, { status: 204 });
    }
    if (!tenantMatch) return reply(route, { status: 404 });

    const tenantId = Number(tenantMatch[1]);
    const shift = this.shifts.get(tenantId) ?? { attendanceId: null, clockInAt: null };
    switch (tenantMatch[2]) {
      case 'current':
        return reply(route, { status: 200, body: { tenantId, ...shift } });
      case 'history':
        return reply(route, { status: 200, body: this.history(tenantId, Number(url.searchParams.get('page') ?? '1'), Number(url.searchParams.get('pageSize') ?? '20')) });
      case 'clock-in':
        this.shifts.set(tenantId, { attendanceId: 99, clockInAt: CLOCK_IN_AT });
        return reply(route, { status: 200, body: { attendanceId: 99, status: 10, clockInAt: CLOCK_IN_AT, clockOutAt: null } });
      case 'clock-out':
        this.shifts.set(tenantId, { attendanceId: null, clockInAt: null });
        return reply(route, { status: 200, body: { attendanceId: 99, status: 10, clockInAt: CLOCK_IN_AT, clockOutAt: CLOCK_OUT_AT } });
      default:
        return reply(route, { status: 404 });
    }
  }

  private history(tenantId: number, page: number, pageSize: number) {
    const totalPages = Math.ceil(this.historyTotal / pageSize);
    const first = (page - 1) * pageSize;
    const count = Math.max(0, Math.min(pageSize, this.historyTotal - first));
    const items = Array.from({ length: count }, (_, index) => {
      const day = 1 + ((first + index) % 28);
      const date = `2026-11-${String(day).padStart(2, '0')}`;
      return { attendanceId: 1000 + first + index, clockInAt: `${date}T07:00:00+00:00`, clockOutAt: `${date}T15:30:00+00:00` };
    });
    return { tenantId, page, pageSize, totalCount: this.historyTotal, totalPages, hasMore: page < totalPages, items };
  }
}

function reply(route: Route, { status, body }: MockReply) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });
}
