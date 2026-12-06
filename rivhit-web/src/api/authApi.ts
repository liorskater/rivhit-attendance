import type { CurrentUser } from '../types/auth';
import { clearCsrfToken, getJson, postWithoutResult, refreshCsrfToken } from './http';

/**
 * POST /api/auth/login.
 * Success is HTTP 200 with an empty body; wrong credentials are 401 (ApiError).
 */
export async function login(email: string, password: string): Promise<void> {
  // Always start with a fresh anonymous token: a token left over from an expired
  // session belongs to the old user and the server would reject it.
  await refreshCsrfToken();
  await postWithoutResult('/api/auth/login', { email, password });
  // Tokens are bound to the user, so the signed-in user needs a new one.
  await refreshCsrfToken();
}

/** GET /api/auth/me – the signed-in user and their companies. 401 when not signed in. */
export function getCurrentUser(): Promise<CurrentUser> {
  return getJson<CurrentUser>('/api/auth/me');
}

/** POST /api/auth/logout (204). The token belongs to the old user, so it is dropped afterwards. */
export async function logout(): Promise<void> {
  try {
    await postWithoutResult('/api/auth/logout');
  } finally {
    clearCsrfToken();
  }
}
