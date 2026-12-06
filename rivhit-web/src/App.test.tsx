import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAttendanceHistory, getCurrentShift } from './api/attendanceApi';
import { getCurrentUser, logout } from './api/authApi';
import { ApiError, refreshCsrfToken } from './api/http';
import { App } from './App';
import { historyPage, noShift, singleTenantUser } from './test/fixtures';

vi.mock('./api/attendanceApi', () => ({
  getCurrentShift: vi.fn(),
  getAttendanceHistory: vi.fn(),
  clockIn: vi.fn(),
  clockOut: vi.fn(),
}));
vi.mock('./api/authApi', () => ({ login: vi.fn(), getCurrentUser: vi.fn(), logout: vi.fn() }));
vi.mock('./api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/http')>();
  return { ...actual, refreshCsrfToken: vi.fn(), clearCsrfToken: vi.fn() };
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(refreshCsrfToken).mockResolvedValue();
  vi.mocked(getCurrentShift).mockResolvedValue(noShift());
  vi.mocked(getAttendanceHistory).mockResolvedValue(historyPage());
});

describe('App', () => {
  it('restores an existing session after a reload', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(singleTenantUser);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Ready to start' })).toBeInTheDocument();
    expect(refreshCsrfToken).toHaveBeenCalled();
  });

  it('shows the sign-in screen without a notice when there is no session', async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText('Your session has expired.')).not.toBeInTheDocument();
  });

  it('returns to sign-in with the session-expired notice after a 401 (state 4)', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(singleTenantUser);
    vi.mocked(getCurrentShift).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    render(<App />);

    expect(await screen.findByText('Your session has expired.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('logs out back to the sign-in screen', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(singleTenantUser);
    vi.mocked(logout).mockResolvedValue();
    render(<App />);
    await screen.findByRole('heading', { name: 'Ready to start' });

    await userEvent.click(screen.getAllByRole('button', { name: 'Log out' })[0]!);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText('Your session has expired.')).not.toBeInTheDocument();
  });
});
