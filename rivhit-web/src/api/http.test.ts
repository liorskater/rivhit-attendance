import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockIn } from './attendanceApi';
import { login, logout } from './authApi';
import { ApiError, clearCsrfToken, getJson, NO_RESPONSE, statusOf } from './http';

// fetch is replaced by a fake that answers like the real API, so the CSRF token lifecycle
// can be checked request by request.

interface SentRequest {
  method: string;
  url: string;
  csrfHeader: string | null;
  body: string | null;
}

let sent: SentRequest[];
let tokenCounter: number;
let nextResponses: Response[];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  clearCsrfToken();
  sent = [];
  tokenCounter = 0;
  nextResponses = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const headers = (init.headers ?? {}) as Record<string, string>;
      sent.push({ method: init.method ?? 'GET', url, csrfHeader: headers['X-CSRF-TOKEN'] ?? null, body: (init.body as string | undefined) ?? null });
      if (url === '/api/auth/csrf') {
        tokenCounter += 1;
        return json({ token: `token-${tokenCounter}` });
      }
      return nextResponses.shift() ?? new Response(null, { status: 200 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CSRF token lifecycle', () => {
  it('login uses a fresh anonymous token, then fetches a new one for the signed-in user', async () => {
    await login('someone@example.test', 'fixture-value');
    nextResponses.push(json({ attendanceId: 1, status: 10, clockInAt: '2026-12-04T07:00:00+00:00', clockOutAt: null }));
    await clockIn(1);

    expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET /api/auth/csrf',
      'POST /api/auth/login',
      'GET /api/auth/csrf',
      'POST /api/tenants/1/attendance/clock-in',
    ]);
    expect(sent[1]?.csrfHeader).toBe('token-1');
    expect(sent[3]?.csrfHeader).toBe('token-2');
    expect(sent[3]?.body).toBeNull(); // no client timestamp is ever sent
  });

  it('fetches a token first when a POST is made without one', async () => {
    nextResponses.push(json({ attendanceId: 1, status: 10, clockInAt: '2026-12-04T07:00:00+00:00', clockOutAt: null }));
    await clockIn(1);
    expect(sent[0]?.url).toBe('/api/auth/csrf');
    expect(sent[1]?.csrfHeader).toBe('token-1');
  });

  it('drops the token on logout, even when the request fails', async () => {
    nextResponses.push(new Response(null, { status: 500 }));
    await expect(logout()).rejects.toBeInstanceOf(ApiError);

    nextResponses.push(json({ attendanceId: 1, status: 10, clockInAt: '2026-12-04T07:00:00+00:00', clockOutAt: null }));
    await clockIn(1);
    // csrf (for logout), logout, then a new csrf before the clock-in
    expect(sent.map((request) => request.url)).toEqual(['/api/auth/csrf', '/api/auth/logout', '/api/auth/csrf', '/api/tenants/1/attendance/clock-in']);
  });

  it('never sends the token on GET requests', async () => {
    await login('someone@example.test', 'fixture-value');
    nextResponses.push(json({ tenantId: 1, attendanceId: null, clockInAt: null }));
    await getJson('/api/tenants/1/attendance/current');
    expect(sent.at(-1)?.csrfHeader).toBeNull();
  });
});

describe('errors', () => {
  it('turns an HTTP error into an ApiError with its status', async () => {
    nextResponses.push(new Response(null, { status: 409 }));
    const error = await getJson('/api/x').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(statusOf(error)).toBe(409);
  });

  it('turns a failed fetch (no response) into status 0', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const error = await getJson('/api/x').catch((caught: unknown) => caught);
    expect(statusOf(error)).toBe(NO_RESPONSE);
  });

  it('treats anything that is not an ApiError as "no response"', () => {
    expect(statusOf(new Error('boom'))).toBe(NO_RESPONSE);
  });
});
