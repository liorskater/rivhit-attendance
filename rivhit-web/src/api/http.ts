// The only module that calls fetch(). It knows three things the rest of the app does not:
//   1. how to send JSON to the API,
//   2. how to attach the CSRF (antiforgery) token to state-changing requests,
//   3. how to turn a failed response into an ApiError with the HTTP status.
//
// Authentication itself is an HttpOnly cookie that the browser sends automatically
// (credentials: 'same-origin'); JavaScript never sees it.

/** Status used when no HTTP response arrived at all (offline, connection reset, proxy down). */
export const NO_RESPONSE = 0;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** HTTP status of an error, or NO_RESPONSE for anything that is not an ApiError. */
export function statusOf(error: unknown): number {
  return error instanceof ApiError ? error.status : NO_RESPONSE;
}

// The antiforgery request token is kept in memory only (never in localStorage).
// The server binds it to the current user, so it is replaced after login and cleared on logout.
let csrfToken: string | null = null;

/** GET /api/auth/csrf – stores a fresh token for the current (anonymous or signed-in) user. */
export async function refreshCsrfToken(): Promise<void> {
  const response = await send('GET', '/api/auth/csrf');
  const data = (await response.json()) as { token: string };
  csrfToken = data.token;
}

export function clearCsrfToken(): void {
  csrfToken = null;
}

export async function getJson<T>(url: string): Promise<T> {
  const response = await send('GET', url);
  return (await response.json()) as T;
}

/** POST that requires a CSRF token and returns a JSON body. */
export async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const response = await sendWithCsrfToken(url, body);
  return (await response.json()) as T;
}

/** POST that requires a CSRF token and returns no body (login → 200 empty, logout → 204). */
export async function postWithoutResult(url: string, body?: unknown): Promise<void> {
  await sendWithCsrfToken(url, body);
}

async function sendWithCsrfToken(url: string, body: unknown): Promise<Response> {
  if (csrfToken === null) {
    await refreshCsrfToken();
  }
  return send('POST', url, body, csrfToken);
}

async function send(method: 'GET' | 'POST', url: string, body?: unknown, token?: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['X-CSRF-TOKEN'] = token;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError(NO_RESPONSE, `${method} ${url} got no response: ${String(error)}`);
  }

  if (!response.ok) {
    throw new ApiError(response.status, `${method} ${url} returned ${response.status}`);
  }
  return response;
}
