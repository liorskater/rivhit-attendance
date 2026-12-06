import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clockIn, clockOut, getAttendanceHistory, getCurrentShift } from '../api/attendanceApi';
import { logout } from '../api/authApi';
import { ApiError, refreshCsrfToken } from '../api/http';
import {
  ALPINE_TENANT,
  clockInResult,
  clockOutResult,
  deferred,
  emptyHistory,
  historyPage,
  noShift,
  openShift,
  singleTenantUser,
  twoTenantUser,
} from '../test/fixtures';
import type { CurrentUser } from '../types/auth';
import type { CurrentShift } from '../types/attendance';
import { AttendancePage, HISTORY_PAGE_SIZE } from './AttendancePage';

vi.mock('../api/attendanceApi', () => ({
  getCurrentShift: vi.fn(),
  getAttendanceHistory: vi.fn(),
  clockIn: vi.fn(),
  clockOut: vi.fn(),
}));
vi.mock('../api/authApi', () => ({ login: vi.fn(), getCurrentUser: vi.fn(), logout: vi.fn() }));
vi.mock('../api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/http')>();
  return { ...actual, refreshCsrfToken: vi.fn() };
});

const callbacks = { onSignedOut: vi.fn(), onSessionExpired: vi.fn() };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(getAttendanceHistory).mockResolvedValue(historyPage());
  vi.mocked(refreshCsrfToken).mockResolvedValue();
});

function renderPage(user: CurrentUser = singleTenantUser) {
  return render(<AttendancePage user={user} {...callbacks} />);
}

function clockInButton() {
  return screen.getByRole('button', { name: /Clock(ing)? in/i });
}
function clockOutButton() {
  return screen.getByRole('button', { name: /Clock(ing)? out/i });
}
function heading() {
  return screen.getByRole('heading', { level: 1 });
}
function errorStatus(status: number) {
  return new ApiError(status, `HTTP ${status}`);
}

/** Renders with the given server status and waits until the first load finished. */
async function renderLoaded(shift: CurrentShift, user: CurrentUser = singleTenantUser) {
  vi.mocked(getCurrentShift).mockResolvedValue(shift);
  renderPage(user);
  await screen.findByText(shift.attendanceId === null ? 'Ready to start' : "You're clocked in");
}

describe('status from the server', () => {
  it('shows a loading state, then "Ready to start" with only Clock In available', async () => {
    const pending = deferred<CurrentShift>();
    vi.mocked(getCurrentShift).mockReturnValue(pending.promise);
    renderPage();

    expect(clockInButton()).toBeDisabled();
    expect(clockOutButton()).toBeDisabled();
    expect(screen.getByText('Loading attendance for Zurich Demo AG…')).toBeInTheDocument();

    await act(async () => pending.resolve(noShift()));

    expect(heading()).toHaveTextContent('Ready to start');
    expect(clockInButton()).toBeEnabled();
    expect(clockOutButton()).toBeDisabled();
  });

  it('shows an open shift with its server clock-in time', async () => {
    await renderLoaded(openShift());
    expect(screen.getByText('On shift')).toBeInTheDocument();
    expect(screen.getByText('08:02:14')).toBeInTheDocument();
    expect(screen.getByText('Europe/Zurich · CET (UTC+1)')).toBeInTheDocument();
    expect(clockInButton()).toBeDisabled();
    expect(clockOutButton()).toBeEnabled();
  });

  it('keeps Clock In before Clock Out', async () => {
    await renderLoaded(noShift());
    const buttons = screen.getAllByRole('button').filter((button) => /^Clock (In|Out)$/.test(button.textContent ?? ''));
    expect(buttons.map((button) => button.textContent)).toEqual(['Clock In', 'Clock Out']);
  });

  it('shows "No company access" when the user has no tenant (state 9)', () => {
    renderPage({ ...singleTenantUser, tenants: [] });
    expect(screen.getByRole('heading', { name: 'No company access' })).toBeInTheDocument();
    expect(getCurrentShift).not.toHaveBeenCalled();
  });
});

describe('clock in / clock out', () => {
  it('locks both buttons and the company selector while waiting, then shows the confirmed time', async () => {
    await renderLoaded(noShift(), twoTenantUser);
    const request = deferred<ReturnType<typeof clockInResult>>();
    vi.mocked(clockIn).mockReturnValue(request.promise);

    await userEvent.click(clockInButton());

    expect(screen.getByRole('button', { name: /Clocking in/ })).toBeDisabled();
    expect(clockOutButton()).toBeDisabled();
    for (const select of screen.getAllByLabelText('Company')) expect(select).toBeDisabled();
    expect(heading()).toHaveTextContent('Clocking you in…');
    // No optimistic success: nothing about a recorded time yet.
    expect(screen.queryByText(/Clocked in at/)).not.toBeInTheDocument();

    await act(async () => request.resolve(clockInResult()));

    expect(screen.getByText('Clocked in at 08:02:14 CET')).toBeInTheDocument();
    expect(heading()).toHaveTextContent("You're clocked in");
    expect(clockOutButton()).toBeEnabled();
    expect(getAttendanceHistory).toHaveBeenLastCalledWith(1, 1, HISTORY_PAGE_SIZE);
  });

  it('sends only one request on a double click', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockReturnValue(new Promise(() => {}));

    const button = clockInButton();
    fireEvent.click(button);
    fireEvent.click(button);

    expect(clockIn).toHaveBeenCalledTimes(1);
  });

  it('clocks out and shows the shift length', async () => {
    await renderLoaded(openShift());
    vi.mocked(clockOut).mockResolvedValue(clockOutResult());

    await userEvent.click(clockOutButton());

    expect(await screen.findByText('Clocked out at 17:08:40 CET')).toBeInTheDocument();
    expect(screen.getByText('Shift length 9 h 06 min. History is updated.')).toBeInTheDocument();
    expect(heading()).toHaveTextContent('Shift complete');
    expect(clockInButton()).toBeEnabled();
  });
});

describe('conflicts and failures', () => {
  it('409 on Clock In: reloads the status and shows the existing shift (state 15)', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockRejectedValue(errorStatus(409));
    vi.mocked(getCurrentShift).mockResolvedValue(openShift());

    await userEvent.click(clockInButton());

    expect(await screen.findByText("You're already clocked in.")).toBeInTheDocument();
    expect(screen.getByText('Your shift started at 08:02:14 CET. Nothing new was recorded.')).toBeInTheDocument();
    expect(getCurrentShift).toHaveBeenCalledTimes(2);
    expect(clockInButton()).toBeDisabled();
    expect(clockOutButton()).toBeEnabled();
  });

  it('409 on Clock Out with no open shift (state 16)', async () => {
    await renderLoaded(openShift());
    vi.mocked(clockOut).mockRejectedValue(errorStatus(409));
    vi.mocked(getCurrentShift).mockResolvedValue(noShift());

    await userEvent.click(clockOutButton());

    expect(await screen.findByText("There's no open shift to clock out of.")).toBeInTheDocument();
    expect(heading()).toHaveTextContent('Ready to start');
    expect(clockInButton()).toBeEnabled();
  });

  it('409 on Clock Out while the shift is still open (state 17)', async () => {
    await renderLoaded(openShift());
    vi.mocked(clockOut).mockRejectedValue(errorStatus(409));

    await userEvent.click(clockOutButton());

    expect(await screen.findByText("Clock out wasn't recorded.")).toBeInTheDocument();
    expect(heading()).toHaveTextContent("You're still clocked in");
    expect(clockOutButton()).toBeEnabled();
  });

  it('503: says nothing was recorded and retries only when asked (state 19)', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockRejectedValueOnce(errorStatus(503)).mockResolvedValueOnce(clockInResult());

    await userEvent.click(clockInButton());

    expect(await screen.findByText('The official time service is unavailable.')).toBeInTheDocument();
    expect(clockIn).toHaveBeenCalledTimes(1); // no automatic retry

    await userEvent.click(screen.getByRole('button', { name: 'Retry Clock In' }));

    expect(await screen.findByText('Clocked in at 08:02:14 CET')).toBeInTheDocument();
    expect(clockIn).toHaveBeenCalledTimes(2);
  });

  it('400 (rejected CSRF token): fetches a new token and says nothing was recorded', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockRejectedValue(errorStatus(400));

    await userEvent.click(clockInButton());

    expect(await screen.findByText("Your request wasn't accepted.")).toBeInTheDocument();
    expect(refreshCsrfToken).toHaveBeenCalledTimes(1);
    expect(clockInButton()).toBeEnabled();
  });

  it('no response: blocks both actions until the status is refreshed (state 20)', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockRejectedValue(errorStatus(0));

    await userEvent.click(clockInButton());

    expect(await screen.findByText('Your request may or may not have been recorded.')).toBeInTheDocument();
    expect(heading()).toHaveTextContent("We couldn't confirm that");
    expect(clockInButton()).toBeDisabled();
    expect(clockOutButton()).toBeDisabled();

    // The request had in fact been recorded: the refreshed status says so.
    vi.mocked(getCurrentShift).mockResolvedValue(openShift());
    await userEvent.click(screen.getByRole('button', { name: 'Refresh status' }));

    expect(await screen.findByText("You're clocked in")).toBeInTheDocument();
    expect(clockOutButton()).toBeEnabled();
    expect(clockIn).toHaveBeenCalledTimes(1);
  });

  it('403: shows no access and hides the history (state 18)', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockRejectedValue(errorStatus(403));

    await userEvent.click(clockInButton());

    expect(await screen.findByText("You don't have access to Zurich Demo AG.")).toBeInTheDocument();
    expect(clockInButton()).toBeDisabled();
    expect(screen.queryByRole('heading', { name: 'Recent attendance' })).not.toBeInTheDocument();
  });

  it('401: ends the session', async () => {
    await renderLoaded(noShift());
    vi.mocked(clockIn).mockRejectedValue(errorStatus(401));

    await userEvent.click(clockInButton());

    expect(callbacks.onSessionExpired).toHaveBeenCalledTimes(1);
  });
});

describe('company switch', () => {
  it('clears the previous company at once and ignores its late answers', async () => {
    const zurichShift = deferred<CurrentShift>();
    vi.mocked(getCurrentShift).mockImplementation((tenantId) => (tenantId === 1 ? zurichShift.promise : Promise.resolve(noShift(2))));
    vi.mocked(getAttendanceHistory).mockImplementation((tenantId) =>
      Promise.resolve(tenantId === 1 ? historyPage() : emptyHistory(2)),
    );
    renderPage(twoTenantUser);
    await screen.findAllByRole('table');

    // The first company's status is still loading; the selector is locked until it arrives.
    await act(async () => zurichShift.resolve(openShift(1)));
    expect(heading()).toHaveTextContent("You're clocked in");

    const lateZurich = deferred<CurrentShift>();
    vi.mocked(getCurrentShift).mockImplementation((tenantId) => (tenantId === 1 ? lateZurich.promise : Promise.resolve(noShift(2))));

    fireEvent.change(screen.getAllByLabelText('Company')[0]!, { target: { value: String(ALPINE_TENANT.tenantId) } });

    expect(await screen.findByText('No attendance yet')).toBeInTheDocument();
    expect(heading()).toHaveTextContent('Ready to start');
    expect(screen.getByText('No open shift at Alpine Demo GmbH.')).toBeInTheDocument();

    // A late answer for Zurich must not overwrite Alpine.
    await act(async () => lateZurich.resolve(openShift(1)));
    expect(heading()).toHaveTextContent('Ready to start');
  });

  it('shows the company name as plain text when there is only one', async () => {
    await renderLoaded(noShift());
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument();
    expect(screen.getAllByText('Zurich Demo AG').length).toBeGreaterThan(0);
  });
});

describe('history', () => {
  it('shows a confirmed shift in the table', async () => {
    await renderLoaded(noShift());
    const table = screen.getByRole('table', { name: 'Recent attendance' });
    expect(within(table).getByText('Fri, 4 Dec 2026')).toBeInTheDocument();
    expect(within(table).getByText('9 h 06 min')).toBeInTheDocument();
    expect(within(table).getByText('Completed')).toBeInTheDocument();
  });

  it('pages with Previous / Next', async () => {
    vi.mocked(getAttendanceHistory).mockImplementation((_tenantId, page) =>
      Promise.resolve(historyPage({ page, totalCount: 25, totalPages: 3, hasMore: page < 3 })),
    );
    await renderLoaded(noShift());
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument();
    expect(getAttendanceHistory).toHaveBeenLastCalledWith(1, 2, HISTORY_PAGE_SIZE);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
  });

  it('shows an error with "Try again" without affecting the status card', async () => {
    vi.mocked(getAttendanceHistory).mockRejectedValueOnce(errorStatus(500)).mockResolvedValue(historyPage());
    await renderLoaded(noShift());

    expect(await screen.findByText("History couldn't be loaded")).toBeInTheDocument();
    expect(clockInButton()).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table', { name: 'Recent attendance' })).toBeInTheDocument();
  });
});

describe('logout', () => {
  it('signs out even when the logout request fails', async () => {
    await renderLoaded(noShift());
    vi.mocked(logout).mockRejectedValue(errorStatus(0));

    await userEvent.click(screen.getAllByRole('button', { name: 'Log out' })[0]!);

    expect(logout).toHaveBeenCalledTimes(1);
    expect(callbacks.onSignedOut).toHaveBeenCalledTimes(1);
  });
});
