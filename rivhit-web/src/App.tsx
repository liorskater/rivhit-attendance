import { useEffect, useState } from 'react';
import { getCurrentUser } from './api/authApi';
import { clearCsrfToken, refreshCsrfToken, statusOf } from './api/http';
import { AttendancePage } from './pages/AttendancePage';
import { LoginPage, type LoginNotice } from './pages/LoginPage';
import type { CurrentUser } from './types/auth';

type Session =
  | { status: 'checking' } // on start-up, while GET /api/auth/me is running
  | { status: 'signedOut'; notice: LoginNotice }
  | { status: 'signedIn'; user: CurrentUser };

/** Chooses between the login screen and the attendance screen. No router is needed for two screens. */
export function App() {
  const [session, setSession] = useState<Session>({ status: 'checking' });

  // Restore an existing session after a page reload: the auth cookie is HttpOnly, so the only
  // way to know whether it is still valid is to ask the server.
  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      try {
        const user = await getCurrentUser();
        await refreshCsrfToken(); // a token for the restored (signed-in) user
        if (!cancelled) setSession({ status: 'signedIn', user });
      } catch (error) {
        if (statusOf(error) !== 401) console.error('Could not restore the session', error);
        if (!cancelled) setSession({ status: 'signedOut', notice: null });
      }
    }
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleSessionExpired() {
    clearCsrfToken();
    setSession({ status: 'signedOut', notice: 'sessionExpired' });
  }

  if (session.status === 'checking') {
    return (
      <div className="app-loading" aria-busy="true">
        <span className="visually-hidden">Loading…</span>
      </div>
    );
  }

  if (session.status === 'signedOut') {
    return <LoginPage notice={session.notice} onSignedIn={(user) => setSession({ status: 'signedIn', user })} />;
  }

  return (
    <AttendancePage
      key={session.user.userId}
      user={session.user}
      onSignedOut={() => setSession({ status: 'signedOut', notice: null })}
      onSessionExpired={handleSessionExpired}
    />
  );
}
