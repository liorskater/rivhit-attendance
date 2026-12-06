import { useEffect, useRef, useState } from 'react';
import { clockIn, clockOut, getAttendanceHistory, getCurrentShift } from '../api/attendanceApi';
import { logout } from '../api/authApi';
import { refreshCsrfToken, statusOf } from '../api/http';
import { AttendanceHistory, type HistoryState } from '../components/AttendanceHistory';
import { AttendanceStatusCard } from '../components/AttendanceStatusCard';
import type { AttendanceFeedback, ClockAction, ShiftState } from '../components/attendanceCopy';
import { EmptyState } from '../components/EmptyState';
import { Header } from '../components/Header';
import { TenantSelector } from '../components/TenantSelector';
import type { CurrentUser } from '../types/auth';
import type { AttendanceResult, CurrentShift } from '../types/attendance';

export const HISTORY_PAGE_SIZE = 10;

interface AttendancePageProps {
  user: CurrentUser;
  onSignedOut: () => void;
  onSessionExpired: () => void;
}

/**
 * The attendance screen. It owns all attendance state and every attendance API call;
 * the components below it only display props.
 *
 * Rules from the design handoff that live here:
 * - The server decides everything: a shift is shown as open/closed only from a server answer,
 *   and no time is shown until the server returns it.
 * - One request at a time: while a clock action is pending, both buttons and the company
 *   selector are disabled.
 * - After 409 / 503 / 400 the status is reloaded before an action is offered again.
 * - When the outcome is unknown (no response or 5xx) only "Refresh status" is available.
 * - Clock actions are never retried automatically.
 * - Switching company clears everything at once; late answers for the previous company are ignored.
 */
export function AttendancePage({ user, onSignedOut, onSessionExpired }: AttendancePageProps) {
  const tenants = user.tenants;
  const employeeName = `${user.firstName} ${user.lastName}`.trim() || user.email;

  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(tenants[0]?.tenantId ?? null);
  const [shift, setShift] = useState<ShiftState>('loading');
  const [lastClockIn, setLastClockIn] = useState<string | null>(null);
  const [pending, setPending] = useState<ClockAction | null>(null);
  const [feedback, setFeedback] = useState<AttendanceFeedback | null>(null);
  const [history, setHistory] = useState<HistoryState>({ status: 'loading', data: null });

  // Refs are read by async code after an await, where state values may already be outdated.
  const selectedTenantRef = useRef(selectedTenantId); // ignore answers for a company that is no longer selected
  const historyRequestRef = useRef(0); // only the newest history request may update the list
  const clockRequestInFlightRef = useRef(false); // blocks a second click before React re-renders

  // First load for the initially selected company; it runs once, on mount.
  // Every later load is started by a user action (switching company, clocking, refresh, paging).
  useEffect(() => {
    if (selectedTenantId !== null) {
      void loadCurrentShift(selectedTenantId);
      void loadHistory(selectedTenantId, 1);
    }
  }, []);

  const selectedTenant = tenants.find((tenant) => tenant.tenantId === selectedTenantId) ?? null;
  const isSelected = (tenantId: number) => tenantId === selectedTenantRef.current;

  /** Loads and shows the server's view of the shift. Returns it, or null when the request failed or is outdated. */
  async function loadCurrentShift(tenantId: number): Promise<CurrentShift | null> {
    try {
      const current = await getCurrentShift(tenantId);
      if (!isSelected(tenantId)) return null;
      setShift(current.attendanceId === null ? 'none' : 'open');
      setLastClockIn(current.clockInAt);
      return current;
    } catch (error) {
      if (!isSelected(tenantId)) return null;
      const status = statusOf(error);
      if (status === 401) {
        onSessionExpired();
      } else if (status === 403) {
        setShift('forbidden');
        setLastClockIn(null);
        setFeedback({ kind: 'forbidden' });
      } else {
        console.error('Current shift request failed', error);
        setShift('unknown');
        setLastClockIn(null);
        setFeedback({ kind: 'unknownResult' });
      }
      return null;
    }
  }

  async function loadHistory(tenantId: number, page: number) {
    const requestId = ++historyRequestRef.current;
    setHistory((previous) => ({ status: 'loading', data: previous.data }));
    try {
      const data = await getAttendanceHistory(tenantId, page, HISTORY_PAGE_SIZE);
      if (requestId !== historyRequestRef.current) return;
      setHistory({ status: 'ready', data });
    } catch (error) {
      if (requestId !== historyRequestRef.current) return;
      if (statusOf(error) === 401) {
        onSessionExpired();
        return;
      }
      console.error('Attendance history request failed', error);
      setHistory({ status: 'error', data: null });
    }
  }

  function selectTenant(tenantId: number) {
    if (tenantId === selectedTenantId || pending !== null) return;
    selectedTenantRef.current = tenantId;
    setSelectedTenantId(tenantId);
    // Clear the previous company's data immediately (state 8).
    setShift('loading');
    setLastClockIn(null);
    setFeedback(null);
    setHistory({ status: 'loading', data: null });
    void loadCurrentShift(tenantId);
    void loadHistory(tenantId, 1);
  }

  async function runClockAction(action: ClockAction) {
    if (selectedTenantId === null || clockRequestInFlightRef.current) return;
    clockRequestInFlightRef.current = true;
    const tenantId = selectedTenantId;
    setPending(action);
    setFeedback(null);
    try {
      const result = action === 'clockIn' ? await clockIn(tenantId) : await clockOut(tenantId);
      showConfirmedResult(action, result);
      void loadHistory(tenantId, 1);
    } catch (error) {
      await handleClockFailure(action, tenantId, error);
    } finally {
      clockRequestInFlightRef.current = false;
      setPending(null);
    }
  }

  /** States 12 and 14: only reached after the server confirmed the action, with its timestamps. */
  function showConfirmedResult(action: ClockAction, result: AttendanceResult) {
    const { clockInAt, clockOutAt } = result;
    if (action === 'clockIn' && clockInAt !== null) {
      setShift('open');
      setLastClockIn(clockInAt);
      setFeedback({ kind: 'clockedIn', clockInAt });
    } else if (action === 'clockOut' && clockInAt !== null && clockOutAt !== null) {
      setShift('none');
      setLastClockIn(null);
      setFeedback({ kind: 'clockedOut', clockInAt, clockOutAt });
    } else {
      // A 200 without the confirmed time should never happen; it is handled as an unknown outcome.
      throw new Error('The server confirmed the action without returning its timestamp.');
    }
  }

  async function handleClockFailure(action: ClockAction, tenantId: number, error: unknown) {
    const status = statusOf(error);

    if (status === 401) {
      onSessionExpired();
      return;
    }
    if (status === 403) {
      setShift('forbidden');
      setLastClockIn(null);
      setFeedback({ kind: 'forbidden' });
      return;
    }
    if (status === 400 || status === 409 || status === 503) {
      // The server answered and recorded nothing. Reload the status before offering an action again.
      if (status === 400) {
        // The only 400 a clock action can get is a rejected CSRF token: fetch a fresh one.
        await refreshCsrfToken().catch((tokenError: unknown) => console.error('CSRF token refresh failed', tokenError));
      }
      const current = await loadCurrentShift(tenantId);
      if (current === null) return; // the refresh failed: loadCurrentShift already shows state 20 (or 403/401)
      setFeedback(feedbackAfterRefresh(action, status, current));
      return;
    }

    // No response, a 5xx or an unreadable answer: the action may or may not have been recorded (state 20).
    console.error(`${action} request failed with an unknown outcome`, error);
    setShift('unknown');
    setLastClockIn(null);
    setFeedback({ kind: 'unknownResult' });
  }

  /** "Refresh status" in state 20. Actions unlock only when this succeeds. */
  async function refreshStatus() {
    if (selectedTenantId === null) return;
    const tenantId = selectedTenantId;
    setFeedback(null);
    setShift('loading');
    const current = await loadCurrentShift(tenantId);
    if (current !== null) {
      void loadHistory(tenantId, 1);
    }
  }

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      // The local session is ended either way; a 401 means the server session was already gone.
      if (statusOf(error) !== 401) console.error('Logout request failed', error);
    }
    onSignedOut();
  }

  const selectorDisabled = pending !== null || shift === 'loading';
  const header = (
    <Header
      employeeName={employeeName}
      tenants={tenants}
      selectedTenantId={selectedTenantId}
      onSelectTenant={selectTenant}
      selectorDisabled={selectorDisabled}
      selectorLoading={shift === 'loading'}
      onLogout={handleLogout}
    />
  );

  if (selectedTenant === null) {
    // State 9: the user has no company.
    return (
      <div className="app">
        {header}
        <main className="page">
          <section className="card">
            <EmptyState
              icon="building-2"
              headingLevel="h1"
              title="No company access"
              text="Your account isn't linked to a company yet. Ask your company administrator to add you."
            >
              <button type="button" className="button button--secondary" onClick={handleLogout}>
                Log out
              </button>
            </EmptyState>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      {header}
      <main className="page">
        <div className="mobile-only">
          <TenantSelector
            variant="wide"
            employeeName={employeeName}
            tenants={tenants}
            selectedTenantId={selectedTenant.tenantId}
            onSelect={selectTenant}
            disabled={selectorDisabled}
            loading={shift === 'loading'}
          />
        </div>

        <AttendanceStatusCard
          companyName={selectedTenant.tenantName}
          shift={shift}
          pending={pending}
          lastClockIn={lastClockIn}
          feedback={feedback}
          canClockIn={shift === 'none' && pending === null}
          canClockOut={shift === 'open' && pending === null}
          onClockIn={() => void runClockAction('clockIn')}
          onClockOut={() => void runClockAction('clockOut')}
          onRetry={(action) => void runClockAction(action)}
          onRefreshStatus={() => void refreshStatus()}
        />

        {/* State 18: history is hidden while access to the company is denied. */}
        {shift !== 'forbidden' && (
          <AttendanceHistory
            history={history}
            onRetry={() => void loadHistory(selectedTenant.tenantId, history.data?.page ?? 1)}
            onPageChange={(page) => void loadHistory(selectedTenant.tenantId, page)}
          />
        )}
      </main>
    </div>
  );
}

/**
 * Banner after a 400 / 409 / 503 once the status has been reloaded (STATE_MATRIX.md §3.3 rule 6).
 * The refreshed status, not what the page believed before, decides the message and the buttons.
 */
function feedbackAfterRefresh(action: ClockAction, status: number, current: CurrentShift): AttendanceFeedback | null {
  if (status === 503) return { kind: 'timeServiceUnavailable', action };
  if (status === 400) return { kind: 'requestRejected' };
  // 409
  if (action === 'clockIn') {
    return current.clockInAt !== null ? { kind: 'alreadyClockedIn', clockInAt: current.clockInAt } : null;
  }
  return current.clockInAt !== null ? { kind: 'invalidClockOutTime', clockInAt: current.clockInAt } : { kind: 'noOpenShift' };
}
